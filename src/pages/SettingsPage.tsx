import React, { useEffect, useRef, useState } from 'react';
import { Download, Upload, RotateCcw, Save, Check, Trash2, Smartphone, Puzzle, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { validateImportedData } from '../utils/calculations';
import { getTodayStr } from '../utils/dateUtils';
import { isParentConnectConfigured, normalizeIndianMobile } from '../utils/parentConnect';
import { canPromptPwaInstall, isPwaInstalled, promptPwaInstall, subscribeToPwaInstall } from '../utils/pwaInstall';
import { DailyParentReportSection } from '../components/DailyParentReportSection';

export const SettingsPage: React.FC = () => {
  const { data, storageRecoveryRequired, updateSettings, importAppData, resetAppData, requestConfirm, showToast } = useApp();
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
  const [parentStudentName, setParentStudentName] = useState(data.settings.parentConnect?.studentName || '');
  const [studentMobile, setStudentMobile] = useState(data.settings.parentConnect?.studentMobile || '');
  const [parentName, setParentName] = useState(data.settings.parentConnect?.parentName || '');
  const [parentWhatsAppMobile, setParentWhatsAppMobile] = useState(data.settings.parentConnect?.parentWhatsAppMobile || '');
  const [pwaInstalled, setPwaInstalled] = useState(isPwaInstalled);
  const [installPromptAvailable, setInstallPromptAvailable] = useState(canPromptPwaInstall);
  const parentConnectConfigured = isParentConnectConfigured(data.settings.parentConnect);

  useEffect(() => subscribeToPwaInstall(() => {
    setPwaInstalled(isPwaInstalled());
    setInstallPromptAvailable(canPromptPwaInstall());
  }), []);

  useEffect(() => {
    const details = data.settings.parentConnect;
    setParentStudentName(details?.studentName || '');
    setStudentMobile(details?.studentMobile || '');
    setParentName(details?.parentName || '');
    setParentWhatsAppMobile(details?.parentWhatsAppMobile || '');
  }, [data.settings.parentConnect]);

  const handleSaveParentConnect = (event: React.FormEvent) => {
    event.preventDefault();
    if (!parentStudentName.trim() || !parentName.trim()) {
      showToast('Enter both the student and parent names.', 'error');
      return;
    }
    const normalizedStudentMobile = normalizeIndianMobile(studentMobile);
    const normalizedParentMobile = normalizeIndianMobile(parentWhatsAppMobile);
    if (!normalizedStudentMobile || !normalizedParentMobile) {
      showToast('Enter valid Indian mobile numbers (10 digits, beginning with 6–9).', 'error');
      return;
    }

    updateSettings({
      parentConnect: {
        studentName: parentStudentName.trim(),
        studentMobile: normalizedStudentMobile,
        parentName: parentName.trim(),
        parentWhatsAppMobile: normalizedParentMobile,
      },
    });
  };

  const handleDeleteParentConnect = () => {
    requestConfirm({
      title: 'Delete Parent Connect details',
      message: 'Remove the saved student and parent contact details from this browser?',
      confirmLabel: 'Delete Details',
      danger: true,
      onConfirm: () => {
        updateSettings({ parentConnect: null });
        setParentStudentName('');
        setStudentMobile('');
        setParentName('');
        setParentWhatsAppMobile('');
      },
    });
  };

  const handleInstallPwa = async () => {
    try {
      const result = await promptPwaInstall();
      if (result === 'accepted') showToast('JEE Study Tracker is being installed.');
      else if (result === 'dismissed') showToast('Installation was cancelled. You can install it later.', 'info');
    } catch (error) {
      console.error('PWA installation prompt failed:', error);
      showToast('The browser could not start installation. Use its menu to install the app.', 'warning');
    }
  };

  const themes = [
    { id: 'light', title: 'Light Mode' },
    { id: 'dark', title: 'Dark Mode' },
    { id: 'blue-dark', title: 'Blue Dark Mode' },
    { id: 'blue-light', title: 'Blue Light Mode' },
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
        'This will permanently erase your study records, chapter progress, tasks, backlog, mock tests, habits, notes, settings, active study timer, active timed exam, question-use history, timed-test history, and registered parent-report details. It will also clear the active timer in the browser extension when available. The question-bank files will remain available. Consider exporting a JSON backup first.',
      confirmLabel: 'Reset Everything',
      danger: true,
      onConfirm: () => {
        try {
          localStorage.removeItem('jee_daily_parent_report_v2');
          localStorage.removeItem('jee_parent_report_key_v1');
          localStorage.removeItem('jee_parent_report_sync_v1');
          window.dispatchEvent(new Event('parent-report-settings-reset'));
        } catch (error) {
          console.error('Could not clear local parent report settings during reset:', error);
          showToast('Study data was reset, but local parent report settings could not be cleared.', 'error');
        }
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
      {storageRecoveryRequired && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Saved app data needs recovery</p>
          <p className="mt-1">The saved data could not be read, so it has been kept unchanged. Import a valid backup below or reset app data to start saving again.</p>
        </div>
      )}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Install &amp; use on your devices</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Install the tracker as an app or use the optional browser extension. Your study records remain available in this browser without either.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Smartphone className="h-4 w-4 text-blue-600" />
              Progressive Web App
            </div>
            <p className="text-xs leading-5 text-slate-600">
              Install on supported desktop and mobile browsers. The app shell works offline after it has loaded once; private study records are never cached by the service worker.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {pwaInstalled ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700" role="status">Already installed</span>
              ) : installPromptAvailable ? (
                <button type="button" onClick={handleInstallPwa} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                  <Download className="h-4 w-4" /> Install app
                </button>
              ) : (
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">Use browser menu to install</span>
              )}
            </div>
            {!pwaInstalled && !installPromptAvailable && (
              <p className="text-xs leading-5 text-slate-500">
                Chrome, Brave, or Edge: open the browser menu and choose <strong>Install app</strong> or <strong>Install JEE Study Tracker</strong>. On iPhone/iPad Safari, choose <strong>Share → Add to Home Screen</strong>. Installation is available over HTTPS.
              </p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Puzzle className="h-4 w-4 text-blue-600" />
              Browser extension
            </div>
            <p className="text-xs leading-5 text-slate-600">
              The optional Manifest V3 extension opens alongside your current tab as a study sidebar. It records stopwatch sessions locally and can synchronize those sessions with the tracker when its website is already open.
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-xs leading-5 text-slate-600">
              <li>Download or clone the project and open <code>chrome://extensions</code> (or <code>brave://extensions</code> / <code>edge://extensions</code>).</li>
              <li>Enable <strong>Developer mode</strong>, choose <strong>Load unpacked</strong>, and select the <code>extension</code> folder.</li>
              <li>For public distribution, install from the Chrome Web Store after its listing is approved.</li>
            </ol>
            <a href="https://jeestudytracker.vercel.app/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800">
              Open deployed tracker <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div><h2 className="text-base font-semibold text-slate-900">Theme Settings</h2><p className="text-xs text-slate-500 mt-0.5">Choose a color theme. It applies immediately and is saved in your browser.</p></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {themes.map((theme) => <button key={theme.id} type="button" onClick={() => updateSettings({ theme: theme.id })} aria-pressed={(data.settings.theme || 'light') === theme.id} className={`theme-choice text-left rounded-xl border-2 p-2 transition ${((data.settings.theme || 'light') === theme.id) ? 'border-blue-600 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-400'}`}>
            <div data-theme={theme.id} className="theme-preview h-16 rounded-lg p-2 flex gap-1.5"><div className="theme-preview-surface w-1/4 rounded" /><div className="flex-1 space-y-1.5"><div className="theme-preview-surface h-2 rounded" /><div className="theme-preview-surface h-6 rounded" /><div className="theme-preview-accent h-1.5 w-1/2 rounded" /></div></div>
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
            <label htmlFor="student-name" className="block text-xs font-medium text-slate-700 mb-1">Student Name</label>
            <input
              id="student-name"
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="target-exam-year" className="block text-xs font-medium text-slate-700 mb-1">Target Examination Year</label>
            <input
              id="target-exam-year"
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
            <label htmlFor="daily-study-target" className="block text-xs font-medium text-slate-700 mb-1">Daily Study Target (Hours)</label>
            <input
              id="daily-study-target"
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
            <label htmlFor="weekly-study-target" className="block text-xs font-medium text-slate-700 mb-1">Weekly Study Target (Hours)</label>
            <input
              id="weekly-study-target"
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
            <label htmlFor="preferred-study-schedule" className="block text-xs font-medium text-slate-700 mb-1">Preferred Study Schedule</label>
            <input
              id="preferred-study-schedule"
              type="text"
              value={preferredSchedule}
              onChange={(e) => setPreferredSchedule(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="syllabus-version" className="block text-xs font-medium text-slate-700 mb-1">Syllabus Version / Year</label>
            <input
              id="syllabus-version"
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
                <label htmlFor={`revision-interval-${idx + 1}`} className="block text-[11px] text-slate-500 mb-1">Rev {idx + 1}</label>
                <input
                  id={`revision-interval-${idx + 1}`}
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

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Parent Connect</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Save contact details locally and review daily study reports before opening WhatsApp.
            </p>
          </div>
          <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-medium ${parentConnectConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
            {parentConnectConfigured ? 'Configured' : 'Not configured'}
          </span>
        </div>

        <form onSubmit={handleSaveParentConnect} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-slate-700">
              Student&apos;s name
              <input
                type="text"
                required
                autoComplete="name"
                value={parentStudentName}
                onChange={(event) => setParentStudentName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Student&apos;s mobile number
              <input
                type="tel"
                required
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 9876543210"
                value={studentMobile}
                onChange={(event) => setStudentMobile(event.target.value)}
                aria-describedby="parent-connect-phone-help"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Parent&apos;s name
              <input
                type="text"
                required
                autoComplete="name"
                value={parentName}
                onChange={(event) => setParentName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Parent&apos;s WhatsApp mobile number
              <input
                type="tel"
                required
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 9876543210"
                value={parentWhatsAppMobile}
                onChange={(event) => setParentWhatsAppMobile(event.target.value)}
                aria-describedby="parent-connect-phone-help"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <p id="parent-connect-phone-help" className="text-xs text-slate-500">
            Use a valid Indian mobile number (10 digits beginning with 6–9; +91 is optional). Details are stored only in this browser.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700">
              <Save className="h-4 w-4" />
              {parentConnectConfigured ? 'Save Changes' : 'Save Parent Connect'}
            </button>
            {parentConnectConfigured && (
              <button type="button" onClick={handleDeleteParentConnect} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
                Delete Details
              </button>
            )}
          </div>
        </form>
      </section>

      <DailyParentReportSection />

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
