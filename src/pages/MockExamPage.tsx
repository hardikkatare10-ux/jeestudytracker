import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flag,
  RefreshCw,
  Send,
  Trophy,
} from 'lucide-react';
import { CalculatorPanel } from '../components/mockExam/CalculatorPanel';
import { Modal } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { loadQuestionBank } from '../data/questionBank';
import {
  clearMockExamState,
  createEmptyMockExamState,
  loadMockExamState,
  saveMockExamState,
} from '../data/mockExamStorage';
import type { QuestionBankExam, QuestionBankQuestion, QuestionOption } from '../types/questionBank';
import type {
  MockExamHistoryEntry,
  MockExamPersistentState,
  MockExamQuestion,
  MockExamResult,
  MockExamSession,
} from '../types/mockExam';
import {
  calculateMockExamResult,
  createMockExamSession,
  getQuestionStatus,
  InsufficientUnusedQuestionsError,
  MOCK_EXAM_CONFIGURATIONS,
  moveToQuestion,
  recordQuestionTime,
  remainingSeconds,
  toHistoryEntry,
} from '../utils/mockExam';

const SUBJECTS: QuestionBankQuestion['subject'][] = ['Physics', 'Chemistry', 'Mathematics'];

function getInitialState(): { state: MockExamPersistentState; error: string | null } {
  try {
    return { state: loadMockExamState(), error: null };
  } catch (error) {
    return {
      state: createEmptyMockExamState(),
      error: error instanceof Error ? error.message : 'Could not read saved mock-test data.',
    };
  }
}

function formatClock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return [hours, minutes, remaining].map((part) => String(part).padStart(2, '0')).join(':');
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp);
}

function formatLocalDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

function statusLabel(status: ReturnType<typeof getQuestionStatus>): string {
  switch (status) {
    case 'not-visited':
      return 'Not visited';
    case 'not-answered':
      return 'Not answered';
    case 'answered':
      return 'Answered';
    case 'marked':
      return 'Marked for review';
    case 'answered-marked':
      return 'Answered and marked for review';
  }
}

function statusClass(status: ReturnType<typeof getQuestionStatus>, current: boolean): string {
  const color =
    status === 'answered'
      ? 'bg-emerald-600 border-emerald-700 text-white'
      : status === 'marked'
        ? 'bg-violet-600 border-violet-700 text-white'
        : status === 'answered-marked'
          ? 'bg-violet-100 border-violet-400 text-violet-900'
          : status === 'not-answered'
            ? 'bg-rose-100 border-rose-300 text-rose-900'
            : 'bg-white border-slate-300 text-slate-700';
  return `${color} ${current ? 'ring-2 ring-blue-600 ring-offset-2' : 'hover:border-blue-500'}`;
}

function countStatus(session: MockExamSession, status: ReturnType<typeof getQuestionStatus>): number {
  return session.questions.filter(
    (question) => getQuestionStatus(session, question.question.id) === status,
  ).length;
}

function nextHistoryNumber(history: MockExamHistoryEntry[], exam: QuestionBankExam): number {
  return history.filter((entry) => entry.exam === exam).length + 1;
}

function historyFromResult(result: MockExamResult): MockExamHistoryEntry {
  return toHistoryEntry(result);
}

function getSubjectMarks(result: MockExamResult, subject: QuestionBankQuestion['subject']): number {
  return result.subjectPerformance.find((group) => group.name === subject)?.marks ?? 0;
}

