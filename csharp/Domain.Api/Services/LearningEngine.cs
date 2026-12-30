using System.Text.RegularExpressions;
using Domain.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Domain.Api.Services;

public interface ILearningEngine
{
    Task<IReadOnlyList<ConceptDetailDto>> ListConceptsAsync(Guid userId, string? trackFilter = null);
    Task<IReadOnlyList<TrackSummaryDto>> ListTracksAsync(Guid userId);
    Task<TrackDetailDto?> GetTrackAsync(Guid userId, string trackId);
    Task<TopicDetailDto?> GetTopicAsync(Guid userId, string trackId, string topicId);
    Task<TrackSummaryDto> SelectTrackAsync(Guid userId, string trackId);
    Task<ConceptDetailDto?> GetConceptAsync(Guid userId, string conceptId);
    Task<ConceptDetailDto?> IntroduceConceptAsync(Guid userId, string conceptId);
    Task<GoalOutcomeDto> SetGoalAsync(Guid userId, string objective);
    Task<AttemptOutcomeDto> SubmitAttemptAsync(Guid userId, string conceptId, string answer);
    Task<object> GetProgressSummaryAsync(Guid userId);
}

public class LearningEngine : ILearningEngine
{
    private readonly AppDbContext _db;
    private const int PassScore = 60;
    private const int MasteryPasses = 2;
    private const int MasteryMinBest = 70;
    private const int MaxAnswerChars = 4000;
    private const int MaxGoalChars = 500;

    public LearningEngine(AppDbContext db) => _db = db;

    public async Task<IReadOnlyList<ConceptDetailDto>> ListConceptsAsync(Guid userId, string? trackFilter = null)
    {
        var userProgress = await LoadUserProgressAsync(userId);
        var activeTrack = userProgress.Track;

        var concepts = Catalog.Concepts
            .Where(c => trackFilter == null || c.Concept.Track == trackFilter)
            .Where(c => activeTrack == null || c.Concept.Track == activeTrack)
            .ToList();

        var result = new List<ConceptDetailDto>();
        foreach (var def in concepts)
        {
            result.Add(BuildDetail(userProgress, def));
        }
        return result;
    }

    public async Task<IReadOnlyList<TrackSummaryDto>> ListTracksAsync(Guid userId)
    {
        var userProgress = await LoadUserProgressAsync(userId);
        var selectedTrack = userProgress.Track;

        var result = new List<TrackSummaryDto>();
        foreach (var track in Catalog.Tracks)
        {
            var topicsCount = track.Chapters.Sum(c => c.Topics.Length);
            var masteredTopics = track.Chapters
                .SelectMany(c => c.Topics)
                .Count(t => GetTopicState(userProgress, t) == KnowledgeState.Mastered);

            var masteredConcepts = selectedTrack == track.Id
                ? Catalog.Concepts
                    .Where(c => c.Concept.Track == track.Id)
                    .Count(c => GetConceptProgress(userProgress, c.Concept.Id).State == KnowledgeState.Mastered)
                : 0;

            result.Add(new TrackSummaryDto(
                track.Id,
                track.Title,
                track.Subtitle,
                track.Chapters.Length,
                topicsCount,
                masteredTopics,
                masteredConcepts,
                selectedTrack == null || selectedTrack == track.Id,
                selectedTrack == track.Id
            ));
        }
        return result;
    }

