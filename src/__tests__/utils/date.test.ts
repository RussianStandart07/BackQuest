import {
  formatJournalDate,
  nowIso,
  parseLocalDateTime,
  toLocalDateTimeParts,
} from '@/utils/date';

describe('nowIso', () => {
  it('returns an ISO-8601 UTC string', () => {
    const value = nowIso();
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(new Date(value).toISOString()).toBe(value);
  });
});

describe('formatJournalDate', () => {
  // Built from local time parts so the expectation holds in any time zone.
  it('formats a fixed input', () => {
    expect(formatJournalDate(new Date(2025, 6, 14, 9, 5).toISOString())).toBe('14 Jul 2025, 09:05');
    expect(formatJournalDate(new Date(2025, 11, 1, 23, 59).toISOString())).toBe('1 Dec 2025, 23:59');
  });
});

describe('local date and time parts', () => {
  const local = new Date(2026, 0, 5, 7, 3).toISOString();

  it('splits a timestamp into padded local parts', () => {
    expect(toLocalDateTimeParts(local)).toEqual({ date: '2026-01-05', time: '07:03' });
  });

  it('round trips', () => {
    const { date, time } = toLocalDateTimeParts(local);
    expect(parseLocalDateTime(date, time)).toBe(local);
    expect(parseLocalDateTime(' 2024-02-29 ', '7:03')).toBe(new Date(2024, 1, 29, 7, 3).toISOString());
  });

  it.each([
    ['2026-02-29', '10:00'],
    ['2026-13-01', '10:00'],
    ['2026-04-31', '10:00'],
    ['2026-1-5', '10:00'],
    ['05.01.2026', '10:00'],
    ['', '10:00'],
    ['2026-01-05', '24:00'],
    ['2026-01-05', '10:60'],
    ['2026-01-05', '10'],
    ['2026-01-05', ''],
  ])('rejects %p %p', (date, time) => {
    expect(parseLocalDateTime(date, time)).toBeNull();
  });
});
