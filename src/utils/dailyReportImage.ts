export interface DailyReportImageData {
  studentName: string;
  date: string;
  totalSeconds: number;
  subjectSeconds: Record<'Physics' | 'Chemistry' | 'Mathematics', number>;
  completedTasks: number;
  pendingTasks: number;
  pomodoroCount: number | null;
  targetHours: number | null;
  goalPercent: number | null;
}

export interface DailyReportSections {
  studyTime: boolean;
  subjectBreakdown: boolean;
  tasks: boolean;
  pomodoro: boolean;
  dailyTarget: boolean;
  performance: boolean;
}

const SUBJECTS = [
  { name: 'Physics', color: '#2563eb' },
  { name: 'Chemistry', color: '#0f766e' },
  { name: 'Mathematics', color: '#d97706' },
];

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] || character);
}

export function formatReportDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}

export function buildDailyReportSvg(
  report: DailyReportImageData,
  sections: DailyReportSections,
): string {
  const name = escapeXml(report.studentName.trim() || 'JEE Aspirant');
  const date = escapeXml(new Date(`${report.date}T12:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }));
  const parts: string[] = [];
  let y = 320;

  if (sections.studyTime) {
    parts.push(
      `<rect x="64" y="${y}" width="952" height="132" rx="26" fill="#eff6ff"/>`,
      `<text x="100" y="${y + 46}" class="label">FOCUSED STUDY TIME</text>`,
      `<text x="100" y="${y + 104}" class="value">${escapeXml(formatReportDuration(report.totalSeconds))}</text>`,
    );
    y += 150;
  }

  if (sections.subjectBreakdown) {
    parts.push(
      `<rect x="64" y="${y}" width="952" height="220" rx="26" fill="#ffffff" stroke="#dbe4f0" stroke-width="2"/>`,
      `<text x="100" y="${y + 42}" class="section">Subject-wise distribution</text>`,
    );
    const total = SUBJECTS.reduce((sum, subject) => sum + report.subjectSeconds[subject.name as keyof DailyReportImageData['subjectSeconds']], 0);
    SUBJECTS.forEach((subject, index) => {
      const subjectSeconds = report.subjectSeconds[subject.name as keyof DailyReportImageData['subjectSeconds']];
      const barY = y + 76 + index * 48;
      const ratio = total > 0 ? subjectSeconds / total : 0;
      parts.push(
        `<text x="100" y="${barY + 20}" class="body">${subject.name}</text>`,
        `<rect x="330" y="${barY}" width="430" height="18" rx="9" fill="#e2e8f0"/>`,
        `<rect x="330" y="${barY}" width="${Math.round(430 * ratio)}" height="18" rx="9" fill="${subject.color}"/>`,
        `<text x="790" y="${barY + 20}" class="body">${escapeXml(formatReportDuration(subjectSeconds))}</text>`,
      );
    });
    y += 238;
  }

  if (sections.tasks) {
    parts.push(
      `<rect x="64" y="${y}" width="460" height="112" rx="26" fill="#f0fdf4"/>`,
      `<text x="100" y="${y + 39}" class="label">TASKS COMPLETED</text>`,
      `<text x="100" y="${y + 88}" class="value-small">${report.completedTasks}</text>`,
      `<rect x="556" y="${y}" width="460" height="112" rx="26" fill="#f8fafc" stroke="#dbe4f0" stroke-width="2"/>`,
      `<text x="592" y="${y + 39}" class="label">TASKS PENDING</text>`,
      `<text x="592" y="${y + 88}" class="value-small">${report.pendingTasks}</text>`,
    );
    y += 130;
  }

  if (sections.pomodoro && report.pomodoroCount !== null) {
    parts.push(
      `<rect x="64" y="${y}" width="952" height="90" rx="26" fill="#fff7ed"/>`,
      `<text x="100" y="${y + 37}" class="label">POMODORO FOCUS SESSIONS</text>`,
      `<text x="740" y="${y + 60}" class="value-small">${report.pomodoroCount}</text>`,
    );
    y += 108;
  }

  if (sections.dailyTarget && report.goalPercent !== null && report.targetHours !== null) {
    const ratio = Math.min(100, Math.max(0, report.goalPercent));
    const circumference = 2 * Math.PI * 44;
    parts.push(
      `<rect x="64" y="${y}" width="952" height="112" rx="26" fill="#ffffff" stroke="#dbe4f0" stroke-width="2"/>`,
      `<text x="100" y="${y + 40}" class="section">Daily target progress</text>`,
      `<circle cx="886" cy="${y + 56}" r="34" fill="none" stroke="#dbeafe" stroke-width="10"/>`,
      `<circle cx="886" cy="${y + 56}" r="34" fill="none" stroke="#2563eb" stroke-width="10" stroke-linecap="round" transform="rotate(-90 886 ${y + 56})" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - ratio / 100)}"/>`,
      `<text x="100" y="${y + 79}" class="body">${report.goalPercent}% of ${escapeXml(formatReportDuration(report.targetHours * 3600))} target</text>`,
      `<text x="886" y="${y + 63}" text-anchor="middle" class="percent">${report.goalPercent}%</text>`,
    );
    y += 130;
  }

  if (sections.performance) {
    const summary = report.goalPercent === null
      ? `${formatReportDuration(report.totalSeconds)} of focused study recorded today.`
      : report.goalPercent >= 100
        ? `Daily target reached with ${formatReportDuration(report.totalSeconds)} of focused study.`
        : `${report.goalPercent}% of the daily study target completed.`;
    parts.push(
      `<rect x="64" y="${y}" width="952" height="82" rx="26" fill="#eff6ff"/>`,
      `<text x="100" y="${y + 32}" class="label">DAILY SUMMARY</text>`,
      `<text x="100" y="${y + 62}" class="body">${escapeXml(summary)}</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
    <rect width="1080" height="1350" fill="#f5f8ff"/>
    <rect x="36" y="36" width="1008" height="1278" rx="36" fill="#ffffff" stroke="#dbe4f0" stroke-width="2"/>
    <rect x="64" y="64" width="952" height="224" rx="28" fill="#1d4ed8"/>
    <circle cx="132" cy="128" r="32" fill="#ffffff"/>
    <path d="M132 106 88 128l44 22 44-22-44-22Zm-25 34v18c0 10 11 18 25 18s25-8 25-18v-18l-25 13-25-13Z" fill="#1d4ed8"/>
    <text x="190" y="122" class="title">DAILY PARENT REPORT</text>
    <text x="190" y="166" class="subtitle">${date}</text>
    <text x="100" y="226" class="student">${name}</text>
    ${parts.join('')}
    <text x="64" y="1280" class="footer">JEE Study Tracker  ·  Focused effort, one day at a time</text>
    <style>
      text { font-family: Arial, Helvetica, sans-serif; fill: #172033; }
      .title { fill: #ffffff; font-size: 30px; font-weight: 700; letter-spacing: 1px; }
      .subtitle { fill: #dbeafe; font-size: 22px; }
      .student { fill: #ffffff; font-size: 30px; font-weight: 700; }
      .label { font-size: 17px; font-weight: 700; letter-spacing: 1px; fill: #526078; }
      .section { font-size: 23px; font-weight: 700; }
      .body { font-size: 20px; font-weight: 500; }
      .value { font-size: 44px; font-weight: 700; fill: #1d4ed8; }
      .value-small { font-size: 32px; font-weight: 700; }
      .percent { font-size: 19px; font-weight: 700; fill: #1d4ed8; }
      .footer { font-size: 17px; fill: #64748b; }
    </style>
  </svg>`;
}
