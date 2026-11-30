import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatMinutesToHours,
  getAccumulatedActiveSeconds,
  getTotalSessionMinutes,
} from './dateUtils';

test('study durations use floor-based hours and minutes', () => {
  assert.equal(formatMinutesToHours(30), '30 min');
  assert.equal(formatMinutesToHours(60), '1 hr');
  assert.equal(formatMinutesToHours(90), '1 hr 30 min');
  assert.equal(formatMinutesToHours(135), '2 hr 15 min');
  assert.equal(formatMinutesToHours(225), '3 hr 45 min');
  assert.equal(formatMinutesToHours(240), '4 hr');
  assert.equal(formatMinutesToHours(119), '1 hr 59 min');
});

test('active stopwatch seconds exclude paused periods across multiple resumes', () => {
  const firstStart = 1_000_000;
  const pausedAfterOneHour = {
    status: 'paused' as const,
    startedAtMs: null,
    accumulatedSeconds: 3600,
  };
  assert.equal(getAccumulatedActiveSeconds({ ...pausedAfterOneHour }, firstStart + 90 * 60_000), 3600);

  const resumed = {
    status: 'running' as const,
    startedAtMs: firstStart + 90 * 60_000,
    accumulatedSeconds: 3600,
  };
  assert.equal(getAccumulatedActiveSeconds(resumed, resumed.startedAtMs! + 2 * 60 * 60_000), 10_800);
  assert.equal(getAccumulatedActiveSeconds({ status: 'idle', startedAtMs: null, accumulatedSeconds: 9000 }, firstStart), 0);
});

test('session summaries aggregate exact seconds before flooring to minutes', () => {
  assert.equal(getTotalSessionMinutes([
    { durationMinutes: 0, durationSeconds: 30 },
    { durationMinutes: 0, durationSeconds: 30 },
  ]), 1);
});
