import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAppData } from '../data/initialSyllabus';
import {
  buildDailyStudyReport,
  formatDailyReportMessage,
  isParentConnectConfigured,
  normalizeIndianMobile,
} from './parentConnect';
import { getPomodoroCompletedCount, getPomodoroHistorySnapshot, POMODORO_STORAGE_KEY } from './pomodoroStorage';

test('Indian mobile numbers are normalized and invalid numbers are rejected', () => {
  assert.equal(normalizeIndianMobile('98765 43210'), '+919876543210');
  assert.equal(normalizeIndianMobile('+91 9876543210'), '+919876543210');
  assert.equal(normalizeIndianMobile('919876543210'), '+919876543210');
  assert.equal(normalizeIndianMobile('5123456789'), null);
  assert.equal(normalizeIndianMobile('+1 9876543210'), null);
  assert.equal(isParentConnectConfigured({
    studentName: 'Student',
    studentMobile: '+919876543210',
    parentName: 'Parent',
    parentWhatsAppMobile: '+919123456789',
  }), true);
  assert.equal(isParentConnectConfigured({
    studentName: 'Student',
    studentMobile: 'invalid',
    parentName: 'Parent',
    parentWhatsAppMobile: '+919123456789',
  }), false);
});

test('daily report uses recorded session duration seconds and date-matched tasks only', () => {
  const data = createInitialAppData();
  const date = '2026-11-29';
  data.settings.dailyStudyTargetHours = 1;
  data.sessions = [{
    id: 'recorded-session',
    date,
    subject: 'Physics',
    chapterId: null,
    chapterName: 'General / Mixed',
    topic: 'Focus',
    startTime: '08:00',
    endTime: '20:00',
    durationMinutes: 720,
    durationSeconds: 1800,
    studyType: 'Practice',
    productivityRating: 3,
    notes: '',
    createdAt: `${date}T20:00:00.000Z`,
  }];
  data.tasks = [
    {
      id: 'completed',
      title: 'Completed work',
      subject: 'Physics',
      chapterId: null,
      chapterName: '',
      priority: 'Medium',
      dueDate: date,
      estimatedMinutes: 30,
      status: 'Completed',
      completedAt: `${date}T12:00:00.000Z`,
      createdAt: `${date}T08:00:00.000Z`,
    },
    {
      id: 'planned',
      title: 'Planned work',
      subject: 'General',
      chapterId: null,
      chapterName: '',
      priority: 'Low',
      dueDate: date,
      estimatedMinutes: 15,
      status: 'Pending',
      completedAt: null,
      createdAt: `${date}T08:00:00.000Z`,
    },
    {
      id: 'completed-late',
      title: 'Completed after report date',
      subject: 'Physics',
      chapterId: null,
      chapterName: '',
      priority: 'Low',
      dueDate: date,
      estimatedMinutes: 15,
      status: 'Completed',
      completedAt: '2026-11-30T08:00:00.000Z',
      createdAt: `${date}T08:00:00.000Z`,
    },
  ];

  const report = buildDailyStudyReport(data, date);
  assert.equal(report.totalSeconds, 1800);
  assert.equal(report.subjectSeconds.Physics, 1800);
  assert.equal(report.subjectSeconds.Chemistry, 0);
  assert.equal(report.completedTasks, 1);
  assert.equal(report.totalTasks, 3);
  assert.equal(report.goalAchievementPercent, 50);

  const message = formatDailyReportMessage('Aspirant', report, null);
  assert.match(message, /Total Study Time: 30 min/);
  assert.match(message, /Chemistry: No recorded time/);
  assert.match(message, /Tasks Completed: 1\/3/);
  assert.match(message, /Daily Goal: 50% achieved/);
  assert.doesNotMatch(message, /Pomodoro Sessions/);
});

test('invalid report dates do not include study sessions or tasks', () => {
  const data = createInitialAppData();
  const report = buildDailyStudyReport(data, '2026-02-31');
  assert.equal(report.totalSeconds, 0);
  assert.equal(report.totalTasks, 0);
});

test('Pomodoro totals are reported only for dates with trustworthy date history', () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const state = {
    completedDates: ['2026-11-30', '2026-11-30', '2026-11-29'],
    historyTrackingFrom: '2026-11-29',
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => key === POMODORO_STORAGE_KEY ? JSON.stringify(state) : null },
  });

  try {
    assert.equal(getPomodoroCompletedCount('2026-11-28'), null);
    assert.equal(getPomodoroCompletedCount('2026-11-29'), 1);
    assert.equal(getPomodoroCompletedCount('2026-11-30'), 2);
    assert.deepEqual(getPomodoroHistorySnapshot(), {
      completedDates: ['2026-11-30', '2026-11-30', '2026-11-29'],
      historyTrackingFrom: '2026-11-29',
    });
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
