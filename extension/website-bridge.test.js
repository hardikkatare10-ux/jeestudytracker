import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./website-bridge.js', import.meta.url), 'utf8');

function createBridge() {
  const data = {
    syncRevision: 7,
    settings: { dailyStudyTargetHours: 5.5 },
    chapters: [{ id: 'integrals', name: 'Integrals' }],
    timer: { status: 'idle' },
    sessions: [{
      id: 'site-session',
      date: '2026-12-02',
      subject: 'Physics',
      chapterId: null,
      chapterName: 'General / Mixed',
      topic: 'Mechanics',
      studyType: 'Practice',
      startTime: '08:00',
      endTime: '08:02',
      durationMinutes: 2,
      durationSeconds: 120,
      productivityRating: 4,
      notes: 'Saved on website',
    }],
  };
  const listeners = [];
  const events = [];
  const windowListeners = new Map();
  const sentMessages = [];
  let runtimeResponse = { ok: false };
  const localStorage = {
    getItem: (key) => key === 'jee_command_center_v1' ? JSON.stringify(data) : null,
    setItem: (key, value) => {
      if (key === 'jee_command_center_v1') Object.assign(data, JSON.parse(value));
    },
  };
  const window = {
    location: { origin: 'https://jeestudytracker.vercel.app' },
    addEventListener: (type, listener) => {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(listener);
    },
    dispatchEvent: (event) => {
      events.push(event.type);
      for (const listener of windowListeners.get(event.type) || []) listener(event);
    },
    setTimeout: (callback) => {
      callback();
      return 1;
    },
    postMessage: (message) => events.push(message.type),
  };
  const chrome = {
    runtime: {
      onMessage: { addListener: (listener) => listeners.push(listener) },
      sendMessage: async (message) => {
        sentMessages.push(message);
        return runtimeResponse;
      },
    },
  };
  vm.runInContext(source, vm.createContext({
    chrome,
    document: { documentElement: { dataset: {} } },
    localStorage,
    window,
    Event: class { constructor(type) { this.type = type; } },
    console,
    Map,
    Date,
    Number,
    JSON,
  }));
  return {
    data,
    events,
    sentMessages,
    setRuntimeResponse: (response) => { runtimeResponse = response; },
    listener: listeners[0],
    dispatch: (type) => windowListeners.get(type)?.forEach((fn) => fn({ type })),
  };
}

test('bridge imports extension pending sessions without losing website session fields', () => {
  const bridge = createBridge();
  let response;
  const extSession = {
    id: 'extension-session-1',
    date: '2026-12-02',
    subject: 'Chemistry',
    chapterId: null,
    chapterName: 'General / Mixed',
    topic: 'Extension stopwatch',
    startTime: '09:00',
    endTime: '09:00',
    durationMinutes: 0,
    durationSeconds: 45,
    studyType: 'Practice',
    productivityRating: 4,
    notes: '',
    createdAt: new Date().toISOString(),
  };
  bridge.listener({
    type: 'SYNC_EXTENSION_SESSIONS',
    pendingSessions: [extSession, extSession, { id: 'other-source', date: '2026-12-02' }],
    timer: { status: 'idle' },
    dailyTargetHours: 7.5,
  }, {}, (value) => { response = value; });

  assert.equal(response.ok, true);
  assert.deepEqual(bridge.data.sessions.map((session) => session.id).sort(), ['extension-session-1', 'site-session']);
  assert.equal(bridge.data.sessions[0].chapterName, 'General / Mixed');
  assert.equal(bridge.data.sessions[0].notes, 'Saved on website');
  assert.equal(bridge.data.settings.dailyStudyTargetHours, 7.5);
  assert.equal(bridge.data.syncRevision > 7, true);
  assert.deepEqual(bridge.events.slice(0, 1), ['jee-extension-sync-updated']);
  bridge.dispatch('jee-study-data-updated');
  const snapshot = bridge.sentMessages.at(-1);
  assert.equal(snapshot.type, 'WEBSITE_SNAPSHOT');
  assert.equal(snapshot.sessions.length, 2);
  assert.equal(snapshot.sessions[1].productivityRating, 4);
});

test('bridge applies authoritative edits and deletions without replacing unrelated app state', async () => {
  const bridge = createBridge();
  const updated = {
    ...bridge.data.sessions[0],
    subject: 'Mathematics',
    chapterId: 'integrals',
    topic: 'Definite integrals',
    durationSeconds: 900,
    notes: 'Edited on the website',
  };
  bridge.setRuntimeResponse({
    ok: true,
    enabled: true,
    state: {
      websiteRevision: 8,
      sessions: [updated],
      settings: { dailyTargetHours: 5.5 },
      timer: { status: 'idle' },
    },
  });
  bridge.dispatch('jee-study-data-updated');
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(bridge.data.sessions, [updated]);
  assert.equal(bridge.data.settings.dailyStudyTargetHours, 5.5);
  assert.deepEqual(bridge.data.chapters, [{ id: 'integrals', name: 'Integrals' }]);
  assert.equal(bridge.data.syncRevision > 7, true);
});

