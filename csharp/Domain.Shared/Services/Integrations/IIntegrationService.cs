using Domain.Shared.DTOs.Integrations;

namespace Domain.Shared.Services.Integrations;

public interface IGitHubIntegrationService
{
    Task<GitHubInstallationDto[]> GetInstallationsAsync(string userId, CancellationToken ct = default);
    Task<GitHubRepoDto[]> GetRepositoriesAsync(string userId, long installationId, CancellationToken ct = default);
    Task<GitHubPullRequestDto[]> GetPullRequestsAsync(string userId, long installationId, string repoName, CancellationToken ct = default);
    Task<SyncResultDto> SyncUserDataAsync(string userId, CancellationToken ct = default);
    Task<string> GetInstallationTokenAsync(long installationId, CancellationToken ct = default);
    Task<bool> ValidateWebhookSignatureAsync(string payload, string signature, CancellationToken ct = default);
    Task ProcessWebhookAsync(GitHubWebhookPayload payload, CancellationToken ct = default);
}

public interface IVercelIntegrationService
{
    Task<VercelProjectDto[]> GetProjectsAsync(string userId, CancellationToken ct = default);
    Task<VercelDeploymentDto[]> GetDeploymentsAsync(string userId, string projectId, CancellationToken ct = default);
    Task<VercelDeploymentDto?> GetLatestDeploymentAsync(string userId, string projectId, CancellationToken ct = default);
    Task<bool> TriggerDeploymentAsync(string userId, string projectId, string gitRef, CancellationToken ct = default);
}

public interface ISlackIntegrationService
{
    Task<bool> SendMessageAsync(string userId, SlackMessageDto message, CancellationToken ct = default);
    Task<bool> SendDirectMessageAsync(string userId, string slackUserId, SlackMessageDto message, CancellationToken ct = default);
    Task<string[]> GetChannelsAsync(string userId, CancellationToken ct = default);
    Task<string[]> GetUsersAsync(string userId, CancellationToken ct = default);
}

public interface IIntegrationAccountService
{
    Task<IntegrationAccountDto?> GetAccountAsync(string userId, string provider, CancellationToken ct = default);
    Task<IntegrationAccountDto[]> GetAccountsAsync(string userId, CancellationToken ct = default);
    Task<ConnectIntegrationResponse> ConnectAsync(string userId, ConnectIntegrationRequest request, CancellationToken ct = default);
    Task<bool> DisconnectAsync(string userId, string provider, CancellationToken ct = default);
    Task<bool> RefreshTokenAsync(string userId, string provider, CancellationToken ct = default);
    Task<bool> UpdateScopesAsync(string userId, string provider, string[] scopes, CancellationToken ct = default);
}

public interface IWebhookProcessingService
{
    Task<WebhookEventDto> EnqueueAsync(string source, string eventType, string payload, Dictionary<string, string> headers, CancellationToken ct = default);
    Task<WebhookEventDto?> GetEventAsync(string eventId, CancellationToken ct = default);
    Task<IReadOnlyList<WebhookEventDto>> GetEventsAsync(string? source = null, ProcessingStatus? status = null, int skip = 0, int take = 50, CancellationToken ct = default);
    Task<bool> RetryEventAsync(string eventId, CancellationToken ct = default);
    Task<bool> MarkDeadLetterAsync(string eventId, string reason, CancellationToken ct = default);
}