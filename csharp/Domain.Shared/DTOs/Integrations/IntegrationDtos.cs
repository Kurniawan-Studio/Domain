namespace Domain.Shared.DTOs.Integrations;

public sealed record GitHubInstallationDto(
    long InstallationId,
    string AccountLogin,
    string AccountType, // User or Organization
    string[] RepositoryNames,
    GitHubPermissions Permissions
);

public sealed record GitHubPermissions(
    string Contents,      // read, write, admin
    string Issues,        // read, write, admin
    string PullRequests,  // read, write, admin
    string Metadata       // read
);

public sealed record GitHubRepoDto(
    long Id,
    string Name,
    string FullName,
    string? Description,
    bool Private,
    string HtmlUrl,
    string CloneUrl,
    string DefaultBranch,
    DateTime PushedAt
);

public sealed record GitHubPullRequestDto(
    long Number,
    string Title,
    string State, // open, closed, merged
    string HtmlUrl,
    string HeadBranch,
    string BaseBranch,
    long Additions,
    long Deletions,
    long ChangedFiles,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    DateTime? MergedAt,
    GitHubUserDto Author
);

public sealed record GitHubUserDto(
    long Id,
    string Login,
    string? Name,
    string AvatarUrl,
    string HtmlUrl
);

public sealed record GitHubWebhookPayload(
    string Action,
    GitHubPullRequestDto? PullRequest,
    GitHubRepoDto? Repository,
    GitHubUserDto? Sender,
    GitHubInstallationDto? Installation
);

public sealed record SyncResultDto(
    int SyncedRepos,
    int SyncedPRs,
    int NewConceptsFromPRs,
    TimeSpan Duration,
    string[] Errors
);

// Vercel
public sealed record VercelDeploymentDto(
    string Id,
    string Url,
    string State, // READY, BUILDING, ERROR
    string GitCommitSha,
    string GitCommitMessage,
    DateTime CreatedAt,
    DateTime? ReadyAt
);

public sealed record VercelProjectDto(
    string Id,
    string Name,
    string Framework,
    string GitRepoUrl,
    string[] Domains
);

// Slack
public sealed record SlackMessageDto(
    string Channel,
    string Text,
    SlackBlock[]? Blocks,
    bool UnfurlLinks = true
);

public sealed record SlackBlock(
    string Type, // section, divider, actions, context
    string? Text,
    SlackElement[]? Elements,
    SlackBlock[]? Blocks
);

public sealed record SlackElement(
    string Type, // button, select, overflow
    string? Text,
    string? Value,
    string? ActionId,
    string? Url,
    SlackOption[]? Options
);

public sealed record SlackOption(
    string Text,
    string Value
);

// Webhook Generic
public sealed record WebhookEventDto(
    string Id,
    string Source,        // github, vercel, slack, custom
    string EventType,     // pull_request, deployment, message, etc.
    string Payload,
    Dictionary<string, string> Headers,
    DateTime ReceivedAt,
    ProcessingStatus Status = ProcessingStatus.Pending,
    string? ErrorMessage,
    int RetryCount = 0
);

public enum ProcessingStatus
{
    Pending,
    Processing,
    Completed,
    Failed,
    DeadLetter
}

public sealed record IntegrationAccountDto(
    string Id,
    string Provider,      // github, vercel, slack, discord
    string AccountId,     // provider-specific account id
    string AccountName,   // display name
    string AccessTokenEncrypted,
    string? RefreshTokenEncrypted,
    DateTime? ExpiresAt,
    string[] Scopes,
    bool IsActive,
    DateTime ConnectedAt,
    DateTime? LastSyncedAt
);

public sealed record ConnectIntegrationRequest(
    string Provider,
    string Code,          // OAuth code
    string RedirectUri,
    string[]? Scopes
);

public sealed record ConnectIntegrationResponse(
    IntegrationAccountDto Account,
    string[] AvailableScopes
);