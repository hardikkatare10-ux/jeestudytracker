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

export function loadPomodoroState(): PomodoroStoredState {
  try {
    const raw = localStorage.getItem(POMODORO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_POMODORO_STATE, historyTrackingFrom: getTodayStr() };
    const parsed = JSON.parse(raw) as Partial<PomodoroStoredState>;
    const hasDateHistory = Array.isArray(parsed.completedDates) && typeof parsed.historyTrackingFrom === 'string';
    return {
      ...DEFAULT_POMODORO_STATE,
      ...parsed,
      completedDates: Array.isArray(parsed.completedDates) ? parsed.completedDates : [],
      historyTrackingFrom: typeof parsed.historyTrackingFrom === 'string'
        ? parsed.historyTrackingFrom
        : hasDateHistory
          ? getTodayStr()
          : addDays(getTodayStr(), 1),
    };
  } catch {
    return { ...DEFAULT_POMODORO_STATE, historyTrackingFrom: getTodayStr() };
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