function ResultView({
  result,
  onBack,
}: {
  result: MockExamResult;
  onBack: () => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">{result.exam} mock test</div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Test results</h1>
          <p className="mt-1 text-sm text-slate-500">Submitted {formatDate(result.submittedAt)}</p>
        </div>
        <button type="button" onClick={onBack} className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Test history
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
          <div className="text-xs font-medium text-blue-700">Total score</div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-950">
            {result.score} <span className="text-base font-medium text-blue-700">/ {result.maxMarks}</span>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
          <div className="text-xs font-medium text-emerald-700">Correct</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-900">{result.correct}</div>
        </div>
        <div className="rounded-xl border border-rose-100 bg-rose-50 p-4">
          <div className="text-xs font-medium text-rose-700">Incorrect / unanswered</div>
          <div className="mt-1 font-mono text-2xl font-bold text-rose-900">
            {result.incorrect} <span className="text-base font-medium">/ {result.unanswered}</span>
          </div>
        </div>
        <div className="rounded-xl border border-violet-100 bg-violet-50 p-4">
          <div className="text-xs font-medium text-violet-700">Accuracy</div>
          <div className="mt-1 font-mono text-2xl font-bold text-violet-900">{result.accuracyPercent}%</div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-bold text-slate-900">Subject-wise performance</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {result.subjectPerformance.map((group) => (
            <div key={group.name} className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800">{group.name}</span>
                <span className="font-mono text-sm font-bold text-slate-900">
                  {group.marks}/{group.maxMarks}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-600">
                {group.correct} correct · {group.incorrect} incorrect · {group.unanswered} unanswered
              </div>
              <div className="mt-1 text-xs text-slate-500">Accuracy {group.accuracyPercent}%</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-bold text-slate-900">Chapter-wise performance</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 pr-3 font-semibold">Chapter</th>
                <th className="py-2 px-2 text-right font-semibold">Score</th>
                <th className="py-2 px-2 text-right font-semibold">Correct</th>
                <th className="py-2 px-2 text-right font-semibold">Incorrect</th>
                <th className="py-2 px-2 text-right font-semibold">Unanswered</th>
                <th className="py-2 pl-2 text-right font-semibold">Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.chapterPerformance.map((group) => (
                <tr key={group.name}>
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{group.name}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{group.marks}/{group.maxMarks}</td>
                  <td className="py-2.5 px-2 text-right">{group.correct}</td>
                  <td className="py-2.5 px-2 text-right">{group.incorrect}</td>
                  <td className="py-2.5 px-2 text-right">{group.unanswered}</td>
                  <td className="py-2.5 pl-2 text-right">{group.accuracyPercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-bold text-slate-900">Answer review</h2>
        <p className="mt-1 text-xs text-slate-500">Open any question to view your response, correct answer, solution, and time spent.</p>
        <div className="mt-3 space-y-2">
          {result.questions.map((mockQuestion, index) => {
            const question = mockQuestion.question;
            const questionResult = result.questionResults[question.id];
            const isCorrect = questionResult.isCorrect;
            const selectedOption = questionResult.selectedOption;
            const timeSpent = result.timeSpentMsByQuestion[question.id] || 0;
            const headingTone =
              isCorrect === true
                ? 'text-emerald-700'
                : isCorrect === false
                  ? 'text-rose-700'
                  : 'text-slate-600';
            return (
              <details
                key={question.id}
                id={`review-${question.id}`}
                className="group rounded-lg border border-slate-200"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-3 py-3">
                  <span className="min-w-0 text-sm font-semibold text-slate-800">
                    Q{index + 1} · {question.subject} · {question.chapter}
                  </span>
                  <span className={`text-xs font-semibold ${headingTone}`}>
                    {isCorrect === null ? 'Unanswered' : isCorrect ? `Correct · +${questionResult.marksAwarded}` : `Incorrect · ${questionResult.marksAwarded}`}
                    <span className="ml-2 font-normal text-slate-500">{formatDuration(timeSpent)}</span>
                  </span>
                </summary>
                <div className="border-t border-slate-100 px-3 py-4">
                  <div className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{question.question}</div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(['A', 'B', 'C', 'D'] as const).map((option) => {
                      const correct = option === mockQuestion.correctOption;
                      const selected = option === selectedOption;
                      return (
                        <div
                          key={option}
                          className={`rounded-lg border px-3 py-2 text-sm ${
                            correct
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                              : selected
                                ? 'border-rose-300 bg-rose-50 text-rose-900'
                                : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          <span className="mr-2 font-bold">{option}.</span>
                          {mockQuestion.options[option]}
                          {correct && <span className="ml-2 text-xs font-semibold">Correct</span>}
                          {selected && !correct && <span className="ml-2 text-xs font-semibold">Your answer</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
                    <div className="font-semibold text-slate-800">
                      Correct answer: {mockQuestion.correctOption}. {question.correctAnswer}
                    </div>
                    <div className="mt-2 whitespace-pre-wrap leading-6 text-slate-700">{question.solution}</div>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export const MockExamPage: React.FC = () => {
  const initial = useMemo(getInitialState, []);
  const [persistentState, setPersistentState] = useState(initial.state);
  const stateRef = useRef(initial.state);
  const [loadError, setLoadError] = useState(initial.error);
  const [storageError, setStorageError] = useState('');
  const [actionError, setActionError] = useState('');
  const [selectedExam, setSelectedExam] = useState<QuestionBankExam>('JEE Main');
  const [latestResultOpen, setLatestResultOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadingExam, setLoadingExam] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [poolResetConfirmOpen, setPoolResetConfirmOpen] = useState(false);
  const [insufficientQuestions, setInsufficientQuestions] = useState<number | null>(null);
  const [bankCounts, setBankCounts] = useState<Partial<Record<QuestionBankExam, number>>>({});
  const [selectedSection, setSelectedSection] = useState<QuestionBankQuestion['subject']>('Physics');
  const [now, setNow] = useState(Date.now());
  const submittingIdRef = useRef<string | null>(null);
  const { addMockTest, showToast } = useApp();

  const session = persistentState.activeSession;
  const latestResult = persistentState.latestResult;
  const currentQuestion = session?.questions[session.currentQuestionIndex] ?? null;
  const secondsRemaining = session ? remainingSeconds(session, now) : 0;

  const commitState = useCallback(
    (nextState: MockExamPersistentState, requireStorage = false): boolean => {
      if (loadError) return false;
      try {
        saveMockExamState(nextState);
        stateRef.current = nextState;
        setPersistentState(nextState);
        setStorageError('');
        return true;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not save mock-test progress.';
        setStorageError(message);
        if (!requireStorage) {
          stateRef.current = nextState;
          setPersistentState(nextState);
        }
        return false;
      }
    },
    [loadError],
  );

  const updateSession = useCallback(
    (update: (current: MockExamSession) => MockExamSession) => {
      const currentState = stateRef.current;
      if (!currentState.activeSession) return;
      const nextState = {
        ...currentState,
        activeSession: update(currentState.activeSession),
      };
      commitState(nextState);
    },
    [commitState],
  );

  const finishExam = useCallback(
    (automatic: boolean) => {
      const activeSession = stateRef.current.activeSession;
      if (!activeSession || submittingIdRef.current === activeSession.id) return;
      submittingIdRef.current = activeSession.id;
      setSubmitting(true);
      const submittedAt = Date.now();
      const finalSession = recordQuestionTime(activeSession, submittedAt);
      const result = calculateMockExamResult(finalSession, submittedAt);
      const history = historyFromResult(result);
      const testNumber = nextHistoryNumber(stateRef.current.history, result.exam);
      const nextState: MockExamPersistentState = {
        ...stateRef.current,
        activeSession: null,
        latestResult: result,
        history: [history, ...stateRef.current.history],
      };
      commitState(nextState);
      addMockTest({
        testName: `${result.exam} Question Bank Mock ${testNumber}`,
        testDate: formatLocalDate(submittedAt),
        examType: result.exam,
        physicsMarks: getSubjectMarks(result, 'Physics'),
        chemistryMarks: getSubjectMarks(result, 'Chemistry'),
        mathematicsMarks: getSubjectMarks(result, 'Mathematics'),
        totalMarks: result.score,
        maxMarks: result.maxMarks,
        correctQuestions: result.correct,
        incorrectQuestions: result.incorrect,
        unattemptedQuestions: result.unanswered,
        accuracyPercent: result.accuracyPercent,
        percentile: null,
        rank: null,
        notes: `Timed 75-question test from the ${result.exam} question bank.`,
      });
      setLatestResultOpen(true);
      setSubmitting(false);
      setSubmitConfirmOpen(false);
      showToast(automatic ? 'Time expired. Your test was submitted automatically.' : 'Mock test submitted.');
    },
    [addMockTest, commitState, showToast],
  );

  useEffect(() => {
    if (!session) return;
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [session?.id]);

  useEffect(() => {
    if (session && secondsRemaining === 0) finishExam(true);
  }, [finishExam, secondsRemaining, session]);

  useEffect(() => {
    if (session && currentQuestion) setSelectedSection(currentQuestion.question.subject);
  }, [session?.id]);

  const startExam = async () => {
    setActionError('');
    setInsufficientQuestions(null);
    setLoadingExam(true);
    try {
      const bank = await loadQuestionBank(selectedExam);
      setBankCounts((current) => ({ ...current, [selectedExam]: bank.length }));
      const usedIds = new Set(stateRef.current.usedQuestionIds[selectedExam]);
      const newSession = createMockExamSession(bank, selectedExam, usedIds);
      const nextUsedIds = [...new Set([...stateRef.current.usedQuestionIds[selectedExam], ...newSession.questions.map((item) => item.question.id)])];
      const nextState: MockExamPersistentState = {
        ...stateRef.current,
        usedQuestionIds: {
          ...stateRef.current.usedQuestionIds,
          [selectedExam]: nextUsedIds,
        },
        activeSession: newSession,
      };
      if (!commitState(nextState, true)) return;
      setSelectedSection(newSession.questions[0].question.subject);
      setLatestResultOpen(false);
      submittingIdRef.current = null;
    } catch (error) {
      if (error instanceof InsufficientUnusedQuestionsError) {
        setInsufficientQuestions(error.unusedCount);
      } else {
        setActionError(error instanceof Error ? error.message : 'Could not start this mock test.');
      }
    } finally {
      setLoadingExam(false);
    }
  };

  const resetQuestionRotation = () => {
    const currentState = stateRef.current;
    const nextState: MockExamPersistentState = {
      ...currentState,
      usedQuestionIds: {
        ...currentState.usedQuestionIds,
        [selectedExam]: [],
      },
    };
    if (commitState(nextState, true)) {
      setInsufficientQuestions(null);
      setPoolResetConfirmOpen(false);
      setActionError('');
      showToast(`${selectedExam} question rotation restarted. Previously used questions may appear again.`, 'info');
    }
  };

  const changeAnswer = (option: QuestionOption) => {
    if (!session || !currentQuestion) return;
    updateSession((current) => ({
      ...current,
      answers: {
        ...current.answers,
        [currentQuestion.question.id]: option,
      },
    }));
  };

  const goToQuestion = (index: number) => {
    updateSession((current) => moveToQuestion(current, index));
  };

  const saveAndNext = () => {
    if (session) goToQuestion(Math.min(session.currentQuestionIndex + 1, session.questions.length - 1));
  };

  const markForReviewAndNext = () => {
    if (!session || !currentQuestion) return;
    const questionId = currentQuestion.question.id;
    updateSession((current) => {
      const marked = new Set(current.markedQuestionIds);
      if (marked.has(questionId)) marked.delete(questionId);
      else marked.add(questionId);
      const updated = { ...current, markedQuestionIds: [...marked] };
      return moveToQuestion(updated, Math.min(updated.currentQuestionIndex + 1, updated.questions.length - 1));
    });
  };

  const clearResponse = () => {
    if (!currentQuestion) return;
    updateSession((current) => ({
      ...current,
      answers: {
        ...current.answers,
        [currentQuestion.question.id]: null,
      },
    }));
  };

  const resetSavedExamData = () => {
    try {
      clearMockExamState();
      const freshState = createEmptyMockExamState();
      saveMockExamState(freshState);
      stateRef.current = freshState;
      setPersistentState(freshState);
      setLoadError(null);
      setStorageError('');
      setActionError('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not reset saved mock-test data.');
    }
  };

  const retrySave = () => {
    try {
      saveMockExamState(stateRef.current);
      setStorageError('');
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : 'Could not save mock-test progress.');
    }
  };

  const resultToShow = latestResultOpen ? latestResult : null;
  const historyForSelectedExam = persistentState.history.filter((entry) => entry.exam === selectedExam);

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-rose-200 bg-white p-6">
        <div className="flex gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Saved mock-test data needs attention</h1>
            <p className="mt-1 text-sm text-slate-600">{loadError}</p>
            <button type="button" onClick={resetSavedExamData} className="primary-button mt-4">
              Reset saved mock-test data
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (resultToShow && !session) {
    return (
      <ResultView
        result={resultToShow}
        onBack={() => setLatestResultOpen(false)}
      />
    );
  }

  if (session && currentQuestion) {
    const currentId = currentQuestion.question.id;
    const selectedOption = session.answers[currentId] ?? null;
    const sectionQuestions = session.questions
      .map((question, index) => ({ question, index }))
      .filter(({ question }) => question.question.subject === selectedSection);
    const answeredCount = countStatus(session, 'answered') + countStatus(session, 'answered-marked');
    const markedCount = countStatus(session, 'marked') + countStatus(session, 'answered-marked');

    return (
      <div className="mx-auto max-w-[1500px] space-y-3">
        {storageError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <span>{storageError} Your latest changes may not survive a refresh.</span>
            <button type="button" onClick={retrySave} className="font-bold underline">Retry saving</button>
          </div>
        )}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950 px-4 py-3 text-white sm:px-5">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-300">Timed mock examination</div>
            <h1 className="mt-0.5 truncate text-lg font-bold">{session.exam}</h1>
            <p className="text-xs text-slate-300">
              Question {session.currentQuestionIndex + 1} of {session.questions.length} · {answeredCount} answered · {markedCount} marked
            </p>
          </div>
          <div className={`flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-xl font-bold tabular-nums ${secondsRemaining <= 300 ? 'bg-rose-600 text-white' : 'bg-white/10 text-white'}`}>
            <Clock3 className="h-5 w-5" />
            <span aria-live="polite" aria-label={`${secondsRemaining} seconds remaining`}>{formatClock(secondsRemaining)}</span>
          </div>
        </header>

        <nav className="flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2" aria-label="Exam subject sections">
          {SUBJECTS.map((subject) => {
            const count = session.questions.filter((question) => question.question.subject === subject).length;
            return (
              <button
                key={subject}
                type="button"
                onClick={() => {
                  setSelectedSection(subject);
                  const firstQuestion = session.questions.findIndex((question) => question.question.subject === subject);
                  if (firstQuestion >= 0) goToQuestion(firstQuestion);
                }}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                  selectedSection === subject ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {subject}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${selectedSection === subject ? 'bg-white/20' : 'bg-slate-100'}`}>{count}</span>
              </button>
            );
          })}
        </nav>

        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_310px]">
          <section className="min-w-0 rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
              <div>
                <div className="text-xs font-semibold text-blue-700">{currentQuestion.question.subject} · {currentQuestion.question.chapter}</div>
                <h2 className="mt-1 text-sm font-bold text-slate-900">
                  Question {session.currentQuestionIndex + 1}
                  <span className="ml-2 font-normal text-slate-500">({currentQuestion.question.questionType.replaceAll('_', ' ')})</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCalculatorOpen(true)}
                className="secondary-button px-3 py-2"
                aria-label="Open on-screen calculator"
              >
                <Calculator className="h-4 w-4" />
                Calculator
              </button>
            </div>

            <div className="px-4 py-5 sm:px-6 sm:py-7">
              <div className="whitespace-pre-wrap text-[15px] leading-7 text-slate-900">{currentQuestion.question.question}</div>
              <fieldset className="mt-6 space-y-2.5">
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Select one answer</legend>
                {(['A', 'B', 'C', 'D'] as const).map((option) => (
                  <label
                    key={option}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors sm:p-4 ${
                      selectedOption === option
                        ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                        : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`answer-${currentId}`}
                      value={option}
                      checked={selectedOption === option}
                      onChange={() => changeAnswer(option)}
                      className="mt-1 h-4 w-4 accent-blue-600"
                    />
                    <span className="flex min-w-0 gap-2 text-sm leading-6 text-slate-800">
                      <span className="font-bold">{option}.</span>
                      <span className="whitespace-pre-wrap">{currentQuestion.options[option]}</span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => goToQuestion(session.currentQuestionIndex - 1)}
                  disabled={session.currentQuestionIndex === 0}
                  className="secondary-button disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button type="button" onClick={clearResponse} disabled={!selectedOption} className="secondary-button disabled:opacity-40">
                  Clear response
                </button>
                <button type="button" onClick={markForReviewAndNext} className="secondary-button border-violet-200 text-violet-700 hover:bg-violet-50">
                  <Flag className="h-4 w-4" />
                  Mark for review &amp; next
                </button>
                <button
                  type="button"
                  onClick={saveAndNext}
                  disabled={session.currentQuestionIndex === session.questions.length - 1}
                  className="primary-button disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Save &amp; next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex justify-end">
                <button type="button" onClick={() => setSubmitConfirmOpen(true)} className="text-xs font-semibold text-rose-700 hover:underline">
                  Submit test
                </button>
              </div>
            </div>
          </section>

          <aside className="space-y-3">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">Question palette</h2>
                <span className="text-xs text-slate-500">{selectedSection}</span>
              </div>
              <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-8 xl:grid-cols-5">
                {sectionQuestions.map(({ question, index }) => {
                  const questionId = question.question.id;
                  const status = getQuestionStatus(session, questionId);
                  const isCurrent = index === session.currentQuestionIndex;
                  return (
                    <button
                      key={questionId}
                      type="button"
                      onClick={() => goToQuestion(index)}
                      aria-label={`Question ${index + 1}: ${statusLabel(status)}`}
                      title={`Question ${index + 1}: ${statusLabel(status)}`}
                      className={`h-9 rounded-lg border text-xs font-bold transition ${statusClass(status, isCurrent)}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-x-2 gap-y-2 text-[11px] text-slate-600">
                {[
                  ['not-visited', 'Not visited'],
                  ['not-answered', 'Not answered'],
                  ['answered', 'Answered'],
                  ['marked', 'Marked for review'],
                  ['answered-marked', 'Answered + review'],
                ].map(([status, label]) => (
                  <div key={status} className="flex items-center gap-2">
                    <span className={`h-3 w-3 rounded-sm border ${statusClass(status as ReturnType<typeof getQuestionStatus>, false)}`} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                <div className="rounded-md bg-emerald-50 px-2 py-1.5 text-emerald-800">Answered <b>{answeredCount}</b></div>
                <div className="rounded-md bg-violet-50 px-2 py-1.5 text-violet-800">Marked <b>{markedCount}</b></div>
                <div className="rounded-md bg-rose-50 px-2 py-1.5 text-rose-800">Unanswered <b>{session.questions.length - answeredCount}</b></div>
                <div className="rounded-md bg-slate-100 px-2 py-1.5 text-slate-700">Total <b>{session.questions.length}</b></div>
              </div>
            </section>
            <button
              type="button"
              onClick={() => setSubmitConfirmOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white hover:bg-rose-700"
            >
              <Send className="h-4 w-4" />
              Submit exam
            </button>
          </aside>
        </div>

        <Modal
          open={submitConfirmOpen}
          onClose={() => setSubmitConfirmOpen(false)}
          title="Submit this mock test?"
          subtitle="You cannot change your answers after submitting."
        >
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-emerald-50 p-3"><div className="text-lg font-bold text-emerald-800">{answeredCount}</div><div className="text-xs text-emerald-700">Answered</div></div>
            <div className="rounded-lg bg-rose-50 p-3"><div className="text-lg font-bold text-rose-800">{session.questions.length - answeredCount}</div><div className="text-xs text-rose-700">Unanswered</div></div>
            <div className="rounded-lg bg-violet-50 p-3"><div className="text-lg font-bold text-violet-800">{markedCount}</div><div className="text-xs text-violet-700">Marked</div></div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setSubmitConfirmOpen(false)} className="secondary-button">Continue test</button>
            <button type="button" onClick={() => finishExam(false)} disabled={submitting} className="primary-button bg-rose-600 hover:bg-rose-700">
              {submitting ? 'Submitting…' : 'Confirm submit'}
            </button>
          </div>
        </Modal>
        <CalculatorPanel open={calculatorOpen} onClose={() => setCalculatorOpen(false)} />
      </div>
    );
  }

  const usedCount = persistentState.usedQuestionIds[selectedExam].length;
  const knownBankCount = bankCounts[selectedExam];
  const leftCount =
    knownBankCount === undefined
      ? null
      : Math.max(0, knownBankCount - usedCount);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Question bank practice</div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Timed JEE mock exams</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Start a timed 75-question test using only questions from the supplied bank. Your answers and question history are saved in this browser.
          </p>
        </div>
        <Link to="/mock-tests" className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Mock test records
        </Link>
      </div>

      {storageError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>{storageError} Your latest changes may not survive a refresh.</span>
          <button type="button" onClick={retrySave} className="font-bold underline">Retry saving</button>
        </div>
      )}
      {actionError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {(['JEE Main', 'JEE Advanced'] as const).map((exam) => {
          const configuration = MOCK_EXAM_CONFIGURATIONS[exam];
          const examUsedCount = persistentState.usedQuestionIds[exam].length;
          const examBankCount = bankCounts[exam];
          const examUnusedCount = examBankCount === undefined ? null : Math.max(0, examBankCount - examUsedCount);
          const selected = selectedExam === exam;
          return (
            <button
              key={exam}
              type="button"
              onClick={() => {
                setSelectedExam(exam);
                setInsufficientQuestions(null);
                setActionError('');
              }}
              className={`rounded-xl border bg-white p-5 text-left transition ${
                selected ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-blue-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Trophy className="h-5 w-5" />
                  </span>
                  <h2 className="mt-3 text-lg font-bold text-slate-900">{exam}</h2>
                </div>
                {selected && <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-800">Selected</span>}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5"><b className="block text-base text-slate-900">{configuration.questionCount}</b><span className="text-slate-500">questions</span></div>
                <div className="rounded-lg bg-slate-50 p-2.5"><b className="block text-base text-slate-900">{configuration.durationMinutes} min</b><span className="text-slate-500">duration</span></div>
                <div className="rounded-lg bg-slate-50 p-2.5"><b className="block text-base text-slate-900">{examUnusedCount ?? '—'}</b><span className="text-slate-500">unused</span></div>
              </div>
              <div className="mt-3 text-xs text-slate-600">
                Single-correct scoring: +{configuration.markingScheme.single_correct_mcq.correct} correct · {configuration.markingScheme.single_correct_mcq.incorrect} incorrect · {configuration.markingScheme.single_correct_mcq.unanswered} unanswered
                {exam === 'JEE Advanced' && <span className="mt-1 block text-amber-700">Practice profile; Advanced marking can vary by paper.</span>}
              </div>
            </button>
          );
        })}
      </div>

      {persistentState.activeSession && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <div>
            <div className="font-bold text-blue-950">An exam is in progress</div>
            <div className="mt-1 text-sm text-blue-800">
              {persistentState.activeSession.exam} · {persistentState.activeSession.questions.length} questions · ends {formatDate(persistentState.activeSession.endsAt)}
            </div>
          </div>
          <button type="button" onClick={() => setLatestResultOpen(false)} className="primary-button">Resume exam</button>
        </div>
      )}

      {insufficientQuestions !== null && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="min-w-0">
              <h2 className="font-bold text-amber-950">Not enough unused questions for a full test</h2>
              <p className="mt-1 text-sm text-amber-900">
                {insufficientQuestions} unused {selectedExam} questions remain; exactly 75 are required. No questions were repeated. Reset this exam’s rotation only if you accept that previously used questions can appear again.
              </p>
              <button type="button" onClick={() => setPoolResetConfirmOpen(true)} className="mt-3 rounded-lg border border-amber-500 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100">
                Review reset and start a new rotation
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={startExam}
          disabled={loadingExam || Boolean(session)}
          className="primary-button px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loadingExam ? <><RefreshCw className="h-4 w-4 animate-spin" /> Loading question bank…</> : <>Start {selectedExam} test · 75 questions</>}
        </button>
        <span className="text-xs text-slate-500">
          {leftCount === null ? `${usedCount.toLocaleString()} previously used` : `${leftCount.toLocaleString()} unused questions remain`}
        </span>
      </div>

      {latestResult && !latestResultOpen && (
        <button type="button" onClick={() => setLatestResultOpen(true)} className="secondary-button">
          <Trophy className="h-4 w-4" />
          View latest result: {latestResult.score}/{latestResult.maxMarks}
        </button>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Test history</h2>
            <p className="mt-1 text-xs text-slate-500">Completed timed tests also appear in the existing Mock Tests tracker.</p>
          </div>
          <span className="text-xs text-slate-500">{historyForSelectedExam.length} {selectedExam} tests</span>
        </div>
        {historyForSelectedExam.length === 0 ? (
          <div className="mt-4 rounded-lg bg-slate-50 px-4 py-8 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">No completed {selectedExam} tests yet</p>
            <p className="mt-1 text-xs text-slate-500">Your scores and accuracy will appear here after submission.</p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-2 font-semibold">Date</th>
                  <th className="py-2 px-2 text-right font-semibold">Score</th>
                  <th className="py-2 px-2 text-right font-semibold">Correct</th>
                  <th className="py-2 px-2 text-right font-semibold">Incorrect</th>
                  <th className="py-2 px-2 text-right font-semibold">Unanswered</th>
                  <th className="py-2 pl-2 text-right font-semibold">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyForSelectedExam.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-2 text-slate-700">{formatDate(entry.submittedAt)}</td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold">{entry.score}/{entry.maxMarks}</td>
                    <td className="py-2.5 px-2 text-right text-emerald-700">{entry.correct}</td>
                    <td className="py-2.5 px-2 text-right text-rose-700">{entry.incorrect}</td>
                    <td className="py-2.5 px-2 text-right">{entry.unanswered}</td>
                    <td className="py-2.5 pl-2 text-right">{entry.accuracyPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={poolResetConfirmOpen}
        onClose={() => setPoolResetConfirmOpen(false)}
        title="Restart this question rotation?"
        subtitle="This action allows questions from previous tests to be selected again."
      >
        <p className="text-sm leading-6 text-slate-700">
          {insufficientQuestions ?? 0} unused questions will remain in the current cycle, but there are not enough to build a 75-question test. Starting a new rotation makes the full {knownBankCount ?? 'question'}-question bank eligible again. Test history and previous scores will not be deleted.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setPoolResetConfirmOpen(false)} className="secondary-button">Cancel</button>
          <button type="button" onClick={resetQuestionRotation} className="primary-button">
            <RefreshCw className="h-4 w-4" />
            Reset question rotation
          </button>
        </div>
      </Modal>
    </div>
  );
};
