import { MAX_BRAND_LENGTH, MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/constants/limits';
import type { GearFormValues } from '@/types';
import { parseWeightInput, validateGearInput } from '@/utils/validation';

const valid: GearFormValues = {
  name: 'Tent',
  brand: '',
  category: 'Shelter',
  weightText: '850',
  weightUnit: 'g',
  weightClass: 'Base Weight',
  notes: '',
  photoPath: null,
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
      },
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
