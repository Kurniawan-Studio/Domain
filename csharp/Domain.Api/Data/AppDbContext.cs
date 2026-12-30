using Microsoft.EntityFrameworkCore;
using Domain.Api.Models;

namespace Domain.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<UserConceptProgress> UserConceptProgress => Set<UserConceptProgress>();
    public DbSet<UserAttempt> UserAttempts => Set<UserAttempt>();
    public DbSet<UserGoal> UserGoals => Set<UserGoal>();
    public DbSet<UserTrack> UserTracks => Set<UserTrack>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(e => e.Email).IsUnique();
            entity.Property(e => e.Topics)
                .HasConversion(
                    v => string.Join(',', v),
                    v => v.Split(',', StringSplitOptions.RemoveEmptyEntries));
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasIndex(e => e.Token).IsUnique();
            entity.HasIndex(e => e.UserId);
            entity.HasOne(e => e.User)
                .WithMany(u => u.RefreshTokens)
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserConceptProgress>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.ConceptId }).IsUnique();
            entity.HasOne(e => e.User)
                .WithMany(u => u.ConceptProgress)
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserAttempt>(entity =>
        {
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.ConceptId);
            entity.HasOne(e => e.User)
                .WithMany(u => u.Attempts)
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserGoal>(entity =>
        {
            entity.HasIndex(e => e.UserId).IsUnique();
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserTrack>(entity =>
        {
            entity.HasIndex(e => e.UserId).IsUnique();
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var entries = ChangeTracker.Entries()
            .Where(e => e.Entity is User || e.Entity is UserConceptProgress || e.Entity is UserGoal);

        foreach (var entry in entries)
        {
            if (entry.Entity is User u)
                u.UpdatedAt = DateTime.UtcNow;
            else if (entry.Entity is UserConceptProgress p)
                p.UpdatedAt = DateTime.UtcNow;
            else if (entry.Entity is UserGoal g)
                g.UpdatedAt = DateTime.UtcNow;
        }

        return await base.SaveChangesAsync(cancellationToken);
    }
}