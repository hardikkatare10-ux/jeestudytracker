const WEBSITE_STORAGE_KEY = 'jee_command_center_v1';
const EXTENSION_SESSION_PREFIX = 'extension-';

function sendWebsiteSnapshot() {
  try {
    const raw = localStorage.getItem(WEBSITE_STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (!data || !Array.isArray(data.sessions)) return;
    chrome.runtime.sendMessage({
      type: 'WEBSITE_SNAPSHOT',
      sessions: data.sessions,
      dailyTargetHours: data.settings?.dailyStudyTargetHours,
    }).catch((error) => console.error('JEE Study Tracker sync failed:', error));
  } catch (error) {
    console.error('Could not read website study records for extension sync:', error);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !['GET_WEBSITE_DATA', 'SYNC_EXTENSION_SESSIONS'].includes(message.type)) return false;
  try {
    const raw = localStorage.getItem(WEBSITE_STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (!data || !Array.isArray(data.sessions)) {
      sendResponse({ ok: false, error: 'Study Tracker data is not available on this page.' });
      return false;
    }
    if (message.type === 'SYNC_EXTENSION_SESSIONS') {
      const byId = new Map(data.sessions.map((session) => [session.id, session]));
      for (const session of message.sessions || []) {
        if (session?.id?.startsWith(EXTENSION_SESSION_PREFIX) && !byId.has(session.id)) {
          byId.set(session.id, session);
        }
      }
      data.sessions = [...byId.values()];
      if (
        Number.isFinite(message.dailyTargetHours) &&
        message.dailyTargetHours >= 0.5 &&
        message.dailyTargetHours <= 24
      ) {
        data.settings.dailyStudyTargetHours = message.dailyTargetHours;
      }
      data.lastUpdated = new Date().toISOString().slice(0, 10);
      localStorage.setItem(WEBSITE_STORAGE_KEY, JSON.stringify(data));
      window.dispatchEvent(new Event('jee-extension-sync-updated'));
    }
    sendResponse({
      ok: true,
      sessions: data.sessions,
      dailyTargetHours: data.settings?.dailyStudyTargetHours,
      studentName: data.settings?.studentName || '',
    });
  } catch (error) {
    sendResponse({ ok: false, error: `Website sync failed: ${error.message}` });
  }
  return false;
});

function connectAndSync() {
  try {
    const raw = localStorage.getItem(WEBSITE_STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (!data || !Array.isArray(data.sessions)) return;
    chrome.runtime.sendMessage({
      type: 'WEBSITE_CONNECTED',
      sessions: data.sessions,
      dailyTargetHours: data.settings?.dailyStudyTargetHours,
    }).then((response) => {
      if (!response?.ok || !response.enabled) return;
      const byId = new Map(data.sessions.map((session) => [session.id, session]));
      for (const session of response.state.sessions || []) {
        if (session?.id?.startsWith(EXTENSION_SESSION_PREFIX) && !byId.has(session.id)) {
          byId.set(session.id, session);
        }
      }
      data.sessions = [...byId.values()];
      if (
        Number.isFinite(response.state.settings.dailyTargetHours) &&
        response.state.settings.dailyTargetHours >= 0.5 &&
        response.state.settings.dailyTargetHours <= 24
      ) {
        data.settings.dailyStudyTargetHours = response.state.settings.dailyTargetHours;
      }
      data.lastUpdated = new Date().toISOString().slice(0, 10);
      localStorage.setItem(WEBSITE_STORAGE_KEY, JSON.stringify(data));
      window.dispatchEvent(new Event('jee-extension-sync-updated'));
      sendWebsiteSnapshot();
    }).catch((error) => console.error('JEE Study Tracker extension sync failed:', error));
  } catch (error) {
    console.error('JEE Study Tracker extension sync failed:', error);
  }
}

window.addEventListener('jee-study-data-updated', sendWebsiteSnapshot);
connectAndSync();
