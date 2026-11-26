import {
  BacklogLecture,
  Chapter,
  ChapterChecklist,
  ClassLevel,
  CustomChecklistColumn,
  DailyTask,
  Habit,
  JeeAppData,
  MockTest,
  StudySession,
  Subject,
  UserSettings,
} from '../types/jee';
import { addDays, diffDays, getLastNDays, getTodayStr, getWeekDates } from './dateUtils';

export const CHECKLIST_KEYS: { key: keyof ChapterChecklist; label: string }[] = [
  { key: 'theory', label: 'Theory' },
  { key: 'coachingNotes', label: 'Notes' },
  { key: 'moduleLevel1', label: 'Module 1' },
  { key: 'moduleLevel2', label: 'Module 2' },
  { key: 'moduleLevel3', label: 'Module 3' },
  { key: 'jeeMainPyqs', label: 'Main PYQs' },
  { key: 'revision1', label: 'Revision 1' },
  { key: 'revision2', label: 'Revision 2' },
  { key: 'revision3', label: 'Revision 3' },
];

export function getChapterCounts(
  chapter: Chapter,
  customColumns: CustomChecklistColumn[] = []
): { completed: number; total: number } {
  const stdValues = CHECKLIST_KEYS.map((k) => Boolean(chapter.checklist[k.key]));
  const customValues = customColumns.map((col) => Boolean(chapter.customChecklist?.[col.id]));
  const total = stdValues.length + customValues.length;
  const completed =
    stdValues.filter(Boolean).length + customValues.filter(Boolean).length;
  return { completed, total };
}

export function getChapterCompletionPercent(
  chapter: Chapter,
  customColumns: CustomChecklistColumn[] = []
): number {
  const { completed, total } = getChapterCounts(chapter, customColumns);
  if (total === 0) return 0;
  return Math.round((completed / total) * 100);
}

export function getChapterProgressState(
  chapter: Chapter,
  customColumns: CustomChecklistColumn[] = []
): 'completed' | 'in_progress' | 'pending' {
  const { completed, total } = getChapterCounts(chapter, customColumns);
  if (total > 0 && completed === total) return 'completed';
  if (completed > 0) return 'in_progress';
  return 'pending';
}

export function getSyllabusStats(
  chapters: Chapter[],
  customColumns: CustomChecklistColumn[] = []
) {
  const avgPercent = (list: Chapter[]) => {
    if (list.length === 0) return 0;
    const sum = list.reduce(
      (acc, ch) => acc + getChapterCompletionPercent(ch, customColumns),
      0
    );
    return Math.round(sum / list.length);
  };

  const summarize = (list: Chapter[]) => {
    let completed = 0;
    let inProgress = 0;
    let pending = 0;
    list.forEach((c) => {
      const state = getChapterProgressState(c, customColumns);
      if (state === 'completed') completed++;
      else if (state === 'in_progress') inProgress++;
      else pending++;
    });
    return {
      total: list.length,
      completed,
      inProgress,
      pending,
      percent: avgPercent(list),
    };
  };

  const bySubjectClass = (subject: Subject, classLevel: ClassLevel) => {
    const filtered = chapters.filter((c) => c.subject === subject && c.classLevel === classLevel);
    const s = summarize(filtered);
    return {
      subject,
      classLevel,
      total: s.total,
      completed: s.completed,
      inProgress: s.inProgress,
      pending: s.pending,
      percent: s.percent,
    };
  };

  const bySubject = (subject: Subject) => {
    const filtered = chapters.filter((c) => c.subject === subject);
    return { subject, ...summarize(filtered) };
  };

  const overall = summarize(chapters);
  const mainChapters = chapters.filter(
    (c) => c.examCoverage === 'Both' || c.examCoverage === 'JEE Main Only'
  );
  const advChapters = chapters.filter(
    (c) => c.examCoverage === 'Both' || c.examCoverage === 'JEE Advanced Only'
  );
  const mainSummary = summarize(mainChapters);
  const advSummary = summarize(advChapters);

  return {
    overallPercent: overall.percent,
    totalChapters: overall.total,
    completedChapters: overall.completed,
    inProgressChapters: overall.inProgress,
    pendingChapters: overall.pending,
    jeeMainPercent: mainSummary.percent,
    jeeMainTotal: mainSummary.total,
    jeeMainCompleted: mainSummary.completed,
    jeeAdvancedPercent: advSummary.percent,
    jeeAdvancedTotal: advSummary.total,
    jeeAdvancedCompleted: advSummary.completed,
    bySubject: [bySubject('Physics'), bySubject('Chemistry'), bySubject('Mathematics')],
    breakdown: [
      bySubjectClass('Physics', '11'),
      bySubjectClass('Physics', '12'),
      bySubjectClass('Chemistry', '11'),
      bySubjectClass('Chemistry', '12'),
      bySubjectClass('Mathematics', '11'),
      bySubjectClass('Mathematics', '12'),
    ],
  };
}

