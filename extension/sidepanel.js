const STORAGE_KEY = 'jeeSidePanelState';
const TRACKER_ORIGIN = 'https://jeestudytracker.vercel.app';
const core = JeeTrackerCore;
let state;
let now = Date.now();
let statusMessage = '';

const $ = (id) => document.getElementById(id);
const setText = (id, value) => { $(id).textContent = value; };

async function loadState() {
  const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  if (!response?.ok) throw new Error(response?.error || 'Could not load study data.');
  state = response.state;
  applyTheme();
  render();
}

async function command(type, extra = {}) {
  const timerSessionId = state?.timer?.sessionId;
  statusMessage = '';
  setText('timer-status', '');
  setText('sync-status', '');
  const response = await chrome.runtime.sendMessage({ type, ...extra });
  if (!response?.ok) throw new Error(response?.error || 'The timer action failed.');
  state = response.state;
  render();
  if (
    state.settings.syncWebsite &&
    ['START_STUDY', 'PAUSE_STUDY', 'RESUME_STUDY', 'STOP_STUDY', 'DISCARD_STUDY'].includes(type)
  ) {
    try {
      await syncWebsite(false, ['STOP_STUDY', 'DISCARD_STUDY'].includes(type) ? timerSessionId : null);
    } catch (error) {
      reportError(error);
    }
  }
}

async function updatePanelData(type, extra = {}) {
  const response = await chrome.runtime.sendMessage({ type, ...extra });
  if (!response?.ok) throw new Error(response?.error || 'Could not save your settings.');
  state = response.state;
  applyTheme();
  render();
  return state;
}

function reportError(error) {
  statusMessage = error?.message || String(error);
  $('sync-status').textContent = statusMessage;
  $('timer-status').textContent = statusMessage;
}

function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme === 'dark' ? 'dark' : 'light';
}

function timerSeconds() {
  const timer = state.timer;
  if (timer.status === 'running' && timer.startedAtMs) {
    return timer.accumulatedSeconds + Math.max(0, Math.floor((now - timer.startedAtMs) / 1000));
  }
  return Math.max(0, timer.accumulatedSeconds);
}

function pomodoroSeconds() {
  const pomo = state.pomodoro;
  if (pomo.status === 'running' && pomo.endsAt) {
    return Math.max(0, Math.ceil((pomo.endsAt - now) / 1000));
  }
  return Math.max(0, pomo.remainingSeconds);
}

function visibleSessions() {
  return state.sessions;
}

function renderSubjects(containerId, totals) {
  const container = $(containerId);
  const total = Object.values(totals).reduce((sum, seconds) => sum + seconds, 0);
  container.replaceChildren();
  for (const subject of core.SUBJECTS) {
    const seconds = totals[subject] || 0;
    const row = document.createElement('div');
    row.className = 'subject-row';
    const label = document.createElement('span');
    label.className = 'subject-name';
    label.textContent = subject;
    const track = document.createElement('div');
    track.className = 'bar-track';
    const bar = document.createElement('span');
    bar.style.width = `${total ? Math.min(100, (seconds / total) * 100) : 0}%`;
    track.append(bar);
    const time = document.createElement('span');
    time.className = 'subject-time';
    time.textContent = core.formatDuration(seconds, false);
    row.append(label, track, time);
    container.append(row);
  }
}

