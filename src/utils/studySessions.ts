import type { StudySession } from '../types/jee';

function getTimestamp(dateValue: string, timeValue: string | null | undefined): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(timeValue || '');
  if (!dateMatch || !timeMatch) return null;

  const [, yearValue, monthValue, dayValue] = dateMatch;
  const [, hourValue, minuteValue, secondValue = '0'] = timeMatch;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const hour = Number(hourValue);
  const minute = Number(minuteValue);
  const second = Number(secondValue);
  const timestamp = new Date(year, month - 1, day, hour, minute, second);

  if (
    timestamp.getFullYear() !== year ||
    timestamp.getMonth() !== month - 1 ||
    timestamp.getDate() !== day ||
    timestamp.getHours() !== hour ||
    timestamp.getMinutes() !== minute ||
    timestamp.getSeconds() !== second
  ) {
    return null;
  }

  return timestamp.getTime();
}

function getStudySessionTimestamp(session: StudySession): number | null {
  return (
    getTimestamp(session.date, session.startTime) ??
    getTimestamp(session.date, session.endTime)
  );
}

export function sortStudySessionsNewestFirst(sessions: readonly StudySession[]): StudySession[] {
  return sessions
    .map((session, index) => ({
      session,
      index,
      timestamp: getStudySessionTimestamp(session),
    }))
    .sort((a, b) => {
      if (a.timestamp === null) return b.timestamp === null ? a.index - b.index : 1;
      if (b.timestamp === null) return -1;
      return b.timestamp - a.timestamp || a.index - b.index;
    })
    .map(({ session }) => session);
}
