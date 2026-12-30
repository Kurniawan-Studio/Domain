using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace Domain.Api.Models;

public enum KnowledgeState
{
    NotStarted,
    Introduced,
    Practicing,
    Tentative,
    Mastered,
    NeedsReview
}

public enum TrackType
{
    Web,
    Frontend
}

[Table("users")]
public class User
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(100)]
    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(255)]
    [Column("email")]
    public string Email { get; set; } = string.Empty;

    [Required]
    [Column("password_hash")]
    public string PasswordHash { get; set; } = string.Empty;

    [MaxLength(50)]
    [Column("level")]
    public string Level { get; set; } = "beginner";

    [Column("topics")]
    public string[] Topics { get; set; } = Array.Empty<string>();

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [Column("last_login_at")]
    public DateTime? LastLoginAt { get; set; }

    public ICollection<UserConceptProgress> ConceptProgress { get; set; } = new List<UserConceptProgress>();
    public ICollection<UserAttempt> Attempts { get; set; } = new List<UserAttempt>();
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
}

[Table("refresh_tokens")]
public class RefreshToken
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [Column("user_id")]
    public Guid UserId { get; set; }

    [ForeignKey("UserId")]
    public User User { get; set; } = null!;

    [Required]
    [Column("token")]
    public string Token { get; set; } = string.Empty;

    [Column("expires_at")]
    public DateTime ExpiresAt { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Column("revoked_at")]
    public DateTime? RevokedAt { get; set; }

    [Column("replaced_by_token")]
    public string? ReplacedByToken { get; set; }

    public bool IsActive => RevokedAt == null && DateTime.UtcNow < ExpiresAt;
}

[Table("user_concept_progress")]
public class UserConceptProgress
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [Column("user_id")]
    public Guid UserId { get; set; }

    [ForeignKey("UserId")]
    public User User { get; set; } = null!;

    [Required]
    [MaxLength(100)]
    [Column("concept_id")]
    public string ConceptId { get; set; } = string.Empty;

    [Column("state")]
    public KnowledgeState State { get; set; } = KnowledgeState.NotStarted;

    [Column("attempts")]
    public int Attempts { get; set; } = 0;

    [Column("passes")]
    public int Passes { get; set; } = 0;

    [Column("best_score")]
    public int BestScore { get; set; } = 0;

    [Column("last_evaluated_at")]
    public DateTime? LastEvaluatedAt { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

[Table("user_attempts")]
public class UserAttempt
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [Column("user_id")]
    public Guid UserId { get; set; }

    [ForeignKey("UserId")]
    public User User { get; set; } = null!;

    [Required]
    [MaxLength(100)]
    [Column("concept_id")]
    public string ConceptId { get; set; } = string.Empty;

    [Required]
    [Column("question")]
    public string Question { get; set; } = string.Empty;

    [Required]
    [Column("answer")]
    public string Answer { get; set; } = string.Empty;

    [Column("score")]
    public int Score { get; set; }

    [Column("passed")]
    public bool Passed { get; set; }

    [Column("evaluated_at")]
    public DateTime EvaluatedAt { get; set; } = DateTime.UtcNow;
}

[Table("user_goals")]
public class UserGoal
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [Column("user_id")]
    public Guid UserId { get; set; }

    [ForeignKey("UserId")]
    public User User { get; set; } = null!;

    [Required]
    [MaxLength(500)]
    [Column("objective")]
    public string Objective { get; set; } = string.Empty;

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

[Table("user_tracks")]
public class UserTrack
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [Column("user_id")]
    public Guid UserId { get; set; }

    [ForeignKey("UserId")]
    public User User { get; set; } = null!;

    [Required]
    [MaxLength(50)]
    [Column("track_id")]
    public string TrackId { get; set; } = string.Empty;

    [Column("selected_at")]
    public DateTime SelectedAt { get; set; } = DateTime.UtcNow;
}

// DTOs
public record ConceptDto(
    string Id,
    string Title,
    string Objective,
    string[] Prerequisites,
    string Track,
    string? Topic
);

public record ConceptDetailDto(
    ConceptDto Concept,
    string Question,
    KnowledgeState State,
    int Attempts,
    int Passes,
    int BestScore,
    bool Ready
);

public record AttemptRequest(string Answer);

public record AttemptOutcomeDto(
    AttemptRecordDto Record,
    KnowledgeState State,
    int Passes,
    int BestScore,
    ConceptDto? Next
);

public record AttemptRecordDto(
    string ConceptId,
    int Score,
    bool Passed
);

public record TrackSummaryDto(
    string Id,
    string Title,
    string Subtitle,
    int Chapters,
    int Topics,
    int MasteredTopics,
    int MasteredConcepts,
    bool Ready,
    bool Selected
);

public record ChapterSummaryDto(
    string Id,
    int Number,
    string Title,
    string Subtitle,
    bool Ready
);

public record TopicSummaryDto(
    string Id,
    string Title,
    string Detail,
    string ChapterId,
    int ChapterNumber,
    bool Ready,
    bool Graded,
    KnowledgeState State
);

public record TrackDetailDto(
    TrackSummaryDto Track,
    ChapterSummaryDto[] Chapters,
    TopicSummaryDto[] Topics
);

public record TopicDetailDto(
    string Id,
    string Title,
    string Detail,
    string Brief,
    string[] Points,
    string ChapterId,
    int ChapterNumber,
    string ChapterTitle,
    KnowledgeState State,
    ConceptDetailDto? Concept
);

public record GoalRequest(string Objective);

public record GoalOutcomeDto(string Objective, ConceptDto? Next);

public record AuthRequest(string Email, string Password);

public record RegisterRequest(string Name, string Email, string Password);

public record AuthResponseDto(
    UserDto User,
    string AccessToken,
    string RefreshToken
);

public record UserDto(
    Guid Id,
    string Name,
    string Email,
    string Level,
    string[] Topics
);

public record RefreshRequest(string RefreshToken);

public record ErrorResponse(string Error);