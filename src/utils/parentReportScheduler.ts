export const PARENT_REPORT_TIMEZONE = 'Asia/Kolkata';

interface ZonedParts {
  date: string;
  time: string;
  day: number;
}

function getZonedParts(date: Date, timezone = PARENT_REPORT_TIMEZONE): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const dateString = `${values.year}-${values.month}-${values.day}`;
  return {
    date: dateString,
    time: `${values.hour}:${values.minute}`,
    day: new Date(`${dateString}T12:00:00Z`).getUTCDay(),
  };
}

function scheduledInstant(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00+05:30`);
}

export function getKolkataDate(date = new Date()): string {
  return getZonedParts(date).date;
}

export function getKolkataMidnight(date = new Date()): string {
  return new Date(scheduledInstant(getKolkataDate(date), '00:00')).toISOString();
}

export function getDueReportDates(
  now: Date,
  scheduleTime: string,
  days: number[],
  processedDates: string[],
  enabledSince: string | null,
): string[] {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduleTime) || days.length === 0) return [];
  const localNow = getZonedParts(now);
  const processed = new Set(processedDates);
  const enabledAt = enabledSince ? new Date(enabledSince).getTime() : Number.NEGATIVE_INFINITY;
  const due: string[] = [];

  for (let offset = 0; offset < 7; offset += 1) {
    const candidate = new Date(`${localNow.date}T12:00:00Z`);
    candidate.setUTCDate(candidate.getUTCDate() - offset);
    const date = candidate.toISOString().slice(0, 10);
    if (!days.includes(candidate.getUTCDay()) || processed.has(date)) continue;
    const runAt = scheduledInstant(date, scheduleTime);
    if (runAt <= now.getTime() && runAt >= enabledAt) due.push(date);
  }

  return due.sort();
}

export function getNextScheduledAt(
  now: Date,
  scheduleTime: string,
  days: number[],
): Date | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduleTime) || days.length === 0) return null;
  const today = getZonedParts(now);
  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = new Date(`${today.date}T12:00:00Z`);
    candidate.setUTCDate(candidate.getUTCDate() + offset);
    const date = candidate.toISOString().slice(0, 10);
    if (!days.includes(candidate.getUTCDay())) continue;
    const runAt = scheduledInstant(date, scheduleTime);
    if (runAt > now.getTime()) return new Date(runAt);
  }
  return null;
}
