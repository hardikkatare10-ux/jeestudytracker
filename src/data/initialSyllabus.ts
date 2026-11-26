import {
  Chapter,
  ChapterChecklist,
  ClassLevel,
  ExamCoverage,
  Habit,
  JeeAppData,
  RevisionStageRecord,
  Subject,
  TimerState,
  UserSettings,
} from '../types/jee';
import { getTodayStr } from '../utils/dateUtils';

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

interface SeedChapterSpec {
  name: string;
  subject: Subject;
  classLevel: ClassLevel;
  examCoverage: ExamCoverage;
}

// Official JEE Main 2027 Paper 1 (B.E./B.Tech.) Syllabus — Chapter/Unit Names Only
const RAW_SYLLABUS: SeedChapterSpec[] = [
  // PHYSICS — CLASS 11 (10 chapters)
  { name: 'Units and Measurements', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Kinematics', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Laws of Motion', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Work, Energy and Power', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Rotational Motion', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Gravitation', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Properties of Solids and Liquids', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Thermodynamics', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Kinetic Theory of Gases', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Oscillations and Waves', subject: 'Physics', classLevel: '11', examCoverage: 'Both' },

  // PHYSICS — CLASS 12 (10 chapters)
  { name: 'Electrostatics', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Current Electricity', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Magnetic Effects of Current and Magnetism', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Electromagnetic Induction and Alternating Currents', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Electromagnetic Waves', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Optics', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Dual Nature of Matter and Radiation', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Atoms and Nuclei', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Electronic Devices', subject: 'Physics', classLevel: '12', examCoverage: 'JEE Main Only' },
  { name: 'Experimental Skills', subject: 'Physics', classLevel: '12', examCoverage: 'Both' },

  // CHEMISTRY — CLASS 11 (15 chapters)
  { name: 'Some Basic Concepts in Chemistry', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Atomic Structure', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Chemical Bonding and Molecular Structure', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Chemical Thermodynamics', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Solutions', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Equilibrium', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Redox Reactions and Electrochemistry', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Chemical Kinetics', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Classification of Elements and Periodicity in Properties', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'p-Block Elements', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'd- and f-Block Elements', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Coordination Compounds', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Purification and Characterisation of Organic Compounds', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Some Basic Principles of Organic Chemistry', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },
  { name: 'Hydrocarbons', subject: 'Chemistry', classLevel: '11', examCoverage: 'Both' },

  // CHEMISTRY — CLASS 12 (5 chapters)
  { name: 'Organic Compounds Containing Halogens', subject: 'Chemistry', classLevel: '12', examCoverage: 'Both' },
  { name: 'Organic Compounds Containing Oxygen', subject: 'Chemistry', classLevel: '12', examCoverage: 'Both' },
  { name: 'Organic Compounds Containing Nitrogen', subject: 'Chemistry', classLevel: '12', examCoverage: 'Both' },
  { name: 'Biomolecules', subject: 'Chemistry', classLevel: '12', examCoverage: 'Both' },
  { name: 'Principles Related to Practical Chemistry', subject: 'Chemistry', classLevel: '12', examCoverage: 'Both' },

  // MATHEMATICS — CLASS 11 (8 chapters)
  { name: 'Sets, Relations and Functions', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Complex Numbers and Quadratic Equations', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Permutations and Combinations', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Binomial Theorem and Its Simple Applications', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Sequence and Series', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Coordinate Geometry', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Three Dimensional Geometry', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },
  { name: 'Trigonometry', subject: 'Mathematics', classLevel: '11', examCoverage: 'Both' },

  // MATHEMATICS — CLASS 12 (6 chapters)
  { name: 'Matrices and Determinants', subject: 'Mathematics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Limit, Continuity and Differentiability', subject: 'Mathematics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Integral Calculus', subject: 'Mathematics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Differential Equations', subject: 'Mathematics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Vector Algebra', subject: 'Mathematics', classLevel: '12', examCoverage: 'Both' },
  { name: 'Statistics and Probability', subject: 'Mathematics', classLevel: '12', examCoverage: 'Both' },
];

export function createInitialChapters(): Chapter[] {
  return RAW_SYLLABUS.map((item, idx) => ({
    id: `ch_${item.subject.toLowerCase().slice(0, 3)}_${item.classLevel}_${idx + 1}`,
    name: item.name,
    subject: item.subject,
    classLevel: item.classLevel,
    examCoverage: item.examCoverage,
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
  targetExamYear: '2027',
  dailyStudyTargetHours: 8,
  weeklyStudyTargetHours: 56,
  preferredSchedule: '06:00 – 22:30 (Morning Concept + Evening Problem Solving)',
  revisionIntervals: [1, 3, 7, 15, 30],
  syllabusVersion: 'JEE MAIN 2027',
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
    schemaVersion: 2,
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
