import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createInitialAppData,
  createInitialChapters,
  DEFAULT_CHECKLIST,
  DEFAULT_REVISION_STAGES,
  DEFAULT_TIMER_STATE,
  SYLLABUS_SOURCE_VERSION,
} from '../data/initialSyllabus';
import { clearMockExamState } from '../data/mockExamStorage';
import {
  BacklogLecture,
  CalendarEvent,
  Chapter,
  ChapterChecklist,
  ClassLevel,
  ChapterStatus,
  DailyTask,
  Habit,
  JeeAppData,
  MockTest,
  NoteItem,
  ResourceLink,
  StudySession,
  StudyType,
  Subject,
  TimerState,
  UserSettings,
} from '../types/jee';
import { addDays, generateId, getAccumulatedActiveSeconds, getNowTimeStr, getTodayStr } from '../utils/dateUtils';
import { getChapterProgressState } from '../utils/calculations';

const STORAGE_KEY = 'jee_command_center_v1';

function requestExtensionTimer(
  type: 'RESERVE_WEBSITE_TIMER' | 'UPDATE_WEBSITE_TIMER',
  timer: TimerState
): Promise<{ ok: boolean; error?: string } | null> {
  if (document.documentElement.dataset.jeeStudyExtensionBridge !== 'ready') {
    return Promise.resolve(null);
  }

  const requestId = generateId('timer-lock');
  return new Promise((resolve) => {
    const handleMessage = (event: MessageEvent) => {
      const message = event.data;
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        message?.source !== 'jee-study-extension' ||
        message?.type !== 'TIMER_LOCK_RESULT' ||
        message?.requestId !== requestId
      ) return;
      window.clearTimeout(timeout);
      window.removeEventListener('message', handleMessage);
      resolve({ ok: Boolean(message.ok), error: message.error });
    };
    const timeout = window.setTimeout(() => {
      window.removeEventListener('message', handleMessage);
      resolve({ ok: false, error: 'Could not confirm the extension timer lock. Please try again.' });
    }, 5000);
    window.addEventListener('message', handleMessage);
    window.postMessage({
      source: 'jee-study-website',
      type,
      requestId,
      timer,
    }, window.location.origin);
  });
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

function normalizeChecklist(rawInput: unknown): ChapterChecklist {
  const raw = (rawInput || {}) as Record<string, boolean | undefined>;
  const hasPracticeOnly = raw.practiceProblems === true && raw.moduleLevel1 === undefined;
  return {
    theory: Boolean(raw.theory),
    coachingNotes: Boolean(raw.coachingNotes),
    moduleLevel1: Boolean(raw.moduleLevel1 ?? hasPracticeOnly),
    moduleLevel2: Boolean(raw.moduleLevel2),
    moduleLevel3: Boolean(raw.moduleLevel3),
    jeeMainPyqs: Boolean(raw.jeeMainPyqs),
    revision1: Boolean(raw.revision1),
    revision2: Boolean(raw.revision2),
    revision3: Boolean(raw.revision3),
  };
}

function normalizeChapters(chapters: Chapter[]): Chapter[] {
  return chapters.map((stored) => {
    const legacy = stored as Chapter & { examCoverage?: string };
    const { examCoverage, ...chapter } = legacy;
    const jeeMain =
      typeof legacy.jeeMain === 'boolean'
        ? legacy.jeeMain
        : examCoverage === 'Both' || examCoverage === 'JEE Main Only';
    const jeeAdvanced =
      typeof legacy.jeeAdvanced === 'boolean'
        ? legacy.jeeAdvanced
        : examCoverage === 'Both' || examCoverage === 'JEE Advanced Only';

    return {
      ...chapter,
      jeeMain,
      jeeAdvanced,
      isExtended:
        typeof legacy.isExtended === 'boolean'
          ? legacy.isExtended
          : !jeeMain && !jeeAdvanced,
      includeInMockExams:
        typeof legacy.includeInMockExams === 'boolean' ? legacy.includeInMockExams : true,
      checklist: normalizeChecklist(legacy.checklist),
      customChecklist:
        legacy.customChecklist && typeof legacy.customChecklist === 'object'
          ? legacy.customChecklist
          : {},
    };
  });
}

const CHAPTER_MIGRATION_ALIASES: Record<string, string[]> = {
  'Physics::laws of motion': ["Newton's Laws of Motion", 'Friction'],
  'Physics::work, energy and power': ['Work, Power and Energy'],
  'Physics::properties of solids and liquids': [
    'Mechanical Properties of Solids',
    'Mechanical Properties of Fluids',
    'Thermal Properties of Matter',
  ],
  'Physics::oscillations and waves': ['Simple Harmonic Motion', 'Waves'],
  'Physics::magnetic effects of current and magnetism': [
    'Moving Charges and Magnetism',
    'Magnetism and Matter',
  ],
  'Physics::electromagnetic induction and alternating currents': [
    'Electromagnetic Induction',
    'Alternating Current',
  ],
  'Physics::optics': ['Ray Optics', 'Wave Optics'],
  'Physics::dual nature of matter and radiation': ['Dual Nature of Radiation and Matter'],
  'Physics::atoms and nuclei': ['Atoms', 'Nuclei'],
  'Physics::electronic devices': ['Semiconductor Electronics'],
  'Physics::experimental skills': ['Errors in Measurement', 'Current Electricity'],
  'Chemistry::some basic concepts in chemistry': [
    'Some Basic Concepts of Chemistry (Mole Concept)',
  ],
  'Chemistry::chemical bonding and molecular structure': ['Chemical Bonding'],
  'Chemistry::equilibrium': ['Chemical Equilibrium', 'Ionic Equilibrium'],
  'Chemistry::redox reactions and electrochemistry': ['Redox Reactions', 'Electrochemistry'],
  'Chemistry::purification and characterisation of organic compounds': [
    'Purification of Organic Compounds',
    'Qualitative Analysis',
    'Quantitative Analysis',
  ],
  'Chemistry::some basic principles of organic chemistry': [
    'General Organic Chemistry (GOC)',
    'Isomerism',
    'Reaction Mechanism',
  ],
  'Chemistry::classification of elements and periodicity in properties': [
    'Classification of Elements and Periodicity',
  ],
  'Chemistry::organic compounds containing halogens': ['Haloalkanes', 'Haloarenes'],
  'Chemistry::organic compounds containing oxygen': [
    'Alcohols',
    'Phenols',
    'Ethers',
    'Aldehydes',
    'Ketones',
    'Carboxylic Acids',
  ],
  'Chemistry::organic compounds containing nitrogen': ['Amines'],
  'Chemistry::principles related to practical chemistry': [
    'Qualitative Analysis',
    'Quantitative Analysis',
    'Salt Analysis',
    'Practical Chemistry',
  ],
  'Mathematics::sets, relations and functions': ['Sets', 'Relations and Functions'],
  'Mathematics::complex numbers and quadratic equations': [
    'Complex Numbers',
    'Quadratic Equations',
  ],
  'Mathematics::binomial theorem and its simple applications': ['Binomial Theorem'],
  'Mathematics::coordinate geometry': [
    'Straight Lines',
    'Circles',
    'Parabola',
    'Ellipse',
    'Hyperbola',
  ],
  'Mathematics::three dimensional geometry': ['Three-Dimensional Geometry'],
  'Mathematics::trigonometry': [
    'Trigonometric Ratios and Identities',
    'Trigonometric Equations',
    'Inverse Trigonometric Functions',
  ],
  'Mathematics::matrices and determinants': ['Matrices', 'Determinants'],
  'Mathematics::limit, continuity and differentiability': [
    'Limits',
    'Continuity',
    'Differentiability',
    'Differentiation',
  ],
  'Mathematics::integral calculus': [
    'Indefinite Integration',
    'Definite Integration',
    'Area Under Curves',
  ],
  'Mathematics::statistics and probability': ['Statistics', 'Probability'],
  'Mathematics::vector algebra': ['Vectors'],
};

