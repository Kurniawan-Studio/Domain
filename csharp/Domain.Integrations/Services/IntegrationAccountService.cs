using Domain.Shared.DTOs.Integrations;
using Domain.Shared.Services.Integrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Domain.Integrations.Services;

public sealed class IntegrationAccountService : IIntegrationAccountService
{
    private readonly IntegrationsDbContext _db;
    private readonly ILogger<IntegrationAccountService> _logger;
    private readonly IEncryptionService _encryption;

    public IntegrationAccountService(
        IntegrationsDbContext db,
        ILogger<IntegrationAccountService> logger,
        IEncryptionService encryption)
    {
        _db = db;
        _logger = logger;
        _encryption = encryption;
    }

    public async Task<IntegrationAccountDto?> GetAccountAsync(string userId, string provider, CancellationToken ct = default)
    {
        var account = await _db.IntegrationAccounts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.Provider == provider && a.IsActive, ct);
        
        if (account == null) return null;
        
        return DecryptAccount(account);
    }

    public async Task<IntegrationAccountDto[]> GetAccountsAsync(string userId, CancellationToken ct = default)
    {
        var accounts = await _db.IntegrationAccounts
            .Where(a => a.UserId == userId && a.IsActive)
            .ToListAsync(ct);
        
        return accounts.Select(DecryptAccount).ToArray();
    }

    public async Task<ConnectIntegrationResponse> ConnectAsync(string userId, ConnectIntegrationRequest request, CancellationToken ct = default)
    {
        // Exchange OAuth code for tokens (provider-specific)
        var (accessToken, refreshToken, expiresAt, scopes, accountId, accountName) = 
            await ExchangeCodeForTokensAsync(request.Provider, request.Code, request.RedirectUri, ct);

        // Encrypt tokens
        var encryptedAccess = _encryption.Encrypt(accessToken);
        var encryptedRefresh = _encryption.Encrypt(refreshToken);

        // Upsert account
        var account = await _db.IntegrationAccounts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.Provider == request.Provider, ct);

        if (account == null)
        {
            account = new IntegrationAccount
            {
                Id = Guid.NewGuid().ToString(),
                UserId = userId,
                Provider = request.Provider,
                ProviderAccountId = accountId,
                AccountName = accountName,
                CreatedAt = DateTime.UtcNow
            };
            _db.IntegrationAccounts.Add(account);
        }

        account.AccessTokenEncrypted = encryptedAccess;
        account.RefreshTokenEncrypted = refreshToken != null ? _encryption.Encrypt(refreshToken) : null;
        account.ExpiresAt = expiresAt;
        account.Scopes = scopes;
        account.IsActive = true;
        account.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        return new ConnectIntegrationResponse(
            DecryptAccount(account),
            scopes);
    }

    public async Task<bool> DisconnectAsync(string userId, string provider, CancellationToken ct = default)
    {
        var account = await _db.IntegrationAccounts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.Provider == provider, ct);

        if (account == null) return false;

        account.IsActive = false;
        account.AccessTokenEncrypted = null;
        account.RefreshTokenEncrypted = null;
        account.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> RefreshTokenAsync(string userId, string provider, CancellationToken ct = default)
    {
        var account = await _db.IntegrationAccounts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.Provider == provider && a.IsActive, ct);

        if (account == null || string.IsNullOrEmpty(account.RefreshTokenEncrypted)) 
            return false;

        var refreshToken = _encryption.Decrypt(account.RefreshTokenEncrypted);
        var (accessToken, newRefreshToken, expiresAt, scopes) = 
            await RefreshAccessTokenAsync(provider, refreshToken, ct);

        account.AccessTokenEncrypted = _encryption.Encrypt(accessToken);
        if (newRefreshToken != null)
            account.RefreshTokenEncrypted = _encryption.Encrypt(newRefreshToken);
        account.ExpiresAt = expiresAt;
        account.Scopes = scopes;
        account.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> UpdateScopesAsync(string userId, string provider, string[] scopes, CancellationToken ct = default)
    {
        var account = await _db.IntegrationAccounts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.Provider == provider, ct);

        if (account == null) return false;

        account.Scopes = scopes;
        account.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return true;
    }

    private IntegrationAccountDto DecryptAccount(IntegrationAccount account)
    {
        return new IntegrationAccountDto(
            account.Id,
            account.Provider,
            account.ProviderAccountId,
            account.AccountName,
            _encryption.Decrypt(account.AccessTokenEncrypted),
            account.RefreshTokenEncrypted != null ? _encryption.Decrypt(account.RefreshTokenEncrypted) : null,
            account.ExpiresAt,
            account.Scopes,
            account.IsActive,
            account.ConnectedAt,
            account.LastSyncedAt);
    }

    private async Task<(string accessToken, string? refreshToken, DateTime? expiresAt, string[] scopes, string accountId, string accountName)> 
        ExchangeCodeForTokensAsync(string provider, string code, string redirectUri, CancellationToken ct)
    {
        // Provider-specific OAuth token exchange
        return provider switch
        {
            "github" => await ExchangeGitHubCodeAsync(code, redirectUri, ct),
            "vercel" => await ExchangeVercelCodeAsync(code, redirectUri, ct),
            "slack" => await ExchangeSlackCodeAsync(code, redirectUri, ct),
            _ => throw new NotSupportedException($"Provider {provider} not supported")
        };
    }

    private async Task<(string accessToken, string? refreshToken, DateTime? expiresAt, string[] scopes, string accountId, string accountName)> 
        ExchangeGitHubCodeAsync(string code, string redirectUri, CancellationToken ct)
    {
        // Implementation would call GitHub OAuth endpoint
        // This is a placeholder - real implementation uses HttpClient
        throw new NotImplementedException("GitHub OAuth exchange not implemented");
    }

    private async Task<(string accessToken, string? refreshToken, DateTime? expiresAt, string[] scopes, string accountId, string accountName)> 
        ExchangeVercelCodeAsync(string code, string redirectUri, CancellationToken ct)
    {
        throw new NotImplementedException("Vercel OAuth exchange not implemented");
    }

    private async Task<(string accessToken, string? refreshToken, DateTime? expiresAt, string[] scopes, string accountId, string accountName)> 
        ExchangeSlackCodeAsync(string code, string redirectUri, CancellationToken ct)
    {
        throw new NotImplementedException("Slack OAuth exchange not implemented");
    }

    private async Task<(string accessToken, string? refreshToken, DateTime? expiresAt, string[] scopes)> 
        RefreshAccessTokenAsync(string provider, string refreshToken, CancellationToken ct)
    {
        // Provider-specific token refresh
        throw new NotImplementedException("Token refresh not implemented");
    }
}

