importScripts('core.js');

const STORAGE_KEY = 'jeeSidePanelState';
const STUDY_CHECKPOINT_ALARM = 'jee-study-timer-checkpoint';
const POMODORO_ALARM = 'jee-pomodoro-finish';
const DEFAULT_STATE = {
  timer: {
    status: 'idle',
    subject: 'Physics',
    studyType: 'Practice',
    accumulatedSeconds: 0,
    checkpointAt: null,
    startedAt: null,
    startTime: null,
    date: null,
  },
  pomodoro: {
    status: 'idle',
    mode: 'focus',
    durationMinutes: 25,
    remainingSeconds: 1500,
    endsAt: null,
    checkpointAt: null,
    focusMinutes: 25,
    shortMinutes: 5,
    longMinutes: 15,
    completedDates: [],
  },
  sessions: [],
  notes: [],
  settings: {
    dailyTargetHours: 6,
    theme: 'light',
    notifications: true,
    syncWebsite: true,
  },
  lastSyncAt: null,
};

let operationQueue = Promise.resolve();
let sessionReady;

function localDate(timestamp = Date.now()) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localTime(timestamp = Date.now()) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function enqueue(operation) {
  const result = operationQueue.then(operation, operation);
  operationQueue = result.catch(() => undefined);
  return result;
}

async function getState() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return { ...DEFAULT_STATE, ...(stored[STORAGE_KEY] || {}) };
}

async function saveState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
  return state;
}

async function recoverAfterBrowserRestart() {
  const session = await chrome.storage.session.get('jeeBrowserSession');
  if (session.jeeBrowserSession) return;

  const state = await getState();
  let changed = false;
  if (state.timer.status === 'running') {
    state.timer.status = 'paused';
    state.timer.checkpointAt = null;
    changed = true;
  }
  if (state.pomodoro.status === 'running') {
    state.pomodoro.status = 'paused';
    state.pomodoro.endsAt = null;
    state.pomodoro.checkpointAt = null;
    changed = true;
  }
  if (changed) await saveState(state);
  await chrome.storage.session.set({ jeeBrowserSession: true });
}

function ensureSession() {
  if (!sessionReady) sessionReady = recoverAfterBrowserRestart();
  return sessionReady;
}

function configureActionPanel() {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  }
}

async function checkpointStudyTimer() {
  return enqueue(async () => {
    const state = await getState();
    if (state.timer.status !== 'running' || !state.timer.checkpointAt) return;
    const now = Date.now();
    state.timer.accumulatedSeconds += Math.max(
      0,
      Math.floor((now - state.timer.checkpointAt) / 1000),
    );
    state.timer.checkpointAt = now;
    await saveState(state);
  });
}

async function checkpointPomodoro() {
  return enqueue(async () => {
    const state = await getState();
    const timer = state.pomodoro;
    if (timer.status !== 'running' || !timer.checkpointAt || !timer.endsAt) return;
    const now = Date.now();
    timer.remainingSeconds = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
    timer.checkpointAt = now;

    if (now >= timer.endsAt) {
      const wasFocus = timer.mode === 'focus';
      await chrome.alarms.clear(POMODORO_ALARM);
      if (wasFocus) {
        const completedDate = localDate(now);
        timer.completedDates = [...timer.completedDates, completedDate].slice(-365);
      }
      timer.status = 'idle';
      timer.endsAt = null;
      timer.checkpointAt = null;
      timer.remainingSeconds =
        (wasFocus ? timer.shortMinutes : timer.focusMinutes) * 60;
      timer.mode = wasFocus ? 'short' : 'focus';
      if (state.settings.notifications) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon-128.png',
          title: wasFocus ? 'Focus session complete' : 'Break complete',
          message: wasFocus ? 'Great work. Take a short break.' : 'Ready for another focus session?',
        });
      }
    }
    await saveState(state);
  });
}

