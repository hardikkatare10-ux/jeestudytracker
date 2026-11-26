import type { MockExamPersistentState } from '../types/mockExam';

export const MOCK_EXAM_STORAGE_KEY = 'jee_command_center_mock_exam_v1';

export function createEmptyMockExamState(): MockExamPersistentState {
  return {
    version: 1,
    usedQuestionIds: {
      'JEE Main': [],
      'JEE Advanced': [],
    },
    activeSession: null,
    latestResult: null,
    history: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isExam(value: unknown): value is 'JEE Main' | 'JEE Advanced' {
  return value === 'JEE Main' || value === 'JEE Advanced';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isOption(value: unknown): boolean {
  return value === 'A' || value === 'B' || value === 'C' || value === 'D';
}

function isStoredQuestion(value: unknown, exam: 'JEE Main' | 'JEE Advanced'): boolean {
  if (!isRecord(value) || !isRecord(value.question)) return false;
  const question = value.question;
  const questionOptions = question.options;
  const displayedOptions = value.options;
  if (!isRecord(questionOptions) || !isRecord(displayedOptions)) return false;
  return (
    typeof question.id === 'string' &&
    question.exam === exam &&
    (question.subject === 'Physics' ||
      question.subject === 'Chemistry' ||
      question.subject === 'Mathematics') &&
    typeof question.chapter === 'string' &&
    typeof question.questionType === 'string' &&
    typeof question.question === 'string' &&
    ['A', 'B', 'C', 'D'].every((key) => typeof questionOptions[key] === 'string') &&
    isOption(question.correctOption) &&
    typeof question.correctAnswer === 'string' &&
    typeof question.solution === 'string' &&
    ['A', 'B', 'C', 'D'].every((key) => typeof displayedOptions[key] === 'string') &&
    isOption(value.correctOption)
  );
}

function hasUniqueQuestionIds(questions: unknown[]): boolean {
  const ids = questions.map((item) =>
    isRecord(item) && isRecord(item.question) ? item.question.id : null,
  );
  return ids.every((id) => typeof id === 'string') && new Set(ids).size === questions.length;
}

function isMarkingScheme(value: unknown): boolean {
  return (
    isRecord(value) &&
    Object.keys(value).length > 0 &&
    Object.values(value).every(
      (rule) =>
        isRecord(rule) &&
        typeof rule.correct === 'number' &&
        typeof rule.incorrect === 'number' &&
        typeof rule.unanswered === 'number',
    )
  );
}

function isSavedSession(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const exam = value.exam;
  const questions = value.questions;
  if (!isExam(exam) || !Array.isArray(questions)) return false;
  const questionIds = new Set(
    questions.map((question) =>
      isRecord(question) && isRecord(question.question) ? question.question.id : null,
    ),
  );
  return (
    typeof value.id === 'string' &&
    questions.length === 75 &&
    hasUniqueQuestionIds(questions) &&
    questions.every((question) => isStoredQuestion(question, exam)) &&
    isRecord(value.answers) &&
    Object.entries(value.answers).every(
      ([id, answer]) => questionIds.has(id) && (answer === null || isOption(answer)),
    ) &&
    isStringArray(value.markedQuestionIds) &&
    value.markedQuestionIds.every((id) => questionIds.has(id)) &&
    isStringArray(value.visitedQuestionIds) &&
    value.visitedQuestionIds.every((id) => questionIds.has(id)) &&
    typeof value.currentQuestionIndex === 'number' &&
    value.currentQuestionIndex >= 0 &&
    value.currentQuestionIndex < questions.length &&
    typeof value.startedAt === 'number' &&
    typeof value.endsAt === 'number' &&
    typeof value.currentQuestionStartedAt === 'number' &&
    isRecord(value.timeSpentMsByQuestion) &&
    Object.values(value.timeSpentMsByQuestion).every((time) => typeof time === 'number' && time >= 0) &&
    isMarkingScheme(value.markingScheme)
  );
}

function isSavedResult(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const exam = value.exam;
  const questions = value.questions;
  if (!isExam(exam) || !Array.isArray(questions)) return false;
  return (
    typeof value.id === 'string' &&
    questions.length === 75 &&
    hasUniqueQuestionIds(questions) &&
    questions.every((question) => isStoredQuestion(question, exam)) &&
    isRecord(value.answers) &&
    Object.entries(value.answers).every(
      ([id, answer]) =>
        questions.some(
          (question) => isRecord(question) && isRecord(question.question) && question.question.id === id,
        ) &&
        (answer === null || isOption(answer)),
    ) &&
    isRecord(value.questionResults) &&
    typeof value.submittedAt === 'number' &&
    typeof value.startedAt === 'number' &&
    typeof value.score === 'number' &&
    typeof value.maxMarks === 'number' &&
    typeof value.correct === 'number' &&
    typeof value.incorrect === 'number' &&
    typeof value.unanswered === 'number' &&
    typeof value.accuracyPercent === 'number' &&
    Array.isArray(value.subjectPerformance) &&
    Array.isArray(value.chapterPerformance)
  );
}

function isHistory(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isExam(value.exam) &&
    typeof value.submittedAt === 'number' &&
    typeof value.score === 'number' &&
    typeof value.maxMarks === 'number' &&
    typeof value.correct === 'number' &&
    typeof value.incorrect === 'number' &&
    typeof value.unanswered === 'number' &&
    typeof value.accuracyPercent === 'number'
  );
}

function isPersistentState(value: unknown): value is MockExamPersistentState {
  if (!isRecord(value)) return false;
  const state = value as Partial<MockExamPersistentState>;
  return (
    state.version === 1 &&
    isRecord(state.usedQuestionIds) &&
    isStringArray(state.usedQuestionIds['JEE Main']) &&
    isStringArray(state.usedQuestionIds['JEE Advanced']) &&
    (state.activeSession === null || isSavedSession(state.activeSession)) &&
    (state.latestResult === null || isSavedResult(state.latestResult)) &&
    Array.isArray(state.history) &&
    state.history.every(isHistory)
  );
}

export function loadMockExamState(storage: Storage = localStorage): MockExamPersistentState {
  let serialized: string | null;
  try {
    serialized = storage.getItem(MOCK_EXAM_STORAGE_KEY);
  } catch (error) {
    throw new Error('Could not read saved mock-test data from this browser.', { cause: error });
  }
  if (serialized === null) return createEmptyMockExamState();

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch (error) {
    throw new Error('Saved mock exam data is unreadable. Reset mock-test data to continue.', {
      cause: error,
    });
  }
  if (!isPersistentState(parsed)) {
    throw new Error('Saved mock exam data has an unsupported format. Reset mock-test data to continue.');
  }
  return parsed;
}

export function saveMockExamState(
  state: MockExamPersistentState,
  storage: Storage = localStorage,
): void {
  try {
    storage.setItem(MOCK_EXAM_STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    throw new Error('Could not save mock-test progress to this browser. Free storage space and retry.', {
      cause: error,
    });
  }
}

export function clearMockExamState(storage: Storage = localStorage): void {
  storage.removeItem(MOCK_EXAM_STORAGE_KEY);
}
