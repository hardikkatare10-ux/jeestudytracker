import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMinutesToHours, formatStudyHours } from '../../utils/dateUtils';

type SubjectName = 'Physics' | 'Chemistry' | 'Mathematics';

export interface DashboardChartsProps {
  weeklyChartData: Array<{ day: string; actual: number; target: number }>;
  dailyTrendData: Array<{ date: string; hours: number; productivity: number }>;
  subjectDistributionData: Array<{ name: SubjectName; hours: number }>;
  subjectHours: Record<SubjectName, number>;
  chapterCompletionData: Array<{ label: string; percent: number }>;
  weeklyMinutes: number;
  weeklyTargetHours: number;
  monthlyMinutes: number;
  onLogStudySession: () => void;
}

const SUBJECT_COLORS: Record<SubjectName, string> = {
  Physics: 'var(--app-accent)',
  Chemistry: 'var(--app-chart-secondary)',
  Mathematics: 'var(--app-chart-tertiary)',
};

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  weeklyChartData,
  dailyTrendData,
  subjectDistributionData,
  subjectHours,
  chapterCompletionData,
  weeklyMinutes,
  weeklyTargetHours,
  monthlyMinutes,
  onLogStudySession,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Weekly Target vs Actual Performance</h3>
          <p className="text-xs text-slate-500">
            Hours studied this week ({formatMinutesToHours(weeklyMinutes)} / {formatStudyHours(weeklyTargetHours)})
          </p>
        </div>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeklyChartData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--app-muted)' }} unit="h" />
            <Tooltip contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="actual" name="Actual (hrs)" fill="var(--app-accent)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="target" name="Daily Target (hrs)" fill="var(--app-border)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>

    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Daily Study Hours &amp; Productivity</h3>
          <p className="text-xs text-slate-500">
            Last 14 days · Monthly total: {formatMinutesToHours(monthlyMinutes)}
          </p>
        </div>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={dailyTrendData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 11, fill: 'var(--app-muted)' }}
              tickFormatter={(value) => formatMinutesToHours(Math.floor(Number(value) * 60))}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 11, fill: 'var(--app-muted)' }}
              unit="%"
              domain={[0, 100]}
            />
            <Tooltip
              formatter={(value, name) =>
                String(name).includes('Productivity')
                  ? `${value ?? 0}%`
                  : formatMinutesToHours(Math.floor(Number(value ?? 0) * 60))
              }
              contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="hours"
              name="Hours"
              stroke="var(--app-accent)"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="productivity"
              name="Productivity %"
              stroke="var(--app-success)"
              strokeWidth={2}
              dot={{ r: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>

    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-900">Subject-wise Study Distribution</h3>
      <p className="text-xs text-slate-500 mb-4">Cumulative hours logged across P / C / M</p>
      {subjectDistributionData.length === 0 ? (
        <div className="h-56 flex flex-col items-center justify-center text-center text-xs text-slate-500">
          <p>No study sessions logged yet.</p>
          <button type="button" onClick={onLogStudySession} className="mt-2 text-blue-600 font-medium hover:underline">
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
                    <Cell key={entry.name} fill={SUBJECT_COLORS[entry.name]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatMinutesToHours(Math.floor(Number(value ?? 0) * 60))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="w-full sm:w-1/2 space-y-2.5 pl-0 sm:pl-4">
            {(['Physics', 'Chemistry', 'Mathematics'] as const).map((subject) => (
              <div key={subject} className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{subject}</span>
                <span className="font-mono tabular-nums text-slate-900 font-semibold">
                  {formatMinutesToHours(subjectHours[subject])}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>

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
              formatter={(value) => [`${value ?? 0}%`, 'Completion']}
              contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }}
            />
            <Bar dataKey="percent" name="Completion %" fill="var(--app-accent)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  </div>
);
