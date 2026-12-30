using Domain.Shared.DTOs.Realtime;
using Domain.Shared.Services.Realtime;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace Domain.Realtime.Hubs;

[Authorize]
public sealed class LearningHub : Hub<ILearningHubClient>, ILearningHubServer
{
    private readonly IPresenceTracker _presenceTracker;
    private readonly IRecallSessionManager _sessionManager;
    private readonly ILogger<LearningHub> _logger;

    public LearningHub(
        IPresenceTracker presenceTracker,
        IRecallSessionManager sessionManager,
        ILogger<LearningHub> logger)
    {
        _presenceTracker = presenceTracker;
        _sessionManager = sessionManager;
        _logger = logger;
    }

    public override async Task OnConnectedAsync()
    {
        var userId = GetUserId();
        var userName = GetUserName();
        
        _logger.LogInformation("User {UserId} connected with connection {ConnectionId}", userId, Context.ConnectionId);
        
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var userId = GetUserId();
        
        // Clean up presence
        await _presenceTracker.RemoveConnectionAsync(userId, Context.ConnectionId);
        
        // Notify others in track groups
        var presence = await _presenceTracker.GetUserPresenceAsync(userId);
        if (presence != null)
        {
            await Clients.Others.UserLeft(userId);
        }
        
        _logger.LogInformation("User {UserId} disconnected", userId);
        await base.OnDisconnectedAsync(exception);
    }

    public async Task JoinTrackPresence(string trackId)
    {
        var userId = GetUserId();
        var userName = GetUserName();
        
        // Join SignalR group for track
        await Groups.AddToGroupAsync(Context.ConnectionId, $"track:{trackId}");
        
        // Track presence
        var presence = new PresenceDto(
            UserId: userId,
            UserName: userName,
            AvatarUrl: null,
            Status: PresenceStatus.Online,
            CurrentConceptId: null,
            CurrentTrackId: trackId,
            LastSeen: DateTime.UtcNow
        );
        
        await _presenceTracker.AddConnectionAsync(userId, Context.ConnectionId, presence);
        await _presenceTracker.UpdatePresenceAsync(userId, presence);
        
        // Notify others in track
        await Clients.Group($"track:{trackId}").UserJoined(userId, userName);
        await Clients.Group($"track:{trackId}").PresenceUpdated(presence);
        
        _logger.LogDebug("User {UserId} joined track {TrackId}", userId, trackId);
    }

    public async Task LeaveTrackPresence()
    {
        var userId = GetUserId();
        var trackId = await _presenceTracker.GetUserTrackAsync(userId);
        
        if (!string.IsNullOrEmpty(trackId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"track:{trackId}");
            await Clients.Group($"track:{trackId}").UserLeft(userId);
        }
        
        await _presenceTracker.RemoveConnectionAsync(userId, Context.ConnectionId);
    }

    public async Task<RecallSessionDto> StartRecallSession(string conceptId, string[] inviteUserIds)
    {
        var initiatorId = GetUserId();
        var initiatorName = GetUserName();
        
        var session = await _sessionManager.CreateSessionAsync(
            conceptId, 
            initiatorId, 
            initiatorName, 
            inviteUserIds);
        
        // Invite participants
        foreach (var participantId in inviteUserIds)
        {
            var connections = await _presenceTracker.GetUserConnectionsAsync(participantId);
            foreach (var connId in connections)
            {
                await Clients.Client(connId).RecallSessionStarted(session);
            }
        }
        
        _logger.LogInformation("Recall session {SessionId} started by {UserId} for concept {ConceptId}", 
            session.SessionId, initiatorId, conceptId);
        
        return session;
    }

    public async Task JoinRecallSession(string sessionId)
    {
        var userId = GetUserId();
        var userName = GetUserName();
        
        var session = await _sessionManager.JoinSessionAsync(sessionId, userId, userName);
        if (session == null)
        {
            throw new HubException("Session not found or already ended");
        }
        
        // Notify all participants
        await Clients.Group($"session:{sessionId}").RecallSessionUpdated(session);
        
        _logger.LogDebug("User {UserId} joined recall session {SessionId}", userId, sessionId);
    }

    public async Task SubmitRecallAnswer(string sessionId, string answer)
    {
        var userId = GetUserId();
        
        var result = await _sessionManager.SubmitAnswerAsync(sessionId, userId, answer);
        if (result == null)
        {
            throw new HubException("Session not found or already completed");
        }
        
        // Broadcast to session participants
        await Clients.Group($"session:{sessionId}").RecallAnswerSubmitted(sessionId, userId, result.IsCorrect);
        
        _logger.LogDebug("User {UserId} submitted answer in session {SessionId}: {IsCorrect}", 
            userId, sessionId, result.IsCorrect);
    }