export function getStudyHoursStats(sessions: StudySession[], todayStr: string = getTodayStr()) {
  const weekDates = new Set(getWeekDates(todayStr));
  const monthPrefix = todayStr.slice(0, 7); // YYYY-MM

  const todayMinutes = sessions
    .filter((s) => s.date === todayStr)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const weeklyMinutes = sessions
    .filter((s) => weekDates.has(s.date))
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const monthlyMinutes = sessions
    .filter((s) => s.date.startsWith(monthPrefix))
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  const subjectMinutes: Record<Subject, number> = {
    Physics: 0,
    Chemistry: 0,
    Mathematics: 0,
  };
  sessions.forEach((s) => {
    subjectMinutes[s.subject] = (subjectMinutes[s.subject] || 0) + s.durationMinutes;
  });

  const activeDays = new Set(sessions.map((s) => s.date)).size;
  const avgDailyHours = activeDays > 0 ? Number((totalMinutes / 60 / activeDays).toFixed(2)) : 0;

  return {
    todayHours: Number((todayMinutes / 60).toFixed(2)),
    todayMinutes,
    weeklyHours: Number((weeklyMinutes / 60).toFixed(2)),
    weeklyMinutes,
    monthlyHours: Number((monthlyMinutes / 60).toFixed(2)),
    monthlyMinutes,
    totalHours: Number((totalMinutes / 60).toFixed(2)),
    avgDailyHours,
    activeDays,
    subjectHours: {
      Physics: Number((subjectMinutes.Physics / 60).toFixed(2)),
      Chemistry: Number((subjectMinutes.Chemistry / 60).toFixed(2)),
      Mathematics: Number((subjectMinutes.Mathematics / 60).toFixed(2)),
    },
  };
}

