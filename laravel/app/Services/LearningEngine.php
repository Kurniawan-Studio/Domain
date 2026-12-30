<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserConceptProgress;
use App\Models\UserAttempt;
use App\Models\UserGoal;
use App\Models\UserTrack;
use Illuminate\Support\Collection;

class LearningEngine
{
    public function listConcepts(User $user, ?string $trackFilter = null): Collection
    {
        $userProgress = $this->loadUserProgress($user);
        $activeTrack = $userProgress['track'] ?? null;

        $concepts = collect(Catalog::concepts())
            ->filter(fn($c) => $trackFilter === null || $c['track'] === $trackFilter)
            ->filter(fn($c) => $activeTrack === null || $c['track'] === $activeTrack);

        return $concepts->map(fn($def) => $this->buildDetail($userProgress, $def));
    }

    public function listTracks(User $user): Collection
    {
        $userProgress = $this->loadUserProgress($user);
        $selectedTrack = $userProgress['track'] ?? null;

        return collect(Catalog::tracks())->map(function ($track) use ($userProgress, $selectedTrack) {
            $topicsCount = collect($track['chapters'])->sum(fn($c) => count($c['topics']));
            $masteredTopics = collect($track['chapters'])
                ->flatMap(fn($c) => $c['topics'])
                ->filter(fn($t) => $this->getTopicState($userProgress, $t) === 'mastered')
                ->count();

            $masteredConcepts = 0;
            if ($selectedTrack === $track['id']) {
                $masteredConcepts = collect(Catalog::concepts())
                    ->filter(fn($c) => $c['track'] === $track['id'])
                    ->filter(fn($c) => $this->getConceptProgress($userProgress, $c['id'])['state'] === 'mastered')
                    ->count();
            }

            return [
                'id' => $track['id'],
                'title' => $track['title'],
                'subtitle' => $track['subtitle'],
                'chapters' => count($track['chapters']),
                'topics' => $topicsCount,
                'mastered_topics' => $masteredTopics,
                'mastered_concepts' => $masteredConcepts,
                'ready' => $selectedTrack === null || $selectedTrack === $track['id'],
                'selected' => $selectedTrack === $track['id'],
            ];
        });
    }

    public function getTrack(User $user, string $trackId): ?array
    {
        $track = Catalog::findTrack($trackId);
        if (!$track) return null;

        $userProgress = $this->loadUserProgress($user);
        $selectedTrack = $userProgress['track'] ?? null;

        $chapters = [];
        $topics = [];

        foreach ($track['chapters'] as $ci => $chapter) {
            $chapterReady = $this->isChapterReady($userProgress, $track, $ci);
            $chapters[] = [
                'id' => $chapter['id'],
                'number' => $chapter['number'],
                'title' => $chapter['title'],
                'subtitle' => $chapter['subtitle'],
                'ready' => $chapterReady,
            ];

            foreach ($chapter['topics'] as $ti => $topic) {
                $topicReady = $this->isTopicReady($userProgress, $track, $ci, $ti);
                $gradedConcept = $this->getGradedConceptId($chapter, $topic);
                $topics[] = [
                    'id' => $topic['id'],
                    'title' => $topic['title'],
                    'detail' => $topic['detail'],
                    'chapter_id' => $chapter['id'],
                    'chapter_number' => $chapter['number'],
                    'ready' => $topicReady,
                    'graded' => $gradedConcept !== null,
                    'state' => $this->getTopicState($userProgress, $topic),
                ];
            }
        }

        $masteredTopics = collect($topics)->filter(fn($t) => $t['state'] === 'mastered')->count();
        $masteredConcepts = collect(Catalog::concepts())
            ->filter(fn($c) => $c['track'] === $track['id'])
            ->filter(fn($c) => $this->getConceptProgress($userProgress, $c['id'])['state'] === 'mastered')
            ->count();

        $summary = [
            'id' => $track['id'],
            'title' => $track['title'],
            'subtitle' => $track['subtitle'],
            'chapters' => count($track['chapters']),
            'topics' => count($topics),
            'mastered_topics' => $masteredTopics,
            'mastered_concepts' => $masteredConcepts,
            'ready' => $selectedTrack === null || $selectedTrack === $track['id'],
            'selected' => $selectedTrack === $track['id'],
        ];

        return [
            'track' => $summary,
            'chapters' => $chapters,
            'topics' => $topics,
        ];
    }

