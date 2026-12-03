import React, { useMemo, useState } from 'react';
import { Play, Pause, Square, RotateCcw, Plus, Pencil, Trash2, Clock } from 'lucide-react';
import { useApp, useElapsedTimerSeconds } from '../context/AppContext';
import { StudySession, StudyType, Subject } from '../types/jee';
import {
  calculateDurationMinutes,
  formatMinutesToHours,
  formatReadableDate,
  formatTimerHMS,
  getTodayStr,
  getSessionMinutes,
  getTotalSessionMinutes,
} from '../utils/dateUtils';
import { getStudyHoursStats } from '../utils/calculations';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { PomodoroTimer } from '../components/PomodoroTimer';
import { sortStudySessionsNewestFirst } from '../utils/studySessions';

export const StudySessionsPage: React.FC = () => {
  const elapsedTimerSeconds = useElapsedTimerSeconds();
  const {
    data,
    startTimer,
    pauseTimer,
    resumeTimer,
    discardTimer,
    stopAndSaveTimer,
    updateTimerConfig,
    addSession,
    updateSession,
    deleteSession,
    requestConfirm,
  } = useApp();

  const today = getTodayStr();
  const stats = useMemo(() => getStudyHoursStats(data.sessions, today), [data.sessions, today]);

  // Stop & Save Rating Modal
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopRating, setStopRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [stopNotes, setStopNotes] = useState('');

  // Manual Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [fDate, setFDate] = useState(today);
  const [fSubject, setFSubject] = useState<Subject>('Physics');
  const [fChapterId, setFChapterId] = useState('');
  const [fTopic, setFTopic] = useState('');
  const [fStart, setFStart] = useState('09:00');
  const [fEnd, setFEnd] = useState('10:30');
  const [fType, setFType] = useState<StudyType>('Practice');
  const [fRating, setFRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [fNotes, setFNotes] = useState('');

  // Filters
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<StudyType | 'All'>('All');

  const timerChapters = data.chapters.filter((c) => c.subject === data.timer.subject);
  const formChapters = data.chapters.filter((c) => c.subject === fSubject);
  const computedDuration = calculateDurationMinutes(fStart, fEnd);

  const filteredSessions = useMemo(() => {
    const filtered = data.sessions.filter((s) => {
      return (subjectFilter === 'All' || s.subject === subjectFilter) &&
        (typeFilter === 'All' || s.studyType === typeFilter);
    });
    return sortStudySessionsNewestFirst(filtered);
  }, [data.sessions, subjectFilter, typeFilter]);

  const openAddModal = () => {
    setEditingSession(null);
    setFDate(today);
    setFSubject('Physics');
    setFChapterId('');
    setFTopic('');
    setFStart('09:00');
    setFEnd('10:30');
    setFType('Practice');
    setFRating(4);
    setFNotes('');
    setFormOpen(true);
  };

  const openEditModal = (s: StudySession) => {
    setEditingSession(s);
    setFDate(s.date);
    setFSubject(s.subject);
    setFChapterId(s.chapterId || '');
    setFTopic(s.topic);
    setFStart(s.startTime);
    setFEnd(s.endTime);
    setFType(s.studyType);
    setFRating(s.productivityRating);
    setFNotes(s.notes);
    setFormOpen(true);
  };

  const handleSaveSessionForm = (e: React.FormEvent) => {
    e.preventDefault();
    const ch = data.chapters.find((c) => c.id === fChapterId);
    const payload = {
      date: fDate,
      subject: fSubject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General / Mixed',
      topic: fTopic.trim() || (ch ? ch.name : `${fSubject} Study`),
      startTime: fStart,
      endTime: fEnd,
      durationMinutes: Math.max(1, computedDuration),
      durationSeconds: undefined,
      studyType: fType,
      productivityRating: fRating,
      notes: fNotes.trim(),
    };
    if (editingSession) {
      updateSession(editingSession.id, payload);
    } else {
      addSession(payload);
    }
    setFormOpen(false);
  };

  const handleDeleteSession = (s: StudySession) => {
    requestConfirm({
      title: 'Delete Study Session',
      message: `Delete "${s.topic}" (${formatMinutesToHours(getSessionMinutes(s))} on ${formatReadableDate(s.date)})?`,
      confirmLabel: 'Delete Session',
      danger: true,
      onConfirm: () => deleteSession(s.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* Study Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Today&apos;s Study Hours</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-600">
            {formatMinutesToHours(stats.todayMinutes)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {formatMinutesToHours(stats.todayMinutes)} logged
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Weekly Study Hours</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {formatMinutesToHours(stats.weeklyMinutes)}
          </div>
            <div className="text-xs text-slate-500 mt-0.5">Target: {data.settings.weeklyStudyTargetHours} hr</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Monthly Study Hours</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {formatMinutesToHours(stats.monthlyMinutes)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Current calendar month</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Average Daily Time</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {formatMinutesToHours(Math.floor(getTotalSessionMinutes(data.sessions) / Math.max(1, stats.activeDays)))}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Across {stats.activeDays} active days</div>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Subject Distribution</div>
          <div className="mt-1.5 space-y-1 text-xs font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-600 font-sans">Physics</span>
              <span className="font-semibold text-slate-900">{formatMinutesToHours(getTotalSessionMinutes(data.sessions.filter(s => s.subject === 'Physics')))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-sans">Chemistry</span>
              <span className="font-semibold text-slate-900">{formatMinutesToHours(getTotalSessionMinutes(data.sessions.filter(s => s.subject === 'Chemistry')))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-sans">Maths</span>
              <span className="font-semibold text-slate-900">{formatMinutesToHours(getTotalSessionMinutes(data.sessions.filter(s => s.subject === 'Mathematics')))}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Persistent Study Timer */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
          <div className="space-y-3 min-w-0">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Live Study Timer</h2>
              <p className="text-xs text-slate-500">
                Continues accurately across page navigation and browser refreshes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Subject</label>
                <select
                  value={data.timer.subject}
                  aria-label="Timer subject"
                  onChange={(e) =>
                    updateTimerConfig({ subject: e.target.value as Subject, chapterId: null })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Chapter</label>
                <select
                  value={data.timer.chapterId || ''}
                  aria-label="Timer chapter"
                  onChange={(e) => updateTimerConfig({ chapterId: e.target.value || null })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">General / Mixed</option>
                  {timerChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      Class {c.classLevel} · {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Study Type</label>
                <select
                  value={data.timer.studyType}
                  aria-label="Timer study type"
                  onChange={(e) => updateTimerConfig({ studyType: e.target.value as StudyType })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Theory">Theory</option>
                  <option value="Practice">Practice</option>
                  <option value="PYQs">PYQs</option>
                  <option value="Revision">Revision</option>
                  <option value="Mock Test">Mock Test</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Topic</label>
                <input
                  type="text"
                  value={data.timer.topic}
                  aria-label="Timer topic"
                  onChange={(e) => updateTimerConfig({ topic: e.target.value })}
                  placeholder="Optional focus topic..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-1 items-center gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-200 lg:pl-6 min-w-0">
            <div className="w-[10ch] text-center text-4xl sm:text-5xl font-mono tabular-nums font-bold tracking-tight text-slate-900">
              {formatTimerHMS(elapsedTimerSeconds)}
            </div>

            <div className="grid w-full min-w-0 grid-cols-3 gap-2">
              {data.timer.status === 'idle' && (
                <button
                  type="button"
                  onClick={() =>
                    startTimer({
                      subject: data.timer.subject,
                      chapterId: data.timer.chapterId,
                      topic: data.timer.topic,
                      studyType: data.timer.studyType,
                    })
                  }
                  className="timer-start col-span-3 inline-flex h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-white transition-colors whitespace-nowrap sm:h-10 sm:flex-row sm:gap-1"
                >
                  <Play className="w-4 h-4" />
                  <span>Start Timer</span>
                </button>
              )}

              {data.timer.status === 'running' && (
                <button
                  type="button"
                  onClick={pauseTimer}
                  className="timer-pause inline-flex h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-slate-800 transition-colors whitespace-nowrap sm:h-10 sm:flex-row sm:gap-1"
                >
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </button>
              )}

              {data.timer.status === 'paused' && (
                <button
                  type="button"
                  onClick={resumeTimer}
                  className="timer-start inline-flex h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-white transition-colors whitespace-nowrap sm:h-10 sm:flex-row sm:gap-1"
                >
                  <Play className="w-4 h-4" />
                  <span>Resume</span>
                </button>
              )}

              {data.timer.status !== 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setStopRating(4);
                      setStopNotes('');
                      setStopModalOpen(true);
                    }}
                    className="timer-save inline-flex h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-white transition-colors whitespace-nowrap sm:h-10 sm:flex-row sm:gap-1"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop &amp; Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => requestConfirm({ title: 'Reset Stopwatch', message: 'Discard the elapsed active stopwatch time? This cannot be undone.', confirmLabel: 'Reset Stopwatch', danger: true, onConfirm: discardTimer })}
                    className="timer-reset inline-flex h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-slate-600 transition-colors whitespace-nowrap sm:h-10 sm:flex-row sm:gap-1"
                    title="Discard active timer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Discard</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <PomodoroTimer />

      {/* Study Session Log Toolbar + Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
              {(['All', 'Physics', 'Chemistry', 'Mathematics'] as const).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSubjectFilter(subj)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    subjectFilter === subj
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as StudyType | 'All')}
              aria-label="Filter study sessions by type"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg"
            >
              <option value="All">All Study Types</option>
              <option value="Theory">Theory</option>
              <option value="Practice">Practice</option>
              <option value="PYQs">PYQs</option>
              <option value="Revision">Revision</option>
              <option value="Mock Test">Mock Test</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Manual Entry</span>
          </button>
        </div>

        {filteredSessions.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No study sessions recorded yet"
            description="Use the live study timer above or log a manual session to track your daily hours and subject distribution."
            actionLabel="Log Study Session"
            onAction={openAddModal}
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Subject / Chapter</th>
                    <th className="py-3 px-4">Topic</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4 text-right">Duration</th>
                    <th className="py-3 px-4 text-right">Rating</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatReadableDate(s.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.subject}</div>
                        <div className="text-xs text-slate-500">{s.chapterName}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{s.topic}</div>
                        {s.notes && <div className="text-xs text-slate-500 truncate max-w-xs">{s.notes}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{s.studyType}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {s.startTime}–{s.endTime}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-900 text-right whitespace-nowrap">
                        {formatMinutesToHours(getSessionMinutes(s))}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                        {s.productivityRating}/5
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                          aria-label="Edit session"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(s)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          aria-label="Delete session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Stop & Save Timer Modal */}
      <Modal
        open={stopModalOpen}
        onClose={() => setStopModalOpen(false)}
        title="Finish & Save Study Session"
        subtitle={`Elapsed time: ${formatTimerHMS(elapsedTimerSeconds)}`}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Productivity Rating (1–5)
            </label>
            <div className="flex items-center gap-2">
              {([1, 2, 3, 4, 5] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setStopRating(r)}
                  className={`px-4 py-2 text-sm font-mono font-medium rounded-lg border ${
                    stopRating === r
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Session Notes</label>
            <textarea
              rows={3}
              value={stopNotes}
              onChange={(e) => setStopNotes(e.target.value)}
              placeholder="What did you cover or solve during this block?"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStopModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
            >
              Keep Studying
            </button>
            <button
              type="button"
              onClick={() => {
                stopAndSaveTimer(stopRating, stopNotes);
                setStopModalOpen(false);
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
            >
              Save Session
            </button>
          </div>
        </div>
      </Modal>

      {/* Manual Add / Edit Session Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingSession ? 'Edit Study Session' : 'Add Manual Study Session'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveSessionForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                aria-label="Session date"
                required
                value={fDate}
                onChange={(e) => setFDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select
                aria-label="Session subject"
                value={fSubject}
                onChange={(e) => {
                  setFSubject(e.target.value as Subject);
                  setFChapterId('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chapter</label>
              <select
                aria-label="Session chapter"
                value={fChapterId}
                onChange={(e) => setFChapterId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">General / Mixed</option>
                {formChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Class {c.classLevel} · {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Study Type</label>
              <select
                aria-label="Session study type"
                value={fType}
                onChange={(e) => setFType(e.target.value as StudyType)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Theory">Theory</option>
                <option value="Practice">Practice</option>
                <option value="PYQs">PYQs</option>
                <option value="Revision">Revision</option>
                <option value="Mock Test">Mock Test</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Topic</label>
            <input
              type="text"
              aria-label="Session topic"
              value={fTopic}
              onChange={(e) => setFTopic(e.target.value)}
              placeholder="Topic covered..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                aria-label="Session start time"
                required
                value={fStart}
                onChange={(e) => setFStart(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                aria-label="Session end time"
                required
                value={fEnd}
                onChange={(e) => setFEnd(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Calculated</label>
              <div className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg">
                {computedDuration} min
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Productivity (1–5)</label>
            <div className="flex gap-2">
              {([1, 2, 3, 4, 5] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-label={`Productivity rating ${r} out of 5`}
                  aria-pressed={fRating === r}
                  onClick={() => setFRating(r)}
                  className={`px-3.5 py-1.5 text-sm font-mono rounded-lg border ${
                    fRating === r
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              aria-label="Session notes"
              value={fNotes}
              onChange={(e) => setFNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              {editingSession ? 'Update Session' : 'Save Session'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