export function getStudyStreak(
  sessions: StudySession[],
  tasks: DailyTask[],
  habits: Habit[],
  todayStr: string = getTodayStr()
): number {
  const activeDates = new Set<string>();
  sessions.forEach((s) => {
    if (s.durationMinutes > 0) activeDates.add(s.date);
  });
  tasks.forEach((t) => {
    if (t.status === 'Completed' && t.completedAt) {
      activeDates.add(t.completedAt.slice(0, 10));
    }
  });
  habits.forEach((h) => {
    h.completedDates.forEach((d) => activeDates.add(d));
  });

  if (activeDates.size === 0) return 0;

  let streak = 0;
  let cursor = todayStr;
  // If nothing logged today yet, allow streak continuing from yesterday
  if (!activeDates.has(cursor)) {
    const yesterday = addDays(todayStr, -1);
    if (!activeDates.has(yesterday)) return 0;
    cursor = yesterday;
  }

  while (activeDates.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function getTodayProductivityPercent(
  sessions: StudySession[],
  tasks: DailyTask[],
  settings: UserSettings,
  todayStr: string = getTodayStr()
): number {
  const todaySessions = sessions.filter((s) => s.date === todayStr);
  const todayMinutes = todaySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const targetMinutes = Math.max(1, settings.dailyStudyTargetHours * 60);
  const hoursScore = Math.min(100, (todayMinutes / targetMinutes) * 100);

  const todayTasks = tasks.filter((t) => t.dueDate === todayStr);
  const completedTodayTasks = todayTasks.filter((t) => t.status === 'Completed').length;

  const avgRating =
    todaySessions.length > 0
      ? (todaySessions.reduce((acc, s) => acc + s.productivityRating, 0) / todaySessions.length) * 20
      : null;

  if (todaySessions.length === 0 && todayTasks.length === 0) return 0;

  const components: number[] = [];
  if (todaySessions.length > 0 || settings.dailyStudyTargetHours > 0) {
    components.push(hoursScore);
  }
  if (todayTasks.length > 0) {
    components.push((completedTodayTasks / todayTasks.length) * 100);
  }
  if (avgRating !== null) {
    components.push(avgRating);
  }

  const avg = components.reduce((a, b) => a + b, 0) / components.length;
  return Math.round(Math.min(100, avg));
}

export function getBacklogStats(backlog: BacklogLecture[]) {
  const subjects: Subject[] = ['Physics', 'Chemistry', 'Mathematics'];
  const bySubject = subjects.map((subject) => {
    const items = backlog.filter((b) => b.subject === subject);
    const completed = items.filter((b) => b.status === 'Completed').length;
    const pending = items.length - completed;
    const percent = items.length > 0 ? Math.round((completed / items.length) * 100) : 0;
    return { subject, total: items.length, completed, pending, percent };
  });

  const total = backlog.length;
  const completed = backlog.filter((b) => b.status === 'Completed').length;
  const pending = total - completed;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { total, completed, pending, percent, bySubject };
}

export function getRevisionBuckets(chapters: Chapter[], todayStr: string = getTodayStr()) {
  const dueToday: Chapter[] = [];
  const overdue: Chapter[] = [];
  const upcoming: Chapter[] = [];
  const completedAll: Chapter[] = [];

  chapters.forEach((ch) => {
    const allFiveDone = ch.revisionStages.every((r) => r.completed);
    if (allFiveDone) {
      completedAll.push(ch);
      return;
    }
    if (!ch.nextRevisionDate) return;
    const delta = diffDays(todayStr, ch.nextRevisionDate);
    if (delta === 0) dueToday.push(ch);
    else if (delta < 0) overdue.push(ch);
    else upcoming.push(ch);
  });

  upcoming.sort((a, b) => (a.nextRevisionDate || '').localeCompare(b.nextRevisionDate || ''));
  overdue.sort((a, b) => (a.nextRevisionDate || '').localeCompare(b.nextRevisionDate || ''));

  return { dueToday, overdue, upcoming, completedAll };
}

export function calculateHabitStreaks(habit: Habit, todayStr: string = getTodayStr()) {
  const dateSet = new Set(habit.completedDates);
  let currentStreak = 0;
  let cursor = todayStr;

  if (!dateSet.has(cursor)) {
    const yesterday = addDays(todayStr, -1);
    if (dateSet.has(yesterday)) {
      cursor = yesterday;
    } else {
      cursor = '';
    }
  }

  while (cursor && dateSet.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  // Longest streak
  const sorted = [...dateSet].sort();
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      run = 1;
    } else {
      const gap = diffDays(sorted[i - 1], sorted[i]);
      run = gap === 1 ? run + 1 : 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  const last7 = getLastNDays(7, todayStr);
  const completedLast7 = last7.filter((d) => dateSet.has(d)).length;
  const weeklyConsistency = Math.round((completedLast7 / 7) * 100);

  return { currentStreak, longestStreak, weeklyConsistency };
}

export function calculateMockAccuracy(correct: number, incorrect: number): number {
  const attempted = correct + incorrect;
  if (attempted <= 0) return 0;
  return Number(((correct / attempted) * 100).toFixed(1));
}

export function getMockTestComparison(tests: MockTest[]) {
  const sorted = [...tests].sort((a, b) => a.testDate.localeCompare(b.testDate));
  return sorted.map((t, idx) => {
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const scoreDelta = prev ? t.totalMarks - prev.totalMarks : null;
    const accuracyDelta = prev ? Number((t.accuracyPercent - prev.accuracyPercent).toFixed(1)) : null;
    return { ...t, scoreDelta, accuracyDelta };
  });
}

export function validateImportedData(raw: unknown): { valid: boolean; error?: string; data?: JeeAppData } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file does not contain a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const requiredArrays = [
    'chapters',
    'sessions',
    'tasks',
    'backlog',
    'mockTests',
    'habits',
    'events',
    'notes',
    'resources',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { valid: false, error: `Missing or invalid "${key}" array in backup file.` };
    }
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { valid: false, error: 'Missing or invalid "settings" object in backup file.' };
  }
  const settings = obj.settings as Record<string, unknown>;
  if (
    typeof settings.dailyStudyTargetHours !== 'number' ||
    typeof settings.weeklyStudyTargetHours !== 'number' ||
    !Array.isArray(settings.revisionIntervals)
  ) {
    return { valid: false, error: 'Invalid settings structure inside backup file.' };
  }
  return { valid: true, data: raw as JeeAppData };
}
