import { formatJournalDate, nowIso } from '@/utils/date';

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
