import React, { useRef, useState } from 'react';
import { Download, Upload, RotateCcw, Save, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { validateImportedData } from '../utils/calculations';
import { getTodayStr } from '../utils/dateUtils';

export const SettingsPage: React.FC = () => {
  const { data, updateSettings, importAppData, resetAppData, requestConfirm, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [studentName, setStudentName] = useState(data.settings.studentName);
  const [targetExamYear, setTargetExamYear] = useState(data.settings.targetExamYear);
  const [dailyTarget, setDailyTarget] = useState(data.settings.dailyStudyTargetHours);
  const [weeklyTarget, setWeeklyTarget] = useState(data.settings.weeklyStudyTargetHours);
  const [preferredSchedule, setPreferredSchedule] = useState(data.settings.preferredSchedule);
  const [syllabusVersion, setSyllabusVersion] = useState(data.settings.syllabusVersion);
  const [intervals, setIntervals] = useState<[number, number, number, number, number]>(
    data.settings.revisionIntervals
  );
  const [importError, setImportError] = useState('');
  const themes = [
    { id: 'light', title: 'Light Mode', bg: '#ffffff', surface: '#f1f5f9', accent: '#2563eb' },
    { id: 'dark', title: 'Dark Mode', bg: '#111827', surface: '#1f2937', accent: '#60a5fa' },
    { id: 'blue-dark', title: 'Blue Dark Mode', bg: '#0b1730', surface: '#12264a', accent: '#38bdf8' },
    { id: 'blue-light', title: 'Blue Light Mode', bg: '#eaf4ff', surface: '#d6eaff', accent: '#1d4ed8' },
  ] as const;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      studentName: studentName.trim() || 'JEE Aspirant',
      targetExamYear: targetExamYear.trim() || '2027',
      dailyStudyTargetHours: Math.max(0.5, dailyTarget),
      weeklyStudyTargetHours: Math.max(1, weeklyTarget),
      preferredSchedule: preferredSchedule.trim(),
      syllabusVersion: syllabusVersion.trim() || 'JEE MAIN 2027',
      revisionIntervals: intervals,
    });
  };

  const handleExportJson = () => {
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jee-command-center-backup-${getTodayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Complete JSON backup downloaded');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validation = validateImportedData(parsed);
        if (!validation.valid || !validation.data) {
          setImportError(validation.error || 'Invalid backup file.');
          return;
        }
        const imported = validation.data;
        requestConfirm({
          title: 'Restore Backup Data',
          message: `This will replace your current local data with the backup containing ${imported.chapters.length} chapters, ${imported.sessions.length} study sessions, ${imported.tasks.length} tasks, and ${imported.mockTests.length} mock tests. Continue?`,
          confirmLabel: 'Restore Backup',
          danger: true,
          onConfirm: () => {
            importAppData(imported);
            setStudentName(imported.settings.studentName);
            setTargetExamYear(imported.settings.targetExamYear);
            setDailyTarget(imported.settings.dailyStudyTargetHours);
            setWeeklyTarget(imported.settings.weeklyStudyTargetHours);
            setPreferredSchedule(imported.settings.preferredSchedule);
            setSyllabusVersion(imported.settings.syllabusVersion);
            setIntervals(imported.settings.revisionIntervals);
          },
        });
      } catch {
        setImportError('Could not parse JSON file. Ensure you selected a valid JEE Command Center backup.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleReset = () => {
    requestConfirm({
      title: 'Reset Application Data',
      message:
        'This will permanently erase your study records, chapter progress, tasks, backlog, mock tests, habits, notes, settings, active timed exam, question-use history, and timed-test history from this browser. The question-bank files will remain available. Consider exporting a JSON backup first.',
      confirmLabel: 'Reset Everything',
      danger: true,
      onConfirm: () => {
        resetAppData();
        setStudentName('JEE Aspirant');
        setTargetExamYear('2027');
        setDailyTarget(8);
        setWeeklyTarget(56);
        setPreferredSchedule('06:00 – 22:30 (Morning Concept + Evening Problem Solving)');
        setSyllabusVersion('JEE MAIN 2027');
        setIntervals([1, 3, 7, 15, 30]);
      },
    });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div><h2 className="text-base font-semibold text-slate-900">Theme Settings</h2><p className="text-xs text-slate-500 mt-0.5">Choose a color theme. It applies immediately and is saved in your browser.</p></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {themes.map((theme) => <button key={theme.id} type="button" onClick={() => updateSettings({ theme: theme.id })} aria-pressed={(data.settings.theme || 'light') === theme.id} className={`text-left rounded-xl border-2 p-2 transition ${((data.settings.theme || 'light') === theme.id) ? 'border-blue-600 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-400'}`}>
            <div className="h-16 rounded-lg p-2 flex gap-1.5" style={{ background: theme.bg }}><div className="w-1/4 rounded" style={{ background: theme.surface }} /><div className="flex-1 space-y-1.5"><div className="h-2 rounded" style={{ background: theme.surface }} /><div className="h-6 rounded" style={{ background: theme.surface }} /><div className="h-1.5 w-1/2 rounded" style={{ background: theme.accent }} /></div></div>
            <span className="mt-2 flex items-center justify-between text-xs font-medium text-slate-700">{theme.title}{(data.settings.theme || 'light') === theme.id && <Check className="w-3.5 h-3.5 text-blue-600" />}</span>
          </button>)}
        </div>
      </section>
      {/* Profile & Academic Targets */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Student Profile &amp; Study Targets</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            All preferences are saved locally in your browser.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Student Name</label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Target Examination Year</label>
            <input
              type="text"
              value={targetExamYear}
              onChange={(e) => setTargetExamYear(e.target.value)}
              placeholder="e.g. 2027"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Daily Study Target (Hours)</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="20"
              value={dailyTarget}
              onChange={(e) => setDailyTarget(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Weekly Study Target (Hours)</label>
            <input
              type="number"
              step="1"
              min="1"
              max="120"
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Study Schedule</label>
            <input
              type="text"
              value={preferredSchedule}
              onChange={(e) => setPreferredSchedule(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Syllabus Version / Year</label>
            <input
              type="text"
              value={syllabusVersion}
              onChange={(e) => setSyllabusVersion(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Default Spaced Revision Intervals (Days for Cycles 1–5)
          </label>
          <div className="grid grid-cols-5 gap-3 max-w-md">
            {([0, 1, 2, 3, 4] as const).map((idx) => (
              <div key={idx}>
                <span className="block text-[11px] text-slate-500 mb-1">Rev {idx + 1}</span>
                <input
                  type="number"
                  min={1}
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
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* Local Data Backup, Restore & Reset */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Data Backup &amp; Portability</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Export your entire LocalStorage workspace as a JSON file, or restore from an existing backup.
          </p>
        </div>

        {importError && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            {importError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Import JSON Backup</span>
          </button>
        </div>

        <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-red-700">Reset Application</h3>
            <p className="text-xs text-slate-500">
              Clear all logged records and restore the default initial syllabus &amp; habits.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset All Data</span>
          </button>
        </div>
      </section>
    </div>
  );
};
