import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_POMODORO_STATE,
  loadPomodoroState,
  POMODORO_STORAGE_KEY,
  PomodoroStoredState,
} from './pomodoroStorage';

function storageWith(value: string | null) {
  return { getItem: (key: string) => key === POMODORO_STORAGE_KEY ? value : null };
}

test('missing Pomodoro storage starts with defaults and permits normal saving', () => {
  const loaded = loadPomodoroState(storageWith(null));
  assert.equal(loaded.recoveryRequired, false);
  assert.equal(loaded.state.focus, DEFAULT_POMODORO_STATE.focus);
});

test('unreadable Pomodoro storage requests recovery without treating it as valid state', () => {
  const loaded = loadPomodoroState(storageWith('{broken'));
  assert.equal(loaded.recoveryRequired, true);
  assert.equal(loaded.state.status, 'idle');
});

test('unsupported Pomodoro values request recovery', () => {
  const loaded = loadPomodoroState(storageWith(JSON.stringify({ mode: 'fast-forward' })));
  assert.equal(loaded.recoveryRequired, true);
});

test('valid saved Pomodoro settings are preserved', () => {
  const saved: Partial<PomodoroStoredState> = { mode: 'short', status: 'paused', focus: 40, remaining: 123 };
  const loaded = loadPomodoroState(storageWith(JSON.stringify(saved)));
  assert.equal(loaded.recoveryRequired, false);
  assert.equal(loaded.state.mode, 'short');
  assert.equal(loaded.state.focus, 40);
  assert.equal(loaded.state.remaining, 123);
});

test('storage read failures request recovery instead of enabling an overwrite', () => {
  const loaded = loadPomodoroState({ getItem: () => { throw new Error('blocked'); } });
  assert.equal(loaded.recoveryRequired, true);
});