    public async Task<TrackDetailDto?> GetTrackAsync(Guid userId, string trackId)
    {
        var track = Catalog.FindTrack(trackId);
        if (track == null) return null;

        var userProgress = await LoadUserProgressAsync(userId);
        var selectedTrack = userProgress.Track;

        var chapters = new List<ChapterSummaryDto>();
        var topics = new List<TopicSummaryDto>();

        for (int ci = 0; ci < track.Chapters.Length; ci++)
        {
            var chapter = track.Chapters[ci];
            var chapterReady = IsChapterReady(userProgress, track, ci);
            chapters.Add(new ChapterSummaryDto(chapter.Id, chapter.Number, chapter.Title, chapter.Subtitle, chapterReady));

            for (int ti = 0; ti < chapter.Topics.Length; ti++)
            {
                var topic = chapter.Topics[ti];
                var topicReady = IsTopicReady(userProgress, track, ci, ti);
                var gradedConcept = GetGradedConceptId(chapter, topic);
                topics.Add(new TopicSummaryDto(
                    topic.Id,
                    topic.Title,
                    topic.Detail,
                    chapter.Id,
                    chapter.Number,
                    topicReady,
                    gradedConcept != null,
                    GetTopicState(userProgress, topic)
                ));
            }
        }

        var masteredTopics = topics.Count(t => t.State == KnowledgeState.Mastered);
        var masteredConcepts = Catalog.Concepts
            .Where(c => c.Concept.Track == track.Id)
            .Count(c => GetConceptProgress(userProgress, c.Concept.Id).State == KnowledgeState.Mastered);

        var summary = new TrackSummaryDto(
            track.Id, track.Title, track.Subtitle,
            track.Chapters.Length, topics.Count,
            masteredTopics, masteredConcepts,
            selectedTrack == null || selectedTrack == track.Id,
            selectedTrack == track.Id
        );

        return new TrackDetailDto(summary, chapters.ToArray(), topics.ToArray());
    }

    public async Task<TopicDetailDto?> GetTopicAsync(Guid userId, string trackId, string topicId)
    {
        var found = Catalog.FindTopic(topicId);
        if (found == null || found.Value.Track.Id != trackId) return null;

        var (track, chapter, topic) = found.Value;
        var userProgress = await LoadUserProgressAsync(userId);
        var ci = Array.IndexOf(track.Chapters, chapter);
        var ti = Array.IndexOf(chapter.Topics, topic);

        if (!IsTopicReady(userProgress, track, ci, ti)) return null;

        var conceptDef = Catalog.Concepts.FirstOrDefault(c => c.Concept.Topic == topic.Id);
        ConceptDetailDto? conceptDetail = null;
        if (conceptDef != null)
        {
            conceptDetail = BuildDetail(userProgress, conceptDef);
        }

        return new TopicDetailDto(
            topic.Id, topic.Title, topic.Detail, topic.Brief,
            topic.Points.ToArray(),
            chapter.Id, chapter.Number, chapter.Title,
            GetTopicState(userProgress, topic),
            conceptDetail
        );
    }

