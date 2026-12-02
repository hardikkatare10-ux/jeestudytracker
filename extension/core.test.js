import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';

const {
  addDays,
  currentStreak,
  formatDuration,
  mergeSessions,
  summarize,
  subjectTotals,
} = globalThis.JeeTrackerCore;

test('duration formatting and date iteration use recorded seconds', () => {
  assert.equal(formatDuration(3661), '01:01:01');
  assert.equal(formatDuration(3661, false), '1 hr 1 min');
  assert.equal(addDays('2026-12-02', -1), '2026-12-01');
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
});

test('streak accepts a session today or yesterday and merges sessions by id', () => {
  assert.equal(currentStreak([{ date: '2026-12-02' }, { date: '2026-12-01' }], '2026-12-02'), 2);
  assert.equal(currentStreak([{ date: '2026-12-01' }], '2026-12-02'), 1);
  assert.equal(currentStreak([{ date: '2026-11-29' }], '2026-12-02'), 0);
  assert.equal(
    mergeSessions([{ id: 'same', durationSeconds: 10 }], [{ id: 'same', durationSeconds: 20 }, { id: 'new' }]).length,
    2,
  );
});
