import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Bell, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CalendarEvent, CalendarEventType, Subject } from '../types/jee';
import {
  addDays,
  formatReadableDate,
  getMonthGridDates,
  getTodayStr,
  getWeekDates,
  parseLocalDate,
  toLocalDateStr,
} from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';

type CalendarViewMode = 'month' | 'week' | 'day';

interface UnifiedAgendaItem {
  id: string;
  date: string;
  time?: string;
  title: string;
  kind: 'Event' | 'Task' | 'Revision' | 'Mock Test';
  meta: string;
  tone: 'blue' | 'amber' | 'green' | 'red' | 'slate';
  rawEvent?: CalendarEvent;
}

export const CalendarPage: React.FC = () => {
  const { data, addEvent, updateEvent, deleteEvent, requestConfirm } = useApp();
  const today = getTodayStr();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [cursorDate, setCursorDate] = useState<string>(today);

  // Add/Edit Event Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('09:00');
  const [type, setType] = useState<CalendarEventType>('Important Date');
  const [subject, setSubject] = useState<Subject | 'General'>('General');
  const [description, setDescription] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);

  // Aggregate items from Events, Tasks, Revisions, Mock Tests
  const itemsByDate = useMemo(() => {
    const map = new Map<string, UnifiedAgendaItem[]>();
    const pushItem = (item: UnifiedAgendaItem) => {
      const list = map.get(item.date) || [];
      list.push(item);
      map.set(item.date, list);
    };

    data.events.forEach((ev) => {
      pushItem({
        id: ev.id,
        date: ev.date,
        time: ev.time,
        title: ev.title,
        kind: 'Event',
        meta: `${ev.type} · ${ev.subject}${ev.reminderEnabled ? ' · Reminder' : ''}`,
        tone: ev.type === 'Personal Deadline' ? 'red' : 'blue',
        rawEvent: ev,
      });
    });

    data.tasks.forEach((t) => {
      pushItem({
        id: `task_${t.id}`,
        date: t.dueDate,
        title: t.title,
        kind: 'Task',
        meta: `${t.subject} · ${t.priority} · ${t.status}`,
        tone: t.status === 'Completed' ? 'green' : 'slate',
      });
    });

    data.chapters.forEach((c) => {
      if (c.nextRevisionDate) {
        pushItem({
          id: `rev_${c.id}`,
          date: c.nextRevisionDate,
          title: `Revise: ${c.name}`,
          kind: 'Revision',
          meta: `${c.subject} Class ${c.classLevel}`,
          tone: c.nextRevisionDate < today ? 'red' : 'amber',
        });
      }
    });

    data.mockTests.forEach((m) => {
      pushItem({
        id: `mock_${m.id}`,
        date: m.testDate,
        title: m.testName,
        kind: 'Mock Test',
        meta: `${m.examType} · ${m.totalMarks}/${m.maxMarks}`,
        tone: 'green',
      });
    });

    return map;
  }, [data.events, data.tasks, data.chapters, data.mockTests, today]);

  const activeReminders = useMemo(
    () =>
      data.events
        .filter((e) => e.reminderEnabled && !e.completed && e.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [data.events, today]
  );

  const cursorParsed = parseLocalDate(cursorDate);
  const monthLabel = cursorParsed.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const monthGrid = useMemo(
    () => getMonthGridDates(cursorParsed.getFullYear(), cursorParsed.getMonth()),
    [cursorParsed]
  );
  const weekDates = useMemo(() => getWeekDates(cursorDate), [cursorDate]);

  const navigatePrev = () => {
    if (viewMode === 'month') {
      const d = new Date(cursorParsed.getFullYear(), cursorParsed.getMonth() - 1, 1);
      setCursorDate(toLocalDateStr(d));
    } else if (viewMode === 'week') {
      setCursorDate(addDays(cursorDate, -7));
    } else {
      const next = addDays(selectedDate, -1);
      setSelectedDate(next);
      setCursorDate(next);
    }
  };

  const navigateNext = () => {
    if (viewMode === 'month') {
      const d = new Date(cursorParsed.getFullYear(), cursorParsed.getMonth() + 1, 1);
      setCursorDate(toLocalDateStr(d));
    } else if (viewMode === 'week') {
      setCursorDate(addDays(cursorDate, 7));
    } else {
      const next = addDays(selectedDate, 1);
      setSelectedDate(next);
      setCursorDate(next);
    }
  };

  const openAddEvent = (targetDate: string = selectedDate) => {
    setEditingEvent(null);
    setTitle('');
    setDate(targetDate);
    setTime('09:00');
    setType('Important Date');
    setSubject('General');
    setDescription('');
    setReminderEnabled(true);
    setModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDate(ev.date);
    setTime(ev.time);
    setType(ev.type);
    setSubject(ev.subject);
    setDescription(ev.description);
    setReminderEnabled(ev.reminderEnabled);
    setModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      date,
      time,
      type,
      subject,
      description: description.trim(),
      reminderEnabled,
      completed: editingEvent ? editingEvent.completed : false,
    };
    if (editingEvent) {
      updateEvent(editingEvent.id, payload);
    } else {
      addEvent(payload);
    }
    setSelectedDate(date);
    setModalOpen(false);
  };

  const handleDeleteEvent = (ev: CalendarEvent) => {
    requestConfirm({
      title: 'Delete Calendar Event',
      message: `Delete "${ev.title}" on ${formatReadableDate(ev.date)}?`,
      confirmLabel: 'Delete Event',
      danger: true,
      onConfirm: () => deleteEvent(ev.id),
    });
  };

  const selectedAgenda = itemsByDate.get(selectedDate) || [];

  return (
    <div className="space-y-6">
      {/* Calendar Header Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={navigatePrev}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50"
            aria-label="Previous period"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-semibold text-slate-900 min-w-[160px] text-center">
            {viewMode === 'day' ? formatReadableDate(selectedDate) : monthLabel}
          </h2>
          <button
            type="button"
            onClick={navigateNext}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50"
            aria-label="Next period"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(today);
              setCursorDate(today);
            }}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['month', 'week', 'day'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                  viewMode === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openAddEvent(selectedDate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* Main Split: Calendar View + Daily Agenda & Reminders */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {viewMode === 'month' && (
            <div>
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 text-center">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="py-2.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                {monthGrid.map((cell) => {
                  const items = itemsByDate.get(cell.dateStr) || [];
                  const isSelected = cell.dateStr === selectedDate;
                  const isToday = cell.dateStr === today;
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`min-h-[84px] sm:min-h-[100px] p-2 text-left flex flex-col transition-colors ${
                        !cell.inCurrentMonth ? 'bg-slate-50/60 text-slate-400' : 'bg-white'
                      } ${isSelected ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/30' : 'hover:bg-slate-50'}`}
                    >
                      <span
                        className={`text-xs font-mono tabular-nums font-semibold mb-1 ${
                          isToday
                            ? 'text-blue-600 underline decoration-2 underline-offset-2'
                            : cell.inCurrentMonth
                            ? 'text-slate-800'
                            : 'text-slate-400'
                        }`}
                      >
                        {Number(cell.dateStr.slice(8, 10))}
                      </span>
                      <div className="space-y-1 w-full overflow-hidden">
                        {items.slice(0, 3).map((item) => (
                          <div
                            key={item.id}
                            className={`text-[10px] truncate px-1 py-0.5 rounded font-medium ${
                              item.tone === 'blue'
                                ? 'bg-blue-50 text-blue-700'
                                : item.tone === 'amber'
                                ? 'bg-amber-50 text-amber-700'
                                : item.tone === 'green'
                                ? 'bg-emerald-50 text-emerald-700'
                                : item.tone === 'red'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {item.title}
                          </div>
                        ))}
                        {items.length > 3 && (
                          <div className="text-[10px] text-slate-500 font-mono pl-1">
                            +{items.length - 3} more
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'week' && (
            <div className="divide-y divide-slate-100">
              {weekDates.map((d) => {
                const items = itemsByDate.get(d) || [];
                const isSelected = d === selectedDate;
                return (
                  <div
                    key={d}
                    onClick={() => setSelectedDate(d)}
                    className={`p-4 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {formatReadableDate(d)} {d === today ? '· Today' : ''}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {items.length} item{items.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400">No scheduled items</p>
                    ) : (
                      <div className="space-y-1.5">
                        {items.map((it) => (
                          <div key={it.id} className="text-xs flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-800 truncate">{it.title}</span>
                            <span className="text-slate-500 shrink-0">{it.kind}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'day' && (
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Day Schedule · {formatReadableDate(selectedDate)}
                </h3>
                <button
                  type="button"
                  onClick={() => openAddEvent(selectedDate)}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  + Add event to this day
                </button>
              </div>
              {selectedAgenda.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No tasks, revisions, mock tests, or events scheduled for {formatReadableDate(selectedDate)}.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {selectedAgenda.map((item) => (
                    <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{item.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.kind} · {item.meta}
                          {item.time ? ` · ${item.time}` : ''}
                        </div>
                      </div>
                      {item.rawEvent && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditEvent(item.rawEvent!)}
                            className="p-1.5 text-slate-400 hover:text-slate-700"
                            aria-label="Edit event"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(item.rawEvent!)}
                            className="p-1.5 text-slate-400 hover:text-red-600"
                            aria-label="Delete event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Daily Agenda & Active Reminders */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Daily Agenda · {formatReadableDate(selectedDate)}
              </h3>
              <button
                type="button"
                onClick={() => openAddEvent(selectedDate)}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                + Add
              </button>
            </div>

            {selectedAgenda.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Nothing scheduled for this date.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedAgenda.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{item.title}</div>
                      <div className="text-xs text-slate-500">
                        {item.kind} · {item.meta}
                      </div>
                    </div>
                    {item.rawEvent && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditEvent(item.rawEvent!)}
                          className="p-1 text-slate-400 hover:text-slate-700"
                          aria-label="Edit event"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(item.rawEvent!)}
                          className="p-1 text-slate-400 hover:text-red-600"
                          aria-label="Delete event"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-900">Upcoming Reminders</h3>
            </div>
            {activeReminders.length === 0 ? (
              <p className="text-xs text-slate-500">No active reminders set.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeReminders.map((ev) => (
                  <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 truncate">{ev.title}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {formatReadableDate(ev.date)} · {ev.time}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateEvent(ev.id, { completed: true })}
                      className="text-xs font-medium text-blue-600 hover:underline shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Event' : 'Add Calendar Event'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Event Title</label>
            <input
              type="text"
              aria-label="Event title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. JEE Main Registration Deadline or Full Mock"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                aria-label="Event date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Time</label>
              <input
                type="time"
                aria-label="Event time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Event Type</label>
              <select
                aria-label="Event type"
                value={type}
                onChange={(e) => setType(e.target.value as CalendarEventType)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Important Date">Important Date</option>
                <option value="Personal Deadline">Personal Deadline</option>
                <option value="Reminder">Reminder</option>
                <option value="Study Block">Study Block</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select
                aria-label="Event subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value as Subject | 'General')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="General">General</option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              aria-label="Event description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Enable in-app reminder notification</span>
          </label>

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
              {editingEvent ? 'Update Event' : 'Add Event'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