    public async Task SendTypingIndicator(string conceptId, bool isTyping)
    {
        var userId = GetUserId();
        var userName = GetUserName();
        
        var indicator = new TypingIndicatorDto(userId, conceptId, isTyping);
        
        // Broadcast to track group
        var trackId = await _presenceTracker.GetUserTrackAsync(userId);
        if (!string.IsNullOrEmpty(trackId))
        {
            await Clients.Group($"track:{trackId}").TypingIndicator(indicator);
        }
    }

    public async Task MarkNotificationRead(string notificationId)
    {
        var userId = GetUserId();
        // Implementation would mark notification as read in database
        _logger.LogDebug("User {UserId} marked notification {NotificationId} as read", userId, notificationId);
    }

    public async Task<IReadOnlyList<PresenceDto>> GetTrackPresence(string trackId)
    {
        return await _presenceTracker.GetTrackPresenceAsync(trackId);
    }

    public async Task<IReadOnlyList<NotificationDto>> GetNotifications(int skip = 0, int take = 20)
    {
        var userId = GetUserId();
        // Implementation would fetch from database
        return Array.Empty<NotificationDto>();
    }

    private string GetUserId() => Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value 
        ?? Context.User?.FindFirst("sub")?.Value 
        ?? throw new HubException("User ID not found in token");

    private string GetUserName() => Context.User?.FindFirst(ClaimTypes.Name)?.Value 
        ?? Context.User?.FindFirst("name")?.Value 
        ?? "Unknown";
}

// Supporting Services
public interface IPresenceTracker
{
    Task AddConnectionAsync(string userId, string connectionId, PresenceDto presence);
    Task RemoveConnectionAsync(string userId, string connectionId);
    Task UpdatePresenceAsync(string userId, PresenceDto presence);
    Task<PresenceDto?> GetUserPresenceAsync(string userId);
    Task<string?> GetUserTrackAsync(string userId);
    Task<string[]> GetUserConnectionsAsync(string userId);
    Task<IReadOnlyList<PresenceDto>> GetTrackPresenceAsync(string trackId);
}

public sealed class InMemoryPresenceTracker : IPresenceTracker
{
    private readonly ConcurrentDictionary<string, UserPresence> _userPresences = new();
    private readonly ConcurrentDictionary<string, HashSet<string>> _trackMembers = new();
    private readonly ConcurrentDictionary<string, HashSet<string>> _userConnections = new();

    public Task AddConnectionAsync(string userId, string connectionId, PresenceDto presence)
    {
        var userPresence = _userPresences.GetOrAdd(userId, _ => new UserPresence());
        userPresence.Connections.Add(connectionId);
        userPresence.Presence = presence;
        
        _userConnections.AddOrUpdate(userId, 
            _ => new HashSet<string> { connectionId }, 
            (_, set) => { set.Add(connectionId); return set; });
        
        if (!string.IsNullOrEmpty(presence.CurrentTrackId))
        {
            _trackMembers.AddOrUpdate(presence.CurrentTrackId,
                _ => new HashSet<string> { userId },
                (_, set) => { set.Add(userId); return set; });
        }
        
        return Task.CompletedTask;
    }

    public Task RemoveConnectionAsync(string userId, string connectionId)
    {
        if (_userPresences.TryGetValue(userId, out var userPresence))
        {
            userPresence.Connections.Remove(connectionId);
            if (userPresence.Connections.Count == 0)
            {
                _userPresences.TryRemove(userId, out _);
                if (!string.IsNullOrEmpty(userPresence.Presence.CurrentTrackId))
                {
                    if (_trackMembers.TryGetValue(userPresence.Presence.CurrentTrackId, out var members))
                    {
                        members.Remove(userId);
                    }
                }
            }
        }
        
        if (_userConnections.TryGetValue(userId, out var connections))
        {
            connections.Remove(connectionId);
            if (connections.Count == 0) _userConnections.TryRemove(userId, out _);
        }
        
        return Task.CompletedTask;
    }

    public Task UpdatePresenceAsync(string userId, PresenceDto presence)
    {
        if (_userPresences.TryGetValue(userId, out var userPresence))
        {
            userPresence.Presence = presence;
        }
        return Task.CompletedTask;
    }

    public Task<PresenceDto?> GetUserPresenceAsync(string userId)
    {
        return Task.FromResult(_userPresences.TryGetValue(userId, out var up) ? up.Presence : null);
    }

    public Task<string?> GetUserTrackAsync(string userId)
    {
        return Task.FromResult(_userPresences.TryGetValue(userId, out var up) ? up.Presence.CurrentTrackId : null);
    }

    public Task<string[]> GetUserConnectionsAsync(string userId)
    {
        return Task.FromResult(_userConnections.TryGetValue(userId, out var conns) ? conns.ToArray() : Array.Empty<string>());
    }

