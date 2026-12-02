import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';

const {
  addDays,
  currentStreak,
  formatDuration,
  getMonthDates,
  getWeekDates,
  isStaleRevision,
  mergeSessions,
  reconcileWebsiteSessions,
  summarize,
  summarizeDates,
  subjectTotals,
} = globalThis.JeeTrackerCore;

test('duration formatting and date iteration use recorded seconds', () => {
  assert.equal(formatDuration(3661), '01:01:01');
  assert.equal(formatDuration(3661, false), '1 hr 1 min');
  assert.equal(addDays('2026-12-02', -1), '2026-12-01');
  assert.deepEqual(getWeekDates('2026-12-02'), [
    '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
  ]);
  assert.equal(getMonthDates('2026-12-02').length, 31);
});

test('daily and subject summaries only include matching saved sessions', () => {
  const sessions = [
    { id: 'a', date: '2026-12-02', subject: 'Physics', durationSeconds: 120 },
    { id: 'b', date: '2026-12-02', subject: 'Mathematics', durationSeconds: 60 },
    { id: 'c', date: '2026-12-01', subject: 'Physics', durationSeconds: 900 },
    { id: 'd', date: '2026-12-02', subject: 'General', durationSeconds: 999 },
  ];
  assert.deepEqual(summarize(sessions, '2026-12-02'), {
    totalSeconds: 180,
    bySubject: { Physics: 120, Chemistry: 0, Mathematics: 60 },
  });
  assert.deepEqual(subjectTotals(sessions, ['2026-12-02']), {
    Physics: 120,
    Chemistry: 0,
    Mathematics: 60,
  });
  assert.deepEqual(summarizeDates(sessions, ['2026-12-02']), {
    totalSeconds: 180,
    sessionCount: 2,
    bySubject: { Physics: 120, Chemistry: 0, Mathematics: 60 },
  });
});

test('streak accepts a session today or yesterday and merges sessions by id', () => {
  assert.equal(currentStreak([{ date: '2026-12-02', durationSeconds: 2 }, { date: '2026-12-01', durationSeconds: 2 }], '2026-12-02'), 2);
  assert.equal(currentStreak([{ date: '2026-12-01', durationSeconds: 2 }], '2026-12-02'), 1);
  assert.equal(currentStreak([{ date: '2026-11-29', durationSeconds: 2 }], '2026-12-02'), 0);
  assert.equal(
    mergeSessions([{ id: 'same', durationSeconds: 10 }], [{ id: 'same', durationSeconds: 20 }, { id: 'new' }]).length,
    2,
  );
});

test('authoritative reconciliation preserves full website records, applies deletes, and retains only unacknowledged extension sessions', () => {
  const editedWebsiteRecord = {
    id: 'website-id',
    date: '2026-12-02',
    subject: 'Mathematics',
    chapterId: 'chapter-7',
    chapterName: 'Integrals',
    topic: 'Definite integrals',
    studyType: 'PYQs',
    startTime: '08:00',
    endTime: '08:45',
    durationSeconds: 2700,
    productivityRating: 5,
    notes: 'Revised',
  };
  const result = reconcileWebsiteSessions(
    [
      editedWebsiteRecord,
      { id: 'extension-acknowledged', date: '2026-12-01', durationSeconds: 30 },
    ],
    [
      { id: 'extension-pending', date: '2026-12-02', durationSeconds: 60 },
      { id: 'extension-acknowledged', date: '2026-12-01', durationSeconds: 30 },
    ],
  );
  assert.deepEqual(result.sessions.map((session) => session.id), [
    'extension-acknowledged',
    'extension-pending',
    'website-id',
  ]);
  assert.equal(result.sessions.find((session) => session.id === 'website-id').notes, 'Revised');
  assert.deepEqual(result.pendingSessions, [{ id: 'extension-pending', date: '2026-12-02', durationSeconds: 60 }]);
  assert.equal(isStaleRevision(10, 11), true);
  assert.equal(isStaleRevision(11, 11), false);
});
