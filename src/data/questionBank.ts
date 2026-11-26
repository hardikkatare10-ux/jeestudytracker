import { QuestionBankExam, QuestionBankQuestion } from '../types/questionBank';

const optionKeys = ['A', 'B', 'C', 'D'] as const;
let combinedBankPromise: Promise<QuestionBankQuestion[]> | null = null;

function isQuestionOption(value: unknown): value is (typeof optionKeys)[number] {
  return typeof value === 'string' && optionKeys.includes(value as (typeof optionKeys)[number]);
}

function isQuestionBankQuestion(value: unknown): value is QuestionBankQuestion {
  if (typeof value !== 'object' || value === null) return false;
  const question = value as Record<string, unknown>;
  const options = question.options;

  return (
    typeof question.id === 'string' &&
    (question.exam === 'JEE Main' || question.exam === 'JEE Advanced') &&
    (question.subject === 'Physics' ||
      question.subject === 'Chemistry' ||
      question.subject === 'Mathematics') &&
    typeof question.chapter === 'string' &&
    typeof question.questionType === 'string' &&
    typeof question.question === 'string' &&
    typeof options === 'object' &&
    options !== null &&
    optionKeys.every((key) => typeof (options as Record<string, unknown>)[key] === 'string') &&
    isQuestionOption(question.correctOption) &&
    typeof question.correctAnswer === 'string' &&
    typeof question.solution === 'string' &&
    (typeof question.sourceGroup === 'string' || question.sourceGroup === null) &&
    (typeof question.isOfficialPyq === 'boolean' || question.isOfficialPyq === null) &&
    (typeof question.origin === 'string' || question.origin === null)
  );
}

async function fetchCombinedQuestionBank(signal?: AbortSignal): Promise<QuestionBankQuestion[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/question-bank/jee-question-bank.json`, {
    signal,
  });
  if (!response.ok) {
    throw new Error(`Could not load the combined question bank (${response.status} ${response.statusText})`);
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error('The combined question bank has an invalid JSON format');
  }

  const ids = new Set<string>();
  return payload.map((question, index) => {
    if (!isQuestionBankQuestion(question)) {
      throw new Error(`The combined question bank contains an invalid question at index ${index}`);
    }
    if (ids.has(question.id)) throw new Error(`The combined question bank contains duplicate ID "${question.id}".`);
    ids.add(question.id);
    return question;
  });
}

export async function loadQuestionBank(
  exam: QuestionBankExam,
  signal?: AbortSignal,
): Promise<QuestionBankQuestion[]> {
  if (signal) {
    return (await fetchCombinedQuestionBank(signal)).filter((question) => question.exam === exam);
  }

  if (!combinedBankPromise) {
    combinedBankPromise = fetchCombinedQuestionBank().catch((error: unknown) => {
      combinedBankPromise = null;
      throw error;
    });
  }
  const questions = await combinedBankPromise;
  const examQuestions = questions.filter((question) => question.exam === exam);
  if (examQuestions.length === 0) throw new Error(`The combined question bank has no ${exam} questions.`);
  return examQuestions;
}