// DbContext for Integrations
public sealed class IntegrationsDbContext : DbContext
{
    public IntegrationsDbContext(DbContextOptions<IntegrationsDbContext> options) : base(options) { }

    public DbSet<IntegrationAccount> IntegrationAccounts => Set<IntegrationAccount>();
    public DbSet<WebhookEvent> WebhookEvents => Set<WebhookEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<IntegrationAccount>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.UserId, e.Provider }).IsUnique();
            entity.Property(e => e.Scopes).HasConversion(
                v => string.Join(',', v),
                v => v.Split(',', StringSplitOptions.RemoveEmptyEntries));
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
        });
    }
}

public sealed class IntegrationAccount
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = "";
    public string Provider { get; set; } = "";
    public string ProviderAccountId { get; set; } = "";
    public string AccountName { get; set; } = "";
    public string AccessTokenEncrypted { get; set; } = "";
    public string? RefreshTokenEncrypted { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public string[] Scopes { get; set; } = [];
    public bool IsActive { get; set; } = true;
    public DateTime ConnectedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastSyncedAt { get; set; }
}

public interface IEncryptionService
{
    string Encrypt(string plainText);
    string Decrypt(string cipherText);
}

public sealed class AesEncryptionService : IEncryptionService
{
    private readonly byte[] _key;
    private readonly byte[] _iv;

    public AesEncryptionService(string keyBase64, string ivBase64)
    {
        _key = Convert.FromBase64String(keyBase64);
        _iv = Convert.FromBase64String(ivBase64);
    }

    public string Encrypt(string plainText)
    {
        using var aes = System.Security.Cryptography.Aes.Create();
        aes.Key = _key;
        aes.IV = _iv;
        
        using var encryptor = aes.CreateEncryptor();
        using var ms = new MemoryStream();
        using (var cs = new CryptoStream(ms, encryptor, CryptoStreamMode.Write))
        using (var sw = new StreamWriter(cs))
        {
            sw.Write(plainText);
        }
        return Convert.ToBase64String(ms.ToArray());
    }

    public string Decrypt(string cipherText)
    {
        using var aes = System.Security.Cryptography.Aes.Create();
        aes.Key = _key;
        aes.IV = _iv;
        
        using var decryptor = aes.CreateDecryptor();
        using var ms = new MemoryStream(Convert.FromBase64String(cipherText));
        using var cs = new CryptoStream(ms, decryptor, CryptoStreamMode.Read);
        using var sr = new StreamReader(cs);
        {
            return sr.ReadToEnd();
        }
    }
}