export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';
export type ClassLevel = '11' | '12';
export type ExamCoverage = 'Both' | 'JEE Main Only' | 'JEE Advanced Only';
export type ChapterStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Needs Revision';

export interface ChapterChecklist {
  theory: boolean;
  coachingNotes: boolean;
  moduleLevel1: boolean;
  moduleLevel2: boolean;
  moduleLevel3: boolean;
  jeeMainPyqs: boolean;
  revision1: boolean;
  revision2: boolean;
  revision3: boolean;
}

export interface CustomChecklistColumn {
  id: string;
  label: string;
}

export interface RevisionStageRecord {
  stage: 1 | 2 | 3 | 4 | 5;
  completed: boolean;
  completedDate: string | null;
}

export interface Chapter {
  id: string;
  name: string;
  subject: Subject;
  classLevel: ClassLevel;
  jeeMain: boolean;
  jeeAdvanced: boolean;
  isExtended: boolean;
  includeInMockExams: boolean;
  examSpecificNote: string;
  isCustom: boolean;
  checklist: ChapterChecklist;
  customChecklist?: Record<string, boolean>;
  status: ChapterStatus;
  completionDate: string | null;
  personalNotes: string;
  lastRevisionDate: string | null;
  nextRevisionDate: string | null;
  revisionStages: RevisionStageRecord[];
  customIntervals?: [number, number, number, number, number];
}

export type StudyType = 'Theory' | 'Practice' | 'PYQs' | 'Revision' | 'Mock Test';

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  subject: Subject;
  chapterId: string | null;
  chapterName: string;
  topic: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMinutes: number;
  durationSeconds?: number;
  studyType: StudyType;
  productivityRating: 1 | 2 | 3 | 4 | 5;
  notes: string;
  createdAt: string;
}

export interface TimerState {
  status: 'idle' | 'running' | 'paused';
  owner?: 'website' | 'extension' | null;
  subject: Subject;
  chapterId: string | null;
  chapterName?: string;
  sessionId?: string;
  recoveredAfterRestart?: boolean;
  topic: string;
  studyType: StudyType;
  startedAtMs: number | null;
  accumulatedSeconds: number;
  sessionStartTimeStr: string | null;
  sessionDateStr: string | null;
}

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface DailyTask {
  id: string;
  title: string;
  subject: Subject | 'General';
  chapterId: string | null;
  chapterName: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  status: TaskStatus;
  completedAt: string | null;
  createdAt: string;
}

export type BacklogStatus = 'Pending' | 'Completed';

export interface BacklogLecture {
  id: string;
  subject: Subject;
  chapterId: string | null;
  chapterName: string;
  lectureNumber: number;
  lectureTitle: string;
  estimatedMinutes: number;
  deadline: string; // YYYY-MM-DD
  status: BacklogStatus;
  completedAt: string | null;
  createdAt: string;
}

export type ExamType = 'JEE Main' | 'JEE Advanced' | 'Chapter Test' | 'Full Syllabus Test';

export interface MockTest {
  id: string;
  testName: string;
  testDate: string; // YYYY-MM-DD
  examType: ExamType;
  physicsMarks: number;
  chemistryMarks: number;
  mathematicsMarks: number;
  totalMarks: number;
  maxMarks: number;
  correctQuestions: number;
  incorrectQuestions: number;
  unattemptedQuestions: number;
  accuracyPercent: number;
  percentile: number | null;
  rank: number | null;
  notes: string;
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  subject: Subject | 'General';
  isDefault: boolean;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: string;
}

export type CalendarEventType = 'Important Date' | 'Personal Deadline' | 'Reminder' | 'Study Block';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  type: CalendarEventType;
  subject: Subject | 'General';
  description: string;
  reminderEnabled: boolean;
  completed: boolean;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  subject: Subject | 'General';
  chapterId: string | null;
  chapterName: string;
  pinned: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface ResourceLink {
  id: string;
  title: string;
  url: string;
  subject: Subject | 'General';
  chapterId: string | null;
  chapterName: string;
  category: 'Lecture' | 'Notes' | 'PYQs' | 'Practice' | 'Reference';
  createdAt: string;
}

export interface UserSettings {
  studentName: string;
  parentConnect: ParentConnectDetails | null;
  targetExamYear: string;
  dailyStudyTargetHours: number;
  weeklyStudyTargetHours: number;
  preferredSchedule: string;
  revisionIntervals: [number, number, number, number, number];
  syllabusVersion: string;
  theme: 'light' | 'dark' | 'blue-dark' | 'blue-light';
}

export interface ParentConnectDetails {
  studentName: string;
  studentMobile: string;
  parentName: string;
  parentWhatsAppMobile: string;
}

export interface JeeAppData {
  schemaVersion: number;
  lastUpdated: string;
  syncRevision?: number;
  settings: UserSettings;
  chapters: Chapter[];
  sessions: StudySession[];
  tasks: DailyTask[];
  backlog: BacklogLecture[];
  mockTests: MockTest[];
  habits: Habit[];
  events: CalendarEvent[];
  notes: NoteItem[];
  resources: ResourceLink[];
  timer: TimerState;
  customChecklistColumns?: CustomChecklistColumn[];
}
