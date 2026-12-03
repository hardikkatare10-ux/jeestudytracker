const WEBSITE_STORAGE_KEY = 'jee_command_center_v1';
let latestSyncRequestId = 0;

document.documentElement.dataset.jeeStudyExtensionBridge = 'ready';

function readWebsiteData() {
  const raw = localStorage.getItem(WEBSITE_STORAGE_KEY);
  const data = raw ? JSON.parse(raw) : null;
  if (!data || !Array.isArray(data.sessions)) return null;
  return data;
}

function getSnapshot(data) {
  const timer = data.timer && typeof data.timer === 'object'
    ? { ...data.timer }
    : { status: 'idle' };
  if (timer.chapterId && Array.isArray(data.chapters)) {
    timer.chapterName = data.chapters.find((chapter) => chapter.id === timer.chapterId)?.name || 'General / Mixed';
  }
  return {
    type: 'WEBSITE_SNAPSHOT',
    sessions: data.sessions,
    syncRevision: Number(data.syncRevision) || 0,
    timer,
    dailyTargetHours: data.settings?.dailyStudyTargetHours,
  };
}

function acknowledgeTimerClears(response) {
  const pending = response?.state?.pendingTimerClearIds;
  if (!Array.isArray(pending) || !pending.length) return;
  const latest = readWebsiteData();
  const timer = latest?.timer;
  const acknowledged = pending.filter((id) =>
    typeof id === 'string' &&
    (timer?.status === 'idle' || timer?.sessionId !== id),
  );
  if (acknowledged.length) {
    chrome.runtime.sendMessage({ type: 'ACK_TIMER_CLEARS', ids: acknowledged })
      .catch((error) => console.error('Could not acknowledge discarded study timers:', error));
  }
}

function applyCanonicalState(response, requestId, requestedRevision) {
  if ((!response?.enabled && !response?.timerSync) || !response.state || !Array.isArray(response.state.sessions)) return false;
  const latest = readWebsiteData();
  if (
    !latest ||
    requestId !== latestSyncRequestId ||
    (Number(latest.syncRevision) || 0) !== requestedRevision
  ) return false;

  const pendingTimerClearIds = Array.isArray(response.state.pendingTimerClearIds)
    ? response.state.pendingTimerClearIds.filter((id) => typeof id === 'string')
    : [];
  const clearsCurrentTimer = latest.timer?.status !== 'idle' &&
    pendingTimerClearIds.includes(latest.timer?.sessionId);
  const next = {
    ...latest,
    sessions: response.enabled ? response.state.sessions : latest.sessions,
    timer: clearsCurrentTimer ? { status: 'idle' } : response.state.timer || latest.timer,
    settings: { ...latest.settings },
  };
  if (response.enabled &&
    Number.isFinite(response.state.settings?.dailyTargetHours) &&
    response.state.settings.dailyTargetHours >= 0.5 &&
    response.state.settings.dailyTargetHours <= 24
  ) {
    next.settings.dailyStudyTargetHours = response.state.settings.dailyTargetHours;
  }

  const changed =
    JSON.stringify(latest.sessions) !== JSON.stringify(next.sessions) ||
    JSON.stringify(latest.timer) !== JSON.stringify(next.timer) ||
    latest.settings?.dailyStudyTargetHours !== next.settings.dailyStudyTargetHours;
  if (!changed) return false;

  next.syncRevision = Math.max(
    Date.now(),
    (Number(latest.syncRevision) || 0) + 1,
    (Number(response.state.websiteRevision) || 0) + 1,
  );
  next.lastUpdated = new Date().toISOString().slice(0, 10);
  localStorage.setItem(WEBSITE_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event('jee-extension-sync-updated'));
  return true;
}

function sendWebsiteSnapshot() {
  try {
    const data = readWebsiteData();
    if (!data) return;
    const requestId = ++latestSyncRequestId;
    const requestedRevision = Number(data.syncRevision) || 0;
    chrome.runtime.sendMessage(getSnapshot(data))
      .then((response) => {
        applyCanonicalState(response, requestId, requestedRevision);
        acknowledgeTimerClears(response);
      })
      .catch((error) => console.error('JEE Study Tracker sync failed:', error));
  } catch (error) {
    console.error('Could not read website study records for extension sync:', error);
  }
}

function connectAndSync() {
  try {
    const data = readWebsiteData();
    if (!data) return;
    const requestId = ++latestSyncRequestId;
    const requestedRevision = Number(data.syncRevision) || 0;
    chrome.runtime.sendMessage({
      ...getSnapshot(data),
      type: 'WEBSITE_CONNECTED',
    }).then((response) => {
      if (response?.ok && response.enabled) {
        applyCanonicalState(response, requestId, requestedRevision);
      }
      acknowledgeTimerClears(response);
    }).catch((error) => console.error('JEE Study Tracker extension sync failed:', error));
  } catch (error) {
    console.error('JEE Study Tracker extension sync failed:', error);
  }
}

