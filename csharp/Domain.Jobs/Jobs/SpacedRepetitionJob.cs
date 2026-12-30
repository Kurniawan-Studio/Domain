using Domain.Shared.DTOs.Jobs;
using Domain.Shared.Services.Jobs;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Domain.Jobs.Jobs;

[Queue("spaced-repetition")]
public sealed class SpacedRepetitionJob : ISpacedRepetitionScheduler
{
    private readonly IBackgroundJobClient _jobClient;
    private readonly IRecurringJobManager _recurringJobManager;
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<SpacedRepetitionJob> _logger;

    private static readonly TimeSpan[] Intervals =
    [
        TimeSpan.Zero,           // Immediate
        TimeSpan.FromMinutes(5), // 5 min
        TimeSpan.FromMinutes(30),// 30 min
        TimeSpan.FromHours(2),   // 2 hours
        TimeSpan.FromDays(1),    // 1 day
        TimeSpan.FromDays(3),    // 3 days
        TimeSpan.FromDays(7),    // 1 week
        TimeSpan.FromDays(14),   // 2 weeks
        TimeSpan.FromDays(30)    // 1 month
    ];

    public SpacedRepetitionJob(
        IBackgroundJobClient jobClient,
        IRecurringJobManager recurringJobManager,
        IServiceProvider serviceProvider,
        ILogger<SpacedRepetitionJob> logger)
    {
        _jobClient = jobClient;
        _recurringJobManager = recurringJobManager;
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    public async Task ScheduleReviewAsync(string userId, string conceptId, KnowledgeState currentState, CancellationToken ct = default)
    {
        var intervalIndex = GetIntervalIndex(currentState);
        if (intervalIndex >= Intervals.Length) return; // Mastered - no more reviews

        var delay = Intervals[intervalIndex];
        var scheduledAt = DateTime.UtcNow.Add(delay);
        
        var jobId = $"review-{userId}-{conceptId}-{intervalIndex}";
        
        // Schedule the review job
        _jobClient.Schedule(
            () => ProcessReviewAsync(userId, conceptId, intervalIndex + 1, default),
            delay);

        // Store in database for tracking
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        
        var review = new SpacedRepetitionJobDto(userId, conceptId, (RepetitionInterval)intervalIndex, scheduledAt, intervalIndex + 1);
        await db.ScheduledReviews.AddAsync(review, ct);
        await db.SaveChangesAsync(ct);

        _logger.LogInformation("Scheduled review for user {UserId}, concept {ConceptId} at {ScheduledAt} (interval {Interval})", 
            userId, conceptId, scheduledAt, intervalIndex);
    }

    public async Task CancelReviewAsync(string userId, string conceptId, CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        
        var reviews = await db.ScheduledReviews
            .Where(r => r.UserId == userId && r.ConceptId == conceptId && r.Status == ReviewStatus.Pending)
            .ToListAsync(ct);

        foreach (var review in reviews)
        {
            review.Status = ReviewStatus.Cancelled;
        }

        await db.SaveChangesAsync(ct);
        _logger.LogInformation("Cancelled {Count} reviews for user {UserId}, concept {ConceptId}", reviews.Count, userId, conceptId);
    }

    public async Task<IReadOnlyList<SpacedRepetitionJobDto>> GetPendingReviewsAsync(string userId, CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        
        return await db.ScheduledReviews
            .Where(r => r.UserId == userId && r.Status == ReviewStatus.Pending && r.ScheduledAt <= DateTime.UtcNow)
            .OrderBy(r => r.ScheduledAt)
            .ToListAsync(ct);
    }

    public async Task ProcessDueReviewsAsync(CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        var learningEngine = scope.ServiceProvider.GetRequiredService<ILearningEngine>(); // From Domain.Api integration

        var dueReviews = await db.ScheduledReviews
            .Where(r => r.Status == ReviewStatus.Pending && r.ScheduledAt <= DateTime.UtcNow)
            .Take(100)
            .ToListAsync(ct);

        _logger.LogInformation("Processing {Count} due reviews", dueReviews.Count);

        foreach (var review in dueReviews)
        {
            try
            {
                // In real implementation, this would trigger a notification to user
                // and the actual review happens when user answers
                review.Status = ReviewStatus.Due;
                review.ProcessedAt = DateTime.UtcNow;
                
                // Could send push notification, email, or in-app notification here
                await SendReviewNotificationAsync(review, scope.ServiceProvider);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to process review {ReviewId}", review.Id);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    private int GetIntervalIndex(KnowledgeState state) => state switch
    {
        KnowledgeState.NotStarted => 0,
        KnowledgeState.Introduced => 0,
        KnowledgeState.Practicing => 1,
        KnowledgeState.Tentative => 2,
        KnowledgeState.Mastered => Intervals.Length, // No more reviews
        KnowledgeState.NeedsReview => 3, // Restart at 2 hours
        _ => 0
    };

    private async Task SendReviewNotificationAsync(SpacedRepetitionJobDto review, IServiceProvider sp)
    {
        // Implementation would send push/email/Slack notification
        _logger.LogDebug("Sending review notification for user {UserId}, concept {ConceptId}", 
            review.UserId, review.ConceptId);
        await Task.CompletedTask;
    }

    // Hangfire job method
    [AutomaticRetry(Attempts = 3)]
    public async Task ProcessReviewAsync(string userId, string conceptId, int attemptNumber, CancellationToken ct)
    {
        _logger.LogInformation("Processing spaced repetition review: user={UserId}, concept={ConceptId}, attempt={Attempt}", 
            userId, conceptId, attemptNumber);
        
        // This is triggered when the scheduled time arrives
        // The actual review happens when user opens the app and answers
        await Task.CompletedTask;
    }
}

// Supporting types
public enum KnowledgeState
{
    NotStarted,
    Introduced,
    Practicing,
    Tentative,
    Mastered,
    NeedsReview
}

public enum ReviewStatus
{
    Pending,
    Due,
    InProgress,
    Completed,
    Cancelled
}

public sealed class SpacedRepetitionJobDto
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = "";
    public string ConceptId { get; set; } = "";
    public RepetitionInterval Interval { get; set; }
    public DateTime ScheduledAt { get; set; }
    public int AttemptNumber { get; set; }
    public ReviewStatus Status { get; set; } = ReviewStatus.Pending;
    public DateTime? ProcessedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}