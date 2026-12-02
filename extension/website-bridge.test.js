import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./website-bridge.js', import.meta.url), 'utf8');

function createBridge() {
  const data = {
    settings: { dailyStudyTargetHours: 5.5 },
    sessions: [{ id: 'site-session', subject: 'Physics', durationSeconds: 120 }],
  };
  const listeners = [];
  const events = [];
  const windowListeners = new Map();
  const sentMessages = [];
  const localStorage = {
    getItem: (key) => key === 'jee_command_center_v1' ? JSON.stringify(data) : null,
    setItem: (key, value) => {
      if (key === 'jee_command_center_v1') Object.assign(data, JSON.parse(value));
    },
  };
  const chrome = {
    runtime: {
      onMessage: { addListener: (listener) => listeners.push(listener) },
      sendMessage: async (message) => {
        sentMessages.push(message);
        return { ok: false };
      },
    },
  };
  vm.runInContext(source, vm.createContext({
    chrome,
    localStorage,
    window: {
      addEventListener: (type, listener) => {
        if (!windowListeners.has(type)) windowListeners.set(type, []);
        windowListeners.get(type).push(listener);
      },
      dispatchEvent: (event) => {
        events.push(event.type);
        for (const listener of windowListeners.get(event.type) || []) listener(event);
      },
    },
    Event: class { constructor(type) { this.type = type; } },
    console,
    Map,
    Date,
    Number,
    JSON,
  }));
  return { data, events, sentMessages, listener: listeners[0], dispatch: (type) => windowListeners.get(type)?.forEach((fn) => fn({ type })) };
}

test('website bridge merges extension stopwatch records without duplicating existing sessions', () => {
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
    endTime: '09:30',
    durationMinutes: 30,
    durationSeconds: 1800,
    studyType: 'Practice',
    productivityRating: 4,
    notes: '',
    createdAt: new Date().toISOString(),
  };
  bridge.listener({
    type: 'SYNC_EXTENSION_SESSIONS',
    sessions: [extSession, extSession, { id: 'other-source', date: '2026-12-02' }],
    dailyTargetHours: 7.5,
  }, {}, (value) => { response = value; });

  assert.equal(response.ok, true);
  assert.deepEqual(bridge.data.sessions.map((session) => session.id).sort(), ['extension-session-1', 'site-session']);
  assert.equal(bridge.data.settings.dailyStudyTargetHours, 7.5);
  assert.deepEqual(bridge.events, ['jee-extension-sync-updated']);
  bridge.dispatch('jee-study-data-updated');
  assert.equal(bridge.sentMessages.at(-1).type, 'WEBSITE_SNAPSHOT');
  assert.equal(bridge.sentMessages.at(-1).sessions.length, 2);
});
