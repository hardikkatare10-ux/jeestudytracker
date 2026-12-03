import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import './core.js';

const source = readFileSync(new URL('./background.js', import.meta.url), 'utf8');

function createWorker({ tabsQuery } = {}) {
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
    tabs: { query: tabsQuery || (async () => []) },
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

test('website snapshots replace stale records and propagate edits and deletions by revision', async () => {
  const worker = createWorker();
  const original = [
    { id: 'website-a', subject: 'Physics', date: '2026-12-02', durationSeconds: 30, topic: 'Old' },
    { id: 'website-b', subject: 'Chemistry', date: '2026-12-01', durationSeconds: 60 },
  ];
  await worker.send('WEBSITE_CONNECTED', {
    sessions: original,
    syncRevision: 10,
    timer: { status: 'idle' },
  });

  const edited = {
    ...original[0],
    subject: 'Mathematics',
    chapterId: 'integrals',
    chapterName: 'Integrals',
    topic: 'Definite integrals',
    studyType: 'PYQs',
    startTime: '08:00',
    endTime: '08:30',
    durationSeconds: 1800,
    productivityRating: 5,
    notes: 'Edited on the website',
  };
  await worker.send('WEBSITE_SNAPSHOT', {
    sessions: [edited],
    syncRevision: 11,
    timer: { status: 'idle' },
  });
  let state = (await worker.send('GET_STATE')).state;
  assert.deepEqual(state.sessions, [edited]);

  const stale = await worker.send('WEBSITE_SNAPSHOT', {
    sessions: original,
    syncRevision: 10,
    timer: { status: 'idle' },
  });
  assert.equal(stale.stale, true);
  state = (await worker.send('GET_STATE')).state;
  assert.deepEqual(state.sessions, [edited]);
});

test('extension sessions stay pending until website acknowledgement and are not resurrected after deletion', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Physics' });
  worker.clock.now += 3_000;
  const stopped = await worker.send('STOP_STUDY');
  const extensionSession = stopped.state.pendingSessions[0];
  assert.equal(extensionSession.durationSeconds, 3);

  await worker.send('WEBSITE_SNAPSHOT', {
    sessions: [extensionSession],
    syncRevision: 1,
    timer: { status: 'idle' },
  });
  let state = (await worker.send('GET_STATE')).state;
  assert.equal(state.pendingSessions.length, 0);
  assert.equal(JSON.stringify(state.sessions), JSON.stringify([extensionSession]));

  await worker.send('WEBSITE_SNAPSHOT', {
    sessions: [],
    syncRevision: 2,
    timer: { status: 'idle' },
  });
  state = (await worker.send('GET_STATE')).state;
  assert.equal(state.sessions.length, 0);
  assert.equal(state.pendingSessions.length, 0);
});

test('website and extension timer starts share one serialized active-timer lock', async () => {
  const worker = createWorker();
  const reserved = await worker.send('RESERVE_WEBSITE_TIMER', {
    timer: {
      status: 'running',
      subject: 'Mathematics',
      chapterId: 'integrals',
      chapterName: 'Integrals',
      topic: 'Practice',
      studyType: 'Practice',
      startedAtMs: worker.clock.now,
      accumulatedSeconds: 0,
      sessionStartTimeStr: '09:00',
      sessionDateStr: '2026-12-02',
    },
  });
  assert.equal(reserved.state.timer.owner, 'website');

  const rejected = await worker.send('START_STUDY', { subject: 'Physics' });
  assert.equal(rejected.ok, false);
  assert.equal((await worker.send('GET_STATE')).state.timer.subject, 'Mathematics');
});

test('a failed website timer check rejects Start without silently starting another timer', async () => {
  const worker = createWorker({
    tabsQuery: async () => {
      throw new Error('Website timer access failed.');
    },
  });

  const response = await worker.send('START_STUDY', { subject: 'Physics' });
  assert.equal(response.ok, false);
  assert.match(response.error, /Website timer access failed/);
  assert.equal((await worker.send('GET_STATE')).state.timer.status, 'idle');
});

test('website timer can be paused, resumed, and stopped from the extension without changing its session identity', async () => {
  const worker = createWorker();
  const sessionId = 'ses-website-timer-1';
  await worker.send('WEBSITE_CONNECTED', {
    syncRevision: 1,
    sessions: [],
    timer: {
      status: 'running',
      owner: 'website',
      sessionId,
      subject: 'Mathematics',
      chapterId: 'integrals',
      chapterName: 'Integrals',
      topic: 'Definite integrals',
      studyType: 'PYQs',
      startedAtMs: worker.clock.now,
      accumulatedSeconds: 0,
      sessionStartTimeStr: '09:00',
      sessionDateStr: '2026-12-02',
    },
  });

  worker.clock.now += 10_000;
  const paused = await worker.send('PAUSE_STUDY');
  assert.equal(paused.state.timer.owner, 'website');
  assert.equal(paused.state.timer.accumulatedSeconds, 10);
  worker.clock.now += 60_000;
  await worker.send('RESUME_STUDY');
  worker.clock.now += 5_000;
  const stopped = await worker.send('STOP_STUDY', { productivityRating: 5 });

  assert.equal(stopped.state.pendingSessions[0].id, sessionId);
  assert.equal(stopped.state.pendingSessions[0].chapterId, 'integrals');
  assert.equal(stopped.state.pendingSessions[0].topic, 'Definite integrals');
  assert.equal(stopped.state.pendingSessions[0].studyType, 'PYQs');
  assert.equal(stopped.state.pendingSessions[0].durationSeconds, 15);
});

