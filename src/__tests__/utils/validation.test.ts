import { MAX_BRAND_LENGTH, MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/constants/limits';
import type { GearFormValues } from '@/types';
import {
  parseWeightInput,
  validateGearInput,
  validateJournalInput,
  type JournalFormValues,
} from '@/utils/validation';

const valid: GearFormValues = {
  name: 'Tent',
  brand: '',
  category: 'Shelter',
  weightText: '850',
  weightUnit: 'g',
  weightClass: 'Base Weight',
  notes: '',
  photoPath: null,
  priceText: '',
};

describe('parseWeightInput', () => {
  it('parses whole grams only for unit g', () => {
    expect(parseWeightInput('850', 'g')).toBe(850);
    expect(parseWeightInput(' 850 ', 'g')).toBe(850);
    for (const text of ['', ' ', 'abc', '-5', '12.5', '12,5', '1e3', '0x10']) {
      expect(parseWeightInput(text, 'g')).toBeNull();
    }
  });

  it.each([
    ['1.17', 1170],
    ['0,5', 500],
    ['1.005', 1005],
    ['2', 2000],
    [' 0.001 ', 1],
    ['0', 0],
    ['100.001', 100001],
  ])('converts %p kg to %p grams', (text, grams) => {
    expect(parseWeightInput(text, 'kg')).toBe(grams);
  });

  it.each(['1.2345', '', 'abc', '-1', '1.', '.5', '1.2.3', '1,000.5', '1e3'])(
    'rejects %p kg',
    (text) => {
      expect(parseWeightInput(text, 'kg')).toBeNull();
    },
  );
});

describe('validateGearInput', () => {
  it('returns the input with a trimmed name', () => {
    expect(validateGearInput({ ...valid, name: '  Tent  ' })).toEqual({
      ok: true,
      value: {
        name: 'Tent',
        brand: null,
        category: 'Shelter',
        weightGrams: 850,
        weightClass: 'Base Weight',
        notes: null,
        photoPath: null,
        price: null,
      },
    });
  });

  it.each([
    ['149.90', 149.9],
    [' 149,9 ', 149.9],
    ['0', 0],
    ['   ', null],
  ])('reads the price %p as %p', (priceText, price) => {
    expect(validateGearInput({ ...valid, priceText })).toMatchObject({ ok: true, value: { price } });
  });

  it.each(['-1', 'abc', '1.999', '1000001'])('rejects the price %p', (priceText) => {
    expect(validateGearInput({ ...valid, priceText })).toEqual({
      ok: false,
      errors: { price: 'Enter a price such as 149.90.' },
    });
  });

  it('reports price and weight errors together', () => {
    const result = validateGearInput({ ...valid, priceText: 'x', weightText: '' });
    expect(result).toEqual({
      ok: false,
      errors: { price: expect.any(String), weight: expect.any(String) },
    });
  });

  it('trims brand and notes and passes the photo path through', () => {
    const result = validateGearInput({
      ...valid,
      brand: '  Acme ',
      notes: ' Seam sealed ',
      photoPath: 'gear/1-a3f9.jpg',
    });
    expect(result).toMatchObject({
      ok: true,
      value: { brand: 'Acme', notes: 'Seam sealed', photoPath: 'gear/1-a3f9.jpg' },
    });
  });

  it('maps blank brand and notes to null', () => {
    const result = validateGearInput({ ...valid, brand: '   ', notes: ' \n ' });
    expect(result).toMatchObject({ ok: true, value: { brand: null, notes: null } });
  });

  it.each(['', '   '])('rejects the empty name %p', (name) => {
    const result = validateGearInput({ ...valid, name });
    expect(result).toEqual({ ok: false, errors: { name: expect.any(String) } });
  });

  it('limits the name length', () => {
    expect(validateGearInput({ ...valid, name: 'a'.repeat(MAX_NAME_LENGTH) }).ok).toBe(true);
    const result = validateGearInput({ ...valid, name: 'a'.repeat(MAX_NAME_LENGTH + 1) });
    expect(result).toEqual({ ok: false, errors: { name: expect.any(String) } });
  });

  it('limits the brand length', () => {
    expect(validateGearInput({ ...valid, brand: 'a'.repeat(MAX_BRAND_LENGTH) }).ok).toBe(true);
    const result = validateGearInput({ ...valid, brand: 'a'.repeat(MAX_BRAND_LENGTH + 1) });
    expect(result).toEqual({ ok: false, errors: { brand: expect.any(String) } });
  });

  it('limits the notes length', () => {
    expect(validateGearInput({ ...valid, notes: 'a'.repeat(MAX_NOTE_LENGTH) }).ok).toBe(true);
    const result = validateGearInput({ ...valid, notes: 'a'.repeat(MAX_NOTE_LENGTH + 1) });
    expect(result).toEqual({ ok: false, errors: { notes: expect.any(String) } });
  });

  it.each(['0', '-5', 'abc', '', '12.5', '100001'])('rejects the weight %p', (weightText) => {
    const result = validateGearInput({ ...valid, weightText });
    expect(result).toEqual({ ok: false, errors: { weight: expect.any(String) } });
  });

  it.each(['1', '100000'])('accepts the weight %p', (weightText) => {
    expect(validateGearInput({ ...valid, weightText }).ok).toBe(true);
  });

  it.each(['1.2345', '0', '100.001'])('rejects the weight %p kg', (weightText) => {
    const result = validateGearInput({ ...valid, weightText, weightUnit: 'kg' });
    expect(result).toEqual({ ok: false, errors: { weight: expect.any(String) } });
  });

  it('converts kilograms to grams', () => {
    const result = validateGearInput({ ...valid, weightText: '1.17', weightUnit: 'kg' });
    expect(result).toMatchObject({ ok: true, value: { weightGrams: 1170 } });
  });

  it('reports name and weight errors together', () => {
    const result = validateGearInput({ ...valid, name: '', weightText: '' });
    expect(result).toEqual({
      ok: false,
      errors: { name: expect.any(String), weight: expect.any(String) },
    });
  });
});

describe('validateJournalInput', () => {
  // Built from local time parts so the expectations hold in any time zone.
  const now = new Date(2026, 6, 14, 12, 0);
  const form: JournalFormValues = {
    title: '  Evening walk ',
    sidequestId: null,
    questDescription: null,
    date: '2026-07-14',
    time: '09:05',
    mountainRange: 'Tribeč',
    packId: 2,
    note: '  ',
    photoPath: null,
    latitude: null,
    longitude: null,
    completedAt: null,
  };
  const validate = (changes: Partial<JournalFormValues>) =>
    validateJournalInput({ ...form, ...changes }, now);

  it('needs only a title and a date and time', () => {
    expect(validate({ mountainRange: null, packId: null })).toEqual({
      ok: true,
      value: {
        sidequestId: null,
        title: 'Evening walk',
        questDescription: null,
        mountainRange: null,
        packId: null,
        photoPath: null,
        completedAt: new Date(2026, 6, 14, 9, 5).toISOString(),
        latitude: null,
        longitude: null,
        note: null,
      },
    });
  });

  it('drops the range of a linked entry and the description of a standalone one', () => {
    expect(validate({ sidequestId: 'q-001', questDescription: 'Cook.' })).toMatchObject({
      value: { mountainRange: null, questDescription: 'Cook.' },
    });
    expect(validate({ questDescription: 'Cook.' })).toMatchObject({
      value: { mountainRange: 'Tribeč', questDescription: null },
    });
  });

  it('rejects a blank and an over-long title', () => {
    for (const title of ['   ', 'a'.repeat(MAX_NAME_LENGTH + 1)]) {
      expect(validate({ title })).toEqual({ ok: false, errors: { title: expect.any(String) } });
    }
  });

  it('rejects a long note', () => {
    expect(validate({ note: 'a'.repeat(MAX_NOTE_LENGTH) }).ok).toBe(true);
    expect(validate({ note: 'a'.repeat(MAX_NOTE_LENGTH + 1) })).toEqual({
      ok: false,
      errors: { note: expect.any(String) },
    });
  });

  it.each([
    [{ date: '2026-02-30' }, 'date'],
    [{ date: '' }, 'date'],
    [{ time: '25:00' }, 'time'],
    [{ date: '2026-07-15' }, 'date'],
    [{ time: '12:01' }, 'time'],
  ])('rejects %p', (changes, field) => {
    expect(validate(changes)).toEqual({ ok: false, errors: { [field]: expect.any(String) } });
  });

  it('accepts the current minute', () => {
    expect(validate({ time: '12:00' }).ok).toBe(true);
  });

  it('keeps the stored timestamp with its seconds while date and time are unchanged', () => {
    const completedAt = new Date(2026, 6, 14, 9, 5, 42, 123).toISOString();
    expect(validate({ completedAt })).toMatchObject({ value: { completedAt } });
    expect(validate({ completedAt, time: '09:06' })).toMatchObject({
      value: { completedAt: new Date(2026, 6, 14, 9, 6).toISOString() },
    });
  });
});
