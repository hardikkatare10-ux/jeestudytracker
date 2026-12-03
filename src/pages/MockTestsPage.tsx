import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Plus, Pencil, Trash2, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ExamType, MockTest } from '../types/jee';
import { calculateMockAccuracy, getMockTestComparison } from '../utils/calculations';
import { formatReadableDate, formatShortDate, getTodayStr } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

export const MockTestsPage: React.FC = () => {
  const { data, addMockTest, updateMockTest, deleteMockTest, requestConfirm } = useApp();
  const today = getTodayStr();

  const [examFilter, setExamFilter] = useState<ExamType | 'All'>('All');

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<MockTest | null>(null);
  const [testName, setTestName] = useState('');
  const [testDate, setTestDate] = useState(today);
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

  const autoTotal = physicsMarks + chemistryMarks + mathematicsMarks;
  const autoAccuracy = calculateMockAccuracy(correctQuestions, incorrectQuestions);

  const filteredTests = useMemo(() => {
    const base =
      examFilter === 'All'
        ? data.mockTests
        : data.mockTests.filter((m) => m.examType === examFilter);
    return getMockTestComparison(base);
  }, [data.mockTests, examFilter]);

  const latestTest = filteredTests[filteredTests.length - 1] || null;
  const firstTest = filteredTests[0] || null;
  const overallImprovement =
    filteredTests.length >= 2 && firstTest && latestTest
      ? latestTest.totalMarks - firstTest.totalMarks
      : null;

  const avgSubjectScores = useMemo(() => {
    if (filteredTests.length === 0) return { P: 0, C: 0, M: 0, Acc: 0 };
    const n = filteredTests.length;
    return {
      P: Math.round(filteredTests.reduce((s, t) => s + t.physicsMarks, 0) / n),
      C: Math.round(filteredTests.reduce((s, t) => s + t.chemistryMarks, 0) / n),
      M: Math.round(filteredTests.reduce((s, t) => s + t.mathematicsMarks, 0) / n),
      Acc: Number((filteredTests.reduce((s, t) => s + t.accuracyPercent, 0) / n).toFixed(1)),
    };
  }, [filteredTests]);

  const chartData = useMemo(() => {
    return filteredTests.map((t) => ({
      name: formatShortDate(t.testDate),
      fullName: t.testName,
      total: t.totalMarks,
      Physics: t.physicsMarks,
      Chemistry: t.chemistryMarks,
      Mathematics: t.mathematicsMarks,
      accuracy: t.accuracyPercent,
    }));
  }, [filteredTests]);

  const openAddModal = () => {
    setEditingTest(null);
    setTestName('');
    setTestDate(today);
    setExamType('JEE Main');
    setPhysicsMarks(0);
    setChemistryMarks(0);
    setMathematicsMarks(0);
    setMaxMarks(300);
    setCorrectQuestions(0);
    setIncorrectQuestions(0);
    setUnattemptedQuestions(0);
    setPercentile('');
    setRank('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (t: MockTest) => {
    setEditingTest(t);
    setTestName(t.testName);
    setTestDate(t.testDate);
    setExamType(t.examType);
    setPhysicsMarks(t.physicsMarks);
    setChemistryMarks(t.chemistryMarks);
    setMathematicsMarks(t.mathematicsMarks);
    setMaxMarks(t.maxMarks);
    setCorrectQuestions(t.correctQuestions);
    setIncorrectQuestions(t.incorrectQuestions);
    setUnattemptedQuestions(t.unattemptedQuestions);
    setPercentile(t.percentile !== null ? String(t.percentile) : '');
    setRank(t.rank !== null ? String(t.rank) : '');
    setNotes(t.notes);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim()) return;
    const payload = {
      testName: testName.trim(),
      testDate,
      examType,
      physicsMarks,
      chemistryMarks,
      mathematicsMarks,
      totalMarks: autoTotal,
      maxMarks: Math.max(1, maxMarks),
      correctQuestions,
      incorrectQuestions,
      unattemptedQuestions,
      accuracyPercent: autoAccuracy,
      percentile: percentile ? Number(percentile) : null,
      rank: rank ? Number(rank) : null,
      notes: notes.trim(),
    };
    if (editingTest) {
      updateMockTest(editingTest.id, payload);
    } else {
      addMockTest(payload);
    }
    setModalOpen(false);
  };

  const handleDelete = (t: MockTest) => {
    requestConfirm({
      title: 'Delete Mock Test',
      message: `Delete "${t.testName}" (${formatReadableDate(t.testDate)}) from your test records?`,
      confirmLabel: 'Delete Test',
      danger: true,
      onConfirm: () => deleteMockTest(t.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Tests Recorded</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {filteredTests.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {latestTest ? `Latest: ${latestTest.totalMarks}/${latestTest.maxMarks}` : 'No tests yet'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Score Improvement</div>
          <div
            className={`mt-1 text-2xl font-mono tabular-nums font-bold ${
              overallImprovement === null
                ? 'text-slate-400'
                : overallImprovement >= 0
                ? 'text-emerald-600'
                : 'text-red-600'
            }`}
          >
            {overallImprovement === null
              ? '—'
              : `${overallImprovement >= 0 ? '+' : ''}${overallImprovement}`}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">First vs latest test delta</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Average Accuracy</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-600">
            {avgSubjectScores.Acc}%
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Across filtered tests</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Avg Subject Split (P / C / M)</div>
          <div className="mt-1.5 text-lg font-mono tabular-nums font-bold text-slate-900">
            {avgSubjectScores.P} / {avgSubjectScores.C} / {avgSubjectScores.M}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Mean marks per subject</div>
        </div>
      </div>

      {/* Filter & Add Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
          {(['All', 'JEE Main', 'JEE Advanced', 'Chapter Test', 'Full Syllabus Test'] as const).map(
            (et) => (
              <button
                key={et}
                type="button"
                onClick={() => setExamFilter(et)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  examFilter === et
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {et}
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/mock-exam"
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100"
          >
            Start timed question-bank test
          </Link>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Mock Test</span>
          </button>
        </div>
      </div>

      {filteredTests.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No mock tests recorded yet"
          description="Log your JEE Main, JEE Advanced, or Chapter Test marks to track score progression, accuracy, and subject balance."
          actionLabel="Record First Mock Test"
          onAction={openAddModal}
        />
      ) : (
        <>
          {/* Performance Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900">Total Score &amp; Accuracy Trend</h2>
              <p className="text-xs text-slate-500 mb-4">Chronological mock test progression</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line yAxisId="left" type="monotone" dataKey="total" name="Total Marks" stroke="var(--app-accent)" strokeWidth={2.5} dot={{ r: 3.5 }} />
                    <Line yAxisId="right" type="monotone" dataKey="accuracy" name="Accuracy %" stroke="var(--app-success)" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900">Subject-wise Marks Comparison</h2>
              <p className="text-xs text-slate-500 mb-4">Physics, Chemistry, and Mathematics per test</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--app-chart-grid)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--app-muted)' }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', borderColor: 'var(--app-chart-grid)', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Physics" fill="var(--app-accent)" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Chemistry" fill="var(--app-chart-secondary)" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Mathematics" fill="var(--app-chart-tertiary)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Test History Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-900">Test History &amp; Comparison</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Test Name</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">P / C / M</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">vs Prev</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-4 text-right">%ile / Rank</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {[...filteredTests].reverse().map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{t.testName}</div>
                        {t.notes && <div className="text-xs text-slate-500 truncate max-w-xs">{t.notes}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatReadableDate(t.testDate)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{t.examType}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-slate-700 whitespace-nowrap">
                        {t.physicsMarks} / {t.chemistryMarks} / {t.mathematicsMarks}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-right text-slate-900 whitespace-nowrap">
                        {t.totalMarks}/{t.maxMarks}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                        {t.scoreDelta === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span className={t.scoreDelta >= 0 ? 'text-emerald-600 font-semibold' : 'text-red-600 font-semibold'}>
                            {t.scoreDelta >= 0 ? '+' : ''}{t.scoreDelta}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-blue-600 font-semibold whitespace-nowrap">
                        {t.accuracyPercent}%
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-slate-600 whitespace-nowrap">
                        {t.percentile !== null ? `${t.percentile}%` : '—'}
                        {t.rank !== null ? ` · #${t.rank}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                          aria-label="Edit mock test"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          aria-label="Delete mock test"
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
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTest ? 'Edit Mock Test' : 'Add Mock Test'}
        subtitle="Total marks and accuracy percentage update automatically."
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Test Name</label>
              <input
                type="text"
                aria-label="Mock test name"
                required
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="e.g. JEE Main Full Mock 07"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Exam Type</label>
              <select
                aria-label="Exam type"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                aria-label="Mock test date"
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
              <div className="text-xs font-medium text-slate-600 mb-1">Total Marks</div>
              <div className="text-base font-mono tabular-nums font-bold text-slate-900 py-1">
                {autoTotal}/{maxMarks}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-600 mb-1">Accuracy</div>
              <div className="text-base font-mono tabular-nums font-bold text-blue-600 py-1">
                {autoAccuracy}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Percentile</label>
              <input
                type="number"
                aria-label="Percentile"
                step="0.01"
                min={0}
                max={100}
                value={percentile}
                onChange={(e) => setPercentile(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rank</label>
              <input
                type="number"
                aria-label="Rank"
                min={1}
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Analysis Notes</label>
            <textarea
              rows={2}
              aria-label="Mock test analysis notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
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
              {editingTest ? 'Update Test' : 'Save Mock Test'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
