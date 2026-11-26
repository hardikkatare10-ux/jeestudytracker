export type QuestionBankExam = 'JEE Main' | 'JEE Advanced';
export type QuestionOption = 'A' | 'B' | 'C' | 'D';

export interface QuestionBankQuestion {
  id: string;
  exam: QuestionBankExam;
  subject: 'Physics' | 'Chemistry' | 'Mathematics';
  chapter: string;
  questionType: string;
  question: string;
  options: Record<QuestionOption, string>;
  correctOption: QuestionOption;
  correctAnswer: string;
  solution: string;
  sourceGroup: string | null;
  isOfficialPyq: boolean | null;
  origin: string | null;
}
