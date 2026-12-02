import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import './core.js';

const source = readFileSync(new URL('./background.js', import.meta.url), 'utf8');

function createWorker() {
  const clock = { now: new Date(2026, 11, 2, 9, 0, 0).getTime() };
  const local = {};
  const session = {};
  const listeners = {};
  const alarms = new Map();
  const addEvent = (name) => {
    listeners[name] = [];
    return { addListener: (listener) => listeners[name].push(listener) };
  };
  const clone = (value) => structuredClone(value);
  const storageArea = (target) => ({
    async get(key) {
      const keys = Array.isArray(key) ? key : [key];
      return Object.fromEntries(keys.filter((item) => item in target).map((item) => [item, clone(target[item])]));
    },
    async set(values) {
      for (const [key, value] of Object.entries(values)) target[key] = clone(value);
    },
  });
  const chrome = {
    storage: { local: storageArea(local), session: storageArea(session) },
    alarms: {
      create: async (name, info) => alarms.set(name, info),
      clear: async (name) => alarms.delete(name),
      onAlarm: addEvent('alarm'),
    },
    notifications: { create: async () => undefined },
    sidePanel: { setPanelBehavior: async () => undefined, open: async () => undefined },
    tabs: { query: async () => [] },
    runtime: {
      onInstalled: addEvent('installed'),
      onStartup: addEvent('startup'),
      onSuspend: addEvent('suspend'),
      onMessage: addEvent('message'),
    },
    commands: { onCommand: addEvent('command') },
  };
  const FakeDate = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [clock.now]));
    }
    static now() {
      return clock.now;
    }
  };
  const context = vm.createContext({
    chrome,
    crypto: { randomUUID },
    Date: FakeDate,
    JeeTrackerCore: globalThis.JeeTrackerCore,
    importScripts: () => undefined,
    console,
    setTimeout,
    clearTimeout,
  });
  vm.runInContext(source, context);

  async function send(type, extra = {}) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`Timed out handling ${type}`)), 1000);
      const listener = listeners.message[0];
      listener({ type, ...extra }, {}, (response) => {
        clearTimeout(timeout);
        resolve(response);
      });
    });
  }

  async function alarm(name) {
    for (const listener of listeners.alarm) await listener({ name });
  }

  async function startup() {
    for (const listener of listeners.startup) listener();
    return send('GET_STATE');
  }

  return { clock, local, session, alarms, send, alarm, startup };
}

test('study timer counts active time once through pause and resume', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Physics', studyType: 'PYQs' });
  worker.clock.now += 10_000;
  await worker.send('START_STUDY', { subject: 'Chemistry' });
  await worker.send('PAUSE_STUDY');
  worker.clock.now += 60_000;
  await worker.send('RESUME_STUDY');
  worker.clock.now += 5_000;
  const stopped = await worker.send('STOP_STUDY', { productivityRating: 5 });
  assert.equal(stopped.state.sessions.length, 1);
  assert.equal(stopped.state.sessions[0].subject, 'Physics');
  assert.equal(stopped.state.sessions[0].studyType, 'PYQs');
  assert.equal(stopped.state.sessions[0].productivityRating, 5);
  assert.equal(stopped.state.sessions[0].durationSeconds, 15);
  await worker.send('STOP_STUDY');
  const state = await worker.send('GET_STATE');
  assert.equal(state.state.sessions.length, 1);
});

test('browser restart pauses at the last checkpoint without adding closed-browser time', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Mathematics' });
  worker.clock.now += 12_000;
  await worker.alarm('jee-study-timer-checkpoint');
  worker.clock.now += 3_600_000;
  for (const key of Object.keys(worker.session)) delete worker.session[key];
  const recovered = await worker.startup();
  assert.equal(recovered.state.timer.status, 'paused');
  assert.equal(recovered.state.timer.accumulatedSeconds, 12);
  const stopped = await worker.send('STOP_STUDY');
  assert.equal(stopped.state.sessions[0].durationSeconds, 12);
});

test('Pomodoro alarms advance modes and only count completed focus blocks', async () => {
  const worker = createWorker();
  await worker.send('START_POMODORO');
  worker.clock.now += 25 * 60 * 1000;
  await worker.alarm('jee-pomodoro-finish');
  let state = (await worker.send('GET_STATE')).state;
  assert.equal(state.pomodoro.mode, 'short');
  assert.equal(state.pomodoro.remainingSeconds, 5 * 60);
  assert.equal(state.pomodoro.completedDates.length, 1);
  assert.equal(worker.alarms.has('jee-pomodoro-finish'), false);

  await worker.send('START_POMODORO');
  worker.clock.now += 5 * 60 * 1000;
  await worker.alarm('jee-pomodoro-finish');
  state = (await worker.send('GET_STATE')).state;
  assert.equal(state.pomodoro.mode, 'focus');
  assert.equal(state.pomodoro.remainingSeconds, 25 * 60);
  assert.equal(state.pomodoro.completedDates.length, 1);
});

test('settings and notes are validated and saved through the serialized state worker', async () => {
  const worker = createWorker();
  const settings = await worker.send('UPDATE_SETTINGS', {
    settings: { dailyTargetHours: 8, theme: 'dark', syncWebsite: false },
  });
  assert.equal(settings.state.settings.dailyTargetHours, 8);
  assert.equal(settings.state.settings.theme, 'dark');
  assert.equal(settings.state.settings.syncWebsite, false);

  const added = await worker.send('ADD_NOTE', { text: 'Review electrostatics formulas' });
  assert.equal(added.state.notes.length, 1);
  assert.equal(added.state.notes[0].text, 'Review electrostatics formulas');
  const deleted = await worker.send('DELETE_NOTE', { id: added.state.notes[0].id });
  assert.equal(deleted.state.notes.length, 0);

  const invalid = await worker.send('UPDATE_SETTINGS', { settings: { dailyTargetHours: 0 } });
  assert.equal(invalid.ok, false);
  assert.equal((await worker.send('GET_STATE')).state.settings.dailyTargetHours, 8);
});
