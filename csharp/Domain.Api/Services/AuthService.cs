using BCrypt.Net;
using Domain.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Domain.Api.Services;

public interface IAuthService
{
    Task<AuthResponseDto?> LoginAsync(string email, string password);
    Task<AuthResponseDto?> RegisterAsync(string name, string email, string password);
    Task<AuthResponseDto?> RefreshAsync(string refreshToken);
    Task<bool> RevokeRefreshTokenAsync(string refreshToken);
    Task<UserDto?> GetMeAsync(Guid userId);
}

public class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly IJwtService _jwt;

    public AuthService(AppDbContext db, IJwtService jwt)
    {
        _db = db;
        _jwt = jwt;
    }

    public async Task<AuthResponseDto?> LoginAsync(string email, string password)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user == null || !BCrypt.Verify(password, user.PasswordHash))
            return null;

        user.LastLoginAt = DateTime.UtcNow;

        // Clean up old refresh tokens (keep last 5)
        var oldTokens = _db.RefreshTokens
            .Where(rt => rt.UserId == user.Id && rt.IsActive)
            .OrderByDescending(rt => rt.CreatedAt)
            .Skip(5)
            .ToList();
        foreach (var t in oldTokens)
        {
            t.RevokedAt = DateTime.UtcNow;
        }

        var accessToken = _jwt.GenerateAccessToken(user);
        var refreshToken = _jwt.GenerateRefreshToken();

        var refreshEntity = new RefreshToken
        {
            UserId = user.Id,
            Token = refreshToken,
            ExpiresAt = DateTime.UtcNow.AddDays(30)
        };
        _db.RefreshTokens.Add(refreshEntity);

        await _db.SaveChangesAsync();

        return new AuthResponseDto(
            new UserDto(user.Id, user.Name, user.Email, user.Level, user.Topics),
            accessToken,
            refreshToken
        );
    }

    public async Task<AuthResponseDto?> RegisterAsync(string name, string email, string password)
    {
        if (await _db.Users.AnyAsync(u => u.Email == email))
            return null;

        var user = new User
        {
            Name = name.Trim(),
            Email = email.Trim().ToLowerInvariant(),
            PasswordHash = BCrypt.HashPassword(password),
            Level = "beginner"
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        var accessToken = _jwt.GenerateAccessToken(user);
        var refreshToken = _jwt.GenerateRefreshToken();

        var refreshEntity = new RefreshToken
        {
            UserId = user.Id,
            Token = refreshToken,
            ExpiresAt = DateTime.UtcNow.AddDays(30)
        };
        _db.RefreshTokens.Add(refreshEntity);

        await _db.SaveChangesAsync();

        return new AuthResponseDto(
            new UserDto(user.Id, user.Name, user.Email, user.Level, user.Topics),
            accessToken,
            refreshToken
        );
    }

    public async Task<AuthResponseDto?> RefreshAsync(string refreshToken)
    {
        var stored = await _db.RefreshTokens
            .Include(rt => rt.User)
            .FirstOrDefaultAsync(rt => rt.Token == refreshToken);

        if (stored == null || !stored.IsActive)
            return null;

        // Rotate refresh token
        stored.RevokedAt = DateTime.UtcNow;
        stored.ReplacedByToken = _jwt.GenerateRefreshToken();

        var newRefreshEntity = new RefreshToken
        {
            UserId = stored.UserId,
            Token = stored.ReplacedByToken,
            ExpiresAt = DateTime.UtcNow.AddDays(30)
        };
        _db.RefreshTokens.Add(newRefreshEntity);

        var accessToken = _jwt.GenerateAccessToken(stored.User);

        await _db.SaveChangesAsync();

        return new AuthResponseDto(
            new UserDto(stored.User.Id, stored.User.Name, stored.User.Email, stored.User.Level, stored.User.Topics),
            accessToken,
            stored.ReplacedByToken
        );
    }

    public async Task<bool> RevokeRefreshTokenAsync(string refreshToken)
    {
        var stored = await _db.RefreshTokens.FirstOrDefaultAsync(rt => rt.Token == refreshToken);
        if (stored == null || !stored.IsActive) return false;

        stored.RevokedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return true;
    }

    public async Task<UserDto?> GetMeAsync(Guid userId)
    {
        var user = await _db.Users.FindAsync(userId);
        return user == null ? null : new UserDto(user.Id, user.Name, user.Email, user.Level, user.Topics);
    }
}