function migrationTargetNames(chapter: Chapter, freshChapters: Chapter[]): string[] {
  const exactNames = freshChapters
    .filter(
      (candidate) =>
        candidate.subject === chapter.subject &&
        candidate.name.trim().toLowerCase() === chapter.name.trim().toLowerCase(),
    )
    .map((candidate) => candidate.name);
  if (exactNames.length > 0) return exactNames;
  return CHAPTER_MIGRATION_ALIASES[
    `${chapter.subject}::${chapter.name.trim().toLowerCase()}`
  ] || [];
}

function chooseMigrationTarget(targets: Chapter[], context: string): Chapter | undefined {
  const value = context.toLowerCase();
  const targetHints: Record<string, RegExp> = {
    'Friction': /friction|rough|coefficient of kinetic/,
    'Alternating Current': /alternating current|\bac\b|rms|impedance|transformer/,
    'Electromagnetic Induction': /induction|induced|flux|emf/,
    'Wave Optics': /interference|diffraction|polarisation|wave optics/,
    'Ray Optics': /lens|mirror|ray optics/,
    'Nuclei': /radioactive|nuclear|half.life|nucleus/,
    'Atoms': /atom|bohr|spectr/,
    'Ionic Equilibrium': /\bionic\b|ph|buffer|ksp|solubility product/,
    'Chemical Equilibrium': /equilibrium|kc|le chatelier/,
    'Haloarenes': /haloarene|aryl halide/,
    'Haloalkanes': /haloalkane|alkyl halide/,
    'Phenols': /phenol/,
    'Ethers': /ether/,
    'Alcohols': /alcohol/,
    'Aldehydes': /aldehyde/,
    'Ketones': /ketone/,
    'Carboxylic Acids': /carboxylic acid/,
    'Amines': /amine/,
    'Circles': /circle/,
    'Parabola': /parabola/,
    'Ellipse': /ellipse/,
    'Hyperbola': /hyperbola/,
    'Straight Lines': /straight line|slope|line/,
    'Inverse Trigonometric Functions': /inverse trig|arctan|arcsin|arccos/,
    'Trigonometric Equations': /trig equation|solve.*sin|solve.*cos|solve.*tan/,
    'Trigonometric Ratios and Identities': /trig|sin|cos|tan/,
    'Area Under Curves': /area/,
    'Definite Integration': /definite|bounds|from .* to/,
    'Indefinite Integration': /integral|antiderivative/,
    'Differentiation': /derivative|differentiat|f['′]/,
    'Differentiability': /differentiab/,
    'Continuity': /continuity|continuous/,
    'Limits': /limit/,
    'Determinants': /determinant|det\b/,
    'Matrices': /matrix|matrices/,
    'Sets': /\bsets?\b/,
    'Relations and Functions': /relation|function/,
    'General Organic Chemistry (GOC)': /organic|goc|inductive|resonance|carbocation/,
    'Isomerism': /isomer/,
    'Reaction Mechanism': /mechanism|sn1|sn2|e1|e2/,
    'Purification of Organic Compounds': /purif|crystall|distill|chromatograph/,
    'Qualitative Analysis': /qualitative|anion|cation|salt/,
    'Quantitative Analysis': /quantitative|titr|impur|purity|estimation/,
    'Salt Analysis': /salt|cation|anion/,
    'Practical Chemistry': /practical|experiment/,
  };
  return targets.find((target) => targetHints[target.name]?.test(value)) || targets[0];
}

function copyChapterProgress(target: Chapter, old: Chapter): Chapter {
  const oldChecklist = normalizeChecklist(old.checklist);
  const checklist: ChapterChecklist = {
    theory: oldChecklist.theory || target.checklist.theory,
    coachingNotes: oldChecklist.coachingNotes || target.checklist.coachingNotes,
    moduleLevel1: oldChecklist.moduleLevel1 || target.checklist.moduleLevel1,
    moduleLevel2: oldChecklist.moduleLevel2 || target.checklist.moduleLevel2,
    moduleLevel3: oldChecklist.moduleLevel3 || target.checklist.moduleLevel3,
    jeeMainPyqs: oldChecklist.jeeMainPyqs || target.checklist.jeeMainPyqs,
    revision1: oldChecklist.revision1 || target.checklist.revision1,
    revision2: oldChecklist.revision2 || target.checklist.revision2,
    revision3: oldChecklist.revision3 || target.checklist.revision3,
  };
  return {
    ...target,
    checklist,
    customChecklist: { ...target.customChecklist, ...old.customChecklist },
    status: old.status === 'Completed' || (target.status === 'Not Started' && old.status === 'In Progress')
      ? old.status
      : target.status,
    completionDate: old.completionDate ?? target.completionDate,
    personalNotes: old.personalNotes || target.personalNotes,
    lastRevisionDate: old.lastRevisionDate ?? target.lastRevisionDate,
    nextRevisionDate: old.nextRevisionDate ?? target.nextRevisionDate,
    revisionStages: Array.isArray(old.revisionStages) ? old.revisionStages : target.revisionStages,
    customIntervals: old.customIntervals ?? target.customIntervals,
  };
}

export function migrateDataToV3(parsed: Partial<JeeAppData>): JeeAppData {
  const fallback = createInitialAppData();
  const baseSettings: UserSettings = { ...fallback.settings, ...(parsed.settings || {}) };
  const rawChapters = Array.isArray(parsed.chapters) ? parsed.chapters : [];
  const rawSessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  const rawBacklog = Array.isArray(parsed.backlog) ? parsed.backlog : [];
  const rawMockTests = Array.isArray(parsed.mockTests) ? parsed.mockTests : [];
  const rawHabits =
    Array.isArray(parsed.habits) && parsed.habits.length > 0 ? parsed.habits : fallback.habits;
  const rawEvents = Array.isArray(parsed.events) ? parsed.events : [];
  const rawNotes = Array.isArray(parsed.notes) ? parsed.notes : [];
  const rawResources = Array.isArray(parsed.resources) ? parsed.resources : [];
  const rawCustomCols = Array.isArray(parsed.customChecklistColumns)
    ? parsed.customChecklistColumns
    : [];
  const rawTimer = parsed.timer
    ? { ...DEFAULT_TIMER_STATE, ...parsed.timer }
    : { ...DEFAULT_TIMER_STATE };
  if (rawTimer.status !== 'idle' && !rawTimer.sessionId) {
    rawTimer.sessionId = generateId('ses');
  }

  if ((parsed.schemaVersion ?? 1) >= 3 && rawChapters.length > 0) {
    return {
      schemaVersion: parsed.schemaVersion ?? 3,
      lastUpdated: parsed.lastUpdated ?? fallback.lastUpdated,
      syncRevision: parsed.syncRevision,
      settings: baseSettings,
      chapters: normalizeChapters(rawChapters),
      sessions: rawSessions,
      tasks: rawTasks,
      backlog: rawBacklog,
      mockTests: rawMockTests,
      habits: rawHabits,
      events: rawEvents,
      notes: rawNotes,
      resources: rawResources,
      timer: rawTimer,
      customChecklistColumns: rawCustomCols,
    };
  }

  const norm = (s: string) => s.trim().toLowerCase();
  const freshChapters = createInitialChapters();
  const migratedById = new Map(freshChapters.map((chapter) => [chapter.id, chapter]));
  const oldChapterTargets = new Map<string, Chapter[]>();
  const legacyChapterById = new Map(rawChapters.map((chapter) => [chapter.id, chapter]));
  const customChapters: Chapter[] = [];
  const existingKeys = new Set(
    freshChapters.map((chapter) => `${chapter.subject}::${chapter.classLevel}::${norm(chapter.name)}`),
  );

  rawChapters.forEach((old) => {
    const targetNames = migrationTargetNames(old, freshChapters);
    const targets = targetNames
      .map((name) =>
        freshChapters.find(
          (chapter) => chapter.subject === old.subject && norm(chapter.name) === norm(name),
        ),
      )
      .filter((chapter): chapter is Chapter => Boolean(chapter));

    if (old.isCustom && targets.length === 0) {
      const normalizedCustom = normalizeChapters([old])[0];
      const key = `${old.subject}::${old.classLevel}::${norm(old.name)}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        customChapters.push(normalizedCustom);
        oldChapterTargets.set(old.id, [normalizedCustom]);
      }
      return;
    }

    if (targets.length > 0) {
      oldChapterTargets.set(old.id, targets);
      targets.forEach((target) => {
        const current = migratedById.get(target.id) || target;
        migratedById.set(target.id, copyChapterProgress(current, old));
      });
    } else {
      const preserved = { ...normalizeChapters([old])[0], isCustom: true };
      const key = `${old.subject}::${old.classLevel}::${norm(old.name)}`;
      const existing = migratedChapters.find(
        (chapter) =>
          chapter.subject === old.subject &&
          chapter.classLevel === old.classLevel &&
          norm(chapter.name) === norm(old.name),
      );
      if (existing) {
        oldChapterTargets.set(old.id, [existing]);
      } else {
        existingKeys.add(key);
        customChapters.push(preserved);
        oldChapterTargets.set(old.id, [preserved]);
      }
    }
  });

  const migratedChapters = [
    ...freshChapters.map((chapter) => migratedById.get(chapter.id) || chapter),
    ...customChapters,
  ];

  const resolveChapterReference = (
    chapterId: string | null,
    context: string,
  ): Chapter | undefined => {
    if (!chapterId) return undefined;
    const targets = oldChapterTargets.get(chapterId);
    if (!targets) return undefined;
    const old = legacyChapterById.get(chapterId);
    if (old?.isCustom && targets[0]?.id === old.id) return targets[0];
    return chooseMigrationTarget(targets, context);
  };
  const remapRecords = <T extends { chapterId: string | null; chapterName: string }>(
    records: T[],
    getContext: (record: T) => string,
  ): T[] =>
    records.map((record) => {
      const target = resolveChapterReference(record.chapterId, getContext(record));
      return target
        ? { ...record, chapterId: target.id, chapterName: target.name }
        : record;
    });

  const remapSingleChapterId = (chapterId: string | null, context: string) =>
    resolveChapterReference(chapterId, context)?.id ?? chapterId;

  const knownOldDefaultVersions = new Set([
    'JEE MAIN 2027',
    'JEE MAIN 2026',
    '2026-27 OFFICIAL JEE SYLLABUS',
  ]);
  const migratedSyllabusVersion = knownOldDefaultVersions.has(
    baseSettings.syllabusVersion.trim().toUpperCase(),
  )
    ? SYLLABUS_SOURCE_VERSION.label
    : baseSettings.syllabusVersion;

  return {
    schemaVersion: 3,
    lastUpdated: parsed.lastUpdated ?? fallback.lastUpdated,
    syncRevision: parsed.syncRevision,
    settings: { ...baseSettings, syllabusVersion: migratedSyllabusVersion },
    chapters: migratedChapters,
    sessions: remapRecords(rawSessions, (record) => `${record.topic} ${record.notes}`),
    tasks: remapRecords(rawTasks, (record) => record.title),
    backlog: remapRecords(rawBacklog, (record) => `${record.lectureTitle} ${record.lectureNumber}`),
    mockTests: rawMockTests,
    habits: rawHabits,
    events: rawEvents,
    notes: remapRecords(rawNotes, (record) => `${record.title} ${record.content}`),
    resources: remapRecords(rawResources, (record) => `${record.title} ${record.category}`),
    timer: {
      ...rawTimer,
      chapterId: remapSingleChapterId(rawTimer.chapterId, rawTimer.topic),
    },
    customChecklistColumns: rawCustomCols,
  };
}

interface StoredAppDataLoad {
  data: JeeAppData;
  recoveryRequired: boolean;
}

function loadFromStorage(): StoredAppDataLoad {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { data: createInitialAppData(), recoveryRequired: false };
    }
    const parsed = JSON.parse(raw) as Partial<JeeAppData>;
    return { data: migrateDataToV3(parsed), recoveryRequired: false };
  } catch {
    return { data: createInitialAppData(), recoveryRequired: true };
  }
}

interface AppContextValue {
  data: JeeAppData;
  storageRecoveryRequired: boolean;
  toasts: ToastMessage[];
  confirmState: ConfirmOptions | null;
  dismissToast: (id: string) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  requestConfirm: (opts: ConfirmOptions) => void;
  closeConfirm: () => void;

  // Chapter actions
  toggleChapterChecklistItem: (chapterId: string, key: keyof ChapterChecklist) => void;
  toggleCustomChecklistItem: (chapterId: string, columnId: string) => void;
  addCustomChecklistColumn: (label: string) => { ok: boolean; error?: string };
  deleteCustomChecklistColumn: (columnId: string) => void;
  resetSyllabusProgress: () => void;
  updateChapter: (chapterId: string, patch: Partial<Chapter>) => void;
  addCustomChapter: (input: {
    name: string;
    subject: Subject;
    classLevel: '11' | '12';
    jeeMain?: boolean;
    jeeAdvanced?: boolean;
    isExtended?: boolean;
    examSpecificNote?: string;
  }) => { ok: boolean; error?: string };
  deleteChapter: (chapterId: string) => void;
  markRevisionCompleted: (chapterId: string, stageNumber?: 1 | 2 | 3 | 4 | 5) => void;
  scheduleChapterRevision: (chapterId: string, nextDate: string) => void;

  // Study Session & Timer actions
  startTimer: (config: { subject: Subject; chapterId: string | null; topic: string; studyType: StudyType }) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  discardTimer: () => void;
  stopAndSaveTimer: (rating: 1 | 2 | 3 | 4 | 5, notes: string) => void;
  updateTimerConfig: (patch: Partial<Pick<TimerState, 'subject' | 'chapterId' | 'topic' | 'studyType'>>) => void;
  addSession: (session: Omit<StudySession, 'id' | 'createdAt'>) => void;
  updateSession: (id: string, patch: Partial<StudySession>) => void;
  deleteSession: (id: string) => void;

  // Daily Tasks
  addTask: (task: Omit<DailyTask, 'id' | 'createdAt' | 'completedAt'>) => void;
  updateTask: (id: string, patch: Partial<DailyTask>) => void;
  toggleTaskStatus: (id: string) => void;
  deleteTask: (id: string) => void;

  // Backlog
  addBacklogLecture: (item: Omit<BacklogLecture, 'id' | 'createdAt' | 'completedAt'>) => void;
  updateBacklogLecture: (id: string, patch: Partial<BacklogLecture>) => void;
  toggleBacklogStatus: (id: string) => void;
  deleteBacklogLecture: (id: string) => void;

  // Mock Tests
  addMockTest: (test: Omit<MockTest, 'id' | 'createdAt'>) => void;
  updateMockTest: (id: string, patch: Partial<MockTest>) => void;
  deleteMockTest: (id: string) => void;

  // Habits
  addHabit: (title: string, subject: Habit['subject']) => void;
  updateHabit: (id: string, patch: Partial<Pick<Habit, 'title' | 'subject'>>) => void;
  toggleHabitDate: (id: string, dateStr: string) => void;
  deleteHabit: (id: string) => void;

  // Calendar Events
  addEvent: (event: Omit<CalendarEvent, 'id' | 'createdAt'>) => void;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;

  // Notes & Resources
  addNote: (note: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  addResource: (resource: Omit<ResourceLink, 'id' | 'createdAt'>) => void;
  deleteResource: (id: string) => void;

  // Settings & Backup
  updateSettings: (patch: Partial<UserSettings>) => void;
  importAppData: (newData: JeeAppData) => void;
  resetAppData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const TimerClockContext = createContext<number | null>(null);

const TimerClockProvider: React.FC<{ timer: TimerState; children: React.ReactNode }> = ({
  timer,
  children,
}) => {
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    if (timer.status !== 'running') return;
    setNowTick(Date.now());
    const interval = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [timer.status]);

  const elapsedTimerSeconds = getAccumulatedActiveSeconds(timer, nowTick);

  return (
    <TimerClockContext.Provider value={elapsedTimerSeconds}>
      {children}
    </TimerClockContext.Provider>
  );
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialLoad] = useState(loadFromStorage);
  const [data, setData] = useState<JeeAppData>(initialLoad.data);
  const [storageRecoveryRequired, setStorageRecoveryRequired] = useState(initialLoad.recoveryRequired);
  const skipStoragePersistRef = useRef(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);

  useEffect(() => {
    const reloadAfterExtensionSync = () => {
      const loaded = loadFromStorage();
      setData(loaded.data);
      setStorageRecoveryRequired(loaded.recoveryRequired);
    };
    window.addEventListener('jee-extension-sync-updated', reloadAfterExtensionSync);
    return () => window.removeEventListener('jee-extension-sync-updated', reloadAfterExtensionSync);
  }, []);

  useEffect(() => {
    const reloadAfterOtherTabUpdate = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        skipStoragePersistRef.current = true;
        setData(migrateDataToV3(JSON.parse(event.newValue) as Partial<JeeAppData>));
        setStorageRecoveryRequired(false);
      } catch (error) {
        console.error('Could not reload JEE study data changed in another tab:', error);
      }
    };
    window.addEventListener('storage', reloadAfterOtherTabUpdate);
    return () => window.removeEventListener('storage', reloadAfterOtherTabUpdate);
  }, []);

  // Persist to LocalStorage automatically on every change
  useEffect(() => {
    if (storageRecoveryRequired) return;
    if (skipStoragePersistRef.current) {
      skipStoragePersistRef.current = false;
      return;
    }
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      let storedRevision = 0;
      if (stored) {
        try {
          storedRevision = Number((JSON.parse(stored) as Partial<JeeAppData>).syncRevision) || 0;
        } catch {
          storedRevision = 0;
        }
      }
      const payload: JeeAppData = {
        ...data,
        lastUpdated: getTodayStr(),
        syncRevision: Math.max(Date.now(), (Number(data.syncRevision) || 0) + 1, storedRevision + 1),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(new Event('jee-study-data-updated'));
    } catch (err) {
      console.error('Failed to persist JEE Command Center state:', err);
    }
  }, [data, storageRecoveryRequired]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    if (storageRecoveryRequired) {
      showToast('Saved app data could not be read. Import a backup or reset app data in Settings to resume saving.', 'warning');
    }
  }, [storageRecoveryRequired, showToast]);

  const requestConfirm = useCallback((opts: ConfirmOptions) => {
    setConfirmState(opts);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  // CHAPTER ACTIONS
  const toggleChapterChecklistItem = useCallback((chapterId: string, key: keyof ChapterChecklist) => {
    const today = getTodayStr();
    setData((prev) => {
      const customCols = prev.customChecklistColumns || [];
      return {
        ...prev,
        chapters: prev.chapters.map((ch) => {
          if (ch.id !== chapterId) return ch;
          const updatedChecklist = { ...ch.checklist, [key]: !ch.checklist[key] };
          const tempChapter = { ...ch, checklist: updatedChecklist };
          const state = getChapterProgressState(tempChapter, customCols);

          let nextStatus: ChapterStatus = ch.status;
          let completionDate = ch.completionDate;
          if (state === 'completed') {
            nextStatus = 'Completed';
            completionDate = completionDate || today;
          } else if (state === 'in_progress') {
            if (ch.status === 'Not Started' || ch.status === 'Completed') {
              nextStatus = 'In Progress';
            }
            if (ch.status === 'Completed') completionDate = null;
          } else {
            nextStatus = 'Not Started';
            completionDate = null;
          }

          // Sync revision stages 1..3 when revision1..3 toggled
          const updatedStages = ch.revisionStages.map((st) => {
            if (key === 'revision1' && st.stage === 1) {
              return { ...st, completed: updatedChecklist.revision1, completedDate: updatedChecklist.revision1 ? today : null };
            }
            if (key === 'revision2' && st.stage === 2) {
              return { ...st, completed: updatedChecklist.revision2, completedDate: updatedChecklist.revision2 ? today : null };
            }
            if (key === 'revision3' && st.stage === 3) {
              return { ...st, completed: updatedChecklist.revision3, completedDate: updatedChecklist.revision3 ? today : null };
            }
            return st;
          });

          return {
            ...ch,
            checklist: updatedChecklist,
            status: nextStatus,
            completionDate,
            revisionStages: updatedStages,
          };
        }),
      };
    });
  }, []);

  const toggleCustomChecklistItem = useCallback((chapterId: string, columnId: string) => {
    const today = getTodayStr();
    setData((prev) => {
      const customCols = prev.customChecklistColumns || [];
      return {
        ...prev,
        chapters: prev.chapters.map((ch) => {
          if (ch.id !== chapterId) return ch;
          const currentMap = ch.customChecklist || {};
          const updatedCustom = { ...currentMap, [columnId]: !currentMap[columnId] };
          const tempChapter = { ...ch, customChecklist: updatedCustom };
          const state = getChapterProgressState(tempChapter, customCols);

          let nextStatus: ChapterStatus = ch.status;
          let completionDate = ch.completionDate;
          if (state === 'completed') {
            nextStatus = 'Completed';
            completionDate = completionDate || today;
          } else if (state === 'in_progress') {
            if (ch.status === 'Not Started' || ch.status === 'Completed') {
              nextStatus = 'In Progress';
            }
            if (ch.status === 'Completed') completionDate = null;
          } else {
            nextStatus = 'Not Started';
            completionDate = null;
          }

          return {
            ...ch,
            customChecklist: updatedCustom,
            status: nextStatus,
            completionDate,
          };
        }),
      };
    });
  }, []);

  const addCustomChecklistColumn = useCallback(
    (label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return { ok: false, error: 'Checklist item name is required.' };
      const existing = data.customChecklistColumns || [];
      const dup = existing.some((c) => c.label.trim().toLowerCase() === trimmed.toLowerCase());
      if (dup) return { ok: false, error: `"${trimmed}" already exists.` };

      const newCol = { id: generateId('col'), label: trimmed };
      setData((prev) => {
        const nextCols = [...(prev.customChecklistColumns || []), newCol];
        return {
          ...prev,
          customChecklistColumns: nextCols,
          chapters: prev.chapters.map((ch) => {
            const state = getChapterProgressState(ch, nextCols);
            return {
              ...ch,
              status: state === 'completed' ? 'Completed' : state === 'in_progress' && ch.status === 'Completed' ? 'In Progress' : ch.status,
              completionDate: state === 'completed' ? ch.completionDate : null,
            };
          }),
        };
      });
      showToast(`Added "${trimmed}" checklist column`);
      return { ok: true };
    },
    [data.customChecklistColumns, showToast]
  );

  const deleteCustomChecklistColumn = useCallback(
    (columnId: string) => {
      const today = getTodayStr();
      setData((prev) => {
        const nextCols = (prev.customChecklistColumns || []).filter((c) => c.id !== columnId);
        return {
          ...prev,
          customChecklistColumns: nextCols,
          chapters: prev.chapters.map((ch) => {
            const cleanedCustom = { ...(ch.customChecklist || {}) };
            delete cleanedCustom[columnId];
            const updated = { ...ch, customChecklist: cleanedCustom };
            const state = getChapterProgressState(updated, nextCols);
            return {
              ...updated,
              status:
                state === 'completed'
                  ? 'Completed'
                  : state === 'in_progress'
                  ? ch.status === 'Not Started' || ch.status === 'Completed'
                    ? 'In Progress'
                    : ch.status
                  : 'Not Started',
              completionDate: state === 'completed' ? updated.completionDate || today : null,
            };
          }),
        };
      });
      showToast('Custom checklist column removed', 'info');
    },
    [showToast]
  );

  const resetSyllabusProgress = useCallback(() => {
    setData((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch) => ({
        ...ch,
        checklist: DEFAULT_CHECKLIST(),
        customChecklist: {},
        status: 'Not Started',
        completionDate: null,
        lastRevisionDate: null,
        nextRevisionDate: null,
        revisionStages: DEFAULT_REVISION_STAGES(),
      })),
    }));
    showToast('Syllabus checklist progress reset', 'info');
  }, [showToast]);

  const updateChapter = useCallback((chapterId: string, patch: Partial<Chapter>) => {
    setData((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const updated = { ...ch, ...patch };
        if (patch.status === 'Completed' && !updated.completionDate) {
          updated.completionDate = getTodayStr();
        }
        return updated;
      }),
    }));
  }, []);

  const addCustomChapter = useCallback(
    (input: {
      name: string;
      subject: Subject;
      classLevel: '11' | '12';
      jeeMain?: boolean;
      jeeAdvanced?: boolean;
      isExtended?: boolean;
      examSpecificNote?: string;
    }) => {
      const trimmed = input.name.trim();
      if (!trimmed) return { ok: false, error: 'Chapter name cannot be empty.' };
      const duplicate = data.chapters.some(
        (c) =>
          c.subject === input.subject &&
          c.classLevel === input.classLevel &&
          c.name.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `"${trimmed}" already exists in ${input.subject} Class ${input.classLevel}.`,
        };
      }
      const newChapter: Chapter = {
        id: generateId('ch_custom'),
        name: trimmed,
        subject: input.subject,
        classLevel: input.classLevel,
        jeeMain: input.jeeMain ?? false,
        jeeAdvanced: input.jeeAdvanced ?? false,
        isExtended:
          input.isExtended ??
          (!(input.jeeMain ?? false) && !(input.jeeAdvanced ?? false)),
        includeInMockExams: true,
        examSpecificNote: input.examSpecificNote?.trim() || '',
        isCustom: true,
        checklist: DEFAULT_CHECKLIST(),
        status: 'Not Started',
        completionDate: null,
        personalNotes: '',
        lastRevisionDate: null,
        nextRevisionDate: null,
        revisionStages: DEFAULT_REVISION_STAGES(),
      };
      setData((prev) => ({
        ...prev,
        chapters: [...prev.chapters, newChapter],
      }));
      showToast(`Added "${trimmed}" to ${input.subject} Class ${input.classLevel}`);
      return { ok: true };
    },
    [data.chapters, showToast]
  );

  const deleteChapter = useCallback(
    (chapterId: string) => {
      setData((prev) => ({
        ...prev,
        chapters: prev.chapters.filter((c) => c.id !== chapterId),
      }));
      showToast('Chapter removed from syllabus', 'info');
    },
    [showToast]
  );

  const markRevisionCompleted = useCallback(
    (chapterId: string, stageNumber?: 1 | 2 | 3 | 4 | 5) => {
      const today = getTodayStr();
      setData((prev) => {
        const defaultIntervals = prev.settings.revisionIntervals;
        return {
          ...prev,
          chapters: prev.chapters.map((ch) => {
            if (ch.id !== chapterId) return ch;
            const intervals = ch.customIntervals || defaultIntervals;
            const targetStage =
              stageNumber ||
              (ch.revisionStages.find((s) => !s.completed)?.stage ?? 5);

            const updatedStages = ch.revisionStages.map((s) =>
              s.stage === targetStage ? { ...s, completed: true, completedDate: today } : s
            );

            // Sync checklist revision1..3
            const updatedChecklist = { ...ch.checklist };
            if (targetStage === 1) updatedChecklist.revision1 = true;
            if (targetStage === 2) updatedChecklist.revision2 = true;
            if (targetStage === 3) updatedChecklist.revision3 = true;

            const nextUnfinished = updatedStages.find((s) => !s.completed);
            let nextRevisionDate: string | null = null;
            if (nextUnfinished) {
              const intervalDays = intervals[nextUnfinished.stage - 1] ?? 7;
              nextRevisionDate = addDays(today, intervalDays);
            }

            const newStatus: ChapterStatus =
              ch.status === 'Needs Revision' ? 'Completed' : ch.status === 'Not Started' ? 'In Progress' : ch.status;

            return {
              ...ch,
              checklist: updatedChecklist,
              revisionStages: updatedStages,
              lastRevisionDate: today,
              nextRevisionDate,
              status: newStatus,
            };
          }),
        };
      });
      showToast('Revision logged & next revision scheduled');
    },
    [showToast]
  );

  const scheduleChapterRevision = useCallback(
    (chapterId: string, nextDate: string) => {
      setData((prev) => ({
        ...prev,
        chapters: prev.chapters.map((ch) =>
          ch.id === chapterId ? { ...ch, nextRevisionDate: nextDate } : ch
        ),
      }));
      showToast('Revision scheduled');
    },
    [showToast]
  );

  // TIMER & STUDY SESSIONS
  const startTimer = useCallback(
    async (config: { subject: Subject; chapterId: string | null; topic: string; studyType: StudyType }) => {
      if (loadFromStorage().data.timer.status !== 'idle') {
        showToast('A study timer is already active. Pause or stop it before starting another.', 'warning');
        return;
      }
      const now = Date.now();
      const timer: TimerState = {
        status: 'running',
        owner: 'website',
        sessionId: generateId('ses'),
        subject: config.subject,
        chapterId: config.chapterId,
        topic: config.topic,
        studyType: config.studyType,
        startedAtMs: now,
        accumulatedSeconds: 0,
        sessionStartTimeStr: getNowTimeStr(),
        sessionDateStr: getTodayStr(),
      };
      const reservation = await requestExtensionTimer('RESERVE_WEBSITE_TIMER', timer);
      if (reservation && !reservation.ok) {
        showToast(reservation.error || 'Another study timer is active.', 'warning');
        return;
      }
      if (loadFromStorage().data.timer.status !== 'idle') {
        window.postMessage({
          source: 'jee-study-website',
          type: 'RELEASE_WEBSITE_TIMER',
        }, window.location.origin);
        showToast('A study timer was started in another tab. The new timer was not started.', 'warning');
        return;
      }
      setData((prev) => ({ ...prev, timer }));
      showToast('Study timer started');
    },
    [showToast]
  );

  const pauseTimer = useCallback(async () => {
    const current = loadFromStorage().data.timer;
    if (current.status !== 'running' || !current.startedAtMs) return;
    const now = Date.now();
    const timer: TimerState = {
      ...current,
      status: 'paused',
      startedAtMs: null,
      accumulatedSeconds: getAccumulatedActiveSeconds(current, now),
    };
    const response = await requestExtensionTimer('UPDATE_WEBSITE_TIMER', timer);
    if (response && !response.ok) {
      showToast(response.error || 'Could not synchronize the timer pause.', 'warning');
      return;
    }
    setData((prev) => prev.timer.status === 'running'
      ? { ...prev, timer }
      : prev);
  }, [showToast]);

  const resumeTimer = useCallback(async () => {
    const current = loadFromStorage().data.timer;
    if (current.status !== 'paused') return;
    const now = Date.now();
    const timer: TimerState = {
      ...current,
      status: 'running',
      startedAtMs: now,
      recoveredAfterRestart: false,
    };
    const response = await requestExtensionTimer('UPDATE_WEBSITE_TIMER', timer);
    if (response && !response.ok) {
      showToast(response.error || 'Could not synchronize the timer resume.', 'warning');
      return;
    }
    setData((prev) => prev.timer.status === 'paused'
      ? { ...prev, timer }
      : prev);
  }, [showToast]);

  const discardTimer = useCallback(async () => {
    const current = loadFromStorage().data.timer;
    if (current.status === 'idle') return;
    const timer: TimerState = { ...DEFAULT_TIMER_STATE };
    const response = await requestExtensionTimer('UPDATE_WEBSITE_TIMER', timer);
    if (response && !response.ok) {
      showToast(response.error || 'Could not synchronize discarding the timer.', 'warning');
      return;
    }
    setData((prev) => ({
      ...prev,
      timer,
    }));
    showToast('Timer discarded', 'info');
  }, [showToast]);

  const stopAndSaveTimer = useCallback(
    async (rating: 1 | 2 | 3 | 4 | 5, notes: string) => {
      const current = loadFromStorage().data.timer;
      if (current.status === 'idle') return;
      const response = await requestExtensionTimer('UPDATE_WEBSITE_TIMER', { ...DEFAULT_TIMER_STATE });
      if (response && !response.ok) {
        showToast(response.error || 'Could not synchronize stopping the timer.', 'warning');
        return;
      }
      const now = Date.now();
      setData((prev) => {
        const t = prev.timer;
        if (
          t.status === 'idle' ||
          t.sessionStartTimeStr !== current.sessionStartTimeStr ||
          t.sessionDateStr !== current.sessionDateStr
        ) return prev;
        const totalSecs = getAccumulatedActiveSeconds(t, now);
        const durationMinutes = Math.floor(totalSecs / 60);
        const chapter = prev.chapters.find((c) => c.id === t.chapterId);

        const newSession: StudySession = {
          id: t.sessionId || generateId('ses'),
          date: t.sessionDateStr || getTodayStr(),
          subject: t.subject,
          chapterId: t.chapterId,
          chapterName: chapter ? chapter.name : 'General / Mixed',
          topic: t.topic.trim() || (chapter ? chapter.name : `${t.subject} Study`),
          startTime: t.sessionStartTimeStr || getNowTimeStr(),
          endTime: getNowTimeStr(),
          durationMinutes,
          durationSeconds: totalSecs,
          studyType: t.studyType,
          productivityRating: rating,
          notes: notes.trim(),
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          sessions: [newSession, ...prev.sessions],
          timer: { ...DEFAULT_TIMER_STATE },
        };
      });
      showToast('Study session saved');
    },
    [showToast]
  );

  const updateTimerConfig = useCallback(
    (patch: Partial<Pick<TimerState, 'subject' | 'chapterId' | 'topic' | 'studyType'>>) => {
      setData((prev) => ({
        ...prev,
        timer: { ...prev.timer, ...patch },
      }));
    },
    []
  );

  const addSession = useCallback(
    (session: Omit<StudySession, 'id' | 'createdAt'>) => {
      const newSession: StudySession = {
        ...session,
        id: generateId('ses'),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        sessions: [newSession, ...prev.sessions],
      }));
      showToast('Study session logged');
    },
    [showToast]
  );

  const updateSession = useCallback(
    (id: string, patch: Partial<StudySession>) => {
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      showToast('Study session updated');
    },
    [showToast]
  );

  const deleteSession = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== id),
      }));
      showToast('Study session deleted', 'info');
    },
    [showToast]
  );

  // DAILY TASKS
  const addTask = useCallback(
    (task: Omit<DailyTask, 'id' | 'createdAt' | 'completedAt'>) => {
      const newTask: DailyTask = {
        ...task,
        id: generateId('tsk'),
        completedAt: task.status === 'Completed' ? new Date().toISOString() : null,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      showToast('Task added');
    },
    [showToast]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<DailyTask>) => {
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextStatus = patch.status ?? t.status;
          const completedAt =
            nextStatus === 'Completed' ? t.completedAt || new Date().toISOString() : null;
          return { ...t, ...patch, completedAt };
        }),
      }));
      showToast('Task updated');
    },
    [showToast]
  );

  const toggleTaskStatus = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const completed = t.status === 'Completed';
        return {
          ...t,
          status: completed ? 'Pending' : 'Completed',
          completedAt: completed ? null : new Date().toISOString(),
        };
      }),
    }));
  }, []);

  const deleteTask = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      showToast('Task deleted', 'info');
    },
    [showToast]
  );

  // BACKLOG
  const addBacklogLecture = useCallback(
    (item: Omit<BacklogLecture, 'id' | 'createdAt' | 'completedAt'>) => {
      const newItem: BacklogLecture = {
        ...item,
        id: generateId('bkl'),
        completedAt: item.status === 'Completed' ? new Date().toISOString() : null,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        backlog: [newItem, ...prev.backlog],
      }));
      showToast('Backlog lecture added');
    },
    [showToast]
  );

  const updateBacklogLecture = useCallback(
    (id: string, patch: Partial<BacklogLecture>) => {
      setData((prev) => ({
        ...prev,
        backlog: prev.backlog.map((b) => {
          if (b.id !== id) return b;
          const nextStatus = patch.status ?? b.status;
          const completedAt =
            nextStatus === 'Completed' ? b.completedAt || new Date().toISOString() : null;
          return { ...b, ...patch, completedAt };
        }),
      }));
      showToast('Backlog lecture updated');
    },
    [showToast]
  );

  const toggleBacklogStatus = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      backlog: prev.backlog.map((b) => {
        if (b.id !== id) return b;
        const done = b.status === 'Completed';
        return {
          ...b,
          status: done ? 'Pending' : 'Completed',
          completedAt: done ? null : new Date().toISOString(),
        };
      }),
    }));
  }, []);

  const deleteBacklogLecture = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        backlog: prev.backlog.filter((b) => b.id !== id),
      }));
      showToast('Backlog lecture deleted', 'info');
    },
    [showToast]
  );

  // MOCK TESTS
  const addMockTest = useCallback(
    (test: Omit<MockTest, 'id' | 'createdAt'>) => {
      const newTest: MockTest = {
        ...test,
        id: generateId('tst'),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        mockTests: [newTest, ...prev.mockTests],
      }));
      showToast('Mock test recorded');
    },
    [showToast]
  );

  const updateMockTest = useCallback(
    (id: string, patch: Partial<MockTest>) => {
      setData((prev) => ({
        ...prev,
        mockTests: prev.mockTests.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
      showToast('Mock test updated');
    },
    [showToast]
  );

  const deleteMockTest = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        mockTests: prev.mockTests.filter((m) => m.id !== id),
      }));
      showToast('Mock test deleted', 'info');
    },
    [showToast]
  );

  // HABITS
  const addHabit = useCallback(
    (title: string, subject: Habit['subject']) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const newHabit: Habit = {
        id: generateId('hab'),
        title: trimmed,
        subject,
        isDefault: false,
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        habits: [...prev.habits, newHabit],
      }));
      showToast('Habit added');
    },
    [showToast]
  );

  const updateHabit = useCallback((id: string, patch: Partial<Pick<Habit, 'title' | 'subject'>>) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const toggleHabitDate = useCallback((id: string, dateStr: string) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== id) return h;
        const exists = h.completedDates.includes(dateStr);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateStr)
            : [...h.completedDates, dateStr],
        };
      }),
    }));
  }, []);

  const deleteHabit = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
      }));
      showToast('Habit deleted', 'info');
    },
    [showToast]
  );

  // CALENDAR EVENTS
  const addEvent = useCallback(
    (event: Omit<CalendarEvent, 'id' | 'createdAt'>) => {
      const newEvent: CalendarEvent = {
        ...event,
        id: generateId('evt'),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        events: [newEvent, ...prev.events],
      }));
      showToast('Calendar event added');
    },
    [showToast]
  );

  const updateEvent = useCallback((id: string, patch: Partial<CalendarEvent>) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }, []);

  const deleteEvent = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
      showToast('Calendar event removed', 'info');
    },
    [showToast]
  );

  // NOTES & RESOURCES
  const addNote = useCallback(
    (note: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const newNote: NoteItem = {
        ...note,
        id: generateId('note'),
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        notes: [newNote, ...prev.notes],
      }));
      showToast('Note saved');
    },
    [showToast]
  );

  const updateNote = useCallback((id: string, patch: Partial<NoteItem>) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const deleteNote = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      showToast('Note deleted', 'info');
    },
    [showToast]
  );

  const addResource = useCallback(
    (resource: Omit<ResourceLink, 'id' | 'createdAt'>) => {
      const newRes: ResourceLink = {
        ...resource,
        id: generateId('res'),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        resources: [newRes, ...prev.resources],
      }));
      showToast('Resource link saved');
    },
    [showToast]
  );

  const deleteResource = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        resources: prev.resources.filter((r) => r.id !== id),
      }));
      showToast('Resource removed', 'info');
    },
    [showToast]
  );

  // SETTINGS & BACKUP
  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      showToast('Settings saved');
    },
    [showToast]
  );

  const importAppData = useCallback(
    (newData: JeeAppData) => {
      setData(migrateDataToV3(newData));
      setStorageRecoveryRequired(false);
      showToast('Backup restored successfully');
    },
    [showToast]
  );

  const resetAppData = useCallback(async () => {
    const fresh = createInitialAppData();
    const storageErrors: string[] = [];

    try {
      const extensionTimerReset = await requestExtensionTimer('UPDATE_WEBSITE_TIMER', { ...DEFAULT_TIMER_STATE });
      if (extensionTimerReset && !extensionTimerReset.ok) storageErrors.push('browser extension timer');
    } catch (error) {
      storageErrors.push('browser extension timer');
      console.error('Failed to reset the browser extension timer:', error);
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch (error) {
      storageErrors.push('study data');
      console.error('Failed to persist reset study data:', error);
    }

    try {
      clearMockExamState();
    } catch (error) {
      storageErrors.push('timed mock-test data');
      console.error('Failed to clear timed mock-test data:', error);
    }

    setData(fresh);
    setStorageRecoveryRequired(false);
    if (storageErrors.length > 0) {
      showToast(
      `App data was reset, but could not fully clear ${storageErrors.join(' and ')}.`,
        'error',
      );
      return;
    }
    showToast('Application and timed mock-test data reset to fresh state', 'info');
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        data,
        storageRecoveryRequired,
        toasts,
        confirmState,
        dismissToast,
        showToast,
        requestConfirm,
        closeConfirm,
        toggleChapterChecklistItem,
        toggleCustomChecklistItem,
        addCustomChecklistColumn,
        deleteCustomChecklistColumn,
        resetSyllabusProgress,
        updateChapter,
        addCustomChapter,
        deleteChapter,
        markRevisionCompleted,
        scheduleChapterRevision,
        startTimer,
        pauseTimer,
        resumeTimer,
        discardTimer,
        stopAndSaveTimer,
        updateTimerConfig,
        addSession,
        updateSession,
        deleteSession,
        addTask,
        updateTask,
        toggleTaskStatus,
        deleteTask,
        addBacklogLecture,
        updateBacklogLecture,
        toggleBacklogStatus,
        deleteBacklogLecture,
        addMockTest,
        updateMockTest,
        deleteMockTest,
        addHabit,
        updateHabit,
        toggleHabitDate,
        deleteHabit,
        addEvent,
        updateEvent,
        deleteEvent,
        addNote,
        updateNote,
        deleteNote,
        addResource,
        deleteResource,
        updateSettings,
        importAppData,
        resetAppData,
      }}
    >
      <TimerClockProvider timer={data.timer}>{children}</TimerClockProvider>
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useElapsedTimerSeconds(): number {
  const elapsedTimerSeconds = useContext(TimerClockContext);
  if (elapsedTimerSeconds === null) {
    throw new Error('useElapsedTimerSeconds must be used inside AppProvider');
  }
  return elapsedTimerSeconds;
}
