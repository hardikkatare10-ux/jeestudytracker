import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import {
  Plus,
  CheckCircle2,
  RotateCcw,
  FileSpreadsheet,
  BookOpen,
  ArrowRight,
  Bell,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ParentConnectReportModal } from '../components/ParentConnectReportModal';
import { ProgressBar } from '../components/ui/ProgressBar';
import {
  getStudyHoursStats,
  getStudyStreak,
  getSyllabusStats,
  getTodayProductivityPercent,
  getRevisionBuckets,
} from '../utils/calculations';
import { formatMinutesToHours, formatShortDate, formatStudyHours, getLastNDays, getTotalSessionMinutes, getTodayStr, getWeekDates } from '../utils/dateUtils';
import {
  QuickMockTestModal,
  QuickTaskModal,
  ScheduleRevisionModal,
  StudySessionModal,
} from '../components/modals/QuickActionModals';

const SUBJECT_COLORS: Record<string, string> = {
  Physics: 'var(--app-accent)',
  Chemistry: 'var(--app-chart-secondary)',
  Mathematics: 'var(--app-chart-tertiary)',
};

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { data } = useApp();
  const today = getTodayStr();

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [mockModalOpen, setMockModalOpen] = useState(false);
  const [parentReportOpen, setParentReportOpen] = useState(false);

  const studyStats = useMemo(() => getStudyHoursStats(data.sessions, today), [data.sessions, today]);
  const syllabusStats = useMemo(
    () => getSyllabusStats(data.chapters, data.customChecklistColumns),
    [data.chapters, data.customChecklistColumns]
  );
  const streak = useMemo(
    () => getStudyStreak(data.sessions, data.tasks, data.habits, today),
    [data.sessions, data.tasks, data.habits, today]
  );
  const productivityPct = useMemo(
    () => getTodayProductivityPercent(data.sessions, data.tasks, data.settings, today),
    [data.sessions, data.tasks, data.settings, today]
  );
  const revisionBuckets = useMemo(() => getRevisionBuckets(data.chapters, today), [data.chapters, today]);

  const targetHours = data.settings.dailyStudyTargetHours;
  const remainingHours = Math.max(0, Number((targetHours - studyStats.todayHours).toFixed(2)));
  const todayTasks = data.tasks.filter((t) => t.dueDate === today);
  const completedTasksCount = data.tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasksCount = data.tasks.filter((t) => t.status !== 'Completed').length;
  const completedTodayTasks = todayTasks.filter((t) => t.status === 'Completed').length;

  const dueReminders = data.events.filter(
    (e) => e.reminderEnabled && !e.completed && e.date <= today
  );

  // Weekly target vs actual data (Mon-Sun of current week)
  const weeklyChartData = useMemo(() => {
    const weekDates = getWeekDates(today);
    return weekDates.map((d) => {
      const mins = getTotalSessionMinutes(data.sessions.filter((s) => s.date === d));
      return {
        day: formatShortDate(d),
        actual: mins / 60,
        target: targetHours,
      };
    });
  }, [data.sessions, today, targetHours]);

  // Daily productivity & monthly hours (last 14 days for crisp readability)
  const dailyTrendData = useMemo(() => {
    const days = getLastNDays(14, today);
    return days.map((d) => {
      const daySessions = data.sessions.filter((s) => s.date === d);
      const mins = getTotalSessionMinutes(daySessions);
      const dayProd = getTodayProductivityPercent(data.sessions, data.tasks, data.settings, d);
      return {
        date: formatShortDate(d),
        hours: mins / 60,
        productivity: dayProd,
      };
    });
  }, [data.sessions, data.tasks, data.settings, today]);

  // Subject distribution pie
  const subjectDistributionData = useMemo(() => {
    return (['Physics', 'Chemistry', 'Mathematics'] as const)
      .map((subj) => ({
        name: subj,
        hours: getTotalSessionMinutes(data.sessions.filter((s) => s.subject === subj)) / 60,
      }))
      .filter((x) => x.hours > 0);
  }, [data.sessions]);

  // Chapter completion chart
  const chapterCompletionData = useMemo(() => {
    return syllabusStats.breakdown.map((b) => ({
      label: `${b.subject.slice(0, 4)} ${b.classLevel}`,
      percent: b.percent,
      completed: b.completed,
      total: b.total,
    }));
  }, [syllabusStats]);

  return (
    <div className="space-y-6">
      {/* Active Reminders / Due Revisions Banner if applicable */}
      {(dueReminders.length > 0 || revisionBuckets.dueToday.length > 0 || revisionBuckets.overdue.length > 0) && (
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="w-4 h-4 text-blue-600 shrink-0" />
            <div className="text-sm text-slate-700 truncate">
              {revisionBuckets.overdue.length > 0 && (
                <span className="font-medium text-red-600 mr-3">
                  {revisionBuckets.overdue.length} overdue revision{revisionBuckets.overdue.length > 1 ? 's' : ''}
                </span>
              )}
              {revisionBuckets.dueToday.length > 0 && (
                <span className="font-medium text-amber-600 mr-3">
                  {revisionBuckets.dueToday.length} revision{revisionBuckets.dueToday.length > 1 ? 's' : ''} due today
                </span>
              )}
              {dueReminders.length > 0 && (
                <span className="text-slate-700">
                  {dueReminders.length} active reminder{dueReminders.length > 1 ? 's' : ''} ({dueReminders[0].title})
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {(revisionBuckets.dueToday.length > 0 || revisionBuckets.overdue.length > 0) && (
              <button
                type="button"
                onClick={() => navigate('/revisions')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Open Revisions
              </button>
            )}
            {dueReminders.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/calendar')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                View Calendar
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Actions Bar */}
      <section aria-label="Quick Actions" className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Quick Actions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Log activity immediately — all dashboard metrics update in real time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSessionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Study Session</span>
            </button>
            <button
              type="button"
              onClick={() => setTaskModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/syllabus')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Update Syllabus</span>
            </button>
            <button
              type="button"
              onClick={() => setRevisionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Schedule Revision</span>
            </button>
            <button
              type="button"
              onClick={() => setMockModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Add Mock Test</span>
            </button>
            <button
              type="button"
              onClick={() => setParentReportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share Daily Report</span>
            </button>
          </div>
        </div>
      </section>

      {/* Today's Overview */}
      <section aria-label="Today's Overview">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">Today&apos;s Overview</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">{today}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Today&apos;s Study Target</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900">
              {formatStudyHours(targetHours)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Weekly target: {formatStudyHours(data.settings.weeklyStudyTargetHours)}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Actual Study Hours</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-blue-600">
              {formatMinutesToHours(studyStats.todayMinutes)}
            </div>
            <div className="mt-2">
              <ProgressBar
                value={targetHours > 0 ? (studyStats.todayHours / targetHours) * 100 : 0}
                height="sm"
                tone="blue"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Remaining Study Hours</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900">
              {formatMinutesToHours(Math.floor(remainingHours * 60))}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {remainingHours === 0 && studyStats.todayHours > 0 ? 'Daily target reached' : 'Left for today'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Today&apos;s Productivity</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-emerald-600">
              {productivityPct}%
            </div>
            <div className="mt-1 text-xs text-slate-500">Hours · Tasks · Session focus</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Tasks Completed</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900">
              {completedTasksCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {completedTodayTasks}/{todayTasks.length} due today
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Pending Tasks</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-amber-600">
              {pendingTasksCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => navigate('/tasks')}
                className="text-blue-600 hover:underline"
              >
                Manage tasks
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Chapters Completed</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900">
              {syllabusStats.completedChapters}/{syllabusStats.totalChapters}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {syllabusStats.overallPercent}% overall milestones
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Current Study Streak</div>
            <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900">
              {streak} {streak === 1 ? 'day' : 'days'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Consecutive active days</div>
          </div>
        </div>
      </section>

      {/* Syllabus Overview */}
      <section aria-label="Syllabus Overview" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Syllabus Overview</h2>
            <p className="text-xs text-slate-500">
              Version: {data.settings.syllabusVersion}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/syllabus')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Complete Syllabus</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Overall Exam Readiness Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Overall Syllabus Completion</span>
              <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
                {syllabusStats.overallPercent}%
              </span>
            </div>
            <div className="mt-3">
              <ProgressBar value={syllabusStats.overallPercent} tone="blue" />
            </div>
            <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
              {syllabusStats.completedChapters} of {syllabusStats.totalChapters} chapters completed
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">JEE Main Preparation</span>
              <span className="text-sm font-mono tabular-nums font-bold text-blue-600">
                {syllabusStats.jeeMainPercent}%
              </span>
            </div>
            <div className="mt-3">
              <ProgressBar value={syllabusStats.jeeMainPercent} tone="blue" />
            </div>
            <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
              {syllabusStats.jeeMainCompleted} of {syllabusStats.jeeMainTotal} JEE Main chapters completed
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">JEE Advanced Preparation</span>
              <span className="text-sm font-mono tabular-nums font-bold text-emerald-600">
                {syllabusStats.jeeAdvancedPercent}%
              </span>
            </div>
            <div className="mt-3">
              <ProgressBar value={syllabusStats.jeeAdvancedPercent} tone="green" />
            </div>
            <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
              {syllabusStats.jeeAdvancedCompleted} of {syllabusStats.jeeAdvancedTotal} JEE Adv chapters completed
            </div>
          </div>
        </div>

        {/* 6 Class-wise Subject Progress Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {syllabusStats.breakdown.map((item) => (
            <button
              key={`${item.subject}_${item.classLevel}`}
              type="button"
              onClick={() => navigate(`/syllabus?subject=${item.subject}&class=${item.classLevel}`)}
              className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900">
                  {item.subject} · Class {item.classLevel}
                </div>
                <span className="text-xs font-mono tabular-nums font-semibold text-blue-600">
                  {item.percent}%
                </span>
              </div>
              <div className="mt-2.5">
                <ProgressBar value={item.percent} height="sm" tone="blue" />
              </div>
              <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                {item.completed}/{item.total} chapters completed
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Analytics Summary & Charts */}
      <section aria-label="Dashboard Analytics" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Study Analytics</h2>
            <p className="text-xs text-slate-500">
              Weekly: {formatMinutesToHours(studyStats.weeklyMinutes)} · Monthly: {formatMinutesToHours(studyStats.monthlyMinutes)} · Average daily: {formatMinutesToHours(Math.floor(getTotalSessionMinutes(data.sessions) / Math.max(1, studyStats.activeDays)))}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            <span>Full Analytics Report</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Weekly Target vs Actual */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Weekly Target vs Actual Performance</h3>
                <p className="text-xs text-slate-500">Hours studied this week ({formatMinutesToHours(studyStats.weeklyMinutes)} / {formatStudyHours(data.settings.weeklyStudyTargetHours)})</p>
              </div>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--app-muted)' }} unit="h" />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="actual" name="Actual (hrs)" fill="var(--app-accent)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="target" name="Daily Target (hrs)" fill="var(--app-border)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly / 14-Day Study Hours & Daily Productivity */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Daily Study Hours &amp; Productivity</h3>
                <p className="text-xs text-slate-500">Last 14 days · Monthly total: {formatMinutesToHours(studyStats.monthlyMinutes)}</p>
              </div>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyTrendData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} tickFormatter={(v) => formatMinutesToHours(Math.floor(Number(v) * 60))} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} unit="%" domain={[0, 100]} />
                  <Tooltip
                    formatter={(val, name) => String(name).includes('Productivity') ? `${val ?? 0}%` : formatMinutesToHours(Math.floor(Number(val ?? 0) * 60))}
                    contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="hours" name="Hours" stroke="var(--app-accent)" strokeWidth={2} dot={{ r: 3 }} />
                  <Line yAxisId="right" type="monotone" dataKey="productivity" name="Productivity %" stroke="var(--app-success)" strokeWidth={2} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Subject-wise Study Distribution */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900">Subject-wise Study Distribution</h3>
            <p className="text-xs text-slate-500 mb-4">Cumulative hours logged across P / C / M</p>
            {subjectDistributionData.length === 0 ? (
              <div className="h-56 flex flex-col items-center justify-center text-center text-xs text-slate-500">
                <p>No study sessions logged yet.</p>
                <button
                  type="button"
                  onClick={() => setSessionModalOpen(true)}
                  className="mt-2 text-blue-600 font-medium hover:underline"
                >
                  Log your first session
                </button>
              </div>
            ) : (
              <div className="h-56 w-full flex flex-col sm:flex-row items-center">
                <div className="w-full sm:w-1/2 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={subjectDistributionData}
                        dataKey="hours"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={2}
                      >
                        {subjectDistributionData.map((entry) => (
                          <Cell key={entry.name} fill={SUBJECT_COLORS[entry.name] || 'var(--app-accent)'} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatMinutesToHours(Math.floor(Number(val ?? 0) * 60))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full sm:w-1/2 space-y-2.5 pl-0 sm:pl-4">
                  {(['Physics', 'Chemistry', 'Mathematics'] as const).map((subj) => (
                    <div key={subj} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{subj}</span>
                      <span className="font-mono tabular-nums text-slate-900 font-semibold">
                        {formatMinutesToHours(getTotalSessionMinutes(data.sessions.filter(s => s.subject === subj)))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Chapter Completion Graph */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900">Chapter Completion Graph</h3>
            <p className="text-xs text-slate-500 mb-4">Syllabus milestone progress by subject and class</p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chapterCompletionData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--app-muted)' }} unit="%" />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'Completion']}
                    contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }}
                  />
                  <Bar dataKey="percent" name="Completion %" fill="var(--app-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Action Modals */}
      <StudySessionModal open={sessionModalOpen} onClose={() => setSessionModalOpen(false)} />
      <QuickTaskModal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} />
      <ScheduleRevisionModal open={revisionModalOpen} onClose={() => setRevisionModalOpen(false)} />
      <QuickMockTestModal open={mockModalOpen} onClose={() => setMockModalOpen(false)} />
      <ParentConnectReportModal open={parentReportOpen} onClose={() => setParentReportOpen(false)} />
    </div>
  );
};