function renderWeek(sessions) {
  const today = core.localDate(now);
  const dates = Array.from({ length: 7 }, (_, index) => core.addDays(today, index - 6));
  const values = dates.map((date) => core.summarize(sessions, date).totalSeconds);
  const max = Math.max(...values, 1);
  const chart = $('week-chart');
  chart.replaceChildren();
  for (let index = 0; index < dates.length; index += 1) {
    const day = document.createElement('div');
    day.className = `chart-day${dates[index] === today ? ' today' : ''}`;
    const wrap = document.createElement('div');
    wrap.className = 'chart-bar-wrap';
    const bar = document.createElement('div');
    bar.className = 'chart-bar';
    bar.style.height = `${Math.max(values[index] > 0 ? 5 : 2, (values[index] / max) * 100)}%`;
    bar.title = `${dates[index]} · ${core.formatDuration(values[index], false)}`;
    wrap.append(bar);
    const label = document.createElement('span');
    label.textContent = new Date(`${dates[index]}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
    day.append(wrap, label);
    chart.append(day);
  }
}

function renderSessions() {
  const today = core.localDate(now);
  const list = $('recent-sessions');
  list.replaceChildren();
  const recent = state.sessions
    .filter((session) => session.date === today)
    .sort((a, b) => `${b.startTime || ''}${b.id}`.localeCompare(`${a.startTime || ''}${a.id}`));
  if (state.timer.status !== 'idle' && state.timer.sessionDateStr === today) {
    const line = document.createElement('div');
    line.className = 'session-line';
    const runningLabel = document.createElement('span');
    runningLabel.textContent = `${state.timer.subject} · in progress${state.timer.owner === 'website' ? ' · website timer' : ''}`;
    const duration = document.createElement('strong');
    duration.textContent = core.formatDuration(timerSeconds());
    line.append(runningLabel, duration);
    list.append(line);
  }
  if (!recent.length && state.timer.status === 'idle') {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'No saved sessions today. Start a timer when you begin studying.';
    list.append(empty);
  }
  for (const session of recent) {
    const line = document.createElement('div');
    line.className = 'session-line';
    const label = document.createElement('span');
    label.textContent = `${session.subject} · ${session.chapterName || 'General / Mixed'} · ${session.startTime || '--:--'}`;
    line.title = [
      session.topic,
      session.studyType,
      session.endTime ? `Ended ${session.endTime}` : '',
      Number.isFinite(session.productivityRating) ? `Rating ${session.productivityRating}/5` : '',
    ].filter(Boolean).join(' · ');
    const duration = document.createElement('strong');
    duration.textContent = core.formatDuration(core.getSessionSeconds(session));
    line.append(label, duration);
    list.append(line);
  }
}

function renderNotes() {
  const list = $('notes-list');
  list.replaceChildren();
  if (!state.notes.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Your saved notes will appear here.';
    list.append(empty);
    return;
  }
  for (const note of [...state.notes].sort((a, b) => b.createdAt - a.createdAt)) {
    const article = document.createElement('article');
    article.className = 'note';
    const text = document.createElement('p');
    text.textContent = note.text;
    const footer = document.createElement('footer');
    const date = document.createElement('span');
    date.textContent = new Date(note.createdAt).toLocaleString();
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete-note';
    remove.dataset.deleteNote = note.id;
    remove.textContent = 'Delete';
    footer.append(date, remove);
    article.append(text, footer);
    list.append(article);
  }
}

function renderControls() {
  const timer = state.timer;
  $('timer-subject').value = timer.subject;
  $('timer-study-type').value = timer.studyType || 'Practice';
  $('quick-subject').value = timer.subject;
  $('timer-subject').disabled = timer.status !== 'idle';
  $('timer-study-type').disabled = timer.status !== 'idle';
  $('timer-start').hidden = timer.status !== 'idle';
  $('timer-pause').hidden = timer.status !== 'running';
  $('timer-resume').hidden = timer.status !== 'paused';
  $('timer-stop').hidden = timer.status === 'idle';
  $('timer-discard').hidden = timer.status === 'idle';
  $('timer-live').textContent = timer.status === 'running' ? 'FOCUSING' : timer.status.toUpperCase();
  $('timer-state-label').textContent =
    timer.status === 'running' ? `${timer.subject} · focus in progress` :
      timer.status === 'paused' ? `${timer.subject} · paused` : 'Ready when you are';
  $('timer-date').textContent = timer.sessionDateStr
    ? new Date(`${timer.sessionDateStr}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'full' })
    : new Date(now).toLocaleDateString(undefined, { dateStyle: 'full' });

  const pomo = state.pomodoro;
  $('pomo-start').hidden = pomo.status === 'running';
  $('pomo-pause').hidden = pomo.status !== 'running';
  $('pomodoro-label').textContent =
    pomo.status === 'running' ? 'Stay with this focus block.' :
      pomo.status === 'paused' ? 'Paused · resume when ready.' : 'Ready for a focus block?';
  document.querySelectorAll('.mode').forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === pomo.mode);
  });
  $('focus-minutes').value = pomo.focusMinutes;
  $('short-minutes').value = pomo.shortMinutes;
  $('long-minutes').value = pomo.longMinutes;
  $('pomo-count').textContent = String(
    pomo.completedDates.filter((date) => date === core.localDate(now)).length,
  );
}

