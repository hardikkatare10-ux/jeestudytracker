import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, CheckSquare } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DailyTask, Subject, TaskPriority, TaskStatus } from '../types/jee';
import { formatMinutesToHours, formatReadableDate, getTodayStr } from '../utils/dateUtils';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

type TaskViewFilter = 'All' | 'Today' | 'Overdue' | 'Pending' | 'Completed';

export const DailyTasksPage: React.FC = () => {
  const { data, addTask, updateTask, toggleTaskStatus, deleteTask, requestConfirm } = useApp();
  const today = getTodayStr();

  const [viewFilter, setViewFilter] = useState<TaskViewFilter>('All');
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'General' | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject | 'General'>('Physics');
  const [chapterId, setChapterId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('High');
  const [dueDate, setDueDate] = useState(today);
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [status, setStatus] = useState<TaskStatus>('Pending');

  const chapters = subject === 'General' ? [] : data.chapters.filter((c) => c.subject === subject);

  const todayTasks = data.tasks.filter((t) => t.dueDate === today);
  const todayCompleted = todayTasks.filter((t) => t.status === 'Completed').length;
  const dailyCompletionPct =
    todayTasks.length > 0 ? Math.round((todayCompleted / todayTasks.length) * 100) : 0;
  const overdueCount = data.tasks.filter(
    (t) => t.dueDate < today && t.status !== 'Completed'
  ).length;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.tasks
      .filter((t) => {
        if (viewFilter === 'Today' && t.dueDate !== today) return false;
        if (viewFilter === 'Overdue' && !(t.dueDate < today && t.status !== 'Completed')) return false;
        if (viewFilter === 'Pending' && t.status === 'Completed') return false;
        if (viewFilter === 'Completed' && t.status !== 'Completed') return false;
        if (subjectFilter !== 'All' && t.subject !== subjectFilter) return false;
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (q && !t.title.toLowerCase().includes(q) && !t.chapterName.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [data.tasks, viewFilter, subjectFilter, priorityFilter, searchQuery, today]);

  const openAddModal = () => {
    setEditingTask(null);
    setTitle('');
    setSubject('Physics');
    setChapterId('');
    setPriority('High');
    setDueDate(today);
    setEstimatedMinutes(60);
    setStatus('Pending');
    setModalOpen(true);
  };

  const openEditModal = (task: DailyTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setSubject(task.subject);
    setChapterId(task.chapterId || '');
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setEstimatedMinutes(task.estimatedMinutes);
    setStatus(task.status);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ch = data.chapters.find((c) => c.id === chapterId);
    const payload = {
      title: title.trim(),
      subject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General',
      priority,
      dueDate,
      estimatedMinutes: Math.max(5, estimatedMinutes),
      status,
    };
    if (editingTask) {
      updateTask(editingTask.id, payload);
    } else {
      addTask(payload);
    }
    setModalOpen(false);
  };

  const handleDelete = (task: DailyTask) => {
    requestConfirm({
      title: 'Delete Task',
      message: `Delete task "${task.title}"?`,
      confirmLabel: 'Delete Task',
      danger: true,
      onConfirm: () => deleteTask(task.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* Daily Completion Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="text-base font-semibold text-slate-900">Today&apos;s Task Completion</h2>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {todayCompleted}/{todayTasks.length} completed ({dailyCompletionPct}%)
            </span>
            {overdueCount > 0 && (
              <span className="text-xs font-medium text-red-600 font-mono tabular-nums">
                {overdueCount} overdue
              </span>
            )}
          </div>
          <div className="max-w-lg">
            <ProgressBar
              value={dailyCompletionPct}
              tone={dailyCompletionPct === 100 ? 'green' : 'blue'}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['All', 'Today', 'Overdue', 'Pending', 'Completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setViewFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
              {tab === 'Overdue' && overdueCount > 0 ? ` (${overdueCount})` : ''}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search tasks or chapters"
              placeholder="Search tasks or chapters..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as Subject | 'General' | 'All')}
            aria-label="Filter tasks by subject"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Subjects</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Mathematics">Mathematics</option>
            <option value="General">General</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'All')}
            aria-label="Filter tasks by priority"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks in this view"
          description="Create daily tasks linked to subjects and chapters to structure your study blocks."
          actionLabel="Add First Task"
          onAction={openAddModal}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filteredTasks.map((task) => {
            const isOverdue = task.dueDate < today && task.status !== 'Completed';
            const priorityColor =
              task.priority === 'High'
                ? 'text-red-600'
                : task.priority === 'Medium'
                ? 'text-amber-600'
                : 'text-slate-500';

            return (
              <div
                key={task.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={task.status === 'Completed'}
                    onChange={() => toggleTaskStatus(task.id)}
                    className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                    aria-label={`Toggle completion for ${task.title}`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        task.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span>{task.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.chapterName}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${priorityColor}`}>{task.priority} Priority</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatMinutesToHours(task.estimatedMinutes)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isOverdue ? 'text-red-600 font-medium' : ''}>
                        Due {formatReadableDate(task.dueDate)}
                        {isOverdue ? ' (Overdue)' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
                  <select
                    value={task.status}
                    onChange={(e) => updateTask(task.id, { status: e.target.value as TaskStatus })}
                    aria-label={`Status for ${task.title}`}
                    className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md bg-white text-slate-700"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                    aria-label="Edit task"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(task)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Add Daily Task'}
        maxWidth="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
            <input
              type="text"
              aria-label="Task title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Complete Practice Problems exercises"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select
                aria-label="Task subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value as Subject | 'General');
                  setChapterId('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chapter</label>
              <select
                aria-label="Task chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                disabled={subject === 'General'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                aria-label="Task priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                aria-label="Task due date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Est. Minutes</label>
              <input
                type="number"
                aria-label="Estimated task minutes"
                min={5}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select
              aria-label="Task status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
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
              {editingTask ? 'Update Task' : 'Add Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