async function runCommand(message) {
  await ensureSession();
  return enqueue(async () => {
    const state = await getState();
    const now = Date.now();
    const timer = state.timer;
    switch (message.type) {
      case 'START_STUDY':
        if (timer.status !== 'idle') return state;
        state.timer = {
          status: 'running',
          subject: ['Physics', 'Chemistry', 'Mathematics'].includes(message.subject)
            ? message.subject
            : 'Physics',
          studyType: ['Theory', 'Practice', 'PYQs', 'Revision', 'Mock Test'].includes(message.studyType)
            ? message.studyType
            : timer.studyType,
          accumulatedSeconds: 0,
          checkpointAt: now,
          startedAt: now,
          startTime: localTime(now),
          date: localDate(now),
        };
        await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        break;
      case 'PAUSE_STUDY':
        if (timer.status !== 'running') return state;
        timer.accumulatedSeconds += Math.max(0, Math.floor((now - timer.checkpointAt) / 1000));
        timer.status = 'paused';
        timer.checkpointAt = null;
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        break;
      case 'RESUME_STUDY':
        if (timer.status !== 'paused') return state;
        timer.status = 'running';
        timer.checkpointAt = now;
        await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        break;
      case 'SET_SUBJECT':
        if (timer.status !== 'idle') return state;
        if (['Physics', 'Chemistry', 'Mathematics'].includes(message.subject)) {
          timer.subject = message.subject;
        }
        break;
      case 'SET_STUDY_TYPE':
        if (timer.status !== 'idle') return state;
        if (['Theory', 'Practice', 'PYQs', 'Revision', 'Mock Test'].includes(message.studyType)) {
          timer.studyType = message.studyType;
        }
        break;
      case 'STOP_STUDY': {
        if (!['running', 'paused'].includes(timer.status)) return state;
        let durationSeconds = timer.accumulatedSeconds;
        if (timer.status === 'running') {
          durationSeconds += Math.max(0, Math.floor((now - timer.checkpointAt) / 1000));
        }
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        if (durationSeconds > 0) {
          state.sessions = [
            ...state.sessions,
            {
              id: `extension-${crypto.randomUUID()}`,
              date: timer.date,
              subject: timer.subject,
              chapterId: null,
              chapterName: 'General / Mixed',
              topic: 'Extension stopwatch',
              startTime: timer.startTime,
              endTime: localTime(now),
              durationMinutes: Math.floor(durationSeconds / 60),
              durationSeconds,
              studyType: timer.studyType || 'Practice',
              productivityRating: [1, 2, 3, 4, 5].includes(message.productivityRating)
                ? message.productivityRating
                : 3,
              notes: '',
              source: 'extension',
              createdAt: new Date().toISOString(),
            },
          ];
        }
        state.timer = {
          status: 'idle',
          subject: timer.subject,
          studyType: timer.studyType || 'Practice',
          accumulatedSeconds: 0,
          checkpointAt: null,
          startedAt: null,
          startTime: null,
          date: null,
        };
        break;
      }
      case 'START_POMODORO':
        if (state.pomodoro.status === 'running') return state;
        state.pomodoro.status = 'running';
        state.pomodoro.checkpointAt = now;
        state.pomodoro.endsAt = now + state.pomodoro.remainingSeconds * 1000;
        await chrome.alarms.create(POMODORO_ALARM, { periodInMinutes: 0.5 });
        break;
      case 'PAUSE_POMODORO':
        if (state.pomodoro.status !== 'running') return state;
        state.pomodoro.remainingSeconds = Math.max(
          0,
          Math.ceil((state.pomodoro.endsAt - now) / 1000),
        );
        state.pomodoro.status = 'paused';
        state.pomodoro.endsAt = null;
        state.pomodoro.checkpointAt = null;
        await chrome.alarms.clear(POMODORO_ALARM);
        break;
      case 'RESET_POMODORO':
        await chrome.alarms.clear(POMODORO_ALARM);
        state.pomodoro.status = 'idle';
        state.pomodoro.endsAt = null;
        state.pomodoro.checkpointAt = null;
        state.pomodoro.remainingSeconds = state.pomodoro.durationMinutes * 60;
        break;
      case 'SET_POMODORO_MODE': {
        if (state.pomodoro.status === 'running') return state;
        const mode = ['focus', 'short', 'long'].includes(message.mode) ? message.mode : 'focus';
        const durationMinutes =
          mode === 'focus'
            ? state.pomodoro.focusMinutes
            : mode === 'short'
              ? state.pomodoro.shortMinutes
              : state.pomodoro.longMinutes;
        state.pomodoro.mode = mode;
        state.pomodoro.durationMinutes = durationMinutes;
        state.pomodoro.remainingSeconds = durationMinutes * 60;
        state.pomodoro.status = 'idle';
        state.pomodoro.endsAt = null;
        state.pomodoro.checkpointAt = null;
        break;
      }
      default:
        return state;
    }
    return saveState(state);
  });
}

