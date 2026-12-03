import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Modal';
import { ExamType, StudyType, Subject, TaskPriority, TaskStatus } from '../../types/jee';
import { calculateDurationMinutes, getTodayStr } from '../../utils/dateUtils';
import { calculateMockAccuracy } from '../../utils/calculations';

/* 1. ADD / EDIT STUDY SESSION MODAL */
export const StudySessionModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { data, addSession } = useApp();
  const [date, setDate] = useState(getTodayStr());
  const [subject, setSubject] = useState<Subject>('Physics');
  const [chapterId, setChapterId] = useState<string>('');
  const [topic, setTopic] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [studyType, setStudyType] = useState<StudyType>('Practice');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [notes, setNotes] = useState('');

  const subjectChapters = data.chapters.filter((c) => c.subject === subject);
  const computedDuration = calculateDurationMinutes(startTime, endTime);

  useEffect(() => {
    if (open) {
      setDate(getTodayStr());
      setTopic('');
      setNotes('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ch = data.chapters.find((c) => c.id === chapterId);
    addSession({
      date,
      subject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General / Mixed',
      topic: topic.trim() || (ch ? ch.name : `${subject} Study`),
      startTime,
      endTime,
      durationMinutes: Math.max(1, computedDuration),
      studyType,
      productivityRating: rating,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Log Study Session" subtitle="Record a completed study block with automatic duration math." maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              aria-label="Date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <select
              aria-label="Subject"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value as Subject);
                setChapterId('');
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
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
              aria-label="Chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            >
              <option value="">General / Mixed</option>
              {subjectChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Class {c.classLevel} · {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Study Type</label>
            <select
              aria-label="Study Type"
              value={studyType}
              onChange={(e) => setStudyType(e.target.value as StudyType)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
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
          <label className="block text-xs font-medium text-slate-700 mb-1">Topic / Focus Area</label>
          <input
            type="text"
            aria-label="Topic / Focus Area"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Rolling motion problems & PYQs"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
            <input
              type="time"
              aria-label="Start Time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
            <input
              type="time"
              aria-label="End Time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Duration</label>
            <div className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
              {computedDuration} min
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Productivity Rating (1–5)</label>
          <div className="flex items-center gap-2">
            {([1, 2, 3, 4, 5] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-label={`Productivity rating ${r} out of 5`}
                aria-pressed={rating === r}
                onClick={() => setRating(r)}
                className={`px-3.5 py-1.5 text-sm font-mono font-medium rounded-lg border transition-colors ${
                  rating === r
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
          <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
          <textarea
            rows={2}
            aria-label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Key takeaways or mistakes to review..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Save Session
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* 2. QUICK ADD TASK MODAL */
export const QuickTaskModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { data, addTask } = useApp();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject | 'General'>('Physics');
  const [chapterId, setChapterId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('High');
  const [dueDate, setDueDate] = useState(getTodayStr());
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [status, setStatus] = useState<TaskStatus>('Pending');

  const chapters = subject === 'General' ? [] : data.chapters.filter((c) => c.subject === subject);

  useEffect(() => {
    if (open) {
      setTitle('');
      setDueDate(getTodayStr());
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ch = data.chapters.find((c) => c.id === chapterId);
    addTask({
      title: title.trim(),
      subject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General',
      priority,
      dueDate,
      estimatedMinutes: Math.max(5, estimatedMinutes),
      status,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Daily Task" subtitle="Plan a concrete study action item." maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
          <input
            type="text"
            aria-label="Task Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Solve 40 JEE Main PYQs on Electrostatics"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <select
              aria-label="Subject"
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
              aria-label="Chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              disabled={subject === 'General'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
            >
              <option value="">General / No specific chapter</option>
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
              aria-label="Priority"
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
              aria-label="Due Date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Est. Duration (min)</label>
            <input
              type="number"
              aria-label="Estimated Duration (minutes)"
              min={5}
              step={5}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Initial Status</label>
          <select
            aria-label="Initial Status"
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
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Add Task
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* 3. SCHEDULE REVISION MODAL */
export const ScheduleRevisionModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { data, scheduleChapterRevision } = useApp();
  const [subject, setSubject] = useState<Subject>('Physics');
  const [chapterId, setChapterId] = useState('');
  const [nextDate, setNextDate] = useState(getTodayStr());

  const subjectChapters = data.chapters.filter((c) => c.subject === subject);

  useEffect(() => {
    if (open) {
      setChapterId(subjectChapters[0]?.id || '');
      setNextDate(getTodayStr());
    }
  }, [open, subject]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterId) return;
    scheduleChapterRevision(chapterId, nextDate);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Schedule Chapter Revision" subtitle="Set or reschedule the next spaced-repetition date." maxWidth="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
          <select
            aria-label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value as Subject)}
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
            aria-label="Chapter"
            required
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            {subjectChapters.map((c) => (
              <option key={c.id} value={c.id}>
                Class {c.classLevel} · {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Revision Date</label>
          <input
            type="date"
            aria-label="Revision Date"
            required
            value={nextDate}
            onChange={(e) => setNextDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Schedule Revision
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* 5. QUICK MOCK TEST MODAL */
export const QuickMockTestModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { addMockTest } = useApp();
  const [testName, setTestName] = useState('');
  const [testDate, setTestDate] = useState(getTodayStr());
  const [examType, setExamType] = useState<ExamType>('JEE Main');
  const [physicsMarks, setPhysicsMarks] = useState(0);
  const [chemistryMarks, setChemistryMarks] = useState(0);
  const [mathematicsMarks, setMathematicsMarks] = useState(0);
  const [maxMarks, setMaxMarks] = useState(300);
  const [correctQuestions, setCorrectQuestions] = useState(0);
  const [incorrectQuestions, setIncorrectQuestions] = useState(0);
  const [unattemptedQuestions, setUnattemptedQuestions] = useState(0);
  const [percentile, setPercentile] = useState('');
  const [rank, setRank] = useState('');
  const [notes, setNotes] = useState('');

  const totalMarks = physicsMarks + chemistryMarks + mathematicsMarks;
  const accuracyPercent = calculateMockAccuracy(correctQuestions, incorrectQuestions);

  useEffect(() => {
    if (open) {
      setTestName('');
      setTestDate(getTodayStr());
      setPhysicsMarks(0);
      setChemistryMarks(0);
      setMathematicsMarks(0);
      setCorrectQuestions(0);
      setIncorrectQuestions(0);
      setUnattemptedQuestions(0);
      setPercentile('');
      setRank('');
      setNotes('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim()) return;
    addMockTest({
      testName: testName.trim(),
      testDate,
      examType,
      physicsMarks,
      chemistryMarks,
      mathematicsMarks,
      totalMarks,
      maxMarks: Math.max(1, maxMarks),
      correctQuestions,
      incorrectQuestions,
      unattemptedQuestions,
      accuracyPercent,
      percentile: percentile ? Number(percentile) : null,
      rank: rank ? Number(rank) : null,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Record Mock Test" subtitle="Total marks and accuracy are calculated automatically." maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Test Name</label>
            <input
              type="text"
              aria-label="Test Name"
              required
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              placeholder="e.g. AITS Full Test 04"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Exam Type</label>
            <select
              aria-label="Exam Type"
              value={examType}
              onChange={(e) => setExamType(e.target.value as ExamType)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="JEE Main">JEE Main</option>
              <option value="JEE Advanced">JEE Advanced</option>
              <option value="Chapter Test">Chapter Test</option>
              <option value="Full Syllabus Test">Full Syllabus Test</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Test Date</label>
            <input
              type="date"
              aria-label="Test Date"
              required
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Physics</label>
            <input
              type="number"
              aria-label="Physics marks"
              value={physicsMarks}
              onChange={(e) => setPhysicsMarks(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Chemistry</label>
            <input
              type="number"
              aria-label="Chemistry marks"
              value={chemistryMarks}
              onChange={(e) => setChemistryMarks(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Maths</label>
            <input
              type="number"
              aria-label="Mathematics marks"
              value={mathematicsMarks}
              onChange={(e) => setMathematicsMarks(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max Marks</label>
            <input
              type="number"
              aria-label="Maximum marks"
              min={1}
              value={maxMarks}
              onChange={(e) => setMaxMarks(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Correct</label>
            <input
              type="number"
              aria-label="Correct answers"
              min={0}
              value={correctQuestions}
              onChange={(e) => setCorrectQuestions(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Incorrect</label>
            <input
              type="number"
              aria-label="Incorrect answers"
              min={0}
              value={incorrectQuestions}
              onChange={(e) => setIncorrectQuestions(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Unattempted</label>
            <input
              type="number"
              aria-label="Unattempted questions"
              min={0}
              value={unattemptedQuestions}
              onChange={(e) => setUnattemptedQuestions(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-md"
            />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-600 mb-1">Auto Total</div>
            <div className="text-base font-mono tabular-nums font-bold text-slate-900 py-1">
              {totalMarks}/{maxMarks}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-600 mb-1">Auto Accuracy</div>
            <div className="text-base font-mono tabular-nums font-bold text-blue-600 py-1">
              {accuracyPercent}%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Percentile (optional)</label>
            <input
              type="number"
              aria-label="Percentile"
              step="0.01"
              min={0}
              max={100}
              value={percentile}
              onChange={(e) => setPercentile(e.target.value)}
              placeholder="e.g. 99.15"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rank (optional)</label>
            <input
              type="number"
              aria-label="Rank"
              min={1}
              value={rank}
              onChange={(e) => setRank(e.target.value)}
              placeholder="e.g. 1420"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Analysis Notes</label>
          <textarea
            rows={2}
            aria-label="Analysis Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Silly mistakes, time management, weak chapters..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Save Mock Test
          </button>
        </div>
      </form>
    </Modal>
  );
};
