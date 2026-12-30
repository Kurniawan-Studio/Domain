using Domain.Shared.DTOs.Integrations;
using Domain.Shared.Services.Integrations;
using Microsoft.Extensions.Logging;
using System.Net.Http.Json;

namespace Domain.Integrations.Services;

public sealed class SlackIntegrationService : ISlackIntegrationService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IIntegrationAccountService _accountService;
    private readonly ILogger<SlackIntegrationService> _logger;

    public SlackIntegrationService(
        IHttpClientFactory httpClientFactory,
        IIntegrationAccountService accountService,
        ILogger<SlackIntegrationService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _accountService = accountService;
        _logger = logger;
    }

    public async Task<bool> SendMessageAsync(string userId, SlackMessageDto message, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "slack", ct);
        if (account == null) return false;

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            var payload = new
            {
                channel = message.Channel,
                text = message.Text,
                blocks = message.Blocks,
                unfurl_links = message.UnfurlLinks
            };

            var response = await client.PostAsJsonAsync("chat.postMessage", payload, ct);
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send Slack message to channel {Channel}", message.Channel);
            return false;
        }
    }

    public async Task<bool> SendDirectMessageAsync(string userId, string slackUserId, SlackMessageDto message, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "slack", ct);
        if (account == null) return false;

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            // Open DM channel first
            var imResponse = await client.PostAsJsonAsync("conversations.open", new { users = slackUserId }, ct);
            if (!imResponse.IsSuccessStatusCode) return false;

            var imData = await imResponse.Content.ReadFromJsonAsync<SlackImResponse>(ct);
            if (imData?.Channel?.Id == null) return false;

            var payload = new
            {
                channel = imData.Channel.Id,
                text = message.Text,
                blocks = message.Blocks,
                unfurl_links = message.UnfurlLinks
            };

            var response = await client.PostAsJsonAsync("chat.postMessage", payload, ct);
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send Slack DM to user {SlackUserId}", slackUserId);
            return false;
        }
    }

    public async Task<string[]> GetChannelsAsync(string userId, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "slack", ct);
        if (account == null) return Array.Empty<string>();

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            var response = await client.GetFromJsonAsync<SlackChannelsResponse>("conversations.list?types=public_channel,private_channel&limit=100", ct);
            return response?.Channels?.Where(c => !c.IsArchived).Select(c => c.Name).ToArray() ?? Array.Empty<string>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get Slack channels for user {UserId}", userId);
            return Array.Empty<string>();
        }
    }

    public async Task<string[]> GetUsersAsync(string userId, CancellationToken ct = default)
    {
        var account = await _accountService.GetAccountAsync(userId, "slack", ct);
        if (account == null) return Array.Empty<string>();

        var client = CreateClient(account.AccessTokenEncrypted);
        
        try
        {
            var response = await client.GetFromJsonAsync<SlackUsersResponse>("users.list?limit=200", ct);
            return response?.Members?.Where(u => !u.IsBot && !u.Deleted && u.Id != "USLACKBOT").Select(u => u.Id).ToArray() ?? Array.Empty<string>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get Slack users for user {UserId}", userId);
            return Array.Empty<string>();
        }
    }

    private HttpClient CreateClient(string accessToken)
    {
        var client = _httpClientFactory.CreateClient("slack");
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
        return client;
    }

    private sealed record SlackImResponse(SlackChannel? Channel);
    private sealed record SlackChannel(string Id, string Name);
    private sealed record SlackChannelsResponse(SlackChannelInfo[] Channels);
    private sealed record SlackChannelInfo(string Id, string Name, bool IsArchived);
    private sealed record SlackUsersResponse(SlackUserInfo[] Members);
    private sealed record SlackUserInfo(string Id, string Name, bool IsBot, bool Deleted);
}