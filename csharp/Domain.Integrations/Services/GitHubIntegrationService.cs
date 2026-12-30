using Domain.Shared.DTOs.Integrations;
using Domain.Shared.Services.Integrations;
using Microsoft.Extensions.Logging;
using Octokit;

namespace Domain.Integrations.Services;

public sealed class GitHubIntegrationService : IGitHubIntegrationService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IIntegrationAccountService _accountService;
    private readonly ILogger<GitHubIntegrationService> _logger;
    private readonly GitHubSettings _settings;

    public GitHubIntegrationService(
        IHttpClientFactory httpClientFactory,
        IIntegrationAccountService accountService,
        ILogger<GitHubIntegrationService> logger,
        IOptions<GitHubSettings> settings)
    {
        _httpClientFactory = httpClientFactory;
        _accountService = accountService;
        _logger = logger;
        _settings = settings.Value;
    }

    public async Task<GitHubInstallationDto[]> GetInstallationsAsync(string userId, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "github", ct);
        if (account == null) return Array.Empty<GitHubInstallationDto>();

        var client = CreateGitHubClient(account.AccessTokenEncrypted);
        
        try
        {
            var installations = await client.GitHubApps.GetAllInstallationsForCurrentUser(ct);
            
            return installations.Select(i => new GitHubInstallationDto(
                i.Id,
                i.Account?.Login ?? "",
                i.Account?.Type ?? "User",
                i.Repositories?.Select(r => r.Name).ToArray() ?? [],
                MapPermissions(i.Permissions)
            )).ToArray();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get GitHub installations for user {UserId}", userId);
            return Array.Empty<GitHubInstallationDto>();
        }
    }

    public async Task<GitHubRepoDto[]> GetRepositoriesAsync(string userId, long installationId, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "github", ct);
        if (account == null) return Array.Empty<GitHubRepoDto>();

        var client = CreateGitHubClient(account.AccessTokenEncrypted);
        
        try
        {
            var repos = await client.GitHubApps.GetAllRepositoriesAccessibleToInstallation(installationId, new ApiOptions { PageSize = 100 }, ct);
            
            return repos.Repositories.Select(r => new GitHubRepoDto(
                r.Id,
                r.Name,
                r.FullName,
                r.Description,
                r.Private,
                r.HtmlUrl,
                r.CloneUrl,
                r.DefaultBranch,
                r.PushedAt ?? DateTime.MinValue
            )).ToArray();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get repositories for installation {InstallationId}", installationId);
            return Array.Empty<GitHubRepoDto>();
        }
    }

    public async Task<GitHubPullRequestDto[]> GetPullRequestsAsync(string userId, long installationId, string repoName, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "github", ct);
        if (account == null) return Array.Empty<GitHubPullRequestDto>();

        var client = CreateGitHubClient(account.AccessTokenEncrypted);
        
        try
        {
            var owner = repoName.Split('/')[0];
            var name = repoName.Split('/')[1];
            
            var prs = await client.PullRequest.GetAllForRepository(owner, name, new PullRequestRequest { State = ItemStateFilter.All }, ct);
            
            return prs.Select(pr => new GitHubPullRequestDto(
                pr.Number,
                pr.Title,
                pr.State.StringValue,
                pr.HtmlUrl,
                pr.Head.Ref,
                pr.Base.Ref,
                pr.Additions,
                pr.Deletions,
                pr.ChangedFiles,
                pr.CreatedAt,
                pr.UpdatedAt,
                pr.MergedAt,
                new GitHubUserDto(pr.User.Id, pr.User.Login, pr.User.Name, pr.User.AvatarUrl, pr.User.HtmlUrl)
            )).ToArray();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get PRs for repo {RepoName}", repoName);
            return Array.Empty<GitHubPullRequestDto>();
        }
    }

    public async Task<SyncResultDto> SyncUserDataAsync(string userId, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        var errors = new List<string>();

        try
        {
            var installations = await GetInstallationsAsync(userId, ct);
            var totalRepos = 0;
            var totalPRs = 0;
            var newConcepts = 0;

            foreach (var installation in installations)
            {
                var repos = await GetRepositoriesAsync(userId, installation.Id, ct);
                totalRepos += repos.Length;

                foreach (var repo in repos)
                {
                    try
                    {
                        var prs = await GetPullRequestsAsync(userId, installation.Id, repo.FullName, ct);
                        totalPRs += prs.Length;

                        // Extract learning concepts from PRs (simplified)
                        var concepts = ExtractConceptsFromPRs(prs);
                        newConcepts += concepts.Length;
                    }
                    catch (Exception ex)
                    {
                        errors.Add($"Failed to sync repo {repo.FullName}: {ex.Message}");
                    }
                }
            }

            stopwatch.Stop();

            return new SyncResultDto(
                totalRepos,
                totalPRs,
                newConcepts,
                stopwatch.Elapsed,
                errors.ToArray());
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            return new SyncResultDto(0, 0, 0, stopwatch.Elapsed, new[] { ex.Message });
        }
    }

    public async Task<string> GetInstallationTokenAsync(long installationId, CancellationToken ct = default)
    {
        var client = new GitHubClient(new ProductHeaderValue("Domain"))
        {
            Credentials = new Credentials(_settings.AppId, _settings.PrivateKey, AuthenticationType.Bearer)
        };

        try
        {
            var token = await client.GitHubApps.CreateInstallationToken(installationId, ct);
            return token.Token;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get installation token for {InstallationId}", installationId);
            return string.Empty;
        }
    }

    public async Task<bool> ValidateWebhookSignatureAsync(string payload, string signature, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(_settings.WebhookSecret)) return false;
        
        var expectedSignature = ComputeHmacSha256(payload, _settings.WebhookSecret);
        return CryptographicOperations.FixedTimeEquals(
            System.Text.Encoding.UTF8.GetBytes(expectedSignature),
            System.Text.Encoding.UTF8.GetBytes(signature.Replace("sha256=", "")));
    }

    public async Task ProcessWebhookAsync(GitHubWebhookPayload payload, CancellationToken ct = default)
    {
        _logger.LogInformation("Processing GitHub webhook: {Action} on {Repo}", 
            payload.Action, payload.Repository?.FullName);

        switch (payload.Action)
        {
            case "opened":
            case "synchronize":
            case "reopened":
                if (payload.PullRequest != null)
                {
                    await ProcessPullRequestAsync(payload.PullRequest, ct);
                }
                break;
            case "closed":
                if (payload.PullRequest?.Merged == true)
                {
                    await ProcessMergedPRAsync(payload.PullRequest, ct);
                }
                break;
        }
    }

    private GitHubClient CreateGitHubClient(string accessToken)
    {
        return new GitHubClient(new ProductHeaderValue("Domain"))
        {
            Credentials = new Credentials(accessToken)
        };
    }

    private GitHubPermissions MapPermissions(RepositoryPermissions? perms)
    {
        if (perms == null) return new GitHubPermissions("none", "none", "none", "read");
        
        return new GitHubPermissions(
            perms.Admin ? "admin" : perms.Write ? "write" : perms.Read ? "read" : "none",
            perms.Admin ? "admin" : perms.Write ? "write" : perms.Read ? "read" : "none",
            perms.Admin ? "admin" : perms.Write ? "write" : perms.Read ? "read" : "none",
            "read"
        );
    }

    private string[] ExtractConceptsFromPRs(GitHubPullRequestDto[] prs)
    {
        var concepts = new HashSet<string>();
        
        foreach (var pr in prs)
        {
            // Simple keyword extraction from PR title/body
            var text = (pr.Title + " " + (pr.Body ?? "")).ToLowerInvariant();
            
            var keywords = new[] 
            { 
                "react", "typescript", "api", "database", "docker", "kubernetes", 
                "testing", "security", "performance", "accessibility", "css", "javascript" 
            };
            
            foreach (var kw in keywords)
            {
                if (text.Contains(kw)) concepts.Add(kw);
            }
        }
        
        return concepts.ToArray();
    }

    private async Task ProcessPullRequestAsync(GitHubPullRequestDto pr, CancellationToken ct)
    {
        // Could trigger AI analysis, update learning progress, etc.
        _logger.LogDebug("Processing PR #{Number}: {Title}", pr.Number, pr.Title);
        await Task.CompletedTask;
    }

    private async Task ProcessMergedPRAsync(GitHubPullRequestDto pr, CancellationToken ct)
    {
        // Could award XP, unlock concepts, etc.
        _logger.LogInformation("PR #{Number} merged: {Title}", pr.Number, pr.Title);
        await Task.CompletedTask;
    }

    private string ComputeHmacSha256(string payload, string secret)
    {
        using var hmac = new System.Security.Cryptography.HMACSHA256(System.Text.Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(System.Text.Encoding.UTF8.GetBytes(payload));
        return "sha256=" + BitConverter.ToString(hash).Replace("-", "").ToLowerInvariant();
    }
}

public sealed class GitHubSettings
{
    public long AppId { get; set; }
    public string PrivateKey { get; set; } = "";
    public string WebhookSecret { get; set; } = "";
    public string ClientId { get; set; } = "";
    public string ClientSecret { get; set; } = "";
}