using Domain.Shared.DTOs.Jobs;

namespace Domain.Shared.Services.Jobs;

public interface ISpacedRepetitionScheduler
{
    Task ScheduleReviewAsync(string userId, string conceptId, KnowledgeState currentState, CancellationToken ct = default);
    Task CancelReviewAsync(string userId, string conceptId, CancellationToken ct = default);
    Task<IReadOnlyList<SpacedRepetitionJobDto>> GetPendingReviewsAsync(string userId, CancellationToken ct = default);
    Task ProcessDueReviewsAsync(CancellationToken ct = default);
}

public interface IAnalyticsRollupService
{
    Task<JobResultDto> RunHourlyRollupAsync(CancellationToken ct = default);
    Task<JobResultDto> RunDailyRollupAsync(CancellationToken ct = default);
    Task<JobResultDto> RunWeeklyRollupAsync(CancellationToken ct = default);
    Task<JobResultDto> RunMonthlyRollupAsync(CancellationToken ct = default);
}

public interface IEmailDigestService
{
    Task<JobResultDto> SendDailyProgressAsync(CancellationToken ct = default);
    Task<JobResultDto> SendWeeklySummaryAsync(CancellationToken ct = default);
    Task<JobResultDto> SendMonthlyReportAsync(CancellationToken ct = default);
    Task<JobResultDto> SendStreakReminderAsync(string userId, CancellationToken ct = default);
    Task<JobResultDto> SendReviewReminderAsync(string userId, CancellationToken ct = default);
}

public interface IExportReportService
{
    Task<JobResultDto> GenerateReportAsync(ExportReportJobDto request, CancellationToken ct = default);
    Task<byte[]> GenerateCSVAsync(ExportReportJobDto request, CancellationToken ct = default);
    Task<byte[]> GeneratePDFAsync(ExportReportJobDto request, CancellationToken ct = default);
    Task<byte[]> GenerateXLSXAsync(ExportReportJobDto request, CancellationToken ct = default);
}

public interface IWebhookRetryService
{
    Task<JobResultDto> RetryFailedWebhooksAsync(CancellationToken ct = default);
    Task ScheduleRetryAsync(string webhookEventId, int retryNumber, CancellationToken ct = default);
}

public interface ISearchIndexSyncService
{
    Task<JobResultDto> SyncConceptAsync(SearchIndexSyncJobDto request, CancellationToken ct = default);
    Task<JobResultDto> FullReindexAsync(CancellationToken ct = default);
    Task<JobResultDto> IncrementalSyncAsync(DateTime since, CancellationToken ct = default);
}

public interface IJobScheduler
{
    Task<string> ScheduleRecurringAsync<T>(string jobId, string cronExpression, TimeZoneInfo timeZone, CancellationToken ct = default)
        where T : IJob;
    
    Task<bool> EnableJobAsync(string jobId, CancellationToken ct = default);
    Task<bool> DisableJobAsync(string jobId, CancellationToken ct = default);
    Task<bool> TriggerJobAsync(string jobId, CancellationToken ct = default);
    Task<IReadOnlyList<ScheduledJobInfoDto>> GetJobsAsync(CancellationToken ct = default);
    Task<ScheduledJobInfoDto?> GetJobAsync(string jobId, CancellationToken ct = default);
}

// Marker interface for Hangfire jobs
public interface IJob { }