    public async Task<TrackSummaryDto> SelectTrackAsync(Guid userId, string trackId)
    {
        var track = Catalog.FindTrack(trackId);
        if (track == null) throw new KeyNotFoundException($"Track '{trackId}' not found");

        var userTrack = await _db.UserTracks.FirstOrDefaultAsync(ut => ut.UserId == userId);
        if (userTrack == null)
        {
            userTrack = new UserTrack { UserId = userId, TrackId = trackId };
            _db.UserTracks.Add(userTrack);
        }
        else
        {
            userTrack.TrackId = trackId;
            userTrack.SelectedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();

        return new TrackSummaryDto(
            track.Id, track.Title, track.Subtitle,
            track.Chapters.Length, track.Chapters.Sum(c => c.Topics.Length),
            0, 0, true, true
        );
    }

    public async Task<ConceptDetailDto?> GetConceptAsync(Guid userId, string conceptId)
    {
        var def = Catalog.FindConcept(conceptId);
        if (def == null) return null;

        var userProgress = await LoadUserProgressAsync(userId);
        var activeTrack = userProgress.Track;
        if (activeTrack != null && def.Concept.Track != activeTrack) return null;

        return BuildDetail(userProgress, def);
    }

    public async Task<ConceptDetailDto?> IntroduceConceptAsync(Guid userId, string conceptId)
    {
        var def = Catalog.FindConcept(conceptId);
        if (def == null) return null;

        var userProgress = await LoadUserProgressAsync(userId);
        var activeTrack = userProgress.Track;
        if (activeTrack != null && def.Concept.Track != activeTrack) return null;

        var progress = GetConceptProgress(userProgress, conceptId);
        if (progress.State == KnowledgeState.NotStarted)
        {
            progress.State = KnowledgeState.Introduced;
            await SaveConceptProgressAsync(userId, progress);
        }

        return BuildDetail(userProgress, def);
    }

    public async Task<GoalOutcomeDto> SetGoalAsync(Guid userId, string objective)
    {
        var trimmed = objective.Trim();
        if (string.IsNullOrEmpty(trimmed))
            throw new ArgumentException("Objective must not be empty");
        if (trimmed.Length > MaxGoalChars)
            throw new ArgumentException($"Objective must be at most {MaxGoalChars} characters");

        var userProgress = await LoadUserProgressAsync(userId);
        var goal = await _db.UserGoals.FirstOrDefaultAsync(g => g.UserId == userId);
        if (goal == null)
        {
            goal = new UserGoal { UserId = userId, Objective = trimmed };
            _db.UserGoals.Add(goal);
        }
        else
        {
            goal.Objective = trimmed;
            goal.UpdatedAt = DateTime.UtcNow;
        }

        userProgress.Goal = trimmed;
        await _db.SaveChangesAsync();

        var next = GetNextConcept(userProgress);
        return new GoalOutcomeDto(trimmed, next);
    }

    public async Task<AttemptOutcomeDto> SubmitAttemptAsync(Guid userId, string conceptId, string answer)
    {
        var def = Catalog.FindConcept(conceptId);
        if (def == null) throw new KeyNotFoundException($"Concept '{conceptId}' not found");

        var trimmed = answer.Trim();
        if (string.IsNullOrEmpty(trimmed))
            throw new ArgumentException("Answer must not be empty");
        if (trimmed.Length > MaxAnswerChars)
            throw new ArgumentException($"Answer must be at most {MaxAnswerChars} characters");

        var (score, passed) = Grade(def, trimmed);
        var now = DateTime.UtcNow;

        var userProgress = await LoadUserProgressAsync(userId);
        var activeTrack = userProgress.Track;
        if (activeTrack != null && def.Concept.Track != activeTrack)
            throw new KeyNotFoundException($"Concept '{conceptId}' not found in track '{activeTrack}'");

        var progress = GetConceptProgress(userProgress, conceptId);
        progress.Attempts++;
        progress.BestScore = Math.Max(progress.BestScore, score);
        progress.LastEvaluatedAt = now;
        if (passed) progress.Passes++;
        progress.State = NextState(progress.State, progress.Passes, progress.BestScore, passed);

        await SaveConceptProgressAsync(userId, progress);

        var attempt = new UserAttempt
        {
            UserId = userId,
            ConceptId = conceptId,
            Question = def.Question,
            Answer = trimmed,
            Score = score,
            Passed = passed,
            EvaluatedAt = now
        };
        _db.UserAttempts.Add(attempt);

        await _db.SaveChangesAsync();

        var nextConcept = GetNextConcept(userProgress);

        return new AttemptOutcomeDto(
            new AttemptRecordDto(conceptId, score, passed),
            progress.State,
            progress.Passes,
            progress.BestScore,
            nextConcept
        );
    }

    public async Task<object> GetProgressSummaryAsync(Guid userId)
    {
        var userProgress = await LoadUserProgressAsync(userId);
        var activeTrack = userProgress.Track;

        var scoped = Catalog.Concepts
            .Where(c => activeTrack == null || c.Concept.Track == activeTrack)
            .ToList();

        var mastered = scoped.Count(c => GetConceptProgress(userProgress, c.Concept.Id).State == KnowledgeState.Mastered);
        var attempts = await _db.UserAttempts.CountAsync(a => a.UserId == userId);
        var next = GetNextConcept(userProgress);

        return new
        {
            user_id = userId.ToString(),
            goal = userProgress.Goal,
            track = activeTrack,
            total_concepts = scoped.Count,
            mastered,
            attempts,
            next
        };
    }

    // Private helpers
    private async Task<UserProgress> LoadUserProgressAsync(Guid userId)
    {
        var progressRecords = await _db.UserConceptProgress
            .Where(p => p.UserId == userId)
            .ToDictionaryAsync(p => p.ConceptId);

        var goal = await _db.UserGoals
            .Where(g => g.UserId == userId)
            .Select(g => g.Objective)
            .FirstOrDefaultAsync();

        var track = await _db.UserTracks
            .Where(t => t.UserId == userId)
            .Select(t => t.TrackId)
            .FirstOrDefaultAsync();

        return new UserProgress
        {
            Goal = goal,
            Track = track,
            Concepts = progressRecords.ToDictionary(
                kvp => kvp.Key,
                kvp => new ConceptProgress
                {
                    State = kvp.Value.State,
                    Attempts = kvp.Value.Attempts,
                    Passes = kvp.Value.Passes,
                    BestScore = kvp.Value.BestScore,
                    LastEvaluatedAt = kvp.Value.LastEvaluatedAt ?? DateTime.MinValue
                }),
            Attempts = new List<AttemptRecord>()
        };
    }

    private ConceptProgress GetConceptProgress(UserProgress user, string conceptId)
    {
        return user.Concepts.GetValueOrDefault(conceptId) ?? new ConceptProgress();
    }

    private async Task SaveConceptProgressAsync(Guid userId, ConceptProgress progress)
    {
        var entity = await _db.UserConceptProgress
            .FirstOrDefaultAsync(p => p.UserId == userId && p.ConceptId == progress.ConceptId);

        if (entity == null)
        {
            entity = new UserConceptProgress
            {
                UserId = userId,
                ConceptId = progress.ConceptId,
                State = progress.State,
                Attempts = progress.Attempts,
                Passes = progress.Passes,
                BestScore = progress.BestScore,
                LastEvaluatedAt = progress.LastEvaluatedAt == DateTime.MinValue ? null : progress.LastEvaluatedAt
            };
            _db.UserConceptProgress.Add(entity);
        }
        else
        {
            entity.State = progress.State;
            entity.Attempts = progress.Attempts;
            entity.Passes = progress.Passes;
            entity.BestScore = progress.BestScore;
            entity.LastEvaluatedAt = progress.LastEvaluatedAt == DateTime.MinValue ? null : progress.LastEvaluatedAt;
            entity.UpdatedAt = DateTime.UtcNow;
        }
    }

    private KnowledgeState GetTopicState(UserProgress user, TopicDef topic)
    {
        var conceptDef = Catalog.Concepts.FirstOrDefault(c => c.Concept.Topic == topic.Id);
        return conceptDef != null ? GetConceptProgress(user, conceptDef.Concept.Id).State : KnowledgeState.NotStarted;
    }

    private string? GetGradedConceptId(ChapterDef chapter, TopicDef topic)
    {
        return Catalog.Concepts
            .FirstOrDefault(c => c.Concept.Topic == topic.Id && chapter.Topics.Any(t => t.Id == topic.Id))
            ?.Concept.Id;
    }

    private bool IsChapterReady(UserProgress user, TrackDef track, int chapterIdx)
    {
        if (chapterIdx == 0) return true;

        return track.Chapters[..chapterIdx]
            .Where(c => c.Topics.Any(t => GetGradedConceptId(c, t) != null))
            .All(prev =>
            {
                var lastTopic = prev.Topics
                    .Reverse()
                    .FirstOrDefault(t => GetGradedConceptId(prev, t) != null);
                var conceptId = GetGradedConceptId(prev, lastTopic);
                var state = GetConceptProgress(user, conceptId!).State;
                return state == KnowledgeState.Tentative || state == KnowledgeState.Mastered;
            });
    }

    private bool IsTopicReady(UserProgress user, TrackDef track, int chapterIdx, int topicIdx)
    {
        if (!IsChapterReady(user, track, chapterIdx)) return false;

        var chapter = track.Chapters[chapterIdx];
        var topic = chapter.Topics[topicIdx];
        var gradedConceptId = GetGradedConceptId(chapter, topic);

        if (gradedConceptId != null)
        {
            var def = Catalog.FindConcept(gradedConceptId);
            if (def == null) return false;
            var progress = GetConceptProgress(user, gradedConceptId);
            return progress.State != KnowledgeState.NotStarted || IsReady(user, def);
        }

        return chapter.Topics[..topicIdx]
            .Where(t => GetGradedConceptId(chapter, t) != null)
            .All(t =>
            {
                var cid = GetGradedConceptId(chapter, t)!;
                var def = Catalog.FindConcept(cid);
                return def != null && (IsReady(user, def) || GetConceptProgress(user, cid).State != KnowledgeState.NotStarted);
            });
    }

    private bool IsReady(UserProgress user, ConceptDef def)
    {
        return def.Concept.Prerequisites.All(pre =>
        {
            var state = GetConceptProgress(user, pre).State;
            return state == KnowledgeState.Tentative || state == KnowledgeState.Mastered;
        });
    }

    private ConceptDetailDto BuildDetail(UserProgress user, ConceptDef def)
    {
        var progress = GetConceptProgress(user, def.Concept.Id);
        return new ConceptDetailDto(
            def.Concept,
            def.Question,
            progress.State,
            progress.Attempts,
            progress.Passes,
            progress.BestScore,
            IsReady(user, def)
        );
    }

    private ConceptDto? GetNextConcept(UserProgress user)
    {
        var activeTrack = user.Track;
        return Catalog.Concepts
            .Where(c => activeTrack == null || c.Concept.Track == activeTrack)
            .FirstOrDefault(c =>
            {
                var state = GetConceptProgress(user, c.Concept.Id).State;
                return state != KnowledgeState.Mastered && IsReady(user, c);
            })?.Concept;
    }

    private static (int score, bool passed) Grade(ConceptDef def, string answer)
    {
        var haystack = answer.ToLowerInvariant();
        var total = def.Keywords.Length;
        if (total == 0) return (0, false);

        var matched = def.Keywords.Count(kw => haystack.Contains(kw.ToLowerInvariant()));
        var score = matched * 100 / total;
        return (score, score >= PassScore);
    }

    private static KnowledgeState NextState(KnowledgeState current, int passes, int bestScore, bool passed)
    {
        if (passed)
        {
            if (passes >= MasteryPasses && bestScore >= MasteryMinBest)
                return KnowledgeState.Mastered;
            return KnowledgeState.Tentative;
        }
        if (current == KnowledgeState.Mastered)
            return KnowledgeState.NeedsReview;
        return KnowledgeState.Practicing;
    }

    private sealed class UserProgress
    {
        public string? Goal { get; set; }
        public string? Track { get; set; }
        public Dictionary<string, ConceptProgress> Concepts { get; set; } = new();
        public List<AttemptRecord> Attempts { get; set; } = new();
    }

    private sealed class ConceptProgress
    {
        public string ConceptId { get; set; } = string.Empty;
        public KnowledgeState State { get; set; } = KnowledgeState.NotStarted;
        public int Attempts { get; set; }
        public int Passes { get; set; }
        public int BestScore { get; set; }
        public DateTime LastEvaluatedAt { get; set; }
    }

    private sealed class AttemptRecord
    {
        public string ConceptId { get; set; } = string.Empty;
        public string Question { get; set; } = string.Empty;
        public string Answer { get; set; } = string.Empty;
        public int Score { get; set; }
        public bool Passed { get; set; }
        public DateTime EvaluatedAt { get; set; }
    }
}