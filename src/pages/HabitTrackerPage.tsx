import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Flame, Pencil } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Habit } from '../types/jee';
import { calculateHabitStreaks } from '../utils/calculations';
import { formatShortDate, getLastNDays, getTodayStr } from '../utils/dateUtils';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';

export const HabitTrackerPage: React.FC = () => {
  const { data, addHabit, updateHabit, toggleHabitDate, deleteHabit, requestConfirm } = useApp();
  const today = getTodayStr();
  const last7Days = useMemo(() => getLastNDays(7, today), [today]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitTitle, setHabitTitle] = useState('');
  const [habitSubject, setHabitSubject] = useState<Habit['subject']>('General');

  const todayCompletedCount = data.habits.filter((h) => h.completedDates.includes(today)).length;
  const todayCompletionPct =
    data.habits.length > 0 ? Math.round((todayCompletedCount / data.habits.length) * 100) : 0;

  const overallMetrics = useMemo(() => {
    if (data.habits.length === 0) {
      return { weeklyConsistency: 0, bestCurrentStreak: 0, bestLongestStreak: 0 };
    }
    const perHabit = data.habits.map((h) => calculateHabitStreaks(h, today));
    const weeklyConsistency = Math.round(
      perHabit.reduce((sum, x) => sum + x.weeklyConsistency, 0) / data.habits.length
    );
    const bestCurrentStreak = Math.max(...perHabit.map((x) => x.currentStreak));
    const bestLongestStreak = Math.max(...perHabit.map((x) => x.longestStreak));
    return { weeklyConsistency, bestCurrentStreak, bestLongestStreak };
  }, [data.habits, today]);

  const openAddModal = () => {
    setEditingHabit(null);
    setHabitTitle('');
    setHabitSubject('General');
    setModalOpen(true);
  };

  const openEditModal = (h: Habit) => {
    setEditingHabit(h);
    setHabitTitle(h.title);
    setHabitSubject(h.subject);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    if (editingHabit) {
      updateHabit(editingHabit.id, { title: habitTitle.trim(), subject: habitSubject });
    } else {
      addHabit(habitTitle.trim(), habitSubject);
    }
    setModalOpen(false);
  };

  const handleDelete = (h: Habit) => {
    requestConfirm({
      title: 'Delete Habit',
      message: `Remove "${h.title}" and its streak history?`,
      confirmLabel: 'Delete Habit',
      danger: true,
      onConfirm: () => deleteHabit(h.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Today&apos;s Habit Completion</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-600">
            {todayCompletionPct}%
          </div>
          <div className="mt-2">
            <ProgressBar value={todayCompletionPct} height="sm" tone="blue" />
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {todayCompletedCount}/{data.habits.length} done today
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Weekly Consistency</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-600">
            {overallMetrics.weeklyConsistency}%
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Last 7 days average</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Top Current Streak</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {overallMetrics.bestCurrentStreak}d
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Active consecutive days</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Longest Streak</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {overallMetrics.bestLongestStreak}d
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Personal all-time record</div>
        </div>
      </div>

      {/* Header Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">7-Day Daily Discipline Matrix</h2>
          <p className="text-xs text-slate-500">Check off habits daily to build long-term JEE consistency.</p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Custom Habit</span>
        </button>
      </div>

      {/* Habits Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {data.habits.length === 0 ? (
          <div className="p-10 text-center">
            <Flame className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">No habits configured</p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-3 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg"
            >
              Add Habit
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 min-w-[200px]">Habit</th>
                  {last7Days.map((d) => (
                    <th key={d} className="py-3 px-2 text-center font-mono tabular-nums whitespace-nowrap">
                      <div className={d === today ? 'text-blue-600 font-bold' : ''}>
                        {d === today ? 'Today' : formatShortDate(d)}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right whitespace-nowrap">7d %</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Streak</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Best</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.habits.map((habit) => {
                  const st = calculateHabitStreaks(habit, today);
                  return (
                    <tr key={habit.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{habit.title}</div>
                        <div className="text-xs text-slate-500">{habit.subject}</div>
                      </td>

                      {last7Days.map((d) => {
                        const checked = habit.completedDates.includes(d);
                        return (
                          <td key={d} className="py-3 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleHabitDate(habit.id, d)}
                              aria-label={`${habit.title} on ${d}`}
                              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                            />
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-700">
                        {st.weeklyConsistency}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-blue-600">
                        {st.currentStreak}d
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {st.longestStreak}d
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(habit)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                          aria-label={`Edit ${habit.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(habit)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          aria-label={`Delete ${habit.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'Add Custom Habit'}
        maxWidth="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Habit Title</label>
            <input
              type="text"
              aria-label="Habit title"
              required
              value={habitTitle}
              onChange={(e) => setHabitTitle(e.target.value)}
              placeholder="e.g. Solve 15 Organic Chemistry reactions"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category / Subject</label>
            <select
              aria-label="Habit category or subject"
              value={habitSubject}
              onChange={(e) => setHabitSubject(e.target.value as Habit['subject'])}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="General">General</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              {editingHabit ? 'Save Habit' : 'Add Habit'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
