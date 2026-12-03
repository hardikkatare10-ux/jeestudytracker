import React, { useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Save, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildDailyStudyReport } from '../utils/parentConnect';
import { getPomodoroCompletedCount } from '../utils/pomodoroStorage';
import {
  getDueReportDates,
  getKolkataDate,
  getKolkataMidnight,
  getNextScheduledAt,
  PARENT_REPORT_TIMEZONE,
} from '../utils/parentReportScheduler';
import {
  buildDailyReportSvg,
  type DailyReportImageData,
  type DailyReportSections,
} from '../utils/dailyReportImage';

export const PARENT_REPORT_SETTINGS_KEY = 'jee_daily_parent_report_v2';
const LEGACY_REPORT_KEYS = ['jee_parent_report_key_v1', 'jee_parent_report_sync_v1'];
const WEEKDAYS = [
  { index: 1, name: 'Mon' },
  { index: 2, name: 'Tue' },
  { index: 3, name: 'Wed' },
  { index: 4, name: 'Thu' },
  { index: 5, name: 'Fri' },
  { index: 6, name: 'Sat' },
  { index: 0, name: 'Sun' },
];
const REPORT_SECTIONS: Array<{ key: keyof DailyReportSections; label: string }> = [
  { key: 'studyTime', label: 'Total focused study time' },
  { key: 'subjectBreakdown', label: 'Subject-wise time and chart' },
  { key: 'tasks', label: 'Completed and pending task counts' },
  { key: 'pomodoro', label: 'Pomodoro sessions (when recorded)' },
  { key: 'dailyTarget', label: 'Daily target progress (when configured)' },
  { key: 'performance', label: 'Daily performance summary' },
];
const DEFAULT_SECTIONS: DailyReportSections = {
  studyTime: true,
  subjectBreakdown: true,
  tasks: true,
  pomodoro: true,
  dailyTarget: true,
  performance: true,
};

type ShareStatus = 'sharing' | 'shared' | 'sent' | 'whatsapp-opened' | 'downloaded' | 'cancelled';

interface LocalReportSettings {
  enabled: boolean;
  countryCode: string;
  parentPhone: string;
  parentConsent: boolean;
  scheduleTime: string;
  days: number[];
  sections: DailyReportSections;
  enabledSince: string | null;
  pendingDates: string[];
  processedDates: string[];
  lastAttemptAt: string | null;
  lastAttemptDate: string | null;
  lastAttemptStatus: ShareStatus | null;
}

const DEFAULT_SETTINGS: LocalReportSettings = {
  enabled: false,
  countryCode: '+91',
  parentPhone: '',
  parentConsent: false,
  scheduleTime: '19:00',
  days: [0, 1, 2, 3, 4, 5, 6],
  sections: DEFAULT_SECTIONS,
  enabledSince: null,
  pendingDates: [],
  processedDates: [],
  lastAttemptAt: null,
  lastAttemptDate: null,
  lastAttemptStatus: null,
};

function isReportDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function loadSettings(): LocalReportSettings {
  try {
    const raw = localStorage.getItem(PARENT_REPORT_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const saved = JSON.parse(raw) as Partial<LocalReportSettings>;
    const savedSections = saved.sections && typeof saved.sections === 'object'
      ? saved.sections
      : DEFAULT_SECTIONS;
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      enabled: saved.enabled === true,
      countryCode: typeof saved.countryCode === 'string' ? saved.countryCode : '+91',
      parentPhone: typeof saved.parentPhone === 'string' ? saved.parentPhone : '',
      parentConsent: saved.parentConsent === true,
      scheduleTime: typeof saved.scheduleTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.scheduleTime)
        ? saved.scheduleTime
        : DEFAULT_SETTINGS.scheduleTime,
      days: Array.isArray(saved.days)
        ? [...new Set(saved.days.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6))]
        : DEFAULT_SETTINGS.days,
      sections: {
        studyTime: savedSections.studyTime === true,
        subjectBreakdown: savedSections.subjectBreakdown === true,
        tasks: savedSections.tasks === true,
        pomodoro: savedSections.pomodoro === true,
        dailyTarget: savedSections.dailyTarget === true,
        performance: savedSections.performance === true,
      },
      enabledSince: typeof saved.enabledSince === 'string' ? saved.enabledSince : null,
      pendingDates: Array.isArray(saved.pendingDates) ? saved.pendingDates.filter(isReportDate) : [],
      processedDates: Array.isArray(saved.processedDates) ? saved.processedDates.filter(isReportDate) : [],
      lastAttemptAt: typeof saved.lastAttemptAt === 'string' ? saved.lastAttemptAt : null,
      lastAttemptDate: isReportDate(saved.lastAttemptDate) ? saved.lastAttemptDate : null,
      lastAttemptStatus: ['sharing', 'shared', 'sent', 'whatsapp-opened', 'downloaded', 'cancelled'].includes(String(saved.lastAttemptStatus))
        ? saved.lastAttemptStatus as ShareStatus
        : null,
    };
  } catch (error) {
    console.error('Could not load Daily Parent Report settings:', error);
    return DEFAULT_SETTINGS;
  }
}

