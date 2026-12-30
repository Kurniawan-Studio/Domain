namespace Domain.Shared.DTOs.Realtime;

public sealed record PresenceDto(
    string UserId,
    string UserName,
    string? AvatarUrl,
    PresenceStatus Status,
    string? CurrentConceptId,
    string? CurrentTrackId,
    DateTime LastSeen
);

public enum PresenceStatus
{
    Online,
    Away,
    Busy,
    Offline
}

public sealed record RecallSessionDto(
    string SessionId,
    string ConceptId,
    string InitiatorId,
    string[] ParticipantIds,
    SessionState State,
    DateTime StartedAt,
    DateTime? EndedAt
);

public enum SessionState
{
    Waiting,
    InProgress,
    Completed,
    Cancelled
}

public sealed record TypingIndicatorDto(
    string UserId,
    string ConceptId,
    bool IsTyping
);

public sealed record LiveProgressDto(
    string UserId,
    string ConceptId,
    int ProgressPercent,
    string Status
);

public sealed record NotificationDto(
    string Id,
    NotificationType Type,
    string Title,
    string Message,
    Dictionary<string, object>? Data,
    DateTime CreatedAt,
    bool IsRead
);

public enum NotificationType
{
    ConceptUnlocked,
    MasteryAchieved,
    StreakMilestone,
    PeerChallenge,
    SystemAnnouncement,
    ReviewReminder
}

public sealed record CollaborativeEditDto(
    string DocumentId,
    string UserId,
    TextOperation Operation,
    int Revision
);

public sealed record TextOperation(
    int Position,
    int DeleteLength,
    string? InsertText
);

// Client -> Server
public sealed record JoinPresenceRequest(string TrackId);
public sealed record LeavePresenceRequest();
public sealed record StartRecallSessionRequest(string ConceptId, string[] InviteUserIds);
public sealed record JoinRecallSessionRequest(string SessionId);
public sealed record SubmitRecallAnswerRequest(string SessionId, string Answer);
public sealed record SendTypingIndicatorRequest(string ConceptId, bool IsTyping);
public sealed record MarkNotificationReadRequest(string NotificationId);

// Server -> Client
public sealed record PresenceUpdatedEvent(PresenceDto Presence);
public sealed record UserJoinedEvent(string UserId, string UserName);
public sealed record UserLeftEvent(string UserId);
public sealed record RecallSessionStartedEvent(RecallSessionDto Session);
public sealed record RecallSessionUpdatedEvent(RecallSessionDto Session);
public sealed record RecallAnswerSubmittedEvent(string SessionId, string UserId, bool IsCorrect);
public sealed record TypingIndicatorEvent(TypingIndicatorDto Indicator);
public sealed record LiveProgressEvent(LiveProgressDto Progress);
public sealed record NotificationReceivedEvent(NotificationDto Notification);
public sealed record CollaborativeEditEvent(CollaborativeEditDto Edit);