import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Chapter, ChapterChecklist, Subject } from '../types/jee';
import {
  CHECKLIST_KEYS,
  getChapterCompletionPercent,
  getChapterCounts,
  getChapterProgressState,
  getSyllabusStats,
} from '../utils/calculations';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';

type ProgressFilter = 'All' | 'Completed' | 'In Progress' | 'Pending';

const SUBJECTS: Subject[] = ['Physics', 'Chemistry', 'Mathematics'];

const SUBJECT_ACCENT: Record<Subject, { text: string; tone: 'blue' | 'green' | 'amber' }> = {
  Physics: { text: 'text-blue-600', tone: 'blue' },
  Chemistry: { text: 'text-teal-600', tone: 'blue' },
  Mathematics: { text: 'text-amber-600', tone: 'amber' },
};

export const SyllabusPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    data,
    toggleChapterChecklistItem,
    toggleCustomChecklistItem,
    addCustomChecklistColumn,
    deleteCustomChecklistColumn,
    resetSyllabusProgress,
    updateChapter,
    updateSettings,
    requestConfirm,
    showToast,
  } = useApp();

  const customColumns = data.customChecklistColumns || [];

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProgressFilter>('All');

  // Inline syllabus version edit
  const [versionInput, setVersionInput] = useState(data.settings.syllabusVersion);
  const [editingVersion, setEditingVersion] = useState(false);

  // Inline chapter name edit
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editingChapterName, setEditingChapterName] = useState('');

  // Add custom checklist column modal
  const [addColumnModalOpen, setAddColumnModalOpen] = useState(false);
  const [newColumnLabel, setNewColumnLabel] = useState('');
  const [columnError, setColumnError] = useState('');

  useEffect(() => {
    setVersionInput(data.settings.syllabusVersion);
  }, [data.settings.syllabusVersion]);

  useEffect(() => {
    const subjParam = searchParams.get('subject');
    if (subjParam && SUBJECTS.includes(subjParam as Subject)) {
      const el = document.getElementById(`subject-section-${subjParam.toLowerCase()}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [searchParams]);

  const stats = useMemo(
    () => getSyllabusStats(data.chapters, customColumns),
    [data.chapters, customColumns]
  );

  const filterChapter = (ch: Chapter) => {
    const q = searchQuery.trim().toLowerCase();
    if (q && !ch.name.toLowerCase().includes(q)) return false;

    if (statusFilter !== 'All') {
      const state = getChapterProgressState(ch, customColumns);
      if (statusFilter === 'Completed' && state !== 'completed') return false;
      if (statusFilter === 'In Progress' && state !== 'in_progress') return false;
      if (statusFilter === 'Pending' && state !== 'pending') return false;
    }
    return true;
  };

  const startInlineEdit = (ch: Chapter) => {
    setEditingChapterId(ch.id);
    setEditingChapterName(ch.name);
  };

  const cancelInlineEdit = () => {
    setEditingChapterId(null);
    setEditingChapterName('');
  };

  const saveInlineChapterName = (ch: Chapter) => {
    const trimmed = editingChapterName.trim();
    if (!trimmed) {
      showToast('Chapter name cannot be empty', 'error');
      return;
    }
    const duplicate = data.chapters.some(
      (other) =>
        other.id !== ch.id &&
        other.subject === ch.subject &&
        other.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast(`"${trimmed}" already exists in ${ch.subject}`, 'error');
      return;
    }
    if (trimmed !== ch.name) {
      updateChapter(ch.id, { name: trimmed });
      showToast('Chapter name updated');
    }
    cancelInlineEdit();
  };

  const handleAddColumnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCustomChecklistColumn(newColumnLabel);
    if (!res.ok) {
      setColumnError(res.error || 'Could not add checklist item.');
      return;
    }
    setNewColumnLabel('');
    setColumnError('');
    setAddColumnModalOpen(false);
  };

  const handleRemoveCustomColumn = (colId: string, label: string) => {
    requestConfirm({
      title: 'Remove Checklist Column',
      message: `Remove "${label}" column from all subject checklists? Chapter completion percentages will recalculate immediately.`,
      confirmLabel: 'Remove Column',
      danger: true,
      onConfirm: () => deleteCustomChecklistColumn(colId),
    });
  };

  const handleResetProgress = () => {
    requestConfirm({
      title: 'Reset Syllabus Progress',
      message:
        'Uncheck all checklist items and reset completion progress across all 54 chapters? Your study sessions, tasks, mock tests, and notes will not be affected.',
      confirmLabel: 'Reset All Checkboxes',
      danger: true,
      onConfirm: () => resetSyllabusProgress(),
    });
  };

  const scrollToSubject = (subject: Subject) => {
    const el = document.getElementById(`subject-section-${subject.toLowerCase()}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* Overall Syllabus Dashboard */}
      <section aria-label="Overall Syllabus Progress" className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Syllabus Checklist Overview
                </h2>
                <span className="text-slate-300" aria-hidden="true">·</span>
                {editingVersion ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (versionInput.trim()) {
                        updateSettings({ syllabusVersion: versionInput.trim() });
                      }
                      setEditingVersion(false);
                    }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={versionInput}
                      onChange={(e) => setVersionInput(e.target.value)}
                      aria-label="Syllabus version"
                      className="px-2 py-0.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="submit"
                      className="px-2 py-0.5 text-xs font-medium text-white bg-blue-600 rounded"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVersionInput(data.settings.syllabusVersion);
                        setEditingVersion(false);
                      }}
                      className="px-1.5 py-0.5 text-xs text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingVersion(true)}
                    className="text-xs font-medium text-slate-600 hover:text-blue-600 underline decoration-slate-300 underline-offset-2"
                    title="Click to rename syllabus version"
                  >
                    {data.settings.syllabusVersion}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Check off milestones directly in the tables below. A chapter is marked completed when all checklist items are checked.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setNewColumnLabel('');
                  setColumnError('');
                  setAddColumnModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Checklist Item</span>
              </button>
              <button
                type="button"
                onClick={handleResetProgress}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:text-red-600 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Progress</span>
              </button>
            </div>
          </div>

          {/* Top 5 Overall KPIs + Master Progress Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Total Chapters</div>
              <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
                {stats.totalChapters}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Completed</div>
              <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-600">
                {stats.completedChapters}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">In Progress</div>
              <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-600">
                {stats.inProgressChapters}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Pending</div>
              <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-600">
                {stats.pendingChapters}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Overall Syllabus</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {stats.overallPercent}%
                </span>
              </div>
              <div className="mt-2.5">
                <ProgressBar
                  value={stats.overallPercent}
                  height="md"
                  tone={stats.overallPercent === 100 ? 'green' : 'blue'}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Separate Subject Progress Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {stats.bySubject.map((subj) => {
            const accent = SUBJECT_ACCENT[subj.subject];
            return (
              <button
                key={subj.subject}
                type="button"
                onClick={() => scrollToSubject(subj.subject)}
                className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{subj.subject}</span>
                  <span className={`text-sm font-mono tabular-nums font-bold ${accent.text}`}>
                    {subj.percent}%
                  </span>
                </div>
                <div className="mt-2.5">
                  <ProgressBar
                    value={subj.percent}
                    height="sm"
                    tone={subj.percent === 100 ? 'green' : accent.tone}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
                  <span>{subj.total} total</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-medium">{subj.completed} done</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-600">{subj.inProgress} active</span>
                  <span aria-hidden="true">·</span>
                  <span>{subj.pending} pending</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Status Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search chapters"
            placeholder="Search chapter across Physics, Chemistry, Mathematics..."
            className="w-full pl-9 pr-8 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['All', 'Completed', 'In Progress', 'Pending'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Three Subject Checklist Sections (No Class 11 / Class 12 division) */}
      <div className="space-y-6">
        {SUBJECTS.map((subject) => {
          const subjectStats = stats.bySubject.find((s) => s.subject === subject)!;
          const subjectChapters = data.chapters.filter(
            (ch) => ch.subject === subject && filterChapter(ch)
          );
          const accent = SUBJECT_ACCENT[subject];

          return (
            <section
              key={subject}
              id={`subject-section-${subject.toLowerCase()}`}
              aria-label={`${subject} Checklist`}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden scroll-mt-20"
            >
              {/* Subject Section Header & Summary */}
              <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-semibold text-slate-900">{subject}</h3>
                    <span className={`text-sm font-mono tabular-nums font-bold ${accent.text}`}>
                      {subjectStats.percent}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                    <span>
                      Total: <strong className="text-slate-900">{subjectStats.total}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Completed: <strong className="text-emerald-700">{subjectStats.completed}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      In Progress: <strong className="text-blue-600">{subjectStats.inProgress}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Pending: <strong className="text-slate-700">{subjectStats.pending}</strong>
                    </span>
                  </div>
                </div>

                <div className="w-full lg:w-56">
                  <ProgressBar
                    value={subjectStats.percent}
                    height="sm"
                    tone={subjectStats.percent === 100 ? 'green' : accent.tone}
                  />
                </div>
              </div>

              {/* Horizontally & Vertically Scrollable Spreadsheet Table with Sticky Headers */}
              {subjectChapters.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500">
                  No {subject} chapters match your current search or status filter.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[560px]">
                  <table className="w-full text-left border-collapse min-w-[980px]">
                    <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200">
                      <tr className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        <th
                          scope="col"
                          className="sticky left-0 z-30 bg-slate-50 py-3 pl-4 pr-3 min-w-[230px] max-w-[280px] border-r border-slate-200"
                        >
                          Chapter Name
                        </th>
                        {CHECKLIST_KEYS.map((col) => (
                          <th
                            key={col.key}
                            scope="col"
                            className="py-3 px-2.5 text-center whitespace-nowrap min-w-[78px]"
                          >
                            {col.label}
                          </th>
                        ))}
                        {customColumns.map((col) => (
                          <th
                            key={col.id}
                            scope="col"
                            className="py-3 px-2.5 text-center whitespace-nowrap min-w-[90px]"
                          >
                            <div className="inline-flex items-center justify-center gap-1">
                              <span className="truncate max-w-[90px]" title={col.label}>
                                {col.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomColumn(col.id, col.label)}
                                className="text-slate-400 hover:text-red-600 rounded p-0.5 transition-colors"
                                title={`Remove "${col.label}" column`}
                                aria-label={`Remove ${col.label} column`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </th>
                        ))}
                        <th
                          scope="col"
                          className="py-3 px-4 text-right whitespace-nowrap min-w-[140px]"
                        >
                          Progress
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 text-sm">
                      {subjectChapters.map((ch, idx) => {
                        const pct = getChapterCompletionPercent(ch, customColumns);
                        const counts = getChapterCounts(ch, customColumns);
                        const isCompleted = pct === 100 && counts.total > 0;
                        const isEditingThis = editingChapterId === ch.id;

                        return (
                          <tr
                            key={ch.id}
                            className={`group transition-colors duration-150 ${
                              isCompleted
                                ? 'bg-emerald-50/45 hover:bg-emerald-50/75'
                                : 'bg-white hover:bg-slate-50/80'
                            }`}
                          >
                            {/* Sticky Chapter Name Column */}
                            <td
                              className={`sticky left-0 z-10 py-2.5 pl-4 pr-3 border-r border-slate-100 transition-colors duration-150 ${
                                isCompleted
                                  ? 'bg-emerald-50/90 group-hover:bg-emerald-50'
                                  : 'bg-white group-hover:bg-slate-50'
                              }`}
                            >
                              {isEditingThis ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    saveInlineChapterName(ch);
                                  }}
                                  className="flex items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    aria-label={`Chapter name for ${ch.name}`}
                                    autoFocus
                                    value={editingChapterName}
                                    onChange={(e) => setEditingChapterName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') cancelInlineEdit();
                                    }}
                                    className="w-full px-2 py-1 text-xs text-slate-900 bg-white border border-blue-500 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                                  />
                                  <button
                                    type="submit"
                                    className="p-1 text-white bg-blue-600 hover:bg-blue-700 rounded"
                                    aria-label="Save chapter name"
                                    title="Save"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelInlineEdit}
                                    className="p-1 text-slate-500 hover:text-slate-800 rounded"
                                    aria-label="Cancel editing"
                                    title="Cancel"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </form>
                              ) : (
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                  <div className="flex items-baseline gap-2 min-w-0">
                                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0 w-5">
                                      {String(idx + 1).padStart(2, '0')}
                                    </span>
                                    <span
                                      className={`text-xs sm:text-sm font-medium truncate transition-colors ${
                                        isCompleted ? 'text-emerald-900' : 'text-slate-900'
                                      }`}
                                      title={ch.name}
                                    >
                                      {ch.name}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => startInlineEdit(ch)}
                                    className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all shrink-0"
                                    aria-label={`Rename ${ch.name}`}
                                    title="Edit chapter name"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </td>

                            {/* 9 Standard Checklist Columns */}
                            {CHECKLIST_KEYS.map((col) => {
                              const checked = Boolean(ch.checklist[col.key as keyof ChapterChecklist]);
                              return (
                                <td key={col.key} className="py-2 px-2.5 text-center">
                                  <ChecklistCheckbox
                                    checked={checked}
                                    completedRow={isCompleted}
                                    label={`${ch.name} — ${col.label}`}
                                    onChange={() =>
                                      toggleChapterChecklistItem(ch.id, col.key)
                                    }
                                  />
                                </td>
                              );
                            })}

                            {/* Custom Checklist Columns */}
                            {customColumns.map((col) => {
                              const checked = Boolean(ch.customChecklist?.[col.id]);
                              return (
                                <td key={col.id} className="py-2 px-2.5 text-center">
                                  <ChecklistCheckbox
                                    checked={checked}
                                    completedRow={isCompleted}
                                    label={`${ch.name} — ${col.label}`}
                                    onChange={() => toggleCustomChecklistItem(ch.id, col.id)}
                                  />
                                </td>
                              );
                            })}

                            {/* Per-Chapter Progress Bar + % */}
                            <td className="py-2.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-2.5">
                                <div className="w-20">
                                  <ProgressBar
                                    value={pct}
                                    height="sm"
                                    tone={isCompleted ? 'green' : 'blue'}
                                  />
                                </div>
                                <span
                                  className={`text-xs font-mono tabular-nums font-semibold w-9 text-right ${
                                    isCompleted
                                      ? 'text-emerald-700'
                                      : pct > 0
                                      ? 'text-blue-600'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Add Custom Checklist Item Modal */}
      <Modal
        open={addColumnModalOpen}
        onClose={() => setAddColumnModalOpen(false)}
        title="Add Checklist Item"
        subtitle="Adds a new milestone column across Physics, Chemistry, and Mathematics checklists."
        maxWidth="sm"
      >
        <form onSubmit={handleAddColumnSubmit} className="space-y-4">
          {columnError && (
            <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {columnError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Checklist Column Name
            </label>
            <input
              type="text"
              aria-label="Checklist column name"
              required
              autoFocus
              value={newColumnLabel}
              onChange={(e) => setNewColumnLabel(e.target.value)}
              placeholder="e.g. NCERT, Adv PYQs, Short Notes"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAddColumnModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Add Column
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const ChecklistCheckbox: React.FC<{
  checked: boolean;
  completedRow: boolean;
  label: string;
  onChange: () => void;
}> = ({ checked, completedRow, label, onChange }) => {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-flex items-center justify-center w-5 h-5 rounded border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
        checked
          ? completedRow
            ? 'bg-emerald-600 border-emerald-600 text-white scale-100'
            : 'bg-blue-600 border-blue-600 text-white scale-100'
          : 'bg-white border-slate-300 text-transparent hover:border-blue-500 hover:bg-blue-50/40 active:scale-95'
      }`}
    >
      <Check className="w-3.5 h-3.5 stroke-[2.75]" />
    </button>
  );
};