function createPngBlob(report: DailyReportImageData, sections: DailyReportSections): Promise<Blob> {
  const svgBlob = new Blob([buildDailyReportSvg(report, sections)], { type: 'image/svg+xml' });
  const svgUrl = URL.createObjectURL(svgBlob);
  return new Promise((resolve, reject) => {
    const image = new Image();
    let settled = false;
    let timeoutId = 0;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(svgUrl);
      image.onload = null;
      image.onerror = null;
    };
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };
    timeoutId = window.setTimeout(
      () => fail('PNG preparation took too long. Retry the image generation.'),
      15_000,
    );

    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const context = canvas.getContext('2d');
      if (!context) {
        fail('Your browser could not create the PNG preview.');
        return;
      }
      if (typeof canvas.toBlob !== 'function') {
        fail('Your browser does not support PNG export.');
        return;
      }
      try {
        context.fillStyle = '#f5f8ff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (!blob) {
            fail('Your browser could not export the PNG image.');
            return;
          }
          if (settled) return;
          settled = true;
          cleanup();
          resolve(blob);
        }, 'image/png');
      } catch (cause) {
        fail(cause instanceof Error ? cause.message : 'Your browser could not export the PNG image.');
      }
    };
    image.onerror = () => fail('The daily report image could not be rendered.');
    try {
      image.src = svgUrl;
    } catch (cause) {
      fail(cause instanceof Error ? cause.message : 'The daily report image could not be rendered.');
    }
  });
}

