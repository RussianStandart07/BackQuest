const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function nowIso(): string {
  return new Date().toISOString();
}

/** Formats an ISO timestamp in the device's local time, e.g. "14 Jul 2025, 09:05". */
export function formatJournalDate(iso: string): string {
  const date = new Date(iso);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

/** Local date "YYYY-MM-DD" and time "HH:mm" of an ISO timestamp, as edited in the journal form. */
export function toLocalDateTimeParts(iso: string): { date: string; time: string } {
  const value = new Date(iso);
  const pad = (part: number, length = 2) => String(part).padStart(length, '0');
  return {
    date: `${pad(value.getFullYear(), 4)}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
    time: `${pad(value.getHours())}:${pad(value.getMinutes())}`,
  };
}

/** The ISO timestamp of a local date and time, or null if they do not name an existing moment. */
export function parseLocalDateTime(date: string, time: string): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!dateMatch || !timeMatch) return null;

  const [, year, month, day] = dateMatch.map(Number);
  const [, hours, minutes] = timeMatch.map(Number);
  const value = new Date(year, month - 1, day, hours, minutes);
  // Date rolls overflowing parts over (30 February → March), so compare them again.
  const exists =
    value.getFullYear() === year &&
    value.getMonth() === month - 1 &&
    value.getDate() === day &&
    value.getHours() === hours &&
    value.getMinutes() === minutes;
  return exists ? value.toISOString() : null;
}
