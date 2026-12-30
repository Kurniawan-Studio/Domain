using Domain.Shared.DTOs.Jobs;
using Domain.Shared.Services.Jobs;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Domain.Jobs.Jobs;

[Queue("analytics")]
public sealed class AnalyticsRollupJob : IAnalyticsRollupService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<AnalyticsRollupJob> _logger;

    public AnalyticsRollupJob(
        IServiceProvider serviceProvider,
        ILogger<AnalyticsRollupJob> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    public async Task<JobResultDto> RunHourlyRollupAsync(CancellationToken ct = default)
    {
        return await RunRollupAsync("hourly", TimeSpan.FromHours(1), ct);
    }

    public async Task<JobResultDto> RunDailyRollupAsync(CancellationToken ct = default)
    {
        return await RunRollupAsync("daily", TimeSpan.FromDays(1), ct);
    }

    public async Task<JobResultDto> RunWeeklyRollupAsync(CancellationToken ct = default)
    {
        return await RunRollupAsync("weekly", TimeSpan.FromDays(7), ct);
    }

    public async Task<JobResultDto> RunMonthlyRollupAsync(CancellationToken ct = default)
    {
        return await RunRollupAsync("monthly", TimeSpan.FromDays(30), ct);
    }

    private async Task<JobResultDto> RunRollupAsync(string period, TimeSpan window, CancellationToken ct)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        var endAt = DateTime.UtcNow;
        var startAt = endAt.Subtract(window);

        try
        {
            using var scope = _serviceProvider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

            // Aggregate metrics
            var metrics = await CalculateMetricsAsync(db, startAt, endAt, ct);

            // Store rollup
            var rollup = new AnalyticsRollup
            {
                Period = period,
                StartAt = startAt,
                EndAt = endAt,
                Metrics = metrics,
                CreatedAt = DateTime.UtcNow
            };

            db.AnalyticsRollups.Add(rollup);
            await db.SaveChangesAsync(ct);

            stopwatch.Stop();
            
            _logger.LogInformation("Completed {Period} rollup in {Elapsed}ms: {Metrics}", 
                period, stopwatch.ElapsedMilliseconds, string.Join(", ", metrics.Select(m => $"{m.Key}={m.Value}")));

            return new JobResultDto(true, null, metrics, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Failed {Period} rollup", period);
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    private async Task<Dictionary<string, object>> CalculateMetricsAsync(JobsDbContext db, DateTime startAt, DateTime endAt, CancellationToken ct)
    {
        var metrics = new Dictionary<string, object>();

        // Active users
        var activeUsers = await db.UserAttempts
            .Where(a => a.EvaluatedAt >= startAt && a.EvaluatedAt < endAt)
            .Select(a => a.UserId)
            .Distinct()
            .CountAsync(ct);
        metrics["users_active"] = activeUsers;

        // Total attempts
        var totalAttempts = await db.UserAttempts
            .Where(a => a.EvaluatedAt >= startAt && a.EvaluatedAt < endAt)
            .CountAsync(ct);
        metrics["attempts_total"] = totalAttempts;

        // Passed attempts
        var passedAttempts = await db.UserAttempts
            .Where(a => a.EvaluatedAt >= startAt && a.EvaluatedAt < endAt && a.Passed)
            .CountAsync(ct);
        metrics["attempts_passed"] = passedAttempts;

        // Pass rate
        metrics["pass_rate"] = totalAttempts > 0 ? (double)passedAttempts / totalAttempts : 0;

        // Concepts mastered
        var mastered = await db.UserConceptProgress
            .Where(p => p.LastEvaluatedAt >= startAt && p.LastEvaluatedAt < endAt && p.State == KnowledgeState.Mastered)
            .CountAsync(ct);
        metrics["concepts_mastered"] = mastered;

        // Average score
        var avgScore = await db.UserAttempts
            .Where(a => a.EvaluatedAt >= startAt && a.EvaluatedAt < endAt)
            .AverageAsync(a => (double?)a.Score, ct) ?? 0;
        metrics["avg_score"] = avgScore;

        // New users
        var newUsers = await db.Users
            .Where(u => u.CreatedAt >= startAt && u.CreatedAt < endAt)
            .CountAsync(ct);
        metrics["new_users"] = newUsers;

        // Track distribution
        var trackStats = await db.UserTracks
            .Where(t => t.SelectedAt >= startAt && t.SelectedAt < endAt)
            .GroupBy(t => t.TrackId)
            .Select(g => new { Track = g.Key, Count = g.Count() })
            .ToListAsync(ct);
        
        metrics["track_distribution"] = trackStats.ToDictionary(t => t.Track, t => (object)t.Count);

        return metrics;
    }
}

public sealed class AnalyticsRollup
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Period { get; set; } = "";
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public Dictionary<string, object> Metrics { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}

public enum KnowledgeState
{
    NotStarted,
    Introduced,
    Practicing,
    Tentative,
    Mastered,
    NeedsReview
}