    public function getTopic(User $user, string $trackId, string $topicId): ?array
    {
        $found = Catalog::findTopic($topicId);
        if (!$found || $found['track']['id'] !== $trackId) return null;

        $track = $found['track'];
        $chapter = $found['chapter'];
        $topic = $found['topic'];

        $userProgress = $this->loadUserProgress($user);
        $ci = array_search($chapter, $track['chapters']);
        $ti = array_search($topic, $chapter['topics']);

        if (!$this->isTopicReady($userProgress, $track, $ci, $ti)) return null;

        $conceptDef = collect(Catalog::concepts())->firstWhere('topic', $topic['id']);
        $conceptDetail = $conceptDef ? $this->buildDetail($userProgress, $conceptDef) : null;

        return [
            'id' => $topic['id'],
            'title' => $topic['title'],
            'detail' => $topic['detail'],
            'brief' => $topic['brief'],
            'points' => $topic['points'],
            'chapter_id' => $chapter['id'],
            'chapter_number' => $chapter['number'],
            'chapter_title' => $chapter['title'],
            'state' => $this->getTopicState($userProgress, $topic),
            'concept' => $conceptDetail,
        ];
    }

    public function selectTrack(User $user, string $trackId): array
    {
        $track = Catalog::findTrack($trackId);
        if (!$track) throw new \Exception("Track '{$trackId}' not found");

        $userTrack = UserTrack::updateOrCreate(
            ['user_id' => $user->id],
            ['track_id' => $trackId, 'selected_at' => now()]
        );

        return [
            'id' => $track['id'],
            'title' => $track['title'],
            'subtitle' => $track['subtitle'],
            'chapters' => count($track['chapters']),
            'topics' => collect($track['chapters'])->sum(fn($c) => count($c['topics'])),
            'mastered_topics' => 0,
            'mastered_concepts' => 0,
            'ready' => true,
            'selected' => true,
        ];
    }

    public function getConcept(User $user, string $conceptId): ?array
    {
        $def = Catalog::findConcept($conceptId);
        if (!$def) return null;

        $userProgress = $this->loadUserProgress($user);
        $activeTrack = $userProgress['track'] ?? null;
        if ($activeTrack !== null && $def['track'] !== $activeTrack) return null;

        return $this->buildDetail($userProgress, $def);
    }

    public function introduceConcept(User $user, string $conceptId): ?array
    {
        $def = Catalog::findConcept($conceptId);
        if (!$def) return null;

        $userProgress = $this->loadUserProgress($user);
        $activeTrack = $userProgress['track'] ?? null;
        if ($activeTrack !== null && $def['track'] !== $activeTrack) return null;

        $progress = $this->getConceptProgress($userProgress, $conceptId);
        if ($progress['state'] === 'not_started') {
            UserConceptProgress::updateOrCreate(
                ['user_id' => $user->id, 'concept_id' => $conceptId],
                ['state' => 'introduced']
            );
        }

        return $this->buildDetail($userProgress, $def);
    }

    public function setGoal(User $user, string $objective): array
    {
        $trimmed = trim($objective);
        if (empty($trimmed)) throw new \Exception('Objective must not be empty');
        if (strlen($trimmed) > self::MAX_GOAL_CHARS) throw new \Exception("Objective must be at most " . self::MAX_GOAL_CHARS . " characters");

        UserGoal::updateOrCreate(
            ['user_id' => $user->id],
            ['objective' => $trimmed]
        );

        $userProgress = $this->loadUserProgress($user);
        $userProgress['goal'] = $trimmed;
        $next = $this->getNextConcept($userProgress);

        return ['objective' => $trimmed, 'next' => $next];
    }

