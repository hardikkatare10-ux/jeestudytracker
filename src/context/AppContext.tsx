import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createInitialAppData,
  createInitialChapters,
  DEFAULT_CHECKLIST,
  DEFAULT_REVISION_STAGES,
  DEFAULT_TIMER_STATE,
} from '../data/initialSyllabus';
import { clearMockExamState } from '../data/mockExamStorage';
import {
  BacklogLecture,
  CalendarEvent,
  Chapter,
  ChapterChecklist,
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
import { addDays, generateId, getNowTimeStr, getTodayStr } from '../utils/dateUtils';
import { getChapterProgressState } from '../utils/calculations';

const STORAGE_KEY = 'jee_command_center_v1';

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
  return chapters.map((ch) => ({
    ...ch,
    checklist: normalizeChecklist(ch.checklist),
    customChecklist: ch.customChecklist && typeof ch.customChecklist === 'object' ? ch.customChecklist : {},
  }));
}

const CHAPTER_MIGRATION_ALIASES: Record<string, string[]> = {
  'units and measurements': ['physics and measurement'],
  'sequence and series': ['sequences and series'],
  'three dimensional geometry': ['three-dimensional geometry'],
  'trigonometry': ['trigonometric functions'],
  'binomial theorem and its simple applications': ['binomial theorem'],
};

