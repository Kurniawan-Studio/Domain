using Domain.Shared.DTOs.Integrations;
using Domain.Shared.Services.Integrations;
using Microsoft.Extensions.Logging;
using System.Net.Http.Json;

namespace Domain.Integrations.Services;

public sealed class VercelIntegrationService : IVercelIntegrationService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IIntegrationAccountService _accountService;
    private readonly ILogger<VercelIntegrationService> _logger;

    public VercelIntegrationService(
        IHttpClientFactory httpClientFactory,
        IIntegrationAccountService accountService,
        ILogger<VercelIntegrationService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _accountService = accountService;
        _logger = logger;
    }

    public async Task<VercelProjectDto[]> GetProjectsAsync(string userId, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "vercel", ct);
        if (account == null) return Array.Empty<VercelProjectDto>();

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            var response = await client.GetFromJsonAsync<VercelProjectsResponse>("/v9/projects", ct);
            return response?.Projects.Select(p => new VercelProjectDto(
                p.Id,
                p.Name,
                p.Framework ?? "unknown",
                p.GitRepository?.Url ?? "",
                p.Aliases?.ToArray() ?? []
            )).ToArray() ?? Array.Empty<VercelProjectDto>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get Vercel projects for user {UserId}", userId);
            return Array.Empty<VercelProjectDto>();
        }
    }

    public async Task<VercelDeploymentDto[]> GetDeploymentsAsync(string userId, string projectId, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "vercel", ct);
        if (account == null) return Array.Empty<VercelDeploymentDto>();

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            var response = await client.GetFromJsonAsync<VercelDeploymentsResponse>($"/v6/projects/{projectId}/deployments?limit=20", ct);
            return response?.Deployments.Select(d => new VercelDeploymentDto(
                d.Uid,
                d.Url,
                d.State,
                d.GitCommitSha ?? "",
                d.GitCommitMessage ?? "",
                d.CreatedAt,
                d.ReadyAt
            )).ToArray() ?? Array.Empty<VercelDeploymentDto>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get Vercel deployments for project {ProjectId}", projectId);
            return Array.Empty<VercelDeploymentDto>();
        }
    }

    public async Task<VercelDeploymentDto?> GetLatestDeploymentAsync(string userId, string projectId, CancellationToken ct = default)
    {
        var deployments = await GetDeploymentsAsync(userId, projectId, ct);
        return deployments.OrderByDescending(d => d.CreatedAt).FirstOrDefault();
    }

    public async Task<bool> TriggerDeploymentAsync(string userId, string projectId, string gitRef, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "vercel", ct);
        if (account == null) return false;

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            var response = await client.PostAsJsonAsync($"/v12/projects/{projectId}/deployments", 
                new { gitSource = new { ref = gitRef, type = "github" }, target = "production" }, ct);
            
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to trigger Vercel deployment for project {ProjectId}", projectId);
            return false;
        }
    }

    private HttpClient CreateClient(string accessToken)
    {
        var client = _httpClientFactory.CreateClient("vercel");
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
        return client;
    }

    private sealed record VercelProjectsResponse(VercelProjectResponse[] Projects);
    private sealed record VercelProjectResponse(string Id, string Name, string? Framework, GitRepository? GitRepository, string[]? Aliases);
    private sealed record GitRepository(string Url);
    private sealed record VercelDeploymentsResponse(VercelDeploymentResponse[] Deployments);
    private sealed record VercelDeploymentResponse(string Uid, string Url, string State, string? GitCommitSha, string? GitCommitMessage, DateTime CreatedAt, DateTime? ReadyAt);
}