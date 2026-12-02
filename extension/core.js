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
    const studied = new Set(sessions.map((session) => session.date));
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
    const selected = new Set(dates);
    return Object.fromEntries(
      SUBJECTS.map((subject) => [
        subject,
        sessions.reduce(
          (sum, session) =>
            sum + (selected.has(session.date) && session.subject === subject ? getSessionSeconds(session) : 0),
          0,
        ),
      ]),
    );
  }

  function mergeSessions(first, second) {
    const merged = new Map();
    for (const session of [...first, ...second]) {
      if (session && typeof session.id === 'string') merged.set(session.id, session);
    }
    return [...merged.values()].sort((a, b) => `${a.date}${a.startTime || ''}`.localeCompare(`${b.date}${b.startTime || ''}`));
  }

  return { SUBJECTS, localDate, addDays, formatDuration, getSessionSeconds, summarize, currentStreak, subjectTotals, mergeSessions };
});