function render() {
  const today = core.localDate(now);
  const sessions = visibleSessions();
  const todaySummary = core.summarize(sessions, today);
  const targetSeconds = state.settings.dailyTargetHours * 3600;
  const progress = targetSeconds > 0 ? Math.min(100, (todaySummary.totalSeconds / targetSeconds) * 100) : 0;
  const todayLabel = new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  setText('today-label', todayLabel);
  setText('today-duration', core.formatDuration(todaySummary.totalSeconds));
  setText('target-value', `${state.settings.dailyTargetHours} hr`);
  setText('target-caption', `${Math.floor(progress)}% of daily target`);
  $('target-fill').style.width = `${progress}%`;
  setText('streak-value', `${core.currentStreak(sessions, today)} days`);
  setText('analytics-today', core.formatDuration(todaySummary.totalSeconds, false));
  const monthDates = core.getMonthDates(today);
  const weekDates = core.getWeekDates(today);
  const todayStats = core.summarizeDates(sessions, [today]);
  const weekStats = core.summarizeDates(sessions, weekDates);
  const monthStats = core.summarizeDates(sessions, monthDates);
  setText('analytics-today-count', `${todayStats.sessionCount} saved sessions`);
  setText('analytics-month', core.formatDuration(monthStats.totalSeconds, false));
  setText('analytics-month-count', `${monthStats.sessionCount} saved sessions`);
  setText('analytics-week', core.formatDuration(weekStats.totalSeconds, false));
  setText('analytics-week-count', `${weekStats.sessionCount} saved sessions`);

  const previousDates = weekDates.map((date) => core.addDays(date, -7));
  const previousTotal = previousDates.reduce((sum, date) => sum + core.summarize(sessions, date).totalSeconds, 0);
  setText('week-average', core.formatDuration(weekStats.totalSeconds / 7, false));
  const difference = previousTotal === 0
    ? (weekStats.totalSeconds > 0 ? 'More focus time than the previous week.' : 'No previous-week sessions to compare yet.')
    : `${Math.round(((weekStats.totalSeconds - previousTotal) / previousTotal) * 100)}% vs. the previous calendar week.`;
  setText('comparison-text', difference);

  renderSubjects('subject-summary', todaySummary.bySubject);
  renderSubjects('analytics-subjects', monthStats.bySubject);
  renderWeek(sessions);
  renderSessions();
  renderNotes();
  renderControls();
  setText('stopwatch', core.formatDuration(timerSeconds()));
  const seconds = pomodoroSeconds();
  setText('pomodoro-clock', `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`);
  $('daily-target').value = state.settings.dailyTargetHours;
  $('theme-select').value = state.settings.theme;
  $('notifications-toggle').checked = state.settings.notifications;
  $('sync-toggle').checked = state.settings.syncWebsite;
  const lastSync = state.lastSyncAt
    ? `Last website sync: ${new Date(state.lastSyncAt).toLocaleString()}`
    : 'Website sync has not run yet.';
  setText('sync-overview', lastSync);
  if (statusMessage) {
    setText('sync-status', statusMessage);
    setText('timer-status', statusMessage);
  } else {
    setText('sync-status', lastSync);
    setText('timer-status', '');
  }
}

function setView(view) {
  document.querySelectorAll('.tab').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === view);
  });
  document.querySelectorAll('.view').forEach((section) => {
    section.classList.toggle('active', section.id === `view-${view}`);
  });
}

async function syncWebsite(required = true, clearTimerSessionId = null) {
  statusMessage = '';
  setText('sync-status', 'Looking for an open Study Tracker tab…');
  const tabs = await chrome.tabs.query({ url: `${TRACKER_ORIGIN}/*` });
  if (!tabs.length) {
    if (!required) {
      const pendingCount = state.pendingSessions.length;
      setText(
        'sync-status',
        pendingCount
          ? `${pendingCount} extension session${pendingCount === 1 ? '' : 's'} will sync when the Study Tracker website is open.`
          : 'No Study Tracker tab is open. The timer and saved data remain stored in the extension.',
      );
      return false;
    }
    throw new Error('Open the Study Tracker website in a tab first. Sync will not open a tab for you.');
  }
  const tab = tabs.find((candidate) => candidate.active) || tabs[0];
  if (tab.id === undefined) throw new Error('Could not access the open Study Tracker tab.');
  const response = await chrome.tabs.sendMessage(tab.id, {
    type: 'SYNC_EXTENSION_SESSIONS',
    pendingSessions: state.pendingSessions,
    timer: state.timer,
    clearTimerSessionIds: [
      ...(state.pendingTimerClearIds || []),
      ...(clearTimerSessionId ? [clearTimerSessionId] : []),
    ],
    dailyTargetHours: state.settings.dailyTargetHours,
  });
  if (!response?.ok) throw new Error(response?.error || 'The website could not synchronize records.');
  if (response.clearedTimerSessionIds?.length) {
    await updatePanelData('ACK_TIMER_CLEARS', { ids: response.clearedTimerSessionIds });
  }
  await updatePanelData('MERGE_WEBSITE_SESSIONS', {
    sessions: response.sessions || [],
    syncRevision: response.syncRevision,
    timer: response.timer,
    dailyTargetHours: response.dailyTargetHours,
  });
  statusMessage = '';
  setText('sync-status', `Synced ${state.sessions.length} sessions; ${state.pendingSessions.length} pending extension sessions.`);
  return true;
}

document.querySelectorAll('.tab').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.view));
});
document.querySelectorAll('[data-go]').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.go));
});

