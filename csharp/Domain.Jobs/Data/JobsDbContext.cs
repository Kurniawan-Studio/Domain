using Microsoft.EntityFrameworkCore;

namespace Domain.Jobs.Data;

public sealed class JobsDbContext : DbContext
{
    public JobsDbContext(DbContextOptions<JobsDbContext> options) : base(options) { }

    // Scheduled reviews for spaced repetition
    public DbSet<SpacedRepetitionJobDto> ScheduledReviews => Set<SpacedRepetitionJobDto>();

    // Analytics rollups
    public DbSet<AnalyticsRollup> AnalyticsRollups => Set<AnalyticsRollup>();

    // Export reports
    public DbSet<ExportReport> ExportReports => Set<ExportReport>();

    // Webhook events
    public DbSet<WebhookEvent> WebhookEvents => Set<WebhookEvent>();

    // Search sync tracking
    public DbSet<SearchSyncLog> SearchSyncLogs => Set<SearchSyncLog>();

    // Users (replica from Domain.Api for job processing)
    public DbSet<User> Users => Set<User>();

    // User attempts (replica)
    public DbSet<UserAttempt> UserAttempts => Set<UserAttempt>();

    // User concept progress (replica)
    public DbSet<UserConceptProgress> UserConceptProgress => Set<UserConceptProgress>();

    // User tracks (replica)
    public DbSet<UserTrack> UserTracks => Set<UserTrack>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<SpacedRepetitionJobDto>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.UserId, e.ConceptId, e.Status });
            entity.HasIndex(e => e.ScheduledAt);
            entity.Property(e => e.Interval).HasConversion<string>();
            entity.Property(e => e.Status).HasConversion<string>();
        });

        modelBuilder.Entity<AnalyticsRollup>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.Period, e.StartAt, e.EndAt }).IsUnique();
            entity.Property(e => e.Metrics)
                .HasConversion(
                    v => System.Text.Json.JsonSerializer.Serialize(v, (System.Text.Json.JsonSerializerOptions?)null),
                    v => System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(v, (System.Text.Json.JsonSerializerOptions?)null)!);
        });

        modelBuilder.Entity<ExportReport>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.CreatedAt);
        });

        modelBuilder.Entity<WebhookEvent>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.Source, e.EventType });
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.ReceivedAt);
            entity.Property(e => e.Headers)
                .HasConversion(
                    v => System.Text.Json.JsonSerializer.Serialize(v, (System.Text.Json.JsonSerializerOptions?)null),
                    v => System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(v, (System.Text.Json.JsonSerializerOptions?)null)!);
            entity.Property(e => e.Payload).HasColumnType("jsonb");
        });

        modelBuilder.Entity<SearchSyncLog>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.EntityId);
            entity.HasIndex(e => e.CreatedAt);
            entity.Property(e => e.Operation).HasConversion<string>();
            entity.Property(e => e.Status).HasConversion<string>();
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Email).IsUnique();
        });

        modelBuilder.Entity<UserAttempt>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.UserId, e.EvaluatedAt });
            entity.HasIndex(e => e.ConceptId);
        });

        modelBuilder.Entity<UserConceptProgress>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.UserId, e.ConceptId }).IsUnique();
            entity.HasIndex(e => e.UserId);
            entity.Property(e => e.State).HasConversion<string>();
        });

        modelBuilder.Entity<UserTrack>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UserId).IsUnique();
        });
    }
}

// Entity definitions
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

public sealed class AnalyticsRollup
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Period { get; set; } = "";
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public Dictionary<string, object> Metrics { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}

public sealed class ExportReport
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = "";
    public ReportFormat Format { get; set; }
    public ReportType Type { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string FilePath { get; set; } = "";
    public long FileSizeBytes { get; set; }
    public string Status { get; set; } = "pending";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
}

public sealed class WebhookEvent
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Source { get; set; } = "";
    public string EventType { get; set; } = "";
    public string Payload { get; set; } = "";
    public Dictionary<string, string> Headers { get; set; } = new();
    public DateTime ReceivedAt { get; set; }
    public WebhookProcessingStatus Status { get; set; } = WebhookProcessingStatus.Pending;
    public string? ErrorMessage { get; set; }
    public int RetryCount { get; set; }
    public DateTime? ProcessedAt { get; set; }
}

public sealed class SearchSyncLog
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string EntityType { get; set; } = "";
    public string EntityId { get; set; } = "";
    public SyncOperation Operation { get; set; }
    public SyncStatus Status { get; set; } = SyncStatus.Pending;
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
}

public sealed class User
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string Level { get; set; } = "beginner";
    public string[] Topics { get; set; } = [];
    public int CurrentStreak { get; set; }
    public bool EmailNotificationsEnabled { get; set; } = true;
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class UserAttempt
{
    public string Id { get; set; } = "";
    public string UserId { get; set; } = "";
    public string ConceptId { get; set; } = "";
    public string Question { get; set; } = "";
    public string Answer { get; set; } = "";
    public int Score { get; set; }
    public bool Passed { get; set; }
    public DateTime EvaluatedAt { get; set; }
}

public sealed class UserConceptProgress
{
    public string Id { get; set; } = "";
    public string UserId { get; set; } = "";
    public string ConceptId { get; set; } = "";
    public KnowledgeState State { get; set; }
    public int Attempts { get; set; }
    public int Passes { get; set; }
    public int BestScore { get; set; }
    public DateTime? LastEvaluatedAt { get; set; }
}

public sealed class UserTrack
{
    public string Id { get; set; } = "";
    public string UserId { get; set; } = "";
    public string TrackId { get; set; } = "";
    public DateTime SelectedAt { get; set; }
}

// Enums
public enum RepetitionInterval
{
    Immediate,
    FiveMinutes,
    ThirtyMinutes,
    TwoHours,
    OneDay,
    ThreeDays,
    OneWeek,
    TwoWeeks,
    OneMonth
}

public enum ReviewStatus
{
    Pending,
    Due,
    InProgress,
    Completed,
    Cancelled
}

public enum ReportFormat
{
    CSV,
    PDF,
    XLSX,
    JSON
}

public enum ReportType
{
    LearningProgress,
    ConceptMastery,
    AttemptHistory,
    TimeSpent,
    StreakAnalysis
}

public enum WebhookProcessingStatus
{
    Pending,
    Processing,
    Completed,
    Failed,
    DeadLetter
}

public enum SyncOperation
{
    Upsert,
    Delete
}

public enum SyncStatus
{
    Pending,
    Processing,
    Completed,
    Failed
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