    public function submitAttempt(User $user, string $conceptId, string $answer): array
    {
        $def = Catalog::findConcept($conceptId);
        if (!$def) throw new \Exception("Concept '{$conceptId}' not found");

        $trimmed = trim($answer);
        if (empty($trimmed)) throw new \Exception('Answer must not be empty');
        if (strlen($trimmed) > self::MAX_ANSWER_CHARS) throw new \Exception("Answer must be at most " . self::MAX_ANSWER_CHARS . " characters");

        [$score, $passed] = $this->grade($def, $trimmed);
        $now = now();

        $userProgress = $this->loadUserProgress($user);
        $activeTrack = $userProgress['track'] ?? null;
        if ($activeTrack !== null && $def['track'] !== $activeTrack) {
            throw new \Exception("Concept '{$conceptId}' not found in track '{$activeTrack}'");
        }

        $progress = $this->getConceptProgress($userProgress, $conceptId);
        $progress['attempts']++;
        $progress['best_score'] = max($progress['best_score'], $score);
        $progress['last_evaluated_at'] = $now;
        if ($passed) $progress['passes']++;
        $progress['state'] = $this->nextState($progress['state'], $progress['passes'], $progress['best_score'], $passed);

        UserConceptProgress::updateOrCreate(
            ['user_id' => $user->id, 'concept_id' => $conceptId],
            [
                'state' => $progress['state'],
                'attempts' => $progress['attempts'],
                'passes' => $progress['passes'],
                'best_score' => $progress['best_score'],
                'last_evaluated_at' => $progress['last_evaluated_at'],
            ]
        );

        UserAttempt::create([
            'user_id' => $user->id,
            'concept_id' => $conceptId,
            'question' => $def['question'],
            'answer' => $trimmed,
            'score' => $score,
            'passed' => $passed,
            'evaluated_at' => $now,
        ]);

        $userProgress['concepts'][$conceptId] = $progress;
        $nextConcept = $this->getNextConcept($userProgress);

        return [
            'record' => ['concept_id' => $conceptId, 'score' => $score, 'passed' => $passed],
            'state' => $progress['state'],
            'passes' => $progress['passes'],
            'best_score' => $progress['best_score'],
            'next' => $nextConcept,
        ];
    }

    public function getProgressSummary(User $user): array
    {
        $userProgress = $this->loadUserProgress($user);
        $activeTrack = $userProgress['track'] ?? null;

        $scoped = collect(Catalog::concepts())
            ->filter(fn($c) => $activeTrack === null || $c['track'] === $activeTrack);

        $mastered = $scoped->filter(fn($c) => $this->getConceptProgress($userProgress, $c['id'])['state'] === 'mastered')->count();
        $attempts = UserAttempt::where('user_id', $user->id)->count();
        $next = $this->getNextConcept($userProgress);

        return [
            'user_id' => (string)$user->id,
            'goal' => $userProgress['goal'] ?? null,
            'track' => $activeTrack,
            'total_concepts' => $scoped->count(),
            'mastered' => $mastered,
            'attempts' => $attempts,
            'next' => $next,
        ];
    }

    // Private helpers
    private function loadUserProgress(User $user): array
    {
        $progressRecords = UserConceptProgress::where('user_id', $user->id)
            ->get()
            ->keyBy('concept_id')
            ->map(fn($p) => [
                'state' => $p->state,
                'attempts' => $p->attempts,
                'passes' => $p->passes,
                'best_score' => $p->best_score,
                'last_evaluated_at' => $p->last_evaluated_at,
            ])
            ->toArray();

        $goal = UserGoal::where('user_id', $user->id)->value('objective');
        $track = UserTrack::where('user_id', $user->id)->value('track_id');

        return [
            'goal' => $goal,
            'track' => $track,
            'concepts' => $progressRecords,
        ];
    }

    private function getConceptProgress(array $userProgress, string $conceptId): array
    {
        return $userProgress['concepts'][$conceptId] ?? [
            'state' => 'not_started',
            'attempts' => 0,
            'passes' => 0,
            'best_score' => 0,
            'last_evaluated_at' => null,
        ];
    }

    private function getTopicState(array $userProgress, array $topic): string
    {
        $conceptDef = collect(Catalog::concepts())->firstWhere('topic', $topic['id']);
        return $conceptDef ? $this->getConceptProgress($userProgress, $conceptDef['id'])['state'] : 'not_started';
    }

    private function getGradedConceptId(array $chapter, array $topic): ?string
    {
        return collect(Catalog::concepts())
            ->firstWhere('topic', $topic['id'])['id'] ?? null;
    }