async function updatePanelData(message) {
  await ensureSession();
  return enqueue(async () => {
    const state = await getState();
    switch (message.type) {
      case 'UPDATE_SETTINGS': {
        const changes = message.settings || {};
        if (
          changes.dailyTargetHours !== undefined &&
          (!Number.isFinite(changes.dailyTargetHours) || changes.dailyTargetHours < 0.5 || changes.dailyTargetHours > 24)
        ) {
          throw new Error('Daily target must be from 0.5 to 24 hours.');
        }
        if (changes.theme !== undefined && !['light', 'dark'].includes(changes.theme)) {
          throw new Error('Choose a valid appearance theme.');
        }
        for (const key of ['notifications', 'syncWebsite']) {
          if (changes[key] !== undefined && typeof changes[key] !== 'boolean') {
            throw new Error(`Invalid ${key} setting.`);
          }
        }
        state.settings = { ...state.settings, ...changes };
        break;
      }
      case 'ADD_NOTE': {
        const text = typeof message.text === 'string' ? message.text.trim() : '';
        if (!text || text.length > 500) throw new Error('Enter a note of 1 to 500 characters.');
        state.notes = [
          ...state.notes,
          { id: `note-${crypto.randomUUID()}`, text, createdAt: Date.now() },
        ];
        break;
      }
      case 'DELETE_NOTE':
        state.notes = state.notes.filter((note) => note.id !== message.id);
        break;
      case 'MERGE_WEBSITE_SESSIONS':
        state.sessions = JeeTrackerCore.mergeSessions(state.sessions, message.sessions || []);
        if (
          Number.isFinite(message.dailyTargetHours) &&
          message.dailyTargetHours >= 0.5 &&
          message.dailyTargetHours <= 24
        ) {
          state.settings.dailyTargetHours = message.dailyTargetHours;
        }
        state.lastSyncAt = new Date().toISOString();
        break;
      default:
        return state;
    }
    return saveState(state);
  });
}

chrome.runtime.onInstalled.addListener(() => {
  configureActionPanel();
});

chrome.runtime.onStartup.addListener(() => {
  sessionReady = undefined;
  ensureSession();
  configureActionPanel();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'open-study-tracker') return;
  await ensureSession();
  if (chrome.sidePanel?.open) {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab?.windowId !== undefined) await chrome.sidePanel.open({ windowId: tab.windowId });
  } else if (chrome.sidebarAction?.open) {
    await chrome.sidebarAction.open();
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  await ensureSession();
  if (alarm.name === STUDY_CHECKPOINT_ALARM) await checkpointStudyTimer();
  if (alarm.name === POMODORO_ALARM) await checkpointPomodoro();
});

