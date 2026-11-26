import type { QuestionBankExam, QuestionBankQuestion, QuestionOption } from '../types/questionBank';
import type {
  ExamConfiguration,
  MarkingRule,
  MockExamHistoryEntry,
  MockExamQuestion,
  MockExamResult,
  MockExamSession,
  PerformanceGroup,
  QuestionResult,
} from '../types/mockExam';

export const MOCK_EXAM_CONFIGURATIONS: Record<QuestionBankExam, ExamConfiguration> = {
  'JEE Main': {
    questionCount: 75,
    durationMinutes: 180,
    markingScheme: {
      single_correct_mcq: { correct: 4, incorrect: -1, unanswered: 0 },
    },
  },
  'JEE Advanced': {
    questionCount: 75,
    durationMinutes: 180,
    markingScheme: {
      single_correct_mcq: { correct: 3, incorrect: -1, unanswered: 0 },
    },
  },
};

const OPTION_KEYS: QuestionOption[] = ['A', 'B', 'C', 'D'];
const SUBJECT_ORDER: QuestionBankQuestion['subject'][] = ['Physics', 'Chemistry', 'Mathematics'];

export class InsufficientUnusedQuestionsError extends Error {
  constructor(
    public readonly unusedCount: number,
    public readonly requiredCount: number,
  ) {
    super(`Only ${unusedCount} unused questions remain; ${requiredCount} are required for a full test.`);
    this.name = 'InsufficientUnusedQuestionsError';
  }
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const value = random();
    if (value < 0 || value >= 1) throw new Error('Random source must return values in [0, 1).');
    const swapIndex = Math.floor(value * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function randomId(random: () => number, now: number): string {
  const value = random();
  if (value < 0 || value >= 1) throw new Error('Random source must return values in [0, 1).');
  return `jee-test-${now.toString(36)}-${value.toString(36).slice(2)}`;
}

function randomizeOptions(
  question: QuestionBankQuestion,
  random: () => number,
): MockExamQuestion {
  const optionEntries = shuffled(
    OPTION_KEYS.map((sourceOption) => ({
      sourceOption,
      text: question.options[sourceOption],
    })),
    random,
  );
  const options = {} as Record<QuestionOption, string>;
  let correctOption: QuestionOption | undefined;

  optionEntries.forEach(({ sourceOption, text }, index) => {
    const displayOption = OPTION_KEYS[index];
    options[displayOption] = text;
    if (sourceOption === question.correctOption) correctOption = displayOption;
  });

  if (!correctOption) throw new Error(`Could not map the correct option for question ${question.id}.`);
  return { question, options, correctOption };
}

export function createMockExamSession(
  bank: readonly QuestionBankQuestion[],
  exam: QuestionBankExam,
  usedIds: ReadonlySet<string>,
  now = Date.now(),
  random: () => number = Math.random,
  configuration: ExamConfiguration = MOCK_EXAM_CONFIGURATIONS[exam],
): MockExamSession {
  if (configuration.questionCount !== 75) {
    throw new Error('Mock exams must contain exactly 75 questions.');
  }

  const examQuestions = bank.filter((question) => question.exam === exam);
  const unusedQuestions = examQuestions.filter((question) => !usedIds.has(question.id));
  if (unusedQuestions.length < configuration.questionCount) {
    throw new InsufficientUnusedQuestionsError(
      unusedQuestions.length,
      configuration.questionCount,
    );
  }

  const selectedQuestions = shuffled(unusedQuestions, random).slice(0, configuration.questionCount);
  const orderedQuestions = SUBJECT_ORDER.flatMap((subject) =>
    shuffled(
      selectedQuestions.filter((question) => question.subject === subject),
      random,
    ),
  );
  const questions = orderedQuestions.map((question) => {
    if (!configuration.markingScheme[question.questionType]) {
      throw new Error(
        `No ${exam} marking rule is configured for question type "${question.questionType}".`,
      );
    }
    return randomizeOptions(question, random);
  });

  if (questions.length !== configuration.questionCount) {
    throw new Error(`The ${exam} bank did not produce exactly ${configuration.questionCount} questions.`);
  }

  const firstQuestionId = questions[0].question.id;
  return {
    id: randomId(random, now),
    exam,
    questions,
    answers: {},
    markedQuestionIds: [],
    visitedQuestionIds: [firstQuestionId],
    currentQuestionIndex: 0,
    startedAt: now,
    endsAt: now + configuration.durationMinutes * 60_000,
    currentQuestionStartedAt: now,
    timeSpentMsByQuestion: {},
    markingScheme: structuredClone(configuration.markingScheme),
  };
}

export function recordQuestionTime(session: MockExamSession, now = Date.now()): MockExamSession {
  const currentQuestion = session.questions[session.currentQuestionIndex];
  const elapsed = Math.max(0, now - session.currentQuestionStartedAt);
  return {
    ...session,
    currentQuestionStartedAt: now,
    timeSpentMsByQuestion: {
      ...session.timeSpentMsByQuestion,
      [currentQuestion.question.id]:
        (session.timeSpentMsByQuestion[currentQuestion.question.id] || 0) + elapsed,
    },
  };
}

export function moveToQuestion(
  session: MockExamSession,
  index: number,
  now = Date.now(),
): MockExamSession {
  if (index < 0 || index >= session.questions.length) return session;
  const timedSession = recordQuestionTime(session, now);
  const questionId = timedSession.questions[index].question.id;
  return {
    ...timedSession,
    currentQuestionIndex: index,
    currentQuestionStartedAt: now,
    visitedQuestionIds: timedSession.visitedQuestionIds.includes(questionId)
      ? timedSession.visitedQuestionIds
      : [...timedSession.visitedQuestionIds, questionId],
  };
}

export function getQuestionStatus(
  session: MockExamSession,
  questionId: string,
): 'not-visited' | 'not-answered' | 'answered' | 'marked' | 'answered-marked' {
  const answered = Boolean(session.answers[questionId]);
  const marked = session.markedQuestionIds.includes(questionId);
  const visited = session.visitedQuestionIds.includes(questionId);
  if (marked) return answered ? 'answered-marked' : 'marked';
  if (answered) return 'answered';
  return visited ? 'not-answered' : 'not-visited';
}

function requireRule(session: MockExamSession, question: MockExamQuestion): MarkingRule {
  const rule = session.markingScheme[question.question.questionType];
  if (!rule) {
    throw new Error(
      `No ${session.exam} marking rule is configured for question type "${question.question.questionType}".`,
    );
  }
  return rule;
}

function performanceGroup(
  name: string,
  session: MockExamSession,
  questions: MockExamQuestion[],
  questionResults: Record<string, QuestionResult>,
): PerformanceGroup {
  const results = questions.map((question) => questionResults[question.question.id]);
  const correct = results.filter((result) => result.isCorrect === true).length;
  const incorrect = results.filter((result) => result.isCorrect === false).length;
  const unanswered = results.length - correct - incorrect;
  const marks = results.reduce((total, result) => total + result.marksAwarded, 0);
  const maxMarks = questions.reduce(
    (total, question) => total + requireRule(session, question).correct,
    0,
  );
  return {
    name,
    total: results.length,
    correct,
    incorrect,
    unanswered,
    marks,
    maxMarks,
    accuracyPercent: correct + incorrect === 0 ? 0 : Number(((correct / (correct + incorrect)) * 100).toFixed(1)),
  };
}

export function calculateMockExamResult(
  session: MockExamSession,
  submittedAt = Date.now(),
): MockExamResult {
  const answers = { ...session.answers };
  const questionResults: Record<string, QuestionResult> = {};
  let score = 0;
  let maxMarks = 0;
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;

  for (const mockQuestion of session.questions) {
    const question = mockQuestion.question;
    const selectedOption = answers[question.id] || null;
    const isCorrect = selectedOption === null ? null : selectedOption === mockQuestion.correctOption;
    const rule = requireRule(session, mockQuestion);
    const marksAwarded =
      selectedOption === null
        ? rule.unanswered
        : isCorrect
          ? rule.correct
          : rule.incorrect;
    const questionResult: QuestionResult = {
      questionId: question.id,
      selectedOption,
      correctOption: mockQuestion.correctOption,
      isCorrect,
      marksAwarded,
    };

    questionResults[question.id] = questionResult;
    score += marksAwarded;
    maxMarks += rule.correct;
    if (isCorrect === true) correct += 1;
    else if (isCorrect === false) incorrect += 1;
    else unanswered += 1;
  }

  const subjectPerformance = SUBJECT_ORDER.map((subject) =>
    performanceGroup(
      subject,
      session,
      session.questions.filter((question) => question.question.subject === subject),
      questionResults,
    ),
  ).filter((group) => group.total > 0);
  const chapterNames = [...new Set(session.questions.map((question) => question.question.chapter))];
  const chapterPerformance = chapterNames.map((chapter) =>
    performanceGroup(
      chapter,
      session,
      session.questions.filter((question) => question.question.chapter === chapter),
      questionResults,
    ),
  );
  const attempted = correct + incorrect;

  return {
    id: session.id,
    exam: session.exam,
    questions: session.questions,
    answers,
    timeSpentMsByQuestion: { ...session.timeSpentMsByQuestion },
    questionResults,
    submittedAt,
    startedAt: session.startedAt,
    score,
    maxMarks,
    correct,
    incorrect,
    unanswered,
    accuracyPercent: attempted === 0 ? 0 : Number(((correct / attempted) * 100).toFixed(1)),
    subjectPerformance,
    chapterPerformance,
  };
}

export function toHistoryEntry(result: MockExamResult): MockExamHistoryEntry {
  return {
    id: result.id,
    exam: result.exam,
    submittedAt: result.submittedAt,
    score: result.score,
    maxMarks: result.maxMarks,
    correct: result.correct,
    incorrect: result.incorrect,
    unanswered: result.unanswered,
    accuracyPercent: result.accuracyPercent,
  };
}

export function remainingSeconds(session: MockExamSession, now = Date.now()): number {
  return Math.max(0, Math.ceil((session.endsAt - now) / 1000));
}

type Token = number | '+' | '-' | '*' | '/' | '%' | '(' | ')';

function tokenizeCalculatorExpression(expression: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < expression.length) {
    const character = expression[index];
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if ('+-*/%()'.includes(character)) {
      tokens.push(character as Token);
      index += 1;
      continue;
    }
    if (/\d|\./.test(character)) {
      const match = expression.slice(index).match(/^(?:\d+\.?\d*|\.\d+)/);
      if (!match) throw new Error('Enter a valid number.');
      tokens.push(Number(match[0]));
      index += match[0].length;
      continue;
    }
    throw new Error(`Unsupported calculator input: "${character}".`);
  }
  return tokens;
}

export function evaluateCalculatorExpression(expression: string): number {
  const tokens = tokenizeCalculatorExpression(expression);
  if (tokens.length === 0) throw new Error('Enter a calculation first.');
  let position = 0;

  const parseExpression = (): number => {
    let value = parseTerm();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position++];
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const parseTerm = (): number => {
    let value = parseFactor();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position++];
      const right = parseFactor();
      if (operator === '/' && right === 0) throw new Error('Cannot divide by zero.');
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };

  const parseFactor = (): number => {
    const operator = tokens[position];
    if (operator === '+' || operator === '-') {
      position += 1;
      const value = parseFactor();
      return operator === '-' ? -value : value;
    }

    let value: number;
    if (operator === '(') {
      position += 1;
      value = parseExpression();
      if (tokens[position] !== ')') throw new Error('Close the open parenthesis.');
      position += 1;
    } else if (typeof operator === 'number') {
      value = operator;
      position += 1;
    } else {
      throw new Error('Enter a valid calculation.');
    }

    if (tokens[position] === '%') {
      value /= 100;
      position += 1;
    }
    return value;
  };

  const result = parseExpression();
  if (position !== tokens.length) throw new Error('Check the calculation format.');
  if (!Number.isFinite(result)) throw new Error('The result is outside the calculator range.');
  return result;
}
