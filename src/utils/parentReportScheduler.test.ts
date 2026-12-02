import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDueReportDates,
  getKolkataDate,
  getKolkataMidnight,
  getNextScheduledAt,
} from './parentReportScheduler';

test('scheduler compares actual Kolkata time and catches a delayed check', () => {
  const before = new Date('2026-12-02T13:29:00.000Z');
  const after = new Date('2026-12-02T13:42:00.000Z');
  assert.deepEqual(getDueReportDates(before, '19:00', [3], [], null), []);
  assert.deepEqual(getDueReportDates(after, '19:00', [3], [], null), ['2026-12-02']);
  assert.equal(getKolkataDate(after), '2026-12-02');
});

test('missed enabled days are pending once and never duplicated', () => {
  const now = new Date('2026-12-03T02:00:00.000Z');
  const enabledSince = getKolkataMidnight(new Date('2026-12-02T00:00:00.000Z'));
  const due = getDueReportDates(now, '19:00', [2, 3], [], enabledSince);
  assert.deepEqual(due, ['2026-12-02']);
  assert.deepEqual(getDueReportDates(now, '19:00', [2, 3], due, enabledSince), []);
});

test('next delivery is returned as an instant for the configured Kolkata weekday', () => {
  const next = getNextScheduledAt(new Date('2026-12-02T13:29:00.000Z'), '19:00', [3]);
  assert.equal(next?.toISOString(), '2026-12-02T13:30:00.000Z');
});