$('timer-pause').addEventListener('click', () => command('PAUSE_STUDY').catch(reportError));
$('timer-resume').addEventListener('click', () => command('RESUME_STUDY').catch(reportError));
$('timer-start').addEventListener('click', () => command('START_STUDY', {
  subject: $('timer-subject').value,
  studyType: $('timer-study-type').value,
}).catch(reportError));
$('timer-stop').addEventListener('click', async () => {
  try {
    await command('STOP_STUDY', {
      productivityRating: Number($('productivity-rating').value),
    });
  } catch (error) {
    reportError(error);
  }
});
$('timer-discard').addEventListener('click', async () => {
  if (!window.confirm('Discard this study timer without saving a session?')) return;
  try {
    await command('DISCARD_STUDY');
  } catch (error) {
    reportError(error);
  }
});
$('timer-subject').addEventListener('change', () => command('SET_SUBJECT', { subject: $('timer-subject').value }).catch(reportError));
$('timer-study-type').addEventListener('change', () => command('SET_STUDY_TYPE', { studyType: $('timer-study-type').value }).catch(reportError));
$('quick-subject').addEventListener('change', () => {
  $('timer-subject').value = $('quick-subject').value;
  command('SET_SUBJECT', { subject: $('quick-subject').value }).catch(reportError);
});
$('quick-start').addEventListener('click', async () => {
  try {
    await command('SET_SUBJECT', { subject: $('quick-subject').value });
    await command('START_STUDY', {
      subject: $('quick-subject').value,
      studyType: $('timer-study-type').value,
    });
    setView('timer');
  } catch (error) {
    reportError(error);
  }
});

document.querySelectorAll('.mode').forEach((button) => {
  button.addEventListener('click', () => command('SET_POMODORO_MODE', { mode: button.dataset.mode }).catch(reportError));
});
$('pomo-start').addEventListener('click', () => command('START_POMODORO').catch(reportError));
$('pomo-pause').addEventListener('click', () => command('PAUSE_POMODORO').catch(reportError));
$('pomo-reset').addEventListener('click', () => command('RESET_POMODORO').catch(reportError));
$('save-durations').addEventListener('click', async () => {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'SAVE_POMODORO_DURATIONS',
      durations: {
        focusMinutes: Number($('focus-minutes').value),
        shortMinutes: Number($('short-minutes').value),
        longMinutes: Number($('long-minutes').value),
      },
    });
    if (!response?.ok) throw new Error(response?.error || 'Could not save durations.');
    state = response.state;
    render();
    setText('sync-status', 'Pomodoro durations saved.');
  } catch (error) {
    reportError(error);
  }
});

$('note-input').addEventListener('input', () => setText('note-count', `${$('note-input').value.length} / 500`));
$('note-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = $('note-input').value.trim();
  if (!text) return;
  try {
    await updatePanelData('ADD_NOTE', { text });
    $('note-input').value = '';
    setText('note-count', '0 / 500');
  } catch (error) {
    reportError(error);
  }
});
$('notes-list').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-delete-note]');
  if (!button) return;
  try {
    await updatePanelData('DELETE_NOTE', { id: button.dataset.deleteNote });
  } catch (error) {
    reportError(error);
  }
});

$('save-settings').addEventListener('click', async () => {
  const dailyTargetHours = Number($('daily-target').value);
  if (!Number.isFinite(dailyTargetHours) || dailyTargetHours < 0.5 || dailyTargetHours > 24) {
    reportError(new Error('Daily target must be from 0.5 to 24 hours.'));
    return;
  }
  try {
    await updatePanelData('UPDATE_SETTINGS', {
      settings: {
        dailyTargetHours,
        theme: $('theme-select').value === 'dark' ? 'dark' : 'light',
        notifications: $('notifications-toggle').checked,
        syncWebsite: $('sync-toggle').checked,
      },
    });
    statusMessage = '';
    setText('sync-status', 'Settings saved on this browser.');
  } catch (error) {
    reportError(error);
    return;
  }
  if (state.settings.syncWebsite) {
    try {
      await syncWebsite();
    } catch (error) {
      reportError(error);
    }
  }
});
$('sync-now').addEventListener('click', () => syncWebsite().catch(reportError));
$('overview-theme').addEventListener('click', async () => {
  try {
    await updatePanelData('UPDATE_SETTINGS', {
      settings: { theme: state.settings.theme === 'dark' ? 'light' : 'dark' },
    });
  } catch (error) {
    reportError(error);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEY]?.newValue) {
    state = changes[STORAGE_KEY].newValue;
    applyTheme();
    render();
  }
});

window.setInterval(() => {
  now = Date.now();
  render();
}, 1000);

loadState().catch((error) => {
  setText('sync-status', error.message);
});
