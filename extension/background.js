importScripts('core.js');

const STORAGE_KEY = 'jeeSidePanelState';
const STUDY_CHECKPOINT_ALARM = 'jee-study-timer-checkpoint';
const POMODORO_ALARM = 'jee-pomodoro-finish';
const TRACKER_ORIGIN = 'https://jeestudytracker.vercel.app';
const DEFAULT_STATE = {
  timer: {
    status: 'idle',
    owner: null,
    subject: 'Physics',
    chapterId: null,
    chapterName: 'General / Mixed',
    sessionId: null,
    recoveredAfterRestart: false,
    topic: '',
    studyType: 'Practice',
    accumulatedSeconds: 0,
    checkpointAt: null,
    startedAtMs: null,
    sessionStartTimeStr: null,
    sessionDateStr: null,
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
  pendingSessions: [],
  pendingTimerClearIds: [],
  notes: [],
  settings: {
    dailyTargetHours: 6,
    theme: 'light',
    notifications: true,
    syncWebsite: true,
  },
  lastSyncAt: null,
  websiteRevision: 0,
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
  const saved = stored[STORAGE_KEY] || {};
  const state = {
    ...DEFAULT_STATE,
    ...saved,
    sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
    pendingSessions: Array.isArray(saved.pendingSessions)
      ? saved.pendingSessions
      : (Array.isArray(saved.sessions)
        ? saved.sessions.filter((session) => session?.id?.startsWith('extension-'))
        : []),
    pendingTimerClearIds: Array.isArray(saved.pendingTimerClearIds)
      ? saved.pendingTimerClearIds.filter((id) => typeof id === 'string')
      : [],
  };
  const timer = saved.timer || DEFAULT_STATE.timer;
  state.timer = {
    ...DEFAULT_STATE.timer,
    ...timer,
    owner: timer.status === 'idle' ? null : (timer.owner || 'extension'),
    startedAtMs: Number.isFinite(timer.startedAtMs)
      ? timer.startedAtMs
      : (timer.status === 'running' ? (timer.checkpointAt || timer.startedAt || null) : null),
    sessionStartTimeStr: timer.sessionStartTimeStr || timer.startTime || null,
    sessionDateStr: timer.sessionDateStr || timer.date || null,
  };
  return state;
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
    state.timer.startedAtMs = null;
    state.timer.checkpointAt = null;
    state.timer.recoveredAfterRestart = true;
    changed = true;
  }
  if (state.pomodoro.status === 'running') {
    state.pomodoro.status = 'paused';
    state.pomodoro.endsAt = null;
    state.pomodoro.checkpointAt = null;
    changed = true;
  }
  if (changed) {
    await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
    await saveState(state);
  }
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
    if (state.timer.status !== 'running' || !state.timer.startedAtMs) return;
    const now = Date.now();
    state.timer.accumulatedSeconds += Math.max(0, Math.floor((now - state.timer.startedAtMs) / 1000));
    state.timer.startedAtMs = now;
    state.timer.checkpointAt = now;
    await saveState(state);
  });
}

function siteTimer(timer) {
  if (!timer || !['idle', 'running', 'paused'].includes(timer.status)) return { ...DEFAULT_STATE.timer };
  const isActive = timer.status !== 'idle';
  return {
    ...DEFAULT_STATE.timer,
    ...timer,
    owner: isActive ? (timer.owner === 'extension' ? 'extension' : 'website') : null,
    startedAtMs: timer.status === 'running' && Number.isFinite(timer.startedAtMs)
      ? timer.startedAtMs
      : null,
    accumulatedSeconds: Math.max(0, Number(timer.accumulatedSeconds) || 0),
    sessionStartTimeStr: timer.sessionStartTimeStr || null,
    sessionDateStr: timer.sessionDateStr || null,
    checkpointAt: timer.status === 'running' ? timer.startedAtMs : null,
  };
}

function elapsedTimerSeconds(timer, now = Date.now()) {
  const active = timer.status === 'running' && timer.startedAtMs
    ? Math.max(0, Math.floor((now - timer.startedAtMs) / 1000))
    : 0;
  return Math.max(0, Number(timer.accumulatedSeconds) || 0) + active;
}