test('late extension sync responses do not overwrite newer website sessions or timer state', async () => {
  const bridge = createBridge();
  const activeTimer = {
    status: 'running',
    owner: 'website',
    sessionId: 'ses-newer',
    subject: 'Physics',
    startedAtMs: 200,
    accumulatedSeconds: 0,
  };
  const newerSession = { ...bridge.data.sessions[0], id: 'newer-session', topic: 'Newer session' };
  bridge.setRuntimeResponse({
    ok: true,
    enabled: true,
    timerSync: true,
    state: {
      websiteRevision: 7,
      sessions: bridge.data.sessions,
      settings: { dailyTargetHours: 5.5 },
      timer: { status: 'idle' },
    },
  });

  bridge.dispatch('jee-study-data-updated');
  bridge.data.timer = activeTimer;
  bridge.data.sessions = [...bridge.data.sessions, newerSession];
  bridge.data.syncRevision = 8;
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(bridge.data.timer, activeTimer);
  assert.deepEqual(bridge.data.sessions.map((session) => session.id), ['site-session', 'newer-session']);
});

test('a later sync request invalidates an earlier response at the same website revision', async () => {
  const bridge = createBridge();
  let resolveStaleResponse;
  bridge.setRuntimeResponse(new Promise((resolve) => {
    resolveStaleResponse = resolve;
  }));
  bridge.dispatch('jee-study-data-updated');

  bridge.setRuntimeResponse({
    ok: true,
    enabled: true,
    state: {
      websiteRevision: 7,
      sessions: bridge.data.sessions,
      settings: { dailyTargetHours: 5.5 },
      timer: { status: 'idle' },
    },
  });
  bridge.dispatch('jee-study-data-updated');
  await new Promise((resolve) => setImmediate(resolve));

  resolveStaleResponse({
    ok: true,
    enabled: true,
    state: {
      websiteRevision: 7,
      sessions: [],
      settings: { dailyTargetHours: 5.5 },
      timer: { status: 'running', sessionId: 'stale-timer' },
    },
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(bridge.data.sessions.map((session) => session.id), ['site-session']);
  assert.deepEqual(bridge.data.timer, { status: 'idle' });
});

test('manual extension sync does not clear a website-owned active timer from stale extension state', () => {
  const bridge = createBridge();
  const activeSiteTimer = {
    status: 'running',
    owner: 'website',
    sessionId: 'ses-active',
    subject: 'Physics',
    startedAtMs: 100,
    accumulatedSeconds: 0,
  };
  bridge.data.timer = activeSiteTimer;
  bridge.listener({
    type: 'SYNC_EXTENSION_SESSIONS',
    pendingSessions: [],
    timer: { status: 'idle' },
  }, {}, () => undefined);
  assert.deepEqual(bridge.data.timer, activeSiteTimer);
});

test('an explicit discard clears only the matching active website timer', () => {
  const bridge = createBridge();
  const activeSiteTimer = {
    status: 'paused',
    owner: 'website',
    sessionId: 'ses-to-discard',
    subject: 'Physics',
    accumulatedSeconds: 300,
  };
  bridge.data.timer = activeSiteTimer;

  bridge.listener({
    type: 'SYNC_EXTENSION_SESSIONS',
    pendingSessions: [],
    timer: { status: 'idle' },
    clearTimerSessionId: 'wrong-session',
  }, {}, () => undefined);
  assert.deepEqual(bridge.data.timer, activeSiteTimer);

  bridge.listener({
    type: 'SYNC_EXTENSION_SESSIONS',
    pendingSessions: [],
    timer: { status: 'idle' },
    clearTimerSessionId: 'ses-to-discard',
  }, {}, () => undefined);
  assert.equal(bridge.data.timer.status, 'idle');
});

test('a canonical pending timer discard clears the website copy and acknowledges its session ID', async () => {
  const bridge = createBridge();
  bridge.data.timer = {
    status: 'paused',
    owner: 'extension',
    sessionId: 'ses-pending-discard',
    subject: 'Physics',
    accumulatedSeconds: 180,
  };
  bridge.setRuntimeResponse({
    ok: true,
    enabled: true,
    timerSync: true,
    state: {
      websiteRevision: 7,
      sessions: bridge.data.sessions,
      settings: { dailyTargetHours: 5.5 },
      timer: { status: 'idle' },
      pendingTimerClearIds: ['ses-pending-discard'],
    },
  });

  bridge.dispatch('jee-study-data-updated');
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(bridge.data.timer.status, 'idle');
  assert.equal(bridge.sentMessages.some((message) =>
    message.type === 'ACK_TIMER_CLEARS' && message.ids.includes('ses-pending-discard')),
  true);
});
