import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Pause, Play, RotateCcw } from 'lucide-react';
import { formatTimerHMS, getTodayStr } from '../utils/dateUtils';
import { useApp } from '../context/AppContext';
import {
  loadPomodoroState,
  POMODORO_STORAGE_KEY,
  DEFAULT_POMODORO_STATE,
  PomodoroStoredState,
} from '../utils/pomodoroStorage';

type Mode = 'focus' | 'short' | 'long';
type PomodoroState = PomodoroStoredState;
const duration = (s: PomodoroState, mode = s.mode) => (mode === 'focus' ? s.focus : mode === 'short' ? s.short : s.long) * 60;
let notificationAudio: AudioContext | null = null;

export const PomodoroTimer: React.FC = () => {
  const { data, startTimer, pauseTimer, resumeTimer } = useApp();
  const [initialLoad] = useState(loadPomodoroState);
  const [state, setState] = useState<PomodoroState>(initialLoad.state);
  const [storageRecoveryRequired, setStorageRecoveryRequired] = useState(initialLoad.recoveryRequired);
  const [storageError, setStorageError] = useState(false);
  const [now, setNow] = useState(Date.now());
  const handledEndRef = useRef<number | null>(null);
  useEffect(() => {
    if (storageRecoveryRequired) return;
    try {
      localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(state));
      setStorageError(false);
    } catch (error) {
      console.error('Failed to persist Pomodoro state:', error);
      setStorageError(true);
    }
  }, [state, storageRecoveryRequired]);
  useEffect(() => { if (state.status !== 'running') return; const id = window.setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [state.status]);
  const remaining = state.status === 'running' && state.endsAt ? Math.max(0, Math.ceil((state.endsAt - now) / 1000)) : state.remaining;
  useEffect(() => {
    if (state.status !== 'running' || remaining > 0 || !state.endsAt || handledEndRef.current === state.endsAt) return;
    handledEndRef.current = state.endsAt;
    if (!state.muted) {
      try { const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (Ctx) { notificationAudio ??= new Ctx(); void notificationAudio.resume(); const osc = notificationAudio.createOscillator(); const gain = notificationAudio.createGain(); osc.connect(gain); gain.connect(notificationAudio.destination); osc.frequency.value = 880; gain.gain.value = 0.08; osc.start(); osc.stop(notificationAudio.currentTime + 0.35); } } catch { /* Audio can be unavailable in a browser. */ }
    }
    const completed = state.mode === 'focus' ? state.completed + 1 : state.completed;
    const nextMode: Mode = state.mode === 'focus' ? (completed % 4 === 0 ? 'long' : 'short') : 'focus';
    if (state.mode === 'focus' && data.timer.status === 'running') pauseTimer();
    if (state.mode !== 'focus' && nextMode === 'focus' && data.timer.status === 'paused') resumeTimer();
    const nextSeconds = duration({ ...state, completed }, nextMode);
    setState((s) => ({
      ...s,
      completed,
      completedDates: state.mode === 'focus' ? [...s.completedDates, getTodayStr()] : s.completedDates,
      mode: nextMode,
      remaining: nextSeconds,
      endsAt: s.autoStart ? Date.now() + nextSeconds * 1000 : null,
      status: s.autoStart ? 'running' : 'idle',
    }));
  }, [remaining, state, data.timer.status, pauseTimer, resumeTimer]);
  const seconds = Math.max(0, remaining);
  const total = duration(state);
  const progress = useMemo(() => total ? (total - seconds) / total : 0, [total, seconds]);
  const chooseMode = (mode: Mode) => { if (state.mode === 'focus' && data.timer.status === 'running') pauseTimer(); setState((s) => ({ ...s, mode, status: 'idle', endsAt: null, remaining: duration(s, mode) })); };
  const start = () => { if (!state.muted) { try { const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (Ctx) { notificationAudio ??= new Ctx(); void notificationAudio.resume(); } } catch { /* Audio can be unavailable in a browser. */ } } if (state.mode === 'focus') { if (data.timer.status === 'idle') startTimer({ subject: data.timer.subject, chapterId: data.timer.chapterId, topic: data.timer.topic || 'Pomodoro focus', studyType: data.timer.studyType }); else if (data.timer.status === 'paused') resumeTimer(); } setState((s) => ({ ...s, remaining: Math.max(1, remaining), endsAt: Date.now() + Math.max(1, remaining) * 1000, status: 'running' })); };
  const pause = () => { if (state.mode === 'focus' && data.timer.status === 'running') pauseTimer(); setState((s) => ({ ...s, remaining: Math.max(0, Math.ceil(((s.endsAt || Date.now()) - Date.now()) / 1000)), endsAt: null, status: 'paused' })); };
  const reset = () => { if (state.mode === 'focus' && data.timer.status === 'running') pauseTimer(); setState((s) => ({ ...s, status: 'idle', endsAt: null, remaining: duration(s) })); };
  const label = state.mode === 'focus' ? 'Focus' : state.mode === 'short' ? 'Short break' : 'Long break';
  const clock = formatTimerHMS(seconds).slice(3);
  return <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
    {storageRecoveryRequired && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"><p className="font-semibold">Saved Pomodoro data could not be read.</p><p className="mt-1">The saved value has been kept unchanged. Replace it with default timer settings to continue saving.</p><button type="button" onClick={() => { setState({ ...DEFAULT_POMODORO_STATE, historyTrackingFrom: getTodayStr() }); setStorageRecoveryRequired(false); }} className="mt-2 rounded-md border border-amber-500 px-2.5 py-1.5 font-semibold">Replace with defaults</button></div>}
    {storageError && <p role="status" className="text-xs text-rose-700">Pomodoro changes could not be saved in this browser.</p>}
    <div className="flex items-start justify-between gap-4"><div><h2 className="text-base font-semibold text-slate-900">Pomodoro Timer</h2><p className="text-xs text-slate-500 mt-0.5">Focus in short blocks, then take a break. Focus time is counted by the study stopwatch; breaks pause it automatically.</p></div><button type="button" onClick={() => setState((s) => ({ ...s, muted: !s.muted }))} className="p-2 rounded-lg border border-slate-200 text-slate-600" aria-label={state.muted ? 'Unmute notification' : 'Mute notification'}>{state.muted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}</button></div>
    <div className="flex flex-wrap gap-2">{(['focus','short','long'] as Mode[]).map((m) => <button type="button" key={m} onClick={() => chooseMode(m)} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${state.mode === m ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{m === 'focus' ? 'Focus' : m === 'short' ? 'Short Break' : 'Long Break'}</button>)}</div>
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2"><div className="relative w-44 h-44 rounded-full grid place-items-center" style={{ background: `conic-gradient(${state.mode === 'focus' ? 'var(--app-accent)' : 'var(--app-success)'} ${progress * 360}deg, var(--app-border) 0deg)` }}><div className="absolute inset-2 rounded-full bg-white grid place-items-center"><div className="text-center"><div className="text-4xl font-mono font-bold tabular-nums text-slate-900">{clock}</div><div className="text-xs font-medium text-slate-500 mt-1">{label}</div></div></div></div>
    <div className="flex flex-col gap-3 min-w-40"><div className="flex gap-2"><button type="button" onClick={state.status === 'running' ? pause : start} className={`primary-button flex-1 ${state.status === 'running' ? 'timer-pause' : 'timer-start'}`}>{state.status === 'running' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}{state.status === 'running' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start'}</button><button type="button" onClick={reset} className="secondary-button timer-reset" aria-label="Reset Pomodoro"><RotateCcw className="w-4 h-4" /></button></div><div className="text-sm text-slate-600">Completed focus sessions: <b className="text-slate-900">{state.completed}</b></div><label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={state.autoStart} onChange={(e) => setState((s) => ({ ...s, autoStart: e.target.checked }))} />Auto-start next session</label></div></div>
    <div className="grid grid-cols-3 gap-3">{(['focus','short','long'] as const).map((m) => <label key={m} className="text-xs text-slate-600">{m === 'focus' ? 'Focus (min)' : m === 'short' ? 'Short break (min)' : 'Long break (min)'}<input type="number" min="1" max="180" value={state[m]} onChange={(e) => { const v = Math.max(1, Math.min(180, Number(e.target.value) || 1)); setState((s) => ({ ...s, [m]: v, ...(s.mode === m && s.status !== 'running' ? { remaining: v * 60 } : {}) })); }} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" /></label>)}</div>
  </section>;
};
