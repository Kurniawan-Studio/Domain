import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSESSMENT_DURATION_MS,
  ASSESSMENT_QUESTIONS,
  ASSESSMENT_TOTAL,
  LEVEL_RANK,
  assessmentIsComplete,
  assessmentWindow,
  gradeAssessment,
  levelAtRank,
  levelForScore,
  normalizeAssessmentAnswers,
  questionsForClient,
  targetPassScore,
} from '../backend-ts/level-assessment';
import { ALLOWED_LEVELS } from '../backend-ts/validation';

function correctAnswers(): Record<string, number> {
  const answers: Record<string, number> = {};
  for (const question of ASSESSMENT_QUESTIONS) answers[question.id] = question.answer;
  return answers;
}

test('assessment bank is 10 minutes and answer keys never leave the server', () => {
  assert.equal(ASSESSMENT_DURATION_MS, 10 * 60 * 1000);
  assert.ok(ASSESSMENT_TOTAL >= 10);
  const client = questionsForClient();
  assert.equal(client.length, ASSESSMENT_TOTAL);
  for (const question of client) {
    assert.equal('answer' in question, false);
    assert.ok(question.options.length >= 2);
    assert.ok(question.prompt.length > 5);
  }
  const start = Date.UTC(2027, 0, 1, 0, 0, 0);
  const window = assessmentWindow(start);
  assert.equal(new Date(window.ends_at).getTime() - new Date(window.started_at).getTime(), ASSESSMENT_DURATION_MS);
});

test('answers are normalized strictly and incomplete answers are detected', () => {
  const answers = normalizeAssessmentAnswers({
    q01: 1,
    q02: '1',
    q03: 99,
    q04: -1,
    q05: 1.5,
    evil: 2,
    q06: 1,
  });
  assert.deepEqual(answers, { q01: 1, q06: 1 });
  assert.equal(assessmentIsComplete(answers), false);
  assert.equal(assessmentIsComplete(normalizeAssessmentAnswers(correctAnswers())), true);
  assert.deepEqual(normalizeAssessmentAnswers(null), {});
  assert.deepEqual(normalizeAssessmentAnswers([1, 2, 3]), {});
});

test('grading is based on the server answer key and target thresholds', () => {
  const perfect = gradeAssessment(correctAnswers(), 'advanced');
  assert.equal(perfect.score, 100);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.assigned_level, 'advanced');
  assert.equal(perfect.correct, ASSESSMENT_TOTAL);

  const empty = gradeAssessment({}, 'advanced');
  assert.equal(empty.score, 0);
  assert.equal(empty.passed, false);
  assert.equal(empty.assigned_level, 'beginner');

  assert.equal(targetPassScore('basic'), 50);
  assert.equal(targetPassScore('intermediate'), 70);
  assert.equal(targetPassScore('advanced'), 85);
  assert.equal(levelForScore(49), 'beginner');
  assert.equal(levelForScore(50), 'basic');
  assert.equal(levelForScore(69), 'basic');
  assert.equal(levelForScore(70), 'intermediate');
  assert.equal(levelForScore(84), 'intermediate');
  assert.equal(levelForScore(85), 'advanced');
});

test('assessment cannot grant more than the requested level', () => {
  const perfectForBasic = gradeAssessment(correctAnswers(), 'basic');
  assert.equal(perfectForBasic.assigned_level, 'basic');
  assert.equal(perfectForBasic.passed, true);

  const perfectForIntermediate = gradeAssessment(correctAnswers(), 'intermediate');
  assert.equal(perfectForIntermediate.assigned_level, 'intermediate');
  assert.equal(perfectForIntermediate.passed, true);
});

test('level helpers stay in sync with allowed levels', () => {
  assert.equal(ALLOWED_LEVELS.length, 4);
  let rank = 0;
  for (const level of ALLOWED_LEVELS) {
    assert.equal(LEVEL_RANK[level], rank);
    assert.equal(levelAtRank(rank), level);
    rank += 1;
  }
  assert.equal(levelAtRank(-5), 'beginner');
  assert.equal(levelAtRank(99), 'advanced');
});
