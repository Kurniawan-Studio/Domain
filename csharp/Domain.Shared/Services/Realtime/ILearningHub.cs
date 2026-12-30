using Domain.Shared.DTOs.Realtime;
using Microsoft.AspNetCore.SignalR;

namespace Domain.Shared.Services.Realtime;

public interface ILearningHubClient
{
    Task PresenceUpdated(PresenceDto presence);
    Task UserJoined(string userId, string userName);
    Task UserLeft(string userId);
    Task RecallSessionStarted(RecallSessionDto session);
    Task RecallSessionUpdated(RecallSessionDto session);
    Task RecallAnswerSubmitted(string sessionId, string userId, bool isCorrect);
    Task TypingIndicator(TypingIndicatorDto indicator);
    Task LiveProgress(LiveProgressDto progress);
    Task NotificationReceived(NotificationDto notification);
    Task CollaborativeEdit(CollaborativeEditDto edit);
}

public interface ILearningHubServer
{
    Task JoinTrackPresence(string trackId);
    Task LeaveTrackPresence();
    Task<RecallSessionDto> StartRecallSession(string conceptId, string[] inviteUserIds);
    Task JoinRecallSession(string sessionId);
    Task SubmitRecallAnswer(string sessionId, string answer);
    Task SendTypingIndicator(string conceptId, bool isTyping);
    Task MarkNotificationRead(string notificationId);
    Task<IReadOnlyList<PresenceDto>> GetTrackPresence(string trackId);
    Task<IReadOnlyList<NotificationDto>> GetNotifications(int skip = 0, int take = 20);
}

public interface ILearningHub : ILearningHubServer
{
    // SignalR Hub inherits this
}

[SignalRHub("/hubs/learning")]
public interface ILearningHubContext
{
    IHubContext<LearningHub, ILearningHubClient> Clients { get; }
    IGroupManager Groups { get; }
}