import { addDays, getTodayStr } from './dateUtils';

export const POMODORO_STORAGE_KEY = 'jee_command_center_pomodoro_v1';

export interface PomodoroStoredState {
  mode: 'focus' | 'short' | 'long';
  status: 'idle' | 'running' | 'paused';
  endsAt: number | null;
  remaining: number;
  focus: number;
  short: number;
  long: number;
  completed: number;
  completedDates: string[];
  historyTrackingFrom: string;
  autoStart: boolean;
  muted: boolean;
}

export interface PomodoroHistorySnapshot {
  completedDates: string[];
  historyTrackingFrom: string;
}

export interface PomodoroStateLoad {
  state: PomodoroStoredState;
  recoveryRequired: boolean;
}

export const DEFAULT_POMODORO_STATE: PomodoroStoredState = {
  mode: 'focus',
  status: 'idle',
  endsAt: null,
  remaining: 1500,
  focus: 25,
  short: 5,
  long: 15,
  completed: 0,
  completedDates: [],
  historyTrackingFrom: getTodayStr(),
  autoStart: false,
  muted: false,
};

export function loadPomodoroState(storage: Pick<Storage, 'getItem'> = localStorage): PomodoroStateLoad {
  try {
    const raw = storage.getItem(POMODORO_STORAGE_KEY);
    if (!raw) return { state: { ...DEFAULT_POMODORO_STATE, historyTrackingFrom: getTodayStr() }, recoveryRequired: false };
    const parsed = JSON.parse(raw) as Partial<PomodoroStoredState> | null;
    if (
      !parsed || typeof parsed !== 'object' ||
      (parsed.mode !== undefined && !['focus', 'short', 'long'].includes(parsed.mode)) ||
      (parsed.status !== undefined && !['idle', 'running', 'paused'].includes(parsed.status)) ||
      (parsed.focus !== undefined && (typeof parsed.focus !== 'number' || parsed.focus < 1 || parsed.focus > 180)) ||
      (parsed.short !== undefined && (typeof parsed.short !== 'number' || parsed.short < 1 || parsed.short > 180)) ||
      (parsed.long !== undefined && (typeof parsed.long !== 'number' || parsed.long < 1 || parsed.long > 180))
    ) throw new Error('Unsupported saved Pomodoro data');
    const hasDateHistory = Array.isArray(parsed.completedDates) && typeof parsed.historyTrackingFrom === 'string';
    return { state: {
      ...DEFAULT_POMODORO_STATE,
      ...parsed,
      completedDates: Array.isArray(parsed.completedDates) ? parsed.completedDates : [],
      historyTrackingFrom: typeof parsed.historyTrackingFrom === 'string'
        ? parsed.historyTrackingFrom
        : hasDateHistory
          ? getTodayStr()
          : addDays(getTodayStr(), 1),
    }, recoveryRequired: false };
  } catch {
    return { state: { ...DEFAULT_POMODORO_STATE, historyTrackingFrom: getTodayStr() }, recoveryRequired: true };
  }
}

export function getPomodoroCompletedCount(date: string): number | null {
  try {
    const raw = localStorage.getItem(POMODORO_STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as Partial<PomodoroStoredState>;
    if (
      !Array.isArray(state.completedDates) ||
      typeof state.historyTrackingFrom !== 'string' ||
      date < state.historyTrackingFrom
    ) {
      return null;
    }
    return state.completedDates.filter((completedDate) => completedDate === date).length;
  } catch {
    return null;
  }
}

export function getPomodoroHistorySnapshot(): PomodoroHistorySnapshot | null {
  try {
    const raw = localStorage.getItem(POMODORO_STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as Partial<PomodoroStoredState>;
    if (
      !Array.isArray(state.completedDates) ||
      typeof state.historyTrackingFrom !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(state.historyTrackingFrom)
    ) {
      return null;
    }
    return {
      completedDates: state.completedDates.filter(
        (date): date is string => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date),
      ),
      historyTrackingFrom: state.historyTrackingFrom,
    };
  } catch {
    return null;
  }
}
