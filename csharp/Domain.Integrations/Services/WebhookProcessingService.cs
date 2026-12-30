using Domain.Shared.DTOs.Integrations;
using Domain.Shared.Services.Integrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Domain.Integrations.Services;

public sealed class WebhookProcessingService : IWebhookProcessingService
{
    private readonly IntegrationsDbContext _db;
    private readonly ILogger<WebhookProcessingService> _logger;
    private readonly IServiceProvider _serviceProvider;

    public WebhookProcessingService(
        IntegrationsDbContext db,
        ILogger<WebhookProcessingService> logger,
        IServiceProvider serviceProvider)
    {
        _db = db;
        _logger = logger;
        _serviceProvider = serviceProvider;
    }

    public async Task<WebhookEventDto> EnqueueAsync(string source, string eventType, string payload, Dictionary<string, string> headers, CancellationToken ct = default)
    {
        var webhookEvent = new WebhookEvent
        {
            Id = Guid.NewGuid().ToString(),
            Source = source,
            EventType = eventType,
            Payload = payload,
            Headers = headers,
            ReceivedAt = DateTime.UtcNow,
            Status = WebhookProcessingStatus.Pending
        };

        _db.WebhookEvents.Add(webhookEvent);
        await _db.SaveChangesAsync(ct);

        // Process asynchronously via Hangfire
        BackgroundJob.Enqueue<IWebhookProcessor>(p => p.ProcessAsync(webhookEvent.Id, default));

        return webhookEvent.ToDto();
    }

    public async Task<WebhookEventDto?> GetEventAsync(string eventId, CancellationToken ct = default)
    {
        var evt = await _db.WebhookEvents.FindAsync(new object[] { eventId }, ct);
        return evt?.ToDto();
    }

    public async Task<IReadOnlyList<WebhookEventDto>> GetEventsAsync(string? source = null, WebhookProcessingStatus? status = null, int skip = 0, int take = 50, CancellationToken ct = default)
    {
        var query = _db.WebhookEvents.AsQueryable();

        if (!string.IsNullOrEmpty(source))
            query = query.Where(e => e.Source == source);

        if (status.HasValue)
            query = query.Where(e => e.Status == status.Value);

        return await query
            .OrderByDescending(e => e.ReceivedAt)
            .Skip(skip)
            .Take(take)
            .Select(e => e.ToDto())
            .ToListAsync(ct);
    }

    public async Task<bool> RetryEventAsync(string eventId, CancellationToken ct = default)
    {
        var evt = await _db.WebhookEvents.FindAsync(new object[] { eventId }, ct);
        if (evt == null) return false;

        evt.Status = WebhookProcessingStatus.Pending;
        evt.RetryCount++;
        evt.ErrorMessage = null;
        await _db.SaveChangesAsync(ct);

        BackgroundJob.Enqueue<IWebhookProcessor>(p => p.ProcessAsync(eventId, default));
        return true;
    }

    public async Task<bool> MarkDeadLetterAsync(string eventId, string reason, CancellationToken ct = default)
    {
        var evt = await _db.WebhookEvents.FindAsync(new object[] { eventId }, ct);
        if (evt == null) return false;

        evt.Status = WebhookProcessingStatus.DeadLetter;
        evt.ErrorMessage = reason;
        await _db.SaveChangesAsync(ct);
        return true;
    }
}

// Hangfire job for processing webhooks
[Queue("webhooks")]
public interface IWebhookProcessor
{
    Task ProcessAsync(string eventId, CancellationToken ct);
}

public sealed class WebhookProcessor : IWebhookProcessor
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<WebhookProcessor> _logger;

    public WebhookProcessor(IServiceProvider serviceProvider, ILogger<WebhookProcessor> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    [AutomaticRetry(Attempts = 3, DelaysInSeconds = new[] { 60, 300, 1800 })]
    public async Task ProcessAsync(string eventId, CancellationToken ct)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IntegrationsDbContext>();

        var evt = await db.WebhookEvents.FindAsync(new object[] { eventId }, ct);
        if (evt == null)
        {
            _logger.LogWarning("Webhook event {EventId} not found", eventId);
            return;
        }

        if (evt.Status == WebhookProcessingStatus.DeadLetter)
        {
            _logger.LogInformation("Skipping dead-letter event {EventId}", eventId);
            return;
        }

        evt.Status = WebhookProcessingStatus.Processing;
        await db.SaveChangesAsync(ct);

        try
        {
            await ProcessBySourceAsync(evt, scope.ServiceProvider, ct);
            
            evt.Status = WebhookProcessingStatus.Completed;
            evt.ProcessedAt = DateTime.UtcNow;
        }
        catch (Exception ex)
        {
            evt.RetryCount++;
            evt.ErrorMessage = ex.Message;
            evt.Status = evt.RetryCount >= 3 ? WebhookProcessingStatus.DeadLetter : WebhookProcessingStatus.Pending;
            
            _logger.LogError(ex, "Failed to process webhook {EventId} (attempt {RetryCount})", eventId, evt.RetryCount);
        }
        finally
        {
            await db.SaveChangesAsync(ct);
        }
    }

    private async Task ProcessBySourceAsync(WebhookEvent evt, IServiceProvider sp, CancellationToken ct)
    {
        switch (evt.Source)
        {
            case "github":
                await ProcessGitHubAsync(evt, sp, ct);
                break;
            case "vercel":
                await ProcessVercelAsync(evt, sp, ct);
                break;
            case "slack":
                await ProcessSlackAsync(evt, sp, ct);
                break;
            default:
                await ProcessGenericAsync(evt, sp, ct);
                break;
        }
    }

    private async Task ProcessGitHubAsync(WebhookEvent evt, IServiceProvider sp, CancellationToken ct)
    {
        var payload = System.Text.Json.JsonSerializer.Deserialize<GitHubWebhookPayload>(evt.Payload);
        if (payload == null) throw new InvalidOperationException("Invalid GitHub payload");

        var githubService = sp.GetRequiredService<IGitHubIntegrationService>();
        await githubService.ProcessWebhookAsync(payload, ct);
    }

    private async Task ProcessVercelAsync(WebhookEvent evt, IServiceProvider sp, CancellationToken ct)
    {
        // Vercel deployment events
        _logger.LogInformation("Processing Vercel webhook: {EventType}", evt.EventType);
        await Task.CompletedTask;
    }

    private async Task ProcessSlackAsync(WebhookEvent evt, IServiceProvider sp, CancellationToken ct)
    {
        // Slack events (messages, reactions, etc.)
        _logger.LogInformation("Processing Slack webhook: {EventType}", evt.EventType);
        await Task.CompletedTask;
    }

    private async Task ProcessGenericAsync(WebhookEvent evt, IServiceProvider sp, CancellationToken ct)
    {
        _logger.LogInformation("Processing generic webhook from {Source}: {EventType}", evt.Source, evt.EventType);
        await Task.CompletedTask;
    }
}