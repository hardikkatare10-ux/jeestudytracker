import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatShortDate,
  getStartOfWeekStr,
  getTodayStr,
  formatMinutesToHours,
  getSessionSeconds,
  getTotalSessionMinutes,
} from '../utils/dateUtils';
import {
  getBacklogStats,
  getChapterCompletionPercent,
  getSyllabusStats,
  calculateHabitStreaks,
} from '../utils/calculations';
import { ProgressBar } from '../components/ui/ProgressBar';

type DatePreset = '7d' | '30d' | '90d' | 'all' | 'custom';

const SUBJECT_COLORS: Record<string, string> = {
  Physics: 'var(--app-accent)',
  Chemistry: 'var(--app-chart-secondary)',
  Mathematics: 'var(--app-chart-tertiary)',
};

export const AnalyticsPage: React.FC = () => {
  const { data } = useApp();
  const today = getTodayStr();

  const [preset, setPreset] = useState<DatePreset>('30d');
  const [customStart, setCustomStart] = useState(addDays(today, -30));
  const [customEnd, setCustomEnd] = useState(today);

  const dateRange = useMemo(() => {
    if (preset === '7d') return { start: addDays(today, -6), end: today };
    if (preset === '30d') return { start: addDays(today, -29), end: today };
    if (preset === '90d') return { start: addDays(today, -89), end: today };
    if (preset === 'custom') {
      return {
        start: customStart <= customEnd ? customStart : customEnd,
        end: customEnd >= customStart ? customEnd : customStart,
      };
    }
    return { start: '1970-01-01', end: '2999-12-31' };
  }, [preset, customStart, customEnd, today]);

  const inRange = (dateStr: string) => dateStr >= dateRange.start && dateStr <= dateRange.end;

  // Filtered datasets
  const filteredSessions = useMemo(
    () => data.sessions.filter((s) => inRange(s.date)),
    [data.sessions, dateRange]
  );
  const filteredTests = useMemo(
    () =>
      data.mockTests
        .filter((m) => inRange(m.testDate))
        .sort((a, b) => a.testDate.localeCompare(b.testDate)),
    [data.mockTests, dateRange]
  );

  // Weekly study trends
  const weeklyTrends = useMemo(() => {
    const map = new Map<string, number>();
    filteredSessions.forEach((s) => {
      const weekKey = getStartOfWeekStr(s.date);
      map.set(weekKey, (map.get(weekKey) || 0) + getSessionSeconds(s));
    });
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, mins]) => ({
        week: `Wk ${formatShortDate(week)}`,
        hours: mins / 3600,
      }));
  }, [filteredSessions]);

  // Monthly study trends
  const monthlyTrends = useMemo(() => {
    const map = new Map<string, number>();
    filteredSessions.forEach((s) => {
      const monthKey = s.date.slice(0, 7);
      map.set(monthKey, (map.get(monthKey) || 0) + getSessionSeconds(s));
    });
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, mins]) => ({
        month,
        hours: mins / 3600,
      }));
  }, [filteredSessions]);

  // Subject-wise study distribution
  const subjectDist = useMemo(() => {
    const counts: Record<string, number> = { Physics: 0, Chemistry: 0, Mathematics: 0 };
    filteredSessions.forEach((s) => {
      counts[s.subject] = (counts[s.subject] || 0) + getSessionSeconds(s);
    });
    return Object.entries(counts)
      .map(([name, seconds]) => ({ name, hours: seconds / 3600 }))
      .filter((x) => x.hours > 0);
  }, [filteredSessions]);

  // Syllabus & Class-wise completion
  const syllabusStats = useMemo(
    () => getSyllabusStats(data.chapters, data.customChecklistColumns),
    [data.chapters, data.customChecklistColumns]
  );
  const classCompletionData = useMemo(() => {
    const c11 = data.chapters.filter((c) => c.classLevel === '11');
    const c12 = data.chapters.filter((c) => c.classLevel === '12');
    const avg = (arr: typeof c11) =>
      arr.length === 0
        ? 0
        : Math.round(
            arr.reduce(
              (s, c) => s + getChapterCompletionPercent(c, data.customChecklistColumns),
              0
            ) / arr.length
          );
    return { class11Pct: avg(c11), class12Pct: avg(c12) };
  }, [data.chapters, data.customChecklistColumns]);

  // Chapter completion trend (chapters completed by date)
  const chapterTrendData = useMemo(() => {
    const map = new Map<string, number>();
    data.chapters.forEach((c) => {
      if (c.completionDate && inRange(c.completionDate)) {
        map.set(c.completionDate, (map.get(c.completionDate) || 0) + 1);
      }
    });
    let cumulative = 0;
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => {
        cumulative += count;
        return { date: formatShortDate(date), completed: count, cumulative };
      });
  }, [data.chapters, dateRange]);

  // Backlog reduction
  const backlogStats = useMemo(() => getBacklogStats(data.backlog), [data.backlog]);

  // Revision consistency
  const revisionConsistency = useMemo(() => {
    let completedInRange = 0;
    let totalCompletedAllTime = 0;
    data.chapters.forEach((ch) => {
      ch.revisionStages.forEach((st) => {
        if (st.completed) {
          totalCompletedAllTime++;
          if (st.completedDate && inRange(st.completedDate)) {
            completedInRange++;
          }
        }
      });
    });
    const totalPossible = data.chapters.length * 5;
    const pct = totalPossible > 0 ? Math.round((totalCompletedAllTime / totalPossible) * 100) : 0;
    return { completedInRange, totalCompletedAllTime, pct };
  }, [data.chapters, dateRange]);

  // Habit consistency
  const habitConsistency = useMemo(() => {
    if (data.habits.length === 0) return { avgWeekly: 0, chartData: [] as { name: string; consistency: number }[] };
    const chartData = data.habits.map((h) => ({
      name: h.title.length > 22 ? `${h.title.slice(0, 20)}…` : h.title,
      consistency: calculateHabitStreaks(h, today).weeklyConsistency,
    }));
    const avgWeekly = Math.round(
      chartData.reduce((s, x) => s + x.consistency, 0) / chartData.length
    );
    return { avgWeekly, chartData };
  }, [data.habits, today]);

  return (
    <div className="space-y-6">
      {/* Custom Date Range Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: '90d', label: 'Last 90 Days' },
              { id: 'all', label: 'All Time' },
              { id: 'custom', label: 'Custom Range' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                preset === p.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="text-slate-500">From</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
            />
            <label className="text-slate-500">To</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
            />
          </div>
        )}
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Study Hours</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-600">
            {formatMinutesToHours(getTotalSessionMinutes(filteredSessions))}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{filteredSessions.length} sessions</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Overall Syllabus</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {syllabusStats.overallPercent}%
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            C11: {classCompletionData.class11Pct}% · C12: {classCompletionData.class12Pct}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Backlog Reduction</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-600">
            {backlogStats.percent}%
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {backlogStats.completed}/{backlogStats.total} cleared
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Revision Consistency</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {revisionConsistency.completedInRange}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Cycles logged in range ({revisionConsistency.pct}% total)
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Habit Consistency</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {habitConsistency.avgWeekly}%
          </div>
          <div className="text-xs text-slate-500 mt-0.5">7-day habit average</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly Study Trends */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Weekly Study Trends</h3>
          <p className="text-xs text-slate-500 mb-4">Total hours logged per week in selected range</p>
          {weeklyTrends.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No study sessions in this date range.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyTrends} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--app-muted)' }} tickFormatter={(v) => formatMinutesToHours(Math.floor(Number(v) * 60))} />
                  <Tooltip formatter={(val) => formatMinutesToHours(Math.floor(Number(val ?? 0) * 60))} contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
                  <Bar dataKey="hours" name="Study Hours" fill="var(--app-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Monthly Study Trends */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Monthly Study Trends</h3>
          <p className="text-xs text-slate-500 mb-4">Cumulative monthly study hours</p>
          {monthlyTrends.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No monthly session data in this date range.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrends} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--app-muted)' }} tickFormatter={(v) => formatMinutesToHours(Math.floor(Number(v) * 60))} />
                  <Tooltip formatter={(val) => formatMinutesToHours(Math.floor(Number(val ?? 0) * 60))} contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="hours" name="Hours" stroke="var(--app-accent)" fill="var(--app-accent-soft)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Subject-wise Distribution & Class-wise Syllabus Completion */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Subject-wise Study Distribution</h3>
          <p className="text-xs text-slate-500 mb-4">Hours per subject in selected range</p>
          {subjectDist.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No sessions recorded in this range.
            </div>
          ) : (
            <div className="h-56 w-full flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subjectDist}
                    dataKey="hours"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {subjectDist.map((entry) => (
                      <Cell key={entry.name} fill={SUBJECT_COLORS[entry.name] || 'var(--app-accent)'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatMinutesToHours(Math.floor(Number(val ?? 0) * 60))} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Class-wise Syllabus & Chapter Completion Trends */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Class-wise Syllabus &amp; Chapter Completion</h3>
            <p className="text-xs text-slate-500">Breakdown across Class 11 &amp; Class 12</p>
          </div>
          <div className="space-y-3">
            {syllabusStats.breakdown.map((b) => (
              <div key={`${b.subject}_${b.classLevel}`} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {b.subject} Class {b.classLevel}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {b.completed}/{b.total} ({b.percent}%)
                  </span>
                </div>
                <ProgressBar value={b.percent} height="sm" tone="blue" />
              </div>
            ))}
          </div>
        </div>

        {/* Chapter Completion Trend Over Time */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Chapter Completion Trends</h3>
          <p className="text-xs text-slate-500 mb-4">Chapters marked completed by date in selected range</p>
          {chapterTrendData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No chapters marked completed in this date range yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chapterTrendData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="cumulative" name="Cumulative Completed" stroke="var(--app-success)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Mock Test Performance in Range */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Mock Test Performance</h3>
          <p className="text-xs text-slate-500 mb-4">Total marks &amp; accuracy across tests in range</p>
          {filteredTests.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No mock tests recorded in this date range.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={filteredTests.map((t) => ({
                    date: formatShortDate(t.testDate),
                    marks: t.totalMarks,
                    accuracy: t.accuracyPercent,
                  }))}
                  margin={{ top: 5, right: 10, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="marks" name="Total Marks" stroke="var(--app-accent)" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="accuracy" name="Accuracy %" stroke="var(--app-success)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Habit Consistency Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900">Habit Consistency Breakdown</h3>
        <p className="text-xs text-slate-500 mb-4">7-day completion percentage per tracked habit</p>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={habitConsistency.chartData} margin={{ top: 5, right: 10, left: -16, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--app-muted)' }} interval={0} angle={-12} textAnchor="end" />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
              <Tooltip contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
              <Bar dataKey="consistency" name="7-Day Consistency %" fill="var(--app-accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
