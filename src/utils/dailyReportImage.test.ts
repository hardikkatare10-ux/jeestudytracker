import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDailyReportSvg } from './dailyReportImage';

test('daily report SVG uses the required PNG canvas dimensions and includes student/date', () => {
  const svg = buildDailyReportSvg({
    studentName: 'JEE Student',
    date: '2026-12-02',
    totalSeconds: 3600,
    subjectSeconds: { Physics: 1200, Chemistry: 1200, Mathematics: 1200 },
    completedTasks: 2,
    pendingTasks: 1,
    pomodoroCount: 3,
    targetHours: 4,
    goalPercent: 25,
  }, {
    studyTime: true,
    subjectBreakdown: true,
    tasks: true,
    pomodoro: true,
    dailyTarget: true,
    performance: true,
  });

  assert.match(svg, /width="1080" height="1350" viewBox="0 0 1080 1350"/);
  assert.match(svg, /JEE Student/);
  assert.match(svg, /02 December 2026/);
  assert.match(svg, /FOCUSED STUDY TIME/);
  assert.match(svg, /POMODORO FOCUS SESSIONS/);
});
