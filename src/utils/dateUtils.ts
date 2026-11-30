export function toLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayStr(): string {
  return toLocalDateStr(new Date());
}

export function getNowTimeStr(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateStr: string, days: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + days);
  return toLocalDateStr(date);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const a = parseLocalDate(fromDateStr).getTime();
  const b = parseLocalDate(toDateStr).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function formatReadableDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function getLastNDays(n: number, endDateStr: string = getTodayStr()): string[] {
  const result: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    result.push(addDays(endDateStr, -i));
  }
  return result;
}

export function getStartOfWeekStr(dateStr: string = getTodayStr()): string {
  const d = parseLocalDate(dateStr);
  const day = d.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return toLocalDateStr(d);
}

export function getWeekDates(anchorDateStr: string = getTodayStr()): string[] {
  const start = getStartOfWeekStr(anchorDateStr);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthGridDates(year: number, monthIndex: number): { dateStr: string; inCurrentMonth: boolean }[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstDay.getDay(); // 0=Sun
  const offset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Monday start
  const gridStart = new Date(year, monthIndex, 1 - offset);

  const cells: { dateStr: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      dateStr: toLocalDateStr(cellDate),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function calculateDurationMinutes(startTime: string, endTime: string): number {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((v) => Number.isNaN(v))) return 0;
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60; // crossed midnight
  return diff;
}

export function formatMinutesToHours(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.floor(minutes % 60);
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr`;
  return `${hrs} hr ${mins} min`;
}

export function formatStudyHours(hours: number): string {
  return formatMinutesToHours(Math.floor(Math.max(0, hours) * 60));
}

export function getSessionMinutes(session: { durationMinutes: number; durationSeconds?: number }): number {
  return Math.floor(getSessionSeconds(session) / 60);
}

export function getSessionSeconds(session: { durationMinutes: number; durationSeconds?: number }): number {
  return typeof session.durationSeconds === 'number'
    ? Math.max(0, session.durationSeconds)
    : Math.max(0, session.durationMinutes) * 60;
}

export function getTotalSessionMinutes(sessions: { durationMinutes: number; durationSeconds?: number }[]): number {
  return Math.floor(sessions.reduce((sum, session) => sum + getSessionSeconds(session), 0) / 60);
}

export function getAccumulatedActiveSeconds(
  timer: { status: 'idle' | 'running' | 'paused'; startedAtMs: number | null; accumulatedSeconds: number },
  nowMs: number = Date.now(),
): number {
  if (timer.status === 'idle') return 0;
  if (timer.status === 'paused' || timer.startedAtMs === null) return Math.max(0, timer.accumulatedSeconds);
  return Math.max(0, timer.accumulatedSeconds) + Math.max(0, Math.floor((nowMs - timer.startedAtMs) / 1000));
}

export function formatTimerHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function generateId(prefix: string = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