function formatReportDate(date: string): string {
  return new Date(`${date}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: PARENT_REPORT_TIMEZONE,
  });
}

function formatAttempt(value: string | null, status: ShareStatus | null, date: string | null): string {
  if (!value) return 'No sharing attempt yet';
  const label = status === 'shared'
    ? 'Share sheet closed; check the target app'
    : status === 'sent'
      ? 'Marked as sent'
      : status === 'sharing'
        ? 'Share sheet opened'
        : status === 'whatsapp-opened'
          ? 'WhatsApp opened; send is awaiting your confirmation'
          : status === 'downloaded'
            ? 'PNG downloaded; open WhatsApp to finish sharing'
            : 'Share cancelled';
  return `${label}${date ? ` for ${formatReportDate(date)}` : ''} · ${new Date(value).toLocaleString()}`;
}

function getWhatsAppNumber(settings: LocalReportSettings): string {
  return `${settings.countryCode.replace(/\D/g, '')}${settings.parentPhone.replace(/\D/g, '')}`;
}

function buildShareText(
  report: DailyReportImageData,
  sections: DailyReportSections,
): string {
  const lines = [
    `Daily JEE study report for ${report.studentName || 'JEE Aspirant'}`,
    formatReportDate(report.date),
  ];
  if (sections.studyTime) lines.push(`Focused study: ${formatDuration(report.totalSeconds)}`);
  if (sections.subjectBreakdown) {
    lines.push(
      `Physics: ${formatDuration(report.subjectSeconds.Physics)}`,
      `Chemistry: ${formatDuration(report.subjectSeconds.Chemistry)}`,
      `Mathematics: ${formatDuration(report.subjectSeconds.Mathematics)}`,
    );
  }
  if (sections.tasks) lines.push(`Tasks completed: ${report.completedTasks}`, `Tasks pending: ${report.pendingTasks}`);
  if (sections.pomodoro && report.pomodoroCount !== null) lines.push(`Pomodoro sessions: ${report.pomodoroCount}`);
  if (sections.dailyTarget && report.goalPercent !== null) lines.push(`Daily target: ${report.goalPercent}%`);
  return lines.join('\n');
}

function formatDuration(seconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

function downloadPng(blob: Blob, date: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `daily-parent-report-${date}.png`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const DailyParentReportSection: React.FC = () => {
  const { data, showToast } = useApp();
  const [settings, setSettings] = useState<LocalReportSettings>(loadSettings);
  const [reportDate, setReportDate] = useState(getKolkataDate);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [pendingImageError, setPendingImageError] = useState('');
  const [pendingImageRetry, setPendingImageRetry] = useState(0);
  const [whatsAppFallbackUrl, setWhatsAppFallbackUrl] = useState('');
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [clock, setClock] = useState(() => new Date());
  const [error, setError] = useState('');

  const reportBase = useMemo(() => buildDailyStudyReport(data, reportDate), [data, reportDate]);
  const pomodoroCount = useMemo(() => getPomodoroCompletedCount(reportDate), [reportDate]);
  const reportData: DailyReportImageData = useMemo(() => ({
    studentName: data.settings.studentName,
    date: reportDate,
    totalSeconds: reportBase.totalSeconds,
    subjectSeconds: reportBase.subjectSeconds,
    completedTasks: reportBase.completedTasks,
    pendingTasks: reportBase.totalTasks - reportBase.completedTasks,
    pomodoroCount,
    targetHours: reportBase.goalHours,
    goalPercent: reportBase.goalAchievementPercent,
  }), [data.settings.studentName, pomodoroCount, reportBase, reportDate]);

  useEffect(() => {
    for (const key of LEGACY_REPORT_KEYS) localStorage.removeItem(key);
  }, []);

  useEffect(() => {
    const resetSettings = () => {
      setSettings(DEFAULT_SETTINGS);
      setWhatsAppFallbackUrl('');
    };
    window.addEventListener('parent-report-settings-reset', resetSettings);
    return () => window.removeEventListener('parent-report-settings-reset', resetSettings);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PARENT_REPORT_SETTINGS_KEY, JSON.stringify(settings));
    } catch (cause) {
      console.error('Could not save Daily Parent Report settings:', cause);
      setError('Report settings could not be saved in this browser.');
    }
  }, [settings]);

  useEffect(() => {
    let active = true;
    let nextUrl = '';
    setPreviewError('');
    setPreviewUrl('');
    setPreviewBlob(null);
    createPngBlob(reportData, settings.sections).then((blob) => {
      if (!active) return;
      nextUrl = URL.createObjectURL(blob);
      setPreviewBlob(blob);
      setPreviewUrl(nextUrl);
    }).catch((cause: unknown) => {
      if (active) setPreviewError(cause instanceof Error ? cause.message : 'Could not generate the report image.');
    });
    return () => {
      active = false;
      if (nextUrl) URL.revokeObjectURL(nextUrl);
    };
  }, [reportData, settings.sections]);

  useEffect(() => {
    const pendingDate = settings.pendingDates[0];
    if (!pendingDate) {
      setPendingBlob(null);
      setPendingImageError('');
      return;
    }
    let active = true;
    setPendingBlob(null);
    setPendingImageError('');
    const pendingReport = buildDailyStudyReport(data, pendingDate);
    const pendingReportData: DailyReportImageData = {
      studentName: data.settings.studentName,
      date: pendingDate,
      totalSeconds: pendingReport.totalSeconds,
      subjectSeconds: pendingReport.subjectSeconds,
      completedTasks: pendingReport.completedTasks,
      pendingTasks: pendingReport.totalTasks - pendingReport.completedTasks,
      pomodoroCount: getPomodoroCompletedCount(pendingDate),
      targetHours: pendingReport.goalHours,
      goalPercent: pendingReport.goalAchievementPercent,
    };
    createPngBlob(pendingReportData, settings.sections)
      .then((blob) => { if (active) setPendingBlob(blob); })
      .catch((cause: unknown) => {
        if (active) setPendingImageError(cause instanceof Error ? cause.message : 'The pending report image could not be generated.');
      });
    return () => { active = false; };
  }, [data, settings.pendingDates, settings.sections, data.settings.studentName, pendingImageRetry]);

  useEffect(() => {
    const refresh = () => setClock(new Date());
    const updateOnline = () => setIsOnline(navigator.onLine);
    const evaluateSchedule = () => {
      try {
        const current = loadSettings();
        if (!current.enabled) return;
        const dueDates = getDueReportDates(
          new Date(),
          current.scheduleTime,
          current.days,
          current.processedDates,
          current.enabledSince,
        );
        if (dueDates.length === 0) return;
        const next = {
          ...current,
          processedDates: [...new Set([...current.processedDates, ...dueDates])].slice(-60),
          pendingDates: [...new Set([...current.pendingDates, ...dueDates])].sort(),
        };
        localStorage.setItem(PARENT_REPORT_SETTINGS_KEY, JSON.stringify(next));
        setSettings(next);
      } catch (cause) {
        console.error('Could not queue a due parent report:', cause);
        setError('A scheduled report could not be saved in this browser.');
      }
    };
    const checkSchedule = () => {
      refresh();
      updateOnline();
      if (navigator.locks?.request) {
        void navigator.locks.request('jee-parent-report-scheduler', evaluateSchedule).catch((cause: unknown) => {
          console.error('Could not coordinate parent report scheduling across tabs:', cause);
          setError('The scheduled report could not be checked.');
        });
      } else {
        evaluateSchedule();
      }
    };
    const syncSettings = (event: StorageEvent) => {
      if (event.key === PARENT_REPORT_SETTINGS_KEY) setSettings(loadSettings());
    };

    checkSchedule();
    const intervalId = window.setInterval(checkSchedule, 20_000);
    window.addEventListener('focus', checkSchedule);
    window.addEventListener('online', checkSchedule);
    window.addEventListener('offline', updateOnline);
    document.addEventListener('visibilitychange', checkSchedule);
    window.addEventListener('storage', syncSettings);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkSchedule);
      window.removeEventListener('online', checkSchedule);
      window.removeEventListener('offline', updateOnline);
      document.removeEventListener('visibilitychange', checkSchedule);
      window.removeEventListener('storage', syncSettings);
    };
  }, [settings.enabled, settings.scheduleTime, settings.days, settings.enabledSince]);

  const parentNumber = getWhatsAppNumber(settings);
  const validPhone = /^\+[1-9]\d{7,14}$/.test(`+${parentNumber}`);
  const readyToEnable = validPhone && settings.parentConsent && settings.days.length > 0;
  const nextScheduledAt = settings.enabled
    ? getNextScheduledAt(clock, settings.scheduleTime, settings.days)
    : null;
  const waUrl = (report: DailyReportImageData) =>
    `https://wa.me/${parentNumber}?text=${encodeURIComponent(buildShareText(report, settings.sections))}`;

  const updatePhone = (patch: Partial<Pick<LocalReportSettings, 'countryCode' | 'parentPhone'>>) => {
    setSettings((current) => ({
      ...current,
      ...patch,
      enabled: false,
      enabledSince: null,
      parentConsent: false,
      pendingDates: [],
    }));
  };

  const toggleAutomatic = () => {
    if (settings.enabled) {
      setSettings((current) => ({ ...current, enabled: false, enabledSince: null }));
      showToast('Scheduled report sharing disabled.');
      return;
    }
    if (!readyToEnable) {
      setError('Enter a valid parent WhatsApp number, confirm consent, and select at least one delivery day.');
      return;
    }
    setError('');
    setSettings((current) => ({
      ...current,
      enabled: true,
      enabledSince: getKolkataMidnight(),
    }));
    showToast('Scheduled report sharing enabled on this device.');
  };

  const markAttempt = (date: string, status: ShareStatus, completed: boolean) => {
    setSettings((current) => ({
      ...current,
      lastAttemptAt: new Date().toISOString(),
      lastAttemptDate: date,
      lastAttemptStatus: status,
      pendingDates: completed ? current.pendingDates.filter((pending) => pending !== date) : current.pendingDates,
    }));
  };

  const shareReport = async (blob: Blob, date: string, report: DailyReportImageData): Promise<void> => {
    setError('');
    setWhatsAppFallbackUrl('');
    markAttempt(date, 'sharing', false);
    const file = new File([blob], `daily-parent-report-${date}.png`, { type: 'image/png' });
    const shareData = { title: 'Daily JEE study report', text: buildShareText(report, settings.sections), files: [file] };
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share(shareData);
        markAttempt(date, 'shared', true);
        showToast('Share sheet closed. Check the target app to confirm your report was sent.');
      } catch (cause) {
        if (cause instanceof Error && cause.name === 'AbortError') {
          markAttempt(date, 'cancelled', false);
          return;
        }
        setError(cause instanceof Error ? cause.message : 'The report could not be shared.');
      }
      return;
    }

    const fallbackUrl = waUrl(report);
    setWhatsAppFallbackUrl(fallbackUrl);
    downloadPng(blob, date);
    const whatsAppWindow = window.open(fallbackUrl, '_blank');
    if (whatsAppWindow) {
      whatsAppWindow.opener = null;
      markAttempt(date, 'whatsapp-opened', false);
      showToast('PNG downloaded and WhatsApp opened. Review the message and confirm sending there.');
    } else {
      markAttempt(date, 'downloaded', false);
      showToast('PNG downloaded. Use the WhatsApp link below to continue sharing.', 'info');
    }
  };

  const handlePreviewDownload = () => {
    if (!previewBlob) return;
    downloadPng(previewBlob, reportDate);
    showToast('Daily report PNG downloaded.');
  };

  const handleShareNow = () => {
    if (!previewBlob || !settings.parentConsent) return;
    void shareReport(previewBlob, reportDate, reportData);
  };

  const handleSharePending = () => {
    const date = settings.pendingDates[0];
    if (!date || !pendingBlob) return;
    const pendingReport = buildDailyStudyReport(data, date);
    const pendingData: DailyReportImageData = {
      studentName: data.settings.studentName,
      date,
      totalSeconds: pendingReport.totalSeconds,
      subjectSeconds: pendingReport.subjectSeconds,
      completedTasks: pendingReport.completedTasks,
      pendingTasks: pendingReport.totalTasks - pendingReport.completedTasks,
      pomodoroCount: getPomodoroCompletedCount(date),
      targetHours: pendingReport.goalHours,
      goalPercent: pendingReport.goalAchievementPercent,
    };
    void shareReport(pendingBlob, date, pendingData);
  };

  const handleWhatsAppPending = () => {
    const date = settings.pendingDates[0];
    if (!date || !pendingBlob || !isOnline) return;
    const pendingReport = buildDailyStudyReport(data, date);
    const pendingData: DailyReportImageData = {
      studentName: data.settings.studentName,
      date,
      totalSeconds: pendingReport.totalSeconds,
      subjectSeconds: pendingReport.subjectSeconds,
      completedTasks: pendingReport.completedTasks,
      pendingTasks: pendingReport.totalTasks - pendingReport.completedTasks,
      pomodoroCount: getPomodoroCompletedCount(date),
      targetHours: pendingReport.goalHours,
      goalPercent: pendingReport.goalAchievementPercent,
    };
    const url = waUrl(pendingData);
    setWhatsAppFallbackUrl(url);
    downloadPng(pendingBlob, date);
    const whatsAppWindow = window.open(url, '_blank');
    if (whatsAppWindow) {
      whatsAppWindow.opener = null;
      markAttempt(date, 'whatsapp-opened', false);
      showToast('PNG downloaded and WhatsApp opened. Attach the PNG, then confirm sending.');
    } else {
      markAttempt(date, 'downloaded', false);
      showToast('PNG downloaded. Use the WhatsApp link below to continue sharing.', 'info');
    }
  };

  const handleSave = () => {
    try {
      localStorage.setItem(PARENT_REPORT_SETTINGS_KEY, JSON.stringify(settings));
      showToast('Daily Parent Report settings saved on this device.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Report settings could not be saved.');
    }
  };

  const handleRemoveNumber = () => {
    if (!window.confirm('Remove the saved parent number and disable scheduled report sharing?')) return;
    setSettings({ ...DEFAULT_SETTINGS, processedDates: settings.processedDates });
    setWhatsAppFallbackUrl('');
    showToast('Parent number removed and scheduled sharing disabled.');
  };

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Daily Parent Report</h2>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            Preview a private PNG made from saved stopwatch sessions, tasks and recorded Pomodoro history.
          </p>
        </div>
        <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${settings.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
          {settings.enabled ? 'Scheduled sharing on' : 'Scheduled sharing off'}
        </span>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-900">
        Scheduled sharing runs only while this website is open on this device. Reports are saved as pending when due, including while offline; reconnecting or reopening the site makes them available to share. Your final send always requires confirmation in the browser or WhatsApp.
      </div>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
        <div className="space-y-5">
          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              Parent number and consent
            </div>
            <p className="text-xs leading-5 text-slate-500">The number and report settings stay in this browser&apos;s localStorage.</p>
            <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
              <label className="text-xs font-medium text-slate-700">
                Country code
                <input type="tel" inputMode="tel" value={settings.countryCode} onChange={(event) => updatePhone({ countryCode: event.target.value })} placeholder="+91" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-slate-700">
                Parent&apos;s WhatsApp number
                <input type="tel" inputMode="tel" autoComplete="tel-national" value={settings.parentPhone} onChange={(event) => updatePhone({ parentPhone: event.target.value })} placeholder="9876543210" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </label>
            </div>
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-700">
              <input type="checkbox" checked={settings.parentConsent} onChange={(event) => setSettings((current) => ({
                ...current,
                parentConsent: event.target.checked,
                ...(event.target.checked ? {} : { enabled: false, enabledSince: null, pendingDates: [] }),
              }))} className="mt-1" />
              <span>I confirm that the parent or guardian has agreed to receive these WhatsApp study reports.</span>
            </label>
            {!validPhone && settings.parentPhone && (
              <p className="text-xs text-red-700">Enter a valid international number using the country code and subscriber number.</p>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">Daily schedule</h3>
              <button type="button" onClick={toggleAutomatic} disabled={!settings.enabled && !readyToEnable} aria-pressed={settings.enabled} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${settings.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'} disabled:cursor-not-allowed disabled:opacity-50`}>
                {settings.enabled ? 'Disable automatic sharing' : 'Enable automatic sharing'}
              </button>
            </div>
            <label className="block text-xs font-medium text-slate-700">
              Daily sharing time ({PARENT_REPORT_TIMEZONE})
              <input type="time" value={settings.scheduleTime} onChange={(event) => setSettings((current) => ({ ...current, scheduleTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm sm:max-w-56" />
            </label>
            <fieldset>
              <legend className="mb-2 text-xs font-medium text-slate-700">Send reports on</legend>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => (
                  <label key={day.index} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${settings.days.includes(day.index) ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600'}`}>
                    <input type="checkbox" checked={settings.days.includes(day.index)} onChange={(event) => setSettings((current) => ({
                      ...current,
                      days: event.target.checked
                        ? [...current.days, day.index]
                        : current.days.filter((value) => value !== day.index),
                    }))} />
                    {day.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-xs font-medium text-slate-700">Include in the report</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {REPORT_SECTIONS.map((section) => (
                  <label key={section.key} className="flex items-start gap-2 text-xs text-slate-600">
                    <input type="checkbox" checked={settings.sections[section.key]} onChange={(event) => setSettings((current) => ({
                      ...current,
                      sections: { ...current.sections, [section.key]: event.target.checked },
                    }))} className="mt-0.5" />
                    {section.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="button" onClick={handleSave} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Save className="h-4 w-4" /> Save settings
            </button>
            <div className="space-y-1 text-xs text-slate-500">
              <p>Next scheduled sharing: {nextScheduledAt ? nextScheduledAt.toLocaleString('en-IN', { timeZone: PARENT_REPORT_TIMEZONE, timeZoneName: 'short' }) : settings.enabled ? 'Select at least one day' : 'Not scheduled'}</p>
              <p>Last sharing attempt: {formatAttempt(settings.lastAttemptAt, settings.lastAttemptStatus, settings.lastAttemptDate)}</p>
              <p>Connection: {isOnline ? 'Online' : 'Offline'}</p>
            </div>
          </div>

          {settings.pendingDates.length > 0 && (
            <div role="status" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                {settings.pendingDates.length} report{settings.pendingDates.length === 1 ? '' : 's'} pending
              </p>
              <p className="text-xs leading-5 text-amber-800">
                {pendingImageError
                  ? `PNG preparation failed: ${pendingImageError}`
                  : isOnline
                  ? pendingBlob
                    ? `Ready to share the report for ${formatReportDate(settings.pendingDates[0])}. Choose Share to open the browser share sheet or WhatsApp.`
                    : `Preparing the report image for ${formatReportDate(settings.pendingDates[0])}…`
                  : 'This report is saved on this device and will be ready to share when the internet connection returns.'}
              </p>
              {pendingImageError ? (
                <button type="button" onClick={() => setPendingImageRetry((attempt) => attempt + 1)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                  Retry PNG preparation
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleSharePending} disabled={!isOnline || !pendingBlob} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                    <Send className="h-4 w-4" /> {pendingBlob ? 'Share pending report' : 'Preparing PNG…'}
                  </button>
                  <button type="button" onClick={handleWhatsAppPending} disabled={!isOnline || !pendingBlob} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">
                    <MessageCircle className="h-4 w-4" /> Download PNG &amp; open WhatsApp
                  </button>
                </div>
              )}
              {settings.lastAttemptDate === settings.pendingDates[0] && settings.lastAttemptStatus === 'whatsapp-opened' && (
                <button type="button" onClick={() => markAttempt(settings.pendingDates[0], 'sent', true)} className="rounded-lg border border-emerald-300 bg-white px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
                  I sent this report
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {settings.parentPhone ? `WhatsApp recipient: +${parentNumber}` : 'No parent number saved'}
            </span>
            {settings.parentPhone && (
              <button type="button" onClick={handleRemoveNumber} className="inline-flex items-center gap-2 text-xs font-medium text-red-700 hover:text-red-800">
                <Trash2 className="h-3.5 w-3.5" /> Remove number
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">PNG report preview</h3>
              <input type="date" value={reportDate} max={getKolkataDate()} onChange={(event) => event.target.value && setReportDate(event.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs" aria-label="Report preview date" />
            </div>
            {previewUrl ? (
              <img src={previewUrl} alt={`Daily study report for ${reportDate}`} width={1080} height={1350} className="mx-auto max-h-[560px] w-auto max-w-full rounded-lg border border-slate-200 shadow-sm" />
            ) : (
              <div className="grid min-h-64 place-items-center rounded-lg bg-slate-50 text-center text-xs text-slate-500">
                {previewError || 'Generating image preview…'}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handlePreviewDownload} disabled={!previewBlob} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                <Download className="h-4 w-4" /> Download PNG
              </button>
              <button type="button" onClick={handleShareNow} disabled={!previewBlob || !validPhone || !settings.parentConsent} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                <MessageCircle className="h-4 w-4" /> Share Now
              </button>
            </div>
            <p className="text-xs leading-5 text-slate-500">
              Your browser will ask you to confirm sharing. If image sharing is unsupported, the PNG downloads and WhatsApp opens with the parent number and report text ready.
            </p>
            {whatsAppFallbackUrl && (
              <a href={whatsAppFallbackUrl} target="_blank" rel="noreferrer" onClick={() => {
                if (settings.lastAttemptDate) markAttempt(settings.lastAttemptDate, 'whatsapp-opened', true);
              }} className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 underline">
                <MessageCircle className="h-3.5 w-3.5" /> Continue to WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