function addPendingSessions(data, pendingSessions) {
  const byId = new Map(data.sessions.map((session) => [session.id, session]));
  for (const session of Array.isArray(pendingSessions) ? pendingSessions : []) {
    if (
      typeof session?.id === 'string' &&
      /^(extension-|ses-)/.test(session.id) &&
      !byId.has(session.id)
    ) {
      byId.set(session.id, session);
    }
  }
  return [...byId.values()];
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !['GET_WEBSITE_DATA', 'SYNC_EXTENSION_SESSIONS'].includes(message.type)) return false;
  try {
    const data = readWebsiteData();
    if (!data) {
      sendResponse({ ok: false, error: 'Study Tracker data is not available on this page.' });
      return false;
    }

    if (message.type === 'SYNC_EXTENSION_SESSIONS') {
      const currentTimer = data.timer || { status: 'idle' };
      const incomingTimer = message.timer;
      const clearTimerSessionIds = [
        ...(Array.isArray(message.clearTimerSessionIds) ? message.clearTimerSessionIds : []),
        ...(typeof message.clearTimerSessionId === 'string' ? [message.clearTimerSessionId] : []),
      ].filter((id) => typeof id === 'string');
      const explicitlyClearsMatchingTimer = incomingTimer?.status === 'idle' &&
        clearTimerSessionIds.includes(currentTimer.sessionId);
      data.sessions = addPendingSessions(data, message.pendingSessions);
      const canApplyIncomingTimer = explicitlyClearsMatchingTimer || (incomingTimer &&
        ['idle', 'running', 'paused'].includes(incomingTimer.status) &&
        (
          currentTimer.status === 'idle' ||
          currentTimer.sessionId === incomingTimer.sessionId ||
          (currentTimer.owner === 'extension' && incomingTimer.status === 'idle')
        ));
      if (canApplyIncomingTimer) {
        data.timer = incomingTimer;
      } else if (currentTimer.status !== 'idle') {
        data.timer = currentTimer;
      }
      if (
        Number.isFinite(message.dailyTargetHours) &&
        message.dailyTargetHours >= 0.5 &&
        message.dailyTargetHours <= 24
      ) {
        data.settings.dailyStudyTargetHours = message.dailyTargetHours;
      }
      data.syncRevision = Math.max(Date.now(), (Number(data.syncRevision) || 0) + 1);
      data.lastUpdated = new Date().toISOString().slice(0, 10);
      localStorage.setItem(WEBSITE_STORAGE_KEY, JSON.stringify(data));
      window.dispatchEvent(new Event('jee-extension-sync-updated'));
      window.setTimeout(sendWebsiteSnapshot, 0);
    }

    sendResponse({
      ok: true,
      sessions: data.sessions,
      syncRevision: Number(data.syncRevision) || 0,
      timer: getSnapshot(data).timer,
      dailyTargetHours: data.settings?.dailyStudyTargetHours,
      studentName: data.settings?.studentName || '',
      clearedTimerSessionIds: message.type === 'SYNC_EXTENSION_SESSIONS'
        ? [
            ...(Array.isArray(message.clearTimerSessionIds) ? message.clearTimerSessionIds : []),
            ...(typeof message.clearTimerSessionId === 'string' ? [message.clearTimerSessionId] : []),
          ].filter((id) =>
            typeof id === 'string' &&
            (data.timer?.status === 'idle' || data.timer?.sessionId !== id),
          )
        : [],
    });
  } catch (error) {
    sendResponse({ ok: false, error: `Website sync failed: ${error.message}` });
  }
  return false;
});

window.addEventListener('message', (event) => {
  const request = event.data;
  if (
    event.source !== window ||
    event.origin !== window.location.origin ||
    request?.source !== 'jee-study-website' ||
    !['RESERVE_WEBSITE_TIMER', 'UPDATE_WEBSITE_TIMER', 'RELEASE_WEBSITE_TIMER'].includes(request.type)
  ) return;

  const message = request.type === 'RELEASE_WEBSITE_TIMER'
    ? { type: 'RELEASE_WEBSITE_TIMER' }
    : { type: request.type, timer: request.timer };
  chrome.runtime.sendMessage(message).then((response) => {
    window.postMessage({
      source: 'jee-study-extension',
      type: 'TIMER_LOCK_RESULT',
      requestId: request.requestId,
      ok: Boolean(response?.ok),
      error: response?.error,
    }, window.location.origin);
  }).catch((error) => {
    window.postMessage({
      source: 'jee-study-extension',
      type: 'TIMER_LOCK_RESULT',
      requestId: request.requestId,
      ok: false,
      error: error.message,
    }, window.location.origin);
  });
});

window.addEventListener('jee-study-data-updated', sendWebsiteSnapshot);
connectAndSync();
