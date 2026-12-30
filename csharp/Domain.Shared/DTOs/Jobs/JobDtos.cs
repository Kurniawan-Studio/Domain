namespace Domain.Shared.DTOs.Jobs;

public sealed record SpacedRepetitionJobDto(
    string UserId,
    string ConceptId,
    RepetitionInterval Interval,
    DateTime ScheduledAt,
    int AttemptNumber
);

public enum RepetitionInterval
{
    Immediate,      // 0 min
    FiveMinutes,    // 5 min
    ThirtyMinutes,  // 30 min
    TwoHours,       // 2 hours
    OneDay,         // 1 day
    ThreeDays,      // 3 days
    OneWeek,        // 1 week
    TwoWeeks,       // 2 weeks
    OneMonth        // 1 month
}

public sealed record AnalyticsRollupJobDto(
    string Period,     // hourly, daily, weekly, monthly
    DateTime StartAt,
    DateTime EndAt,
    string[] Metrics   // users_active, concepts_mastered, attempts_total, etc.
);

public sealed record EmailDigestJobDto(
    string UserId,
    DigestType Type,
    DateTime PeriodStart,
    DateTime PeriodEnd
);

public enum DigestType
{
    DailyProgress,
    WeeklySummary,
    MonthlyReport,
    StreakReminder,
    ReviewReminder
}

public sealed record ExportReportJobDto(
    string UserId,
    ReportFormat Format, // csv, pdf, xlsx
    ReportType Type,
    DateTime StartDate,
    DateTime EndDate,
    string[]? Filters
);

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

public sealed record WebhookRetryJobDto(
    string WebhookEventId,
    int RetryNumber
);

public sealed record SearchIndexSyncJobDto(
    string EntityType,   // concept, topic, user_progress
    SyncOperation Operation, // upsert, delete
    string EntityId,
    Dictionary<string, object>? Data
);

public enum SyncOperation
{
    Upsert,
    Delete
}

public sealed record JobResultDto(
    bool Success,
    string? ErrorMessage,
    Dictionary<string, object>? Data,
    TimeSpan Duration
);

public sealed record ScheduledJobInfoDto(
    string JobId,
    string JobType,
    string CronExpression,
    string TimeZone,
    bool IsEnabled,
    DateTime? LastRun,
    DateTime? NextRun,
    int SuccessCount,
    int FailureCount
);