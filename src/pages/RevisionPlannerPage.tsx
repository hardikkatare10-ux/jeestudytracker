import React, { useMemo, useState } from 'react';
import { RotateCcw, Calendar, Sliders, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getRevisionBuckets } from '../utils/calculations';
import { formatReadableDate, getTodayStr } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';
import { ScheduleRevisionModal } from '../components/modals/QuickActionModals';
import { Chapter } from '../types/jee';

type RevisionTab = 'Due Today' | 'Overdue' | 'Upcoming' | 'Completed' | 'All Chapters';

export const RevisionPlannerPage: React.FC = () => {
  const { data, markRevisionCompleted, updateSettings, updateChapter, showToast } = useApp();
  const today = getTodayStr();

  const buckets = useMemo(() => getRevisionBuckets(data.chapters, today), [data.chapters, today]);
  const [activeTab, setActiveTab] = useState<RevisionTab>('Due Today');
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);

  // Global custom intervals modal
  const [intervalModalOpen, setIntervalModalOpen] = useState(false);
  const [intervals, setIntervals] = useState<[number, number, number, number, number]>(
    data.settings.revisionIntervals
  );

  // Per-chapter custom interval modal
  const [chapterIntervalTarget, setChapterIntervalTarget] = useState<Chapter | null>(null);
  const [chIntervals, setChIntervals] = useState<[number, number, number, number, number]>([
    1, 3, 7, 15, 30,
  ]);

  const handleSaveGlobalIntervals = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ revisionIntervals: intervals });
    setIntervalModalOpen(false);
  };

  const openChapterIntervals = (ch: Chapter) => {
    setChapterIntervalTarget(ch);
    setChIntervals(ch.customIntervals || data.settings.revisionIntervals);
  };

  const handleSaveChapterIntervals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterIntervalTarget) return;
    updateChapter(chapterIntervalTarget.id, { customIntervals: chIntervals });
    showToast(`Saved custom intervals for ${chapterIntervalTarget.name}`);
    setChapterIntervalTarget(null);
  };

  const displayedList = useMemo(() => {
    if (activeTab === 'Due Today') return buckets.dueToday;
    if (activeTab === 'Overdue') return buckets.overdue;
    if (activeTab === 'Upcoming') return buckets.upcoming;
    if (activeTab === 'Completed') return buckets.completedAll;
    return data.chapters;
  }, [activeTab, buckets, data.chapters]);

  return (
    <div className="space-y-6">
      {/* Top Stats + Controls */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Revision Due Today</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-amber-600">
            {buckets.dueToday.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Scheduled for {formatReadableDate(today)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Overdue Revisions</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-red-600">
            {buckets.overdue.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Require immediate review</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Upcoming Revisions</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-600">
            {buckets.upcoming.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Scheduled ahead</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">5-Cycle Completed</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-600">
            {buckets.completedAll.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Intervals: {data.settings.revisionIntervals.join(' / ')} days
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
          {(['Due Today', 'Overdue', 'Upcoming', 'Completed', 'All Chapters'] as const).map((tab) => {
            const count =
              tab === 'Due Today'
                ? buckets.dueToday.length
                : tab === 'Overdue'
                ? buckets.overdue.length
                : tab === 'Upcoming'
                ? buckets.upcoming.length
                : tab === 'Completed'
                ? buckets.completedAll.length
                : data.chapters.length;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeTab === tab
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIntervals(data.settings.revisionIntervals);
              setIntervalModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Revision Intervals</span>
          </button>
          <button
            type="button"
            onClick={() => setScheduleModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Schedule Revision</span>
          </button>
        </div>
      </div>

      {/* Revision List / Matrix */}
      {displayedList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <RotateCcw className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <h2 className="text-sm font-semibold text-slate-900">
            No chapters in &ldquo;{activeTab}&rdquo;
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Schedule a revision date for any chapter or switch to &ldquo;All Chapters&rdquo; to log a revision cycle.
          </p>
          <button
            type="button"
            onClick={() => setScheduleModalOpen(true)}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg"
          >
            Schedule Chapter Revision
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Chapter</th>
                  <th className="py-3 px-4">Rev 1–5 Cycles</th>
                  <th className="py-3 px-4">Last Revision</th>
                  <th className="py-3 px-4">Next Revision</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {displayedList.map((ch) => {
                  const nextStage = ch.revisionStages.find((s) => !s.completed);
                  const isOverdue = ch.nextRevisionDate && ch.nextRevisionDate < today && nextStage;

                  return (
                    <tr key={ch.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {ch.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ch.subject} · Class {ch.classLevel}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {ch.revisionStages.map((st) => (
                            <button
                              key={st.stage}
                              type="button"
                              onClick={() => {
                                if (!st.completed) markRevisionCompleted(ch.id, st.stage);
                              }}
                              title={
                                st.completed
                                  ? `Rev ${st.stage} completed on ${formatReadableDate(st.completedDate)}`
                                  : `Mark Rev ${st.stage} completed`
                              }
                              className={`w-7 h-7 rounded-md text-xs font-mono font-semibold border transition-colors ${
                                st.completed
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-500 hover:text-blue-600'
                              }`}
                            >
                              R{st.stage}
                            </button>
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatReadableDate(ch.lastRevisionDate)}
                      </td>

                      <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className={isOverdue ? 'text-red-600 font-semibold' : 'text-slate-700'}>
                          {formatReadableDate(ch.nextRevisionDate)}
                          {isOverdue ? ' (Overdue)' : ''}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openChapterIntervals(ch)}
                          className="text-xs text-slate-500 hover:text-slate-800 underline"
                        >
                          Intervals
                        </button>
                        {nextStage ? (
                          <button
                            type="button"
                            onClick={() => markRevisionCompleted(ch.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complete R{nextStage.stage}</span>
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-emerald-600">All 5 Done</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ScheduleRevisionModal open={scheduleModalOpen} onClose={() => setScheduleModalOpen(false)} />

      {/* Global Custom Intervals Modal */}
      <Modal
        open={intervalModalOpen}
        onClose={() => setIntervalModalOpen(false)}
        title="Default Revision Intervals (Days)"
        subtitle="Used when automatically scheduling the next revision stage."
        maxWidth="sm"
      >
        <form onSubmit={handleSaveGlobalIntervals} className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            {([0, 1, 2, 3, 4] as const).map((idx) => (
              <div key={idx}>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Rev {idx + 1}
                </label>
                <input
                  type="number"
                  aria-label={`Default revision interval ${idx + 1} days`}
                  min={1}
                  required
                  value={intervals[idx]}
                  onChange={(e) => {
                    const next = [...intervals] as [number, number, number, number, number];
                    next[idx] = Math.max(1, Number(e.target.value));
                    setIntervals(next);
                  }}
                  className="w-full px-2 py-2 text-sm font-mono border border-slate-200 rounded-lg text-center"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center pt-2">
            <button
              type="button"
              onClick={() => setIntervals([1, 3, 7, 15, 30])}
              className="text-xs text-blue-600 hover:underline"
            >
              Reset to 1, 3, 7, 15, 30
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIntervalModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg"
              >
                Save Intervals
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Per-Chapter Custom Intervals Modal */}
      <Modal
        open={Boolean(chapterIntervalTarget)}
        onClose={() => setChapterIntervalTarget(null)}
        title={`Custom Intervals: ${chapterIntervalTarget?.name || ''}`}
        subtitle="Override default spaced repetition days for this chapter."
        maxWidth="sm"
      >
        <form onSubmit={handleSaveChapterIntervals} className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            {([0, 1, 2, 3, 4] as const).map((idx) => (
              <div key={idx}>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Rev {idx + 1}
                </label>
                <input
                  type="number"
                  aria-label={`Custom revision interval ${idx + 1} days`}
                  min={1}
                  required
                  value={chIntervals[idx]}
                  onChange={(e) => {
                    const next = [...chIntervals] as [number, number, number, number, number];
                    next[idx] = Math.max(1, Number(e.target.value));
                    setChIntervals(next);
                  }}
                  className="w-full px-2 py-2 text-sm font-mono border border-slate-200 rounded-lg text-center"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setChapterIntervalTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg"
            >
              Save Chapter Intervals
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