function applyWebsiteSnapshotToState(state, message) {
  const incomingRevision = Number(message.syncRevision) || 0;
  if (JeeTrackerCore.isStaleRevision(incomingRevision, state.websiteRevision)) {
    return { stale: true, state };
  }

  const reconciled = JeeTrackerCore.reconcileWebsiteSessions(
    message.sessions,
    state.pendingSessions,
  );
  state.sessions = reconciled.sessions;
  state.pendingSessions = reconciled.pendingSessions;
  state.websiteRevision = Math.max(state.websiteRevision || 0, incomingRevision);
  if (
    Number.isFinite(message.dailyTargetHours) &&
    message.dailyTargetHours >= 0.5 &&
    message.dailyTargetHours <= 24
  ) {
    state.settings.dailyTargetHours = message.dailyTargetHours;
  }

  const incomingTimer = siteTimer(message.timer);
  if (state.pendingTimerClearIds.includes(incomingTimer.sessionId)) {
    state.timer = { ...DEFAULT_STATE.timer };
    state.lastSyncAt = new Date().toISOString();
    return { stale: false, state };
  }
  const sameRunningWebsiteTimer =
    state.timer.owner === 'website' &&
    state.timer.status === 'running' &&
    incomingTimer.status === 'running' &&
    state.timer.sessionId === incomingTimer.sessionId;
  const isRecoveredTimerResume =
    state.timer.recoveredAfterRestart &&
    incomingTimer.status === 'running' &&
    incomingTimer.sessionId === state.timer.sessionId;
  const incomingTimerIsNewer =
    !sameRunningWebsiteTimer ||
    elapsedTimerSeconds(incomingTimer) > elapsedTimerSeconds(state.timer);
  if (
    !isRecoveredTimerResume &&
    incomingTimerIsNewer &&
    (state.timer.status === 'idle' || state.timer.owner === 'website')
  ) {
    state.timer = incomingTimer;
  } else if (incomingTimer.status === 'paused' && incomingTimer.sessionId === state.timer.sessionId) {
    state.timer = incomingTimer;
  } else if (incomingTimer.status !== 'idle' && state.timer.owner === 'extension') {
    // Keep the timer whose lock was already acquired by the extension worker.
  }

  state.lastSyncAt = new Date().toISOString();
  return { stale: false, state };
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
        if (timer.status !== 'idle') throw new Error('A study timer is already active in the website or extension.');
        state.timer = {
          status: 'running',
          owner: 'extension',
          sessionId: `extension-${crypto.randomUUID()}`,
          subject: ['Physics', 'Chemistry', 'Mathematics'].includes(message.subject)
            ? message.subject
            : 'Physics',
          chapterId: null,
          chapterName: 'General / Mixed',
          topic: 'Extension stopwatch',
          studyType: ['Theory', 'Practice', 'PYQs', 'Revision', 'Mock Test'].includes(message.studyType)
            ? message.studyType
            : timer.studyType,
          accumulatedSeconds: 0,
          checkpointAt: now,
          startedAtMs: now,
          sessionStartTimeStr: localTime(now),
          sessionDateStr: localDate(now),
        };
        await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        break;
      case 'PAUSE_STUDY':
        if (timer.status !== 'running') return state;
        if (timer.startedAtMs) {
          timer.accumulatedSeconds += Math.max(0, Math.floor((now - timer.startedAtMs) / 1000));
        }
        timer.status = 'paused';
        timer.startedAtMs = null;
        timer.checkpointAt = null;
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        break;
      case 'RESUME_STUDY':
        if (timer.status !== 'paused') return state;
        if (!timer.sessionId) timer.sessionId = `extension-${crypto.randomUUID()}`;
        timer.status = 'running';
        timer.owner = timer.owner || 'extension';
        timer.recoveredAfterRestart = false;
        timer.startedAtMs = now;
        timer.checkpointAt = now;
        if (timer.owner) {
          await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        }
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
        if (timer.sessionId) {
          state.pendingTimerClearIds = [...new Set([...state.pendingTimerClearIds, timer.sessionId])];
        }
        let durationSeconds = timer.accumulatedSeconds;
        if (timer.status === 'running' && timer.startedAtMs) {
          durationSeconds += Math.max(0, Math.floor((now - timer.startedAtMs) / 1000));
        }
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        if (durationSeconds > 0) {
          const session = {
              id: timer.sessionId || `extension-${crypto.randomUUID()}`,
              date: timer.sessionDateStr || localDate(now),
              subject: timer.subject,
              chapterId: timer.chapterId ?? null,
              chapterName: timer.chapterName || 'General / Mixed',
              topic: timer.topic || 'Extension stopwatch',
              startTime: timer.sessionStartTimeStr || localTime(now),
              endTime: localTime(now),
              durationMinutes: Math.floor(durationSeconds / 60),
              durationSeconds,
              studyType: timer.studyType || 'Practice',
              productivityRating: [1, 2, 3, 4, 5].includes(message.productivityRating)
                ? message.productivityRating
                : 3,
              notes: '',
              source: timer.owner === 'website' ? 'website-timer-extension-stop' : 'extension',
              createdAt: new Date().toISOString(),
            };
          state.sessions = JeeTrackerCore.mergeSessions(state.sessions, [session]);
          state.pendingSessions = JeeTrackerCore.mergeSessions(state.pendingSessions, [session]);
        }
        state.timer = {
          status: 'idle',
          owner: null,
          subject: timer.subject,
          chapterId: null,
          chapterName: 'General / Mixed',
          topic: '',
          studyType: timer.studyType || 'Practice',
          accumulatedSeconds: 0,
          checkpointAt: null,
          startedAtMs: null,
          sessionStartTimeStr: null,
          sessionDateStr: null,
        };
        break;
      }
      case 'DISCARD_STUDY':
        if (!['running', 'paused'].includes(timer.status)) return state;
        if (timer.sessionId) {
          state.pendingTimerClearIds = [...new Set([...state.pendingTimerClearIds, timer.sessionId])];
        }
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        state.timer = {
          ...DEFAULT_STATE.timer,
          subject: timer.subject,
          studyType: timer.studyType || 'Practice',
        };
        break;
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
        if (JeeTrackerCore.isStaleRevision(message.syncRevision, state.websiteRevision)) {
          throw new Error('The website data changed since this sync began. Sync again to get the latest records.');
        }
        applyWebsiteSnapshotToState(state, message);
        if (
          Number.isFinite(message.dailyTargetHours) &&
          message.dailyTargetHours >= 0.5 &&
          message.dailyTargetHours <= 24
        ) {
          state.settings.dailyTargetHours = message.dailyTargetHours;
        }
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        if (state.timer.status === 'running') {
          await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        }
        break;
      case 'ACK_TIMER_CLEARS': {
        const acknowledged = new Set(
          Array.isArray(message.ids) ? message.ids.filter((id) => typeof id === 'string') : [],
        );
        state.pendingTimerClearIds = state.pendingTimerClearIds.filter((id) => !acknowledged.has(id));
        break;
      }
      case 'RESERVE_WEBSITE_TIMER': {
        if (state.timer.status !== 'idle') {
          throw new Error('A study timer is already active in the website or extension.');
        }
        const timer = siteTimer(message.timer);
        if (timer.status !== 'running') throw new Error('The website timer reservation is invalid.');
        timer.owner = 'website';
        state.timer = timer;
        await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        break;
      }
      case 'UPDATE_WEBSITE_TIMER': {
        const timer = siteTimer(message.timer);
        if (timer.status === 'idle') {
          state.timer = { ...DEFAULT_STATE.timer };
          await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
          break;
        }
        if (state.timer.status === 'idle' || timer.owner !== state.timer.owner) {
          throw new Error('The active study timer changed. Reload the website before controlling it.');
        }
        timer.recoveredAfterRestart = false;
        state.timer = timer;
        await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        if (timer.status === 'running') {
          await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
        }
        break;
      }
      case 'RELEASE_WEBSITE_TIMER':
        if (state.timer.owner === 'website') {
          state.timer = { ...DEFAULT_STATE.timer };
          await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
        }
        break;
      default:
        return state;
    }
    return saveState(state);
  });
}

