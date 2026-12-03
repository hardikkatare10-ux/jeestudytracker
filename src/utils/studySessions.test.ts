import assert from 'node:assert/strict';
import test from 'node:test';
import type { StudySession } from '../types/jee';
import { sortStudySessionsNewestFirst } from './studySessions';

function session(
  id: string,
  date: string,
  startTime: string,
  createdAt: string,
  endTime = '11:00',
): StudySession {
  return {
    id,
    date,
    subject: 'Physics',
    chapterId: null,
    chapterName: 'General / Mixed',
    topic: id,
    startTime,
    endTime,
    durationMinutes: 30,
    studyType: 'Practice',
    productivityRating: 4,
    notes: '',
    createdAt,
  };
}

test('sorts by recorded session date and start time without mutating the source array', () => {
  const sessions = [
    session('older', '2026-12-02', '20:00', '2026-12-04T10:00:00.000Z'),
    session('latest', '2026-12-03', '10:30', '2026-12-01T10:00:00.000Z'),
    session('same-day-older', '2026-12-03', '09:15', '2026-12-05T10:00:00.000Z'),
  ];

  const sorted = sortStudySessionsNewestFirst(sessions);

  assert.deepEqual(sorted.map(({ id }) => id), ['latest', 'same-day-older', 'older']);
  assert.deepEqual(sessions.map(({ id }) => id), ['older', 'latest', 'same-day-older']);
});

test('uses the end time when the start time is missing and keeps invalid records last', () => {
  const sessions = [
    session('invalid', 'not-a-date', '', '2026-12-06T10:00:00.000Z'),
    session('end-time-fallback', '2026-12-03', '', '2026-12-07T10:00:00.000Z', '20:00'),
    session('valid-start', '2026-12-03', '19:00', '2026-12-01T10:00:00.000Z'),
    session('invalid-second', '2026-12-03', 'not-a-time', '2026-12-08T10:00:00.000Z', ''),
  ];

  assert.deepEqual(
    sortStudySessionsNewestFirst(sessions).map(({ id }) => id),
    ['end-time-fallback', 'valid-start', 'invalid', 'invalid-second'],
  );
});