test('website timer updates from its own controls retain the extension timer lock', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Chemistry' });
  const state = (await worker.send('GET_STATE')).state;
  const pausedTimer = {
    ...state.timer,
    status: 'paused',
    startedAtMs: null,
    accumulatedSeconds: 12,
  };
  const paused = await worker.send('UPDATE_WEBSITE_TIMER', { timer: pausedTimer });
  assert.equal(paused.state.timer.owner, 'extension');
  assert.equal(paused.state.timer.status, 'paused');

  const resumed = await worker.send('UPDATE_WEBSITE_TIMER', {
    timer: { ...pausedTimer, status: 'running', startedAtMs: worker.clock.now + 1 },
  });
  assert.equal(resumed.state.timer.owner, 'extension');
  assert.equal(resumed.state.timer.status, 'running');
});

test('a paused extension timer resumes with the same session and continues accumulated time', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Physics' });
  worker.clock.now += 31_000;
  await worker.alarm('jee-study-timer-checkpoint');
  const beforePause = (await worker.send('GET_STATE')).state.timer;
  await worker.send('PAUSE_STUDY');

  worker.clock.now += 60 * 60 * 1000;
  const resumed = await worker.send('RESUME_STUDY');
  assert.equal(resumed.state.timer.status, 'running');
  assert.equal(resumed.state.timer.sessionId, beforePause.sessionId);
  assert.equal(resumed.state.timer.accumulatedSeconds, 31);
  assert.equal(resumed.state.timer.startedAtMs, worker.clock.now);

  worker.clock.now += 5_000;
  const pausedAgain = await worker.send('PAUSE_STUDY');
  assert.equal(pausedAgain.state.timer.accumulatedSeconds, 36);
});

test('discarding a paused timer clears it without creating a saved session', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Chemistry' });
  worker.clock.now += 75_000;
  await worker.send('PAUSE_STUDY');

  const discarded = await worker.send('DISCARD_STUDY');
  assert.equal(discarded.state.timer.status, 'idle');
  assert.equal(discarded.state.timer.sessionId, null);
  assert.equal(discarded.state.sessions.length, 0);
  assert.equal(discarded.state.pendingSessions.length, 0);
});

test('a discarded timer remains marked for website cleanup until the matching website state is idle', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Physics' });
  const sessionId = (await worker.send('GET_STATE')).state.timer.sessionId;
  await worker.send('DISCARD_STUDY');

  const connected = await worker.send('WEBSITE_CONNECTED', {
    syncRevision: 4,
    sessions: [],
    timer: { status: 'paused', owner: 'extension', sessionId, accumulatedSeconds: 120 },
  });
  assert.equal(connected.state.timer.status, 'idle');
  assert.deepEqual(connected.state.pendingTimerClearIds, [sessionId]);

  const acknowledged = await worker.send('ACK_TIMER_CLEARS', { ids: [sessionId] });
  assert.deepEqual(acknowledged.state.pendingTimerClearIds, []);
});

test('an explicit idle timer update clears an extension-owned timer during a full website reset', async () => {
  const worker = createWorker();
  await worker.send('START_STUDY', { subject: 'Mathematics' });
  assert.equal((await worker.send('GET_STATE')).state.timer.owner, 'extension');

  const reset = await worker.send('UPDATE_WEBSITE_TIMER', {
    timer: { status: 'idle' },
  });

  assert.equal(reset.state.timer.status, 'idle');
  assert.equal(reset.state.timer.owner, null);
  assert.equal(reset.state.timer.sessionId, null);
});

test('a website timer stops at its last checkpoint after browser restart instead of counting closed time', async () => {
  const worker = createWorker();
  const sessionId = 'ses-website-restart';
  await worker.send('WEBSITE_CONNECTED', {
    syncRevision: 1,
    sessions: [],
    timer: {
      status: 'running',
      owner: 'website',
      sessionId,
      subject: 'Physics',
      startedAtMs: worker.clock.now,
      accumulatedSeconds: 0,
      sessionStartTimeStr: '09:00',
      sessionDateStr: '2026-12-02',
    },
  });
  worker.clock.now += 35_000;
  await worker.alarm('jee-study-timer-checkpoint');
  worker.clock.now += 60 * 60 * 1000;
  for (const key of Object.keys(worker.session)) delete worker.session[key];

  const recovered = await worker.startup();
  assert.equal(recovered.state.timer.status, 'paused');
  assert.equal(recovered.state.timer.accumulatedSeconds, 35);
  assert.equal(recovered.state.timer.recoveredAfterRestart, true);

  const staleRunningSnapshot = await worker.send('WEBSITE_SNAPSHOT', {
    syncRevision: 2,
    sessions: [],
    timer: {
      ...recovered.state.timer,
      status: 'running',
      recoveredAfterRestart: false,
      startedAtMs: worker.clock.now - 60 * 60 * 1000,
    },
  });
  assert.equal(staleRunningSnapshot.state.timer.status, 'paused');
  assert.equal(staleRunningSnapshot.state.timer.accumulatedSeconds, 35);
});
