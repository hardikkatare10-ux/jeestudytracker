import type { QuestionBankExam, QuestionBankQuestion, QuestionOption } from './questionBank';

export interface MarkingRule {
  correct: number;
  incorrect: number;
  unanswered: number;
}

export interface ExamConfiguration {
  questionCount: number;
  durationMinutes: number;
  markingScheme: Record<string, MarkingRule>;
}

export interface MockExamQuestion {
  question: QuestionBankQuestion;
  options: Record<QuestionOption, string>;
  correctOption: QuestionOption;
}

export interface MockExamSession {
  id: string;
  exam: QuestionBankExam;
  questions: MockExamQuestion[];
  answers: Record<string, QuestionOption | null>;
  markedQuestionIds: string[];
  visitedQuestionIds: string[];
  currentQuestionIndex: number;
  startedAt: number;
  endsAt: number;
  currentQuestionStartedAt: number;
  timeSpentMsByQuestion: Record<string, number>;
  markingScheme: Record<string, MarkingRule>;
}

export interface QuestionResult {
  questionId: string;
  selectedOption: QuestionOption | null;
  correctOption: QuestionOption;
  isCorrect: boolean | null;
  marksAwarded: number;
}

export interface PerformanceGroup {
  name: string;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  marks: number;
  maxMarks: number;
  accuracyPercent: number;
}

export interface MockExamResult {
  id: string;
  exam: QuestionBankExam;
  questions: MockExamQuestion[];
  answers: Record<string, QuestionOption | null>;
  timeSpentMsByQuestion: Record<string, number>;
  questionResults: Record<string, QuestionResult>;
  submittedAt: number;
  startedAt: number;
  score: number;
  maxMarks: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracyPercent: number;
  subjectPerformance: PerformanceGroup[];
  chapterPerformance: PerformanceGroup[];
}

export interface MockExamHistoryEntry {
  id: string;
  exam: QuestionBankExam;
  submittedAt: number;
  score: number;
  maxMarks: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracyPercent: number;
}

export interface MockExamPersistentState {
  version: 1;
  usedQuestionIds: Record<QuestionBankExam, string[]>;
  activeSession: MockExamSession | null;
  latestResult: MockExamResult | null;
  history: MockExamHistoryEntry[];
}