    public Task<IReadOnlyList<PresenceDto>> GetTrackPresenceAsync(string trackId)
    {
        if (_trackMembers.TryGetValue(trackId, out var members))
        {
            var presences = members
                .Select(uid => _userPresences.TryGetValue(uid, out var up) ? up.Presence : null)
                .Where(p => p != null)
                .Cast<PresenceDto>()
                .ToList();
            return Task.FromResult<IReadOnlyList<PresenceDto>>(presences);
        }
        return Task.FromResult<IReadOnlyList<PresenceDto>>(Array.Empty<PresenceDto>());
    }

    private sealed class UserPresence
    {
        public HashSet<string> Connections { get; } = new();
        public PresenceDto Presence { get; set; } = new("", "", null, PresenceStatus.Offline, null, null, DateTime.UtcNow);
    }
}

public interface IRecallSessionManager
{
    Task<RecallSessionDto> CreateSessionAsync(string conceptId, string initiatorId, string initiatorName, string[] inviteUserIds);
    Task<RecallSessionDto?> JoinSessionAsync(string sessionId, string userId, string userName);
    Task<RecallAnswerResult?> SubmitAnswerAsync(string sessionId, string userId, string answer);
}

public sealed class RecallAnswerResult
{
    public bool IsCorrect { get; set; }
    public string Feedback { get; set; } = string.Empty;
}

public sealed class InMemoryRecallSessionManager : IRecallSessionManager
{
    private readonly ConcurrentDictionary<string, RecallSession> _sessions = new();

    public Task<RecallSessionDto> CreateSessionAsync(string conceptId, string initiatorId, string initiatorName, string[] inviteUserIds)
    {
        var sessionId = Guid.NewGuid().ToString();
        var session = new RecallSession
        {
            SessionId = sessionId,
            ConceptId = conceptId,
            InitiatorId = initiatorId,
            Participants = new Dictionary<string, RecallParticipant>
            {
                [initiatorId] = new RecallParticipant { UserId = initiatorId, UserName = initiatorName, JoinedAt = DateTime.UtcNow }
            },
            InvitedUsers = inviteUserIds.ToHashSet(),
            State = SessionState.InProgress,
            StartedAt = DateTime.UtcNow
        };
        
        _sessions[sessionId] = session;
        
        return Task.FromResult(session.ToDto());
    }

    public Task<RecallSessionDto?> JoinSessionAsync(string sessionId, string userId, string userName)
    {
        if (!_sessions.TryGetValue(sessionId, out var session))
            return Task.FromResult<RecallSessionDto?>(null);
        
        if (session.State != SessionState.InProgress)
            return Task.FromResult<RecallSessionDto?>(null);
        
        session.Participants[userId] = new RecallParticipant 
        { 
            UserId = userId, 
            UserName = userName, 
            JoinedAt = DateTime.UtcNow 
        };
        
        return Task.FromResult<RecallSessionDto?>(session.ToDto());
    }

    public Task<RecallAnswerResult?> SubmitAnswerAsync(string sessionId, string userId, string answer)
    {
        if (!_sessions.TryGetValue(sessionId, out var session))
            return Task.FromResult<RecallAnswerResult?>(null);
        
        if (session.State != SessionState.InProgress)
            return Task.FromResult<RecallAnswerResult?>(null);
        
        // In real implementation, would call AI grading service
        var isCorrect = !string.IsNullOrWhiteSpace(answer) && answer.Length > 10;
        
        session.Answers[userId] = answer;
        
        // Check if all invited have answered
        if (session.InvitedUsers.All(u => session.Answers.ContainsKey(u)))
        {
            session.State = SessionState.Completed;
            session.EndedAt = DateTime.UtcNow;
        }
        
        return Task.FromResult<RecallAnswerResult?>(new RecallAnswerResult 
        { 
            IsCorrect = isCorrect,
            Feedback = isCorrect ? "Good job!" : "Keep trying!"
        });
    }

    private sealed class RecallSession
    {
        public string SessionId { get; set; } = "";
        public string ConceptId { get; set; } = "";
        public string InitiatorId { get; set; } = "";
        public Dictionary<string, RecallParticipant> Participants { get; set; } = new();
        public HashSet<string> InvitedUsers { get; set; } = new();
        public Dictionary<string, string> Answers { get; set; } = new();
        public SessionState State { get; set; }
        public DateTime StartedAt { get; set; }
        public DateTime? EndedAt { get; set; }

        public RecallSessionDto ToDto() => new(
            SessionId,
            ConceptId,
            InitiatorId,
            Participants.Keys.ToArray(),
            State,
            StartedAt,
            EndedAt
        );
    }

    private sealed class RecallParticipant
    {
        public string UserId { get; set; } = "";
        public string UserName { get; set; } = "";
        public DateTime JoinedAt { get; set; }
    }
}