chrome.runtime.onSuspend.addListener(() => {
  chrome.storage.local.get(STORAGE_KEY).then((stored) => {
    const state = { ...DEFAULT_STATE, ...(stored[STORAGE_KEY] || {}) };
    if (state.timer.status === 'running' && state.timer.checkpointAt) {
      state.timer.accumulatedSeconds += Math.max(
        0,
        Math.floor((Date.now() - state.timer.checkpointAt) / 1000),
      );
      state.timer.checkpointAt = Date.now();
      chrome.storage.local.set({ [STORAGE_KEY]: state });
    }
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message?.type) return false;
  if (message.type === 'GET_STATE') {
    ensureSession()
      .then(() => getState())
      .then((state) => sendResponse({ ok: true, state }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === 'SAVE_POMODORO_DURATIONS') {
    ensureSession().then(() =>
      enqueue(async () => {
        const state = await getState();
        const durations = message.durations || {};
        const focusMinutes = Number(durations.focusMinutes);
        const shortMinutes = Number(durations.shortMinutes);
        const longMinutes = Number(durations.longMinutes);
        if (
          !Number.isInteger(focusMinutes) || focusMinutes < 1 || focusMinutes > 180 ||
          !Number.isInteger(shortMinutes) || shortMinutes < 1 || shortMinutes > 60 ||
          !Number.isInteger(longMinutes) || longMinutes < 1 || longMinutes > 90
        ) {
          throw new Error('Enter valid whole-minute durations within the shown limits.');
        }
        state.pomodoro.focusMinutes = focusMinutes;
        state.pomodoro.shortMinutes = shortMinutes;
        state.pomodoro.longMinutes = longMinutes;
        if (state.pomodoro.status !== 'running') {
          const durationMinutes =
            state.pomodoro.mode === 'focus'
              ? focusMinutes
              : state.pomodoro.mode === 'short'
                ? shortMinutes
                : longMinutes;
          state.pomodoro.durationMinutes = durationMinutes;
          state.pomodoro.remainingSeconds = durationMinutes * 60;
        }
        await saveState(state);
        sendResponse({ ok: true, state });
      }),
    ).catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (['UPDATE_SETTINGS', 'ADD_NOTE', 'DELETE_NOTE', 'MERGE_WEBSITE_SESSIONS'].includes(message.type)) {
    updatePanelData(message)
      .then((state) => sendResponse({ ok: true, state }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === 'WEBSITE_CONNECTED') {
    ensureSession().then(() =>
      enqueue(async () => {
        const state = await getState();
        if (state.settings.syncWebsite) {
          state.sessions = JeeTrackerCore.mergeSessions(state.sessions, message.sessions || []);
          if (Number.isFinite(message.dailyTargetHours) && message.dailyTargetHours > 0) {
            state.settings.dailyTargetHours = message.dailyTargetHours;
          }
          state.lastSyncAt = new Date().toISOString();
          await saveState(state);
        }
        sendResponse({ ok: true, enabled: state.settings.syncWebsite, state });
      }),
    ).catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === 'WEBSITE_SNAPSHOT') {
    ensureSession().then(() =>
      enqueue(async () => {
        const state = await getState();
        if (state.settings.syncWebsite) {
          state.sessions = JeeTrackerCore.mergeSessions(state.sessions, message.sessions || []);
          if (Number.isFinite(message.dailyTargetHours) && message.dailyTargetHours > 0) {
            state.settings.dailyTargetHours = message.dailyTargetHours;
          }
          state.lastSyncAt = new Date().toISOString();
          await saveState(state);
        }
        sendResponse({ ok: true });
      }),
    ).catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (
    [
      'START_STUDY',
      'PAUSE_STUDY',
      'RESUME_STUDY',
      'STOP_STUDY',
      'SET_SUBJECT',
      'SET_STUDY_TYPE',
      'START_POMODORO',
      'PAUSE_POMODORO',
      'RESET_POMODORO',
      'SET_POMODORO_MODE',
    ].includes(message.type)
  ) {
    runCommand(message)
      .then((state) => sendResponse({ ok: true, state }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  return false;
});

configureActionPanel();