    private function isChapterReady(array $userProgress, array $track, int $chapterIdx): bool
    {
        if ($chapterIdx === 0) return true;

        return collect($track['chapters'])->take($chapterIdx)
            ->filter(fn($c) => collect($c['topics'])->contains(fn($t) => $this->getGradedConceptId($c, $t) !== null))
            ->every(fn($prev) => {
                $lastTopic = collect($prev['topics'])->reverse()->first(fn($t) => $this->getGradedConceptId($prev, $t) !== null);
                $conceptId = $this->getGradedConceptId($prev, $lastTopic);
                $state = $this->getConceptProgress($userProgress, $conceptId)['state'];
                return in_array($state, ['tentative', 'mastered']);
            });
    }

    private function isTopicReady(array $userProgress, array $track, int $chapterIdx, int $topicIdx): bool
    {
        if (!$this->isChapterReady($userProgress, $track, $chapterIdx)) return false;

        $chapter = $track['chapters'][$chapterIdx];
        $topic = $chapter['topics'][$topicIdx];
        $gradedConceptId = $this->getGradedConceptId($chapter, $topic);

        if ($gradedConceptId !== null) {
            $def = Catalog::findConcept($gradedConceptId);
            if (!$def) return false;
            $progress = $this->getConceptProgress($userProgress, $gradedConceptId);
            return $progress['state'] !== 'not_started' || $this->isReady($userProgress, $def);
        }

        return collect($chapter['topics'])->take($topicIdx)
            ->filter(fn($t) => $this->getGradedConceptId($chapter, $t) !== null)
            ->every(fn($t) => {
                $cid = $this->getGradedConceptId($chapter, $t);
                $def = Catalog::findConcept($cid);
                return $def !== null && ($this->isReady($userProgress, $def) || $this->getConceptProgress($userProgress, $cid)['state'] !== 'not_started');
            });
    }

    private function isReady(array $userProgress, array $def): bool
    {
        return collect($def['prerequisites'])->every(fn($pre) => {
            $state = $this->getConceptProgress($userProgress, $pre)['state'];
            return in_array($state, ['tentative', 'mastered']);
        });
    }

    private function buildDetail(array $userProgress, array $def): array
    {
        $progress = $this->getConceptProgress($userProgress, $def['id']);
        return [
            'concept' => [
                'id' => $def['id'],
                'title' => $def['title'],
                'objective' => $def['objective'],
                'prerequisites' => $def['prerequisites'],
                'track' => $def['track'],
                'topic' => $def['topic'],
            ],
            'question' => $def['question'],
            'state' => $progress['state'],
            'attempts' => $progress['attempts'],
            'passes' => $progress['passes'],
            'best_score' => $progress['best_score'],
            'ready' => $this->isReady($userProgress, $def),
        ];
    }

    private function getNextConcept(array $userProgress): ?array
    {
        $activeTrack = $userProgress['track'] ?? null;
        return collect(Catalog::concepts())
            ->filter(fn($c) => $activeTrack === null || $c['track'] === $activeTrack)
            ->first(fn($c) => {
                $state = $this->getConceptProgress($userProgress, $c['id'])['state'];
                return $state !== 'mastered' && $this->isReady($userProgress, $c);
            })?['id'] ? array_merge(
                collect(Catalog::concepts())->firstWhere('id', $nextId) ?? [],
                ['id' => $nextId]
            ) : null;
    }

    private function grade(array $def, string $answer): array
    {
        $haystack = strtolower($answer);
        $total = count($def['keywords']);
        if ($total === 0) return [0, false];

        $matched = count(array_filter($def['keywords'], fn($kw) => str_contains($haystack, strtolower($kw))));
        $score = (int)($matched * 100 / $total);
        return [$score, $score >= self::PASS_SCORE];
    }

    private function nextState(string $current, int $passes, int $bestScore, bool $passed): string
    {
        if ($passed) {
            if ($passes >= self::MASTERY_PASSES && $bestScore >= self::MASTERY_MIN_BEST) return 'mastered';
            return 'tentative';
        }
        if ($current === 'mastered') return 'needs_review';
        return 'practicing';
    }
}