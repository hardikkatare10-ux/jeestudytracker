import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Layers } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BacklogLecture, BacklogStatus, Subject } from '../types/jee';
import { getBacklogStats } from '../utils/calculations';
import { formatMinutesToHours, formatReadableDate, getTodayStr } from '../utils/dateUtils';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

export const BacklogPage: React.FC = () => {
  const {
    data,
    addBacklogLecture,
    updateBacklogLecture,
    toggleBacklogStatus,
    deleteBacklogLecture,
    requestConfirm,
  } = useApp();
  const today = getTodayStr();

  const stats = useMemo(() => getBacklogStats(data.backlog), [data.backlog]);

  const [subjectFilter, setSubjectFilter] = useState<Subject | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<BacklogStatus | 'All'>('All');

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BacklogLecture | null>(null);
  const [subject, setSubject] = useState<Subject>('Physics');
  const [chapterId, setChapterId] = useState('');
  const [lectureNumber, setLectureNumber] = useState(1);
  const [lectureTitle, setLectureTitle] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(90);
  const [deadline, setDeadline] = useState(today);
  const [status, setStatus] = useState<BacklogStatus>('Pending');

  const chapters = data.chapters.filter((c) => c.subject === subject);

  const filteredBacklog = useMemo(() => {
    return data.backlog
      .filter((b) => {
        if (subjectFilter !== 'All' && b.subject !== subjectFilter) return false;
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [data.backlog, subjectFilter, statusFilter]);

  const openAddModal = () => {
    setEditingItem(null);
    setSubject('Physics');
    setChapterId('');
    setLectureNumber(1);
    setLectureTitle('');
    setEstimatedMinutes(90);
    setDeadline(today);
    setStatus('Pending');
    setModalOpen(true);
  };

  const openEditModal = (item: BacklogLecture) => {
    setEditingItem(item);
    setSubject(item.subject);
    setChapterId(item.chapterId || '');
    setLectureNumber(item.lectureNumber);
    setLectureTitle(item.lectureTitle);
    setEstimatedMinutes(item.estimatedMinutes);
    setDeadline(item.deadline);
    setStatus(item.status);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lectureTitle.trim()) return;
    const ch = data.chapters.find((c) => c.id === chapterId);
    const payload = {
      subject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General',
      lectureNumber: Math.max(1, lectureNumber),
      lectureTitle: lectureTitle.trim(),
      estimatedMinutes: Math.max(10, estimatedMinutes),
      deadline,
      status,
    };
    if (editingItem) {
      updateBacklogLecture(editingItem.id, payload);
    } else {
      addBacklogLecture(payload);
    }
    setModalOpen(false);
  };

  const handleDelete = (item: BacklogLecture) => {
    requestConfirm({
      title: 'Delete Backlog Lecture',
      message: `Remove "Lecture ${item.lectureNumber}: ${item.lectureTitle}"?`,
      confirmLabel: 'Delete Lecture',
      danger: true,
      onConfirm: () => deleteBacklogLecture(item.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* Overall Backlog & Per-Subject Progress Bars */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Pending Lectures</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {stats.pending}
          </div>
          <div className="mt-2">
            <ProgressBar value={stats.percent} height="sm" tone="green" showLabel />
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {stats.completed}/{stats.total} backlog cleared
          </div>
        </div>

        {stats.bySubject.map((sub) => (
          <div key={sub.subject} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">{sub.subject}</span>
              <span className="text-xs font-mono tabular-nums font-semibold text-amber-600">
                {sub.pending} pending
              </span>
            </div>
            <div className="mt-3">
              <ProgressBar
                value={sub.percent}
                height="sm"
                tone={sub.percent === 100 ? 'green' : 'blue'}
                showLabel
              />
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              {sub.completed}/{sub.total} lectures completed
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {(['All', 'Physics', 'Chemistry', 'Mathematics'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubjectFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  subjectFilter === s
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {(['All', 'Pending', 'Completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Pending Lecture</span>
        </button>
      </div>

      {/* Backlog Table */}
      {filteredBacklog.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No backlog lectures in this view"
          description="Track missed or pending coaching lectures by subject, chapter, and target deadline."
          actionLabel="Add Pending Lecture"
          onAction={openAddModal}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-10">Done</th>
                  <th className="py-3 px-4">Subject &amp; Chapter</th>
                  <th className="py-3 px-4">Lecture</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBacklog.map((item) => {
                  const overdue = item.deadline < today && item.status === 'Pending';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={item.status === 'Completed'}
                          onChange={() => toggleBacklogStatus(item.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                          aria-label={`Mark ${item.lectureTitle} completed`}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{item.subject}</div>
                        <div className="text-xs text-slate-500">{item.chapterName}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono tabular-nums text-xs text-slate-500 mr-2">
                          L{String(item.lectureNumber).padStart(2, '0')}
                        </span>
                        <span
                          className={
                            item.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900 font-medium'
                          }
                        >
                          {item.lectureTitle}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatMinutesToHours(item.estimatedMinutes)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className={overdue ? 'text-red-600 font-semibold' : 'text-slate-600'}>
                          {formatReadableDate(item.deadline)}
                          {overdue ? ' (Overdue)' : ''}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span className={item.status === 'Completed' ? 'text-emerald-600' : 'text-amber-600'}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                          aria-label="Edit lecture"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          aria-label="Delete lecture"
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
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Backlog Lecture' : 'Add Pending Lecture'}
        maxWidth="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select
                aria-label="Lecture subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value as Subject);
                  setChapterId('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chapter</label>
              <select
                aria-label="Lecture chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">General</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Class {c.classLevel} · {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Lecture Number</label>
              <input
                type="number"
                aria-label="Lecture number"
                min={1}
                required
                value={lectureNumber}
                onChange={(e) => setLectureNumber(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Lecture Title</label>
              <input
                type="text"
                aria-label="Lecture title"
                required
                value={lectureTitle}
                onChange={(e) => setLectureTitle(e.target.value)}
                placeholder="e.g. Angular Momentum Conservation"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Duration (min)</label>
              <input
                type="number"
                aria-label="Estimated lecture duration in minutes"
                min={10}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Deadline</label>
              <input
                type="date"
                aria-label="Target deadline"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                aria-label="Lecture status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BacklogStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              {editingItem ? 'Update Lecture' : 'Add Lecture'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