export function migrateDataToV2(parsed: Partial<JeeAppData>): JeeAppData {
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

  // Already migrated to JEE MAIN 2027 (schemaVersion >= 2): preserve user's syllabus edits verbatim
  if ((parsed.schemaVersion ?? 1) >= 2 && rawChapters.length > 0) {
    return {
      schemaVersion: parsed.schemaVersion ?? 2,
      lastUpdated: parsed.lastUpdated ?? fallback.lastUpdated,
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

  // Migrate v1 -> v2: Replace syllabus with official JEE MAIN 2027 while preserving matching chapter records
  const norm = (s: string) => s.trim().toLowerCase();
  const freshChapters = createInitialChapters();
  const idMap = new Map<string, string>();
  const matchedOldIds = new Set<string>();

  const migratedChapters: Chapter[] = freshChapters.map((newCh) => {
    const targetName = norm(newCh.name);
    const aliases = CHAPTER_MIGRATION_ALIASES[targetName] || [];

    // 1. Exact subject + classLevel + name match
    let oldMatch = rawChapters.find(
      (old) =>
        !matchedOldIds.has(old.id) &&
        old.subject === newCh.subject &&
        old.classLevel === newCh.classLevel &&
        norm(old.name) === targetName
    );
    // 2. Exact subject + name match (any class)
    if (!oldMatch) {
      oldMatch = rawChapters.find(
        (old) =>
          !matchedOldIds.has(old.id) &&
          old.subject === newCh.subject &&
          norm(old.name) === targetName
      );
    }
    // 3. Safe alias match within same subject + classLevel
    if (!oldMatch && aliases.length > 0) {
      oldMatch = rawChapters.find(
        (old) =>
          !matchedOldIds.has(old.id) &&
          old.subject === newCh.subject &&
          old.classLevel === newCh.classLevel &&
          aliases.includes(norm(old.name))
      );
    }

    if (!oldMatch) return newCh;

    matchedOldIds.add(oldMatch.id);
    idMap.set(oldMatch.id, newCh.id);

    const migratedChecklist = normalizeChecklist(oldMatch.checklist);
    const completedCount = Object.values(migratedChecklist).filter(Boolean).length;
    let nextStatus = oldMatch.status;
    if (completedCount === 9) {
      nextStatus = 'Completed';
    } else if (oldMatch.status === 'Completed' && completedCount < 9) {
      nextStatus = oldMatch.status;
    }

    return {
      ...newCh,
      checklist: migratedChecklist,
      status: nextStatus,
      completionDate: oldMatch.completionDate ?? null,
      personalNotes: oldMatch.personalNotes ?? '',
      lastRevisionDate: oldMatch.lastRevisionDate ?? null,
      nextRevisionDate: oldMatch.nextRevisionDate ?? null,
      revisionStages: Array.isArray(oldMatch.revisionStages)
        ? oldMatch.revisionStages
        : newCh.revisionStages,
      customIntervals: oldMatch.customIntervals,
    };
  });

  // Preserve any user-created custom chapters that do not duplicate the new syllabus
  const existingKeys = new Set(
    migratedChapters.map((c) => `${c.subject}::${c.classLevel}::${norm(c.name)}`)
  );
  rawChapters.forEach((old) => {
    if (old.isCustom && !matchedOldIds.has(old.id)) {
      const key = `${old.subject}::${old.classLevel}::${norm(old.name)}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        migratedChapters.push({
          ...old,
          checklist: normalizeChecklist(old.checklist),
        });
      }
    }
  });

  const remapId = (id: string | null) => (id ? idMap.get(id) ?? id : null);

  const migratedSettings: UserSettings = {
    ...baseSettings,
    syllabusVersion:
      !baseSettings.syllabusVersion ||
      baseSettings.syllabusVersion.includes('2026-27 Official')
        ? 'JEE MAIN 2027'
        : baseSettings.syllabusVersion,
  };

  return {
    schemaVersion: 2,
    lastUpdated: parsed.lastUpdated ?? fallback.lastUpdated,
    settings: migratedSettings,
    chapters: migratedChapters,
    sessions: rawSessions.map((s) => ({ ...s, chapterId: remapId(s.chapterId) })),
    tasks: rawTasks.map((t) => ({ ...t, chapterId: remapId(t.chapterId) })),
    backlog: rawBacklog.map((b) => ({ ...b, chapterId: remapId(b.chapterId) })),
    mockTests: rawMockTests,
    habits: rawHabits,
    events: rawEvents,
    notes: rawNotes.map((n) => ({ ...n, chapterId: remapId(n.chapterId) })),
    resources: rawResources.map((r) => ({ ...r, chapterId: remapId(r.chapterId) })),
    timer: { ...rawTimer, chapterId: remapId(rawTimer.chapterId) },
    customChecklistColumns: rawCustomCols,
  };
}

function loadFromStorage(): JeeAppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialAppData();
    }
    const parsed = JSON.parse(raw) as Partial<JeeAppData>;
    return migrateDataToV2(parsed);
  } catch {
    return createInitialAppData();
  }
}

interface AppContextValue {
  data: JeeAppData;
  elapsedTimerSeconds: number;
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
    examCoverage: Chapter['examCoverage'];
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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<JeeAppData>(() => loadFromStorage());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Persist to LocalStorage automatically on every change
  useEffect(() => {
    try {
      const payload: JeeAppData = {
        ...data,
        lastUpdated: getTodayStr(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('Failed to persist JEE Command Center state:', err);
    }
  }, [data]);

  // Real-time ticking for running timer
  useEffect(() => {
    if (data.timer.status !== 'running') return;
    setNowTick(Date.now());
    const interval = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [data.timer.status]);

  const elapsedTimerSeconds = (() => {
    const t = data.timer;
    if (t.status === 'idle') return 0;
    if (t.status === 'paused' || !t.startedAtMs) return t.accumulatedSeconds;
    const runningDelta = Math.max(0, Math.floor((nowTick - t.startedAtMs) / 1000));
    return t.accumulatedSeconds + runningDelta;
  })();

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
      examCoverage: Chapter['examCoverage'];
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
        examCoverage: input.examCoverage,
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
    (config: { subject: Subject; chapterId: string | null; topic: string; studyType: StudyType }) => {
      const now = Date.now();
      setNowTick(now);
      setData((prev) => ({
        ...prev,
        timer: {
          status: 'running',
          subject: config.subject,
          chapterId: config.chapterId,
          topic: config.topic,
          studyType: config.studyType,
          startedAtMs: now,
          accumulatedSeconds: 0,
          sessionStartTimeStr: getNowTimeStr(),
          sessionDateStr: getTodayStr(),
        },
      }));
      showToast('Study timer started');
    },
    [showToast]
  );

  const pauseTimer = useCallback(() => {
    const now = Date.now();
    setData((prev) => {
      if (prev.timer.status !== 'running' || !prev.timer.startedAtMs) return prev;
      const delta = Math.max(0, Math.floor((now - prev.timer.startedAtMs) / 1000));
      return {
        ...prev,
        timer: {
          ...prev.timer,
          status: 'paused',
          startedAtMs: null,
          accumulatedSeconds: prev.timer.accumulatedSeconds + delta,
        },
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    const now = Date.now();
    setNowTick(now);
    setData((prev) => {
      if (prev.timer.status !== 'paused') return prev;
      return {
        ...prev,
        timer: {
          ...prev.timer,
          status: 'running',
          startedAtMs: now,
        },
      };
    });
  }, []);

  const discardTimer = useCallback(() => {
    setData((prev) => ({
      ...prev,
      timer: { ...DEFAULT_TIMER_STATE },
    }));
    showToast('Timer discarded', 'info');
  }, [showToast]);

  const stopAndSaveTimer = useCallback(
    (rating: 1 | 2 | 3 | 4 | 5, notes: string) => {
      const now = Date.now();
      setData((prev) => {
        const t = prev.timer;
        const extra =
          t.status === 'running' && t.startedAtMs
            ? Math.max(0, Math.floor((now - t.startedAtMs) / 1000))
            : 0;
        const totalSecs = t.accumulatedSeconds + extra;
        const durationMinutes = Math.max(1, Math.round(totalSecs / 60));
        const chapter = prev.chapters.find((c) => c.id === t.chapterId);

        const newSession: StudySession = {
          id: generateId('ses'),
          date: t.sessionDateStr || getTodayStr(),
          subject: t.subject,
          chapterId: t.chapterId,
          chapterName: chapter ? chapter.name : 'General / Mixed',
          topic: t.topic.trim() || (chapter ? chapter.name : `${t.subject} Study`),
          startTime: t.sessionStartTimeStr || getNowTimeStr(),
          endTime: getNowTimeStr(),
          durationMinutes,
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
      setData(migrateDataToV2(newData));
      showToast('Backup restored successfully');
    },
    [showToast]
  );

  const resetAppData = useCallback(() => {
    const fresh = createInitialAppData();
    const storageErrors: string[] = [];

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
    if (storageErrors.length > 0) {
      showToast(
        `App data was reset, but browser storage could not fully clear ${storageErrors.join(' and ')}.`,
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
        elapsedTimerSeconds,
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
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
