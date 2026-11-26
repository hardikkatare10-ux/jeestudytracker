import assert from 'node:assert/strict';
import test from 'node:test';
import type { QuestionBankExam, QuestionBankQuestion } from '../types/questionBank';
import { createEmptyMockExamState, loadMockExamState, saveMockExamState } from '../data/mockExamStorage';
import {
  calculateMockExamResult,
  createMockExamSession,
  evaluateCalculatorExpression,
  getQuestionStatus,
  InsufficientUnusedQuestionsError,
  MOCK_EXAM_CONFIGURATIONS,
  moveToQuestion,
  remainingSeconds,
} from './mockExam';

function sequenceRandom(seed = 0.173): () => number {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

function makeBank(exam: QuestionBankExam, count: number): QuestionBankQuestion[] {
  return Array.from({ length: count }, (_, index) => {
    const options = {
      A: `${index}-alpha`,
      B: `${index}-beta`,
      C: `${index}-gamma`,
      D: `${index}-delta`,
    };
    return {
      id: `${exam === 'JEE Main' ? 'MAIN' : 'ADV'}-${index}`,
      exam,
      subject: (['Physics', 'Chemistry', 'Mathematics'] as const)[index % 3],
      chapter: `Chapter ${index % 4}`,
      questionType: 'single_correct_mcq',
      question: `Question ${index}`,
      options,
      correctOption: (['A', 'B', 'C', 'D'] as const)[index % 4],
      correctAnswer: options[(['A', 'B', 'C', 'D'] as const)[index % 4]],
      solution: `Solution ${index}`,
      sourceGroup: null,
      isOfficialPyq: null,
      origin: null,
    };
  });
}

test('creates exactly 75 unique questions and preserves correct mapping after option shuffling', () => {
  const bank = makeBank('JEE Main', 200);
  const session = createMockExamSession(bank, 'JEE Main', new Set(), 1000, sequenceRandom());
  assert.equal(session.questions.length, 75);
  assert.equal(new Set(session.questions.map((item) => item.question.id)).size, 75);

  for (const item of session.questions) {
    assert.equal(item.options[item.correctOption], item.question.correctAnswer);
    assert.deepEqual(
      Object.values(item.options).sort(),
      Object.values(item.question.options).sort(),
    );
  }
});

test('does not reuse questions across tests and refuses a partial test rather than repeating', () => {
  const bank = makeBank('JEE Advanced', 150);
  const used = new Set<string>();
  const first = createMockExamSession(bank, 'JEE Advanced', used, 1000, sequenceRandom(0.13));
  first.questions.forEach((question) => used.add(question.question.id));
  const second = createMockExamSession(bank, 'JEE Advanced', used, 2000, sequenceRandom(0.73));
  const firstIds = new Set(first.questions.map((question) => question.question.id));
  assert.equal(second.questions.length, 75);
  assert.equal(second.questions.some((question) => firstIds.has(question.question.id)), false);

  second.questions.forEach((question) => used.add(question.question.id));
  assert.throws(
    () => createMockExamSession(bank, 'JEE Advanced', used, 3000, sequenceRandom()),
    (error: unknown) =>
      error instanceof InsufficientUnusedQuestionsError &&
      error.unusedCount === 0 &&
      error.requiredCount === 75,
  );
});

test('scores Main and Advanced with their separate configured single-correct rules', () => {
  for (const [exam, expectedScore, expectedMax] of [
    ['JEE Main', 3, 300],
    ['JEE Advanced', 2, 225],
  ] as const) {
    const session = createMockExamSession(makeBank(exam, 100), exam, new Set(), 1000, sequenceRandom());
    const first = session.questions[0];
    const second = session.questions[1];
    session.answers = {
      [first.question.id]: first.correctOption,
      [second.question.id]: (['A', 'B', 'C', 'D'] as const).find(
        (option) => option !== second.correctOption,
      )!,
    };
    const result = calculateMockExamResult(session, 2000);
    assert.equal(result.score, expectedScore);
    assert.equal(result.maxMarks, expectedMax);
    assert.equal(result.correct, 1);
    assert.equal(result.incorrect, 1);
    assert.equal(result.unanswered, 73);
    assert.equal(result.subjectPerformance.reduce((sum, group) => sum + group.total, 0), 75);
    assert.equal(result.chapterPerformance.reduce((sum, group) => sum + group.total, 0), 75);
  }

  assert.equal(
    MOCK_EXAM_CONFIGURATIONS['JEE Main'].markingScheme.single_correct_mcq.correct,
    4,
  );
  assert.equal(
    MOCK_EXAM_CONFIGURATIONS['JEE Advanced'].markingScheme.single_correct_mcq.correct,
    3,
  );
});

test('tracks palette states, per-question time, and timer expiry', () => {
  const session = createMockExamSession(makeBank('JEE Main', 100), 'JEE Main', new Set(), 1000, sequenceRandom());
  const firstQuestionId = session.questions[0].question.id;
  assert.equal(remainingSeconds(session, 1000), 10_800);
  assert.equal(getQuestionStatus(session, firstQuestionId), 'not-answered');
  assert.equal(getQuestionStatus(session, session.questions[1].question.id), 'not-visited');

  const moved = moveToQuestion(session, 1, 9000);
  assert.equal(moved.timeSpentMsByQuestion[firstQuestionId], 8000);
  assert.equal(getQuestionStatus(moved, firstQuestionId), 'not-answered');
  assert.equal(getQuestionStatus(moved, moved.questions[1].question.id), 'not-answered');
  assert.equal(remainingSeconds(session, session.endsAt + 1), 0);
});

test('calculator handles arithmetic, precedence, parentheses, decimals, and percentage safely', () => {
  assert.equal(evaluateCalculatorExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateCalculatorExpression('(2 + 3) * 4'), 20);
  assert.equal(evaluateCalculatorExpression('25% * 80'), 20);
  assert.equal(evaluateCalculatorExpression('-.5 + 2.25'), 1.75);
  assert.throws(() => evaluateCalculatorExpression('4 / 0'), /divide by zero/i);
  assert.throws(() => evaluateCalculatorExpression('2^3'), /unsupported calculator input/i);
});

test('persists used IDs, active state, history, and results through the storage adapter', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
    key: () => null,
    get length() {
      return values.size;
    },
  } as Storage;

  const state = createEmptyMockExamState();
  state.usedQuestionIds['JEE Main'] = ['MAIN-1', 'MAIN-2'];
  const session = createMockExamSession(
    makeBank('JEE Main', 100),
    'JEE Main',
    new Set(state.usedQuestionIds['JEE Main']),
    1000,
    sequenceRandom(),
  );
  const answeredQuestion = session.questions[0];
  session.answers[answeredQuestion.question.id] = answeredQuestion.correctOption;
  state.activeSession = session;
  const result = calculateMockExamResult(session, 2000);
  state.latestResult = result;
  state.history = [{
    id: result.id,
    exam: result.exam,
    submittedAt: result.submittedAt,
    score: result.score,
    maxMarks: result.maxMarks,
    correct: result.correct,
    incorrect: result.incorrect,
    unanswered: result.unanswered,
    accuracyPercent: result.accuracyPercent,
  }];
  saveMockExamState(state, storage);
  assert.deepEqual(loadMockExamState(storage), state);
});