async function refreshOpenWebsiteTimer() {
  const tabs = await chrome.tabs.query({ url: `${TRACKER_ORIGIN}/*` });
  if (!tabs.length) return;
  const tab = tabs.find((candidate) => candidate.active) || tabs[0];
  if (tab.id === undefined) throw new Error('Could not verify the open website timer.');
  let response;
  try {
    response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_WEBSITE_DATA' });
  } catch {
    throw new Error('Could not verify the open website timer. Reload the Study Tracker tab and try again.');
  }
  if (!response?.ok) {
    throw new Error(response?.error || 'Could not verify the open website timer.');
  }
  await enqueue(async () => {
    const state = await getState();
    if (state.settings.syncWebsite) {
      const result = applyWebsiteSnapshotToState(state, response);
      if (result.stale) return;
    } else {
      if (state.timer.status === 'idle' || state.timer.owner === 'website') {
        state.timer = siteTimer(response.timer);
      }
    }
    await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
    if (state.timer.status === 'running') {
      await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
    }
    await saveState(state);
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
  getState().then((state) => {
    if (state.timer.status === 'running' && state.timer.startedAtMs) {
      state.timer.accumulatedSeconds += Math.max(0, Math.floor((Date.now() - state.timer.startedAtMs) / 1000));
      state.timer.startedAtMs = Date.now();
      state.timer.checkpointAt = state.timer.startedAtMs;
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
  if (['UPDATE_SETTINGS', 'ADD_NOTE', 'DELETE_NOTE', 'MERGE_WEBSITE_SESSIONS', 'ACK_TIMER_CLEARS', 'RESERVE_WEBSITE_TIMER', 'UPDATE_WEBSITE_TIMER', 'RELEASE_WEBSITE_TIMER'].includes(message.type)) {
    updatePanelData(message)
      .then((state) => sendResponse({ ok: true, state }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === 'WEBSITE_CONNECTED') {
    ensureSession().then(() =>
      enqueue(async () => {
        const state = await getState();
        let stale = false;
        if (state.settings.syncWebsite) {
          stale = applyWebsiteSnapshotToState(state, message).stale;
          if (!stale) {
            await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
            if (state.timer.status === 'running') {
              await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
            }
            await saveState(state);
          }
        } else {
          if (state.timer.status === 'idle' || state.timer.owner === 'website') {
            state.timer = siteTimer(message.timer);
          }
          await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
          if (state.timer.status === 'running') {
            await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
          }
          await saveState(state);
        }
        sendResponse({ ok: true, enabled: state.settings.syncWebsite, timerSync: true, stale, state });
      }),
    ).catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === 'WEBSITE_SNAPSHOT') {
    ensureSession().then(() =>
      enqueue(async () => {
        const state = await getState();
        let stale = false;
        if (state.settings.syncWebsite) {
          stale = applyWebsiteSnapshotToState(state, message).stale;
          if (!stale) {
            await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
            if (state.timer.status === 'running') {
              await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
            }
            await saveState(state);
          }
        } else {
          if (state.timer.status === 'idle' || state.timer.owner === 'website') {
            state.timer = siteTimer(message.timer);
          }
          await chrome.alarms.clear(STUDY_CHECKPOINT_ALARM);
          if (state.timer.status === 'running') {
            await chrome.alarms.create(STUDY_CHECKPOINT_ALARM, { periodInMinutes: 0.5 });
          }
          await saveState(state);
        }
        sendResponse({ ok: true, enabled: state.settings.syncWebsite, timerSync: true, stale, state });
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
      'DISCARD_STUDY',
      'SET_SUBJECT',
      'SET_STUDY_TYPE',
      'START_POMODORO',
      'PAUSE_POMODORO',
      'RESET_POMODORO',
      'SET_POMODORO_MODE',
    ].includes(message.type)
  ) {
    const run = message.type === 'START_STUDY'
      ? refreshOpenWebsiteTimer().then(() => runCommand(message))
      : runCommand(message);
    run
      .then((state) => sendResponse({ ok: true, state }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  return false;
});

configureActionPanel();
