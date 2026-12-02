(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JeeTrackerCore = api;
})(globalThis, function () {
  const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics'];

  function localDate(timestamp) {
    const date = new Date(timestamp === undefined ? Date.now() : timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function addDays(date, days) {
    const value = new Date(`${date}T12:00:00`);
    value.setDate(value.getDate() + days);
    return localDate(value.getTime());
  }

  function formatDuration(seconds, showSeconds = true) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor((value % 3600) / 60);
    const secs = value % 60;
    return showSeconds
      ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : hours > 0
        ? `${hours} hr ${minutes} min`
        : `${minutes} min`;
  }

  function getSessionSeconds(session) {
    const value = Number(session.durationSeconds);
    if (Number.isFinite(value) && value >= 0) return value;
    const minutes = Number(session.durationMinutes);
    return Number.isFinite(minutes) && minutes >= 0 ? minutes * 60 : 0;
  }

  function summarize(sessions, date) {
    const bySubject = Object.fromEntries(SUBJECTS.map((subject) => [subject, 0]));
    let totalSeconds = 0;
    for (const session of sessions) {
      if (session.date !== date || !SUBJECTS.includes(session.subject)) continue;
      const seconds = getSessionSeconds(session);
      bySubject[session.subject] += seconds;
      totalSeconds += seconds;
    }
    return { totalSeconds, bySubject };
  }

  function currentStreak(sessions, today = localDate()) {
    const studied = new Set(
      sessions.filter((session) => getSessionSeconds(session) > 0).map((session) => session.date),
    );
    let cursor = studied.has(today) ? today : addDays(today, -1);
    if (!studied.has(cursor)) return 0;
    let streak = 0;
    while (studied.has(cursor)) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function subjectTotals(sessions, dates) {
    return summarizeDates(sessions, dates).bySubject;
  }

  function summarizeDates(sessions, dates) {
    const selected = new Set(dates);
    const bySubject = Object.fromEntries(SUBJECTS.map((subject) => [subject, 0]));
    let totalSeconds = 0;
    let sessionCount = 0;
    for (const session of sessions) {
      if (!selected.has(session.date) || !SUBJECTS.includes(session.subject)) continue;
      const seconds = getSessionSeconds(session);
      totalSeconds += seconds;
      sessionCount += 1;
      bySubject[session.subject] += seconds;
    }
    return { totalSeconds, sessionCount, bySubject };
  }

  function mergeSessions(first, second) {
    const merged = new Map();
    for (const session of [...first, ...second]) {
      if (session && typeof session.id === 'string') merged.set(session.id, session);
    }
    return [...merged.values()].sort((a, b) => `${a.date}${a.startTime || ''}`.localeCompare(`${b.date}${b.startTime || ''}`));
  }

  function getWeekDates(date) {
    const weekday = new Date(`${date}T12:00:00`).getDay();
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const monday = addDays(date, mondayOffset);
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  }

  function getMonthDates(date) {
    const [year, month] = date.split('-').map(Number);
    const count = new Date(year, month, 0).getDate();
    return Array.from({ length: count }, (_, index) =>
      `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`,
    );
  }

  function reconcileWebsiteSessions(websiteSessions, pendingSessions) {
    const website = Array.isArray(websiteSessions)
      ? websiteSessions.filter((session) => session && typeof session.id === 'string')
      : [];
    const websiteIds = new Set(website.map((session) => session.id));
    const pending = Array.isArray(pendingSessions)
      ? pendingSessions.filter(
        (session) => session && typeof session.id === 'string' && !websiteIds.has(session.id),
      )
      : [];
    return {
      sessions: mergeSessions(website, pending),
      pendingSessions: pending,
    };
  }

  function isStaleRevision(incoming, current) {
    const incomingRevision = Number(incoming);
    const currentRevision = Number(current);
    return Number.isFinite(incomingRevision) &&
      Number.isFinite(currentRevision) &&
      incomingRevision < currentRevision;
  }

  return {
    SUBJECTS,
    localDate,
    addDays,
    getWeekDates,
    getMonthDates,
    formatDuration,
    getSessionSeconds,
    summarize,
    currentStreak,
    subjectTotals,
    summarizeDates,
    mergeSessions,
    reconcileWebsiteSessions,
    isStaleRevision,
  };
});
