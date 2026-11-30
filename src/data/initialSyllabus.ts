import {
  Chapter,
  ChapterChecklist,
  ClassLevel,
  Habit,
  JeeAppData,
  RevisionStageRecord,
  Subject,
  TimerState,
  UserSettings,
} from '../types/jee';
import { getTodayStr } from '../utils/dateUtils';
import syllabusData from './syllabus.json';

type SyllabusChapterSeed = Pick<
  Chapter,
  'id' | 'name' | 'subject' | 'classLevel' | 'jeeMain' | 'jeeAdvanced'
>;

export const SYLLABUS_CHAPTERS = syllabusData.chapters as SyllabusChapterSeed[];
export const SYLLABUS_SOURCE_VERSION = syllabusData.sourceVersion;

export const DEFAULT_CHECKLIST = (): ChapterChecklist => ({
  theory: false,
  coachingNotes: false,
  moduleLevel1: false,
  moduleLevel2: false,
  moduleLevel3: false,
  jeeMainPyqs: false,
  revision1: false,
  revision2: false,
  revision3: false,
});

export const DEFAULT_REVISION_STAGES = (): RevisionStageRecord[] => [
  { stage: 1, completed: false, completedDate: null },
  { stage: 2, completed: false, completedDate: null },
  { stage: 3, completed: false, completedDate: null },
  { stage: 4, completed: false, completedDate: null },
  { stage: 5, completed: false, completedDate: null },
];

export function createInitialChapters(): Chapter[] {
  return SYLLABUS_CHAPTERS.map((item) => ({
    id: item.id,
    name: item.name,
    subject: item.subject,
    classLevel: item.classLevel,
    jeeMain: item.jeeMain,
    jeeAdvanced: item.jeeAdvanced,
    isExtended: !item.jeeMain && !item.jeeAdvanced,
    includeInMockExams: true,
    examSpecificNote: '',
    isCustom: false,
    checklist: DEFAULT_CHECKLIST(),
    status: 'Not Started',
    completionDate: null,
    personalNotes: '',
    lastRevisionDate: null,
    nextRevisionDate: null,
    revisionStages: DEFAULT_REVISION_STAGES(),
  }));
}

export function createDefaultHabits(): Habit[] {
  const now = new Date().toISOString();
  const specs: { title: string; subject: Habit['subject'] }[] = [
    { title: 'Wake up on time', subject: 'General' },
    { title: 'Complete daily study target', subject: 'General' },
    { title: 'Practice Mathematics', subject: 'Mathematics' },
    { title: 'Practice Physics', subject: 'Physics' },
    { title: 'Revise Chemistry', subject: 'Chemistry' },
    { title: 'Solve PYQs', subject: 'General' },
    { title: 'Complete pending tasks', subject: 'General' },
    { title: 'Sleep on time', subject: 'General' },
  ];
  return specs.map((h, i) => ({
    id: `hab_default_${i + 1}`,
    title: h.title,
    subject: h.subject,
    isDefault: true,
    completedDates: [],
    createdAt: now,
  }));
}

export const DEFAULT_SETTINGS: UserSettings = {
  studentName: 'JEE Aspirant',
  parentConnect: null,
  targetExamYear: '2027',
  dailyStudyTargetHours: 8,
  weeklyStudyTargetHours: 56,
  preferredSchedule: '06:00 – 22:30 (Morning Concept + Evening Problem Solving)',
  revisionIntervals: [1, 3, 7, 15, 30],
  syllabusVersion: SYLLABUS_SOURCE_VERSION.label,
  theme: 'light',
};

export const DEFAULT_TIMER_STATE: TimerState = {
  status: 'idle',
  subject: 'Physics',
  chapterId: null,
  topic: '',
  studyType: 'Theory',
  startedAtMs: null,
  accumulatedSeconds: 0,
  sessionStartTimeStr: null,
  sessionDateStr: null,
};

export function createInitialAppData(): JeeAppData {
  return {
    schemaVersion: 3,
    lastUpdated: getTodayStr(),
    settings: { ...DEFAULT_SETTINGS },
    chapters: createInitialChapters(),
    sessions: [],
    tasks: [],
    backlog: [],
    mockTests: [],
    habits: createDefaultHabits(),
    events: [],
    notes: [],
    resources: [],
    timer: { ...DEFAULT_TIMER_STATE },
    customChecklistColumns: [],
  };
}
