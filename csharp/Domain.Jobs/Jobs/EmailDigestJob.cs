using Domain.Shared.DTOs.Jobs;
using Domain.Shared.Services.Jobs;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using MimeKit;
using MailKit.Net.Smtp;

namespace Domain.Jobs.Jobs;

[Queue("email")]
public sealed class EmailDigestJob : IEmailDigestService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<EmailDigestJob> _logger;
    private readonly EmailSettings _settings;

    public EmailDigestJob(
        IServiceProvider serviceProvider,
        ILogger<EmailDigestJob> logger,
        IOptions<EmailSettings> settings)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        _settings = settings.Value;
    }

    public async Task<JobResultDto> SendDailyProgressAsync(CancellationToken ct = default)
    {
        return await SendDigestAsync(DigestType.DailyProgress, TimeSpan.FromDays(1), ct);
    }

    public async Task<JobResultDto> SendWeeklySummaryAsync(CancellationToken ct = default)
    {
        return await SendDigestAsync(DigestType.WeeklySummary, TimeSpan.FromDays(7), ct);
    }

    public async Task<JobResultDto> SendMonthlyReportAsync(CancellationToken ct = default)
    {
        return await SendDigestAsync(DigestType.MonthlyReport, TimeSpan.FromDays(30), ct);
    }

    public async Task<JobResultDto> SendStreakReminderAsync(string userId, CancellationToken ct = default)
    {
        return await SendReminderAsync(userId, "streak", ct);
    }

    public async Task<JobResultDto> SendReviewReminderAsync(string userId, CancellationToken ct = default)
    {
        return await SendReminderAsync(userId, "review", ct);
    }

    private async Task<JobResultDto> SendDigestAsync(DigestType type, TimeSpan period, CancellationToken ct)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        var endAt = DateTime.UtcNow;
        var startAt = endAt.Subtract(period);

        try
        {
            using var scope = _serviceProvider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

            // Get users who should receive digest
            var users = await db.Users
                .Where(u => u.EmailNotificationsEnabled && u.LastLoginAt >= startAt.AddDays(-30))
                .ToListAsync(ct);

            var sent = 0;
            var failed = 0;

            foreach (var user in users)
            {
                try
                {
                    var digest = await BuildDigestAsync(db, user.Id, type, startAt, endAt, ct);
                    await SendEmailAsync(user.Email, digest.Subject, digest.HtmlBody, ct);
                    sent++;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to send {Type} digest to user {UserId}", type, user.Id);
                    failed++;
                }
            }

            stopwatch.Stop();

            return new JobResultDto(
                failed == 0,
                failed > 0 ? $"Failed to send {failed} emails" : null,
                new Dictionary<string, object> { ["sent"] = sent, ["failed"] = failed, ["type"] = type.ToString() },
                stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Failed {Type} digest batch", type);
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    private async Task<JobResultDto> SendReminderAsync(string userId, string reminderType, CancellationToken ct)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();

        try
        {
            using var scope = _serviceProvider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
            if (user == null || !user.EmailNotificationsEnabled)
            {
                return new JobResultDto(false, "User not found or notifications disabled", null, stopwatch.Elapsed);
            }

            var (subject, body) = reminderType switch
            {
                "streak" => BuildStreakReminder(user),
                "review" => await BuildReviewReminderAsync(db, user, ct),
                _ => ("Reminder", "You have a reminder from Domain.")
            };

            await SendEmailAsync(user.Email, subject, body, ct);

            return new JobResultDto(true, null, new Dictionary<string, object> { ["userId"] = userId, ["type"] = reminderType }, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Failed to send {Type} reminder to user {UserId}", reminderType, userId);
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    private async Task<DigestContent> BuildDigestAsync(JobsDbContext db, string userId, DigestType type, DateTime startAt, DateTime endAt, CancellationToken ct)
    {
        var attempts = await db.UserAttempts
            .Where(a => a.UserId == userId && a.EvaluatedAt >= startAt && a.EvaluatedAt < endAt)
            .OrderByDescending(a => a.EvaluatedAt)
            .ToListAsync(ct);

        var mastered = await db.UserConceptProgress
            .Where(p => p.UserId == userId && p.State == KnowledgeState.Mastered && p.LastEvaluatedAt >= startAt)
            .CountAsync(ct);

        var streak = await CalculateStreakAsync(db, userId, ct);

        var subject = type switch
        {
            DigestType.DailyProgress => $"📊 Your Daily Progress - {DateTime.UtcNow:MMM dd}",
            DigestType.WeeklySummary => $"📈 Weekly Summary - Week of {startAt:MMM dd}",
            DigestType.MonthlyReport => $"📅 Monthly Report - {startAt:MMMM yyyy}",
            _ => "Domain Learning Digest"
        };

        var html = $"""
            <html>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #178a4e, #106b3d); color: white; padding: 30px; border-radius: 12px 12px 0 0;">
                    <h1 style="margin: 0;">{subject}</h1>
                    <p style="margin: 10px 0 0; opacity: 0.9;">{startAt:MMM dd} - {endAt:MMM dd, yyyy}</p>
                </div>
                <div style="background: #f8faf9; padding: 30px; border-radius: 0 0 12px 12px;">
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px;">
                        <div style="background: white; padding: 20px; border-radius: 12px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                            <div style="font-size: 32px; font-weight: 700; color: #178a4e;">{attempts.Count}</div>
                            <div style="color: #666; font-size: 14px;">Attempts</div>
                        </div>
                        <div style="background: white; padding: 20px; border-radius: 12px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                            <div style="font-size: 32px; font-weight: 700; color: #178a4e;">{mastered}</div>
                            <div style="color: #666; font-size: 14px;">Mastered</div>
                        </div>
                        <div style="background: white; padding: 20px; border-radius: 12px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                            <div style="font-size: 32px; font-weight: 700; color: #178a4e;">{streak} 🔥</div>
                            <div style="color: #666; font-size: 14px;">Day Streak</div>
                        </div>
                    </div>
                    <div style="text-align: center; margin-top: 24px;">
                        <a href="https://domain.app/dashboard" style="background: #178a4e; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600;">View Dashboard</a>
                    </div>
                </div>
            </body>
            </html>
            """;

        return new DigestContent(subject, html);
    }

    private (string Subject, string Body) BuildStreakReminder(User user)
    {
        return (
            $"🔥 Don't lose your {user.CurrentStreak}-day streak!",
            $"""
            <html><body style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: #fff3cd; border: 1px solid #ffc107; border-radius: 12px; padding: 24px; text-align: center;">
                    <h2 style="color: #856404; margin-top: 0;">⏰ Streak Alert!</h2>
                    <p style="font-size: 18px; color: #333;">You're on a <strong>{user.CurrentStreak}-day streak</strong>!</p>
                    <p style="color: #666;">Complete one recall session today to keep it going.</p>
                    <a href="https://domain.app/learn" style="display: inline-block; background: #178a4e; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 16px;">Continue Learning</a>
                </div>
            </body></html>
            """
        );
    }

    private async Task<(string Subject, string Body)> BuildReviewReminderAsync(JobsDbContext db, User user, CancellationToken ct)
    {
        var dueReviews = await db.ScheduledReviews
            .Where(r => r.UserId == user.Id && r.Status == ReviewStatus.Due)
            .CountAsync(ct);

        return (
            $"📚 {dueReviews} concepts ready for review",
            $"""
            <html><body style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: #e8f7ee; border: 1px solid #178a4e; border-radius: 12px; padding: 24px;">
                    <h2 style="color: #178a4e; margin-top: 0;">Time for Review</h2>
                    <p>You have <strong>{dueReviews} concepts</strong> due for spaced repetition review.</p>
                    <p style="color: #666;">Reviewing now strengthens long-term retention.</p>
                    <a href="https://domain.app/review" style="display: inline-block; background: #178a4e; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600;">Start Review</a>
                </div>
            </body></html>
            """
        );
    }

    private async Task<int> CalculateStreakAsync(JobsDbContext db, string userId, CancellationToken ct)
    {
        var today = DateTime.UtcNow.Date;
        var streak = 0;
        
        for (int i = 0; i < 365; i++)
        {
            var checkDate = today.AddDays(-i);
            var hasActivity = await db.UserAttempts
                .AnyAsync(a => a.UserId == userId && a.EvaluatedAt.Date == checkDate, ct);
            
            if (hasActivity) streak++;
            else if (i > 0) break; // Allow today to be empty if yesterday had activity
            else continue; // Today can be empty
        }
        
        return streak;
    }

    private async Task SendEmailAsync(string to, string subject, string htmlBody, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(_settings.SmtpHost))
        {
            _logger.LogWarning("SMTP not configured, skipping email to {To}", to);
            return;
        }

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress("Domain", _settings.FromEmail));
        message.To.Add(MailboxAddress.Parse(to));
        message.Subject = subject;
        message.Body = new TextPart("html") { Text = htmlBody };

        using var client = new SmtpClient();
        await client.ConnectAsync(_settings.SmtpHost, _settings.SmtpPort, _settings.UseSsl, ct);
        await client.AuthenticateAsync(_settings.SmtpUser, _settings.SmtpPass, ct);
        await client.SendAsync(message, ct);
        await client.DisconnectAsync(true, ct);
    }

    private sealed record DigestContent(string Subject, string HtmlBody);
}

public sealed class EmailSettings
{
    public string SmtpHost { get; set; } = "";
    public int SmtpPort { get; set; } = 587;
    public string SmtpUser { get; set; } = "";
    public string SmtpPass { get; set; } = "";
    public bool UseSsl { get; set; } = true;
    public string FromEmail { get; set; } = "noreply@domain.app";
}