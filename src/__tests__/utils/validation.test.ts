import { MAX_NAME_LENGTH } from '@/constants/limits';
import type { GearFormValues } from '@/types';
import { parseWeightInput, validateGearInput } from '@/utils/validation';

const valid: GearFormValues = {
  name: 'Tent',
  category: 'Shelter',
  weightText: '850',
  weightClass: 'Base Weight',
};

describe('parseWeightInput', () => {
  it('parses whole grams only', () => {
    expect(parseWeightInput('850')).toBe(850);
    expect(parseWeightInput(' 850 ')).toBe(850);
    for (const text of ['', ' ', 'abc', '-5', '12.5', '12,5', '1e3', '0x10']) {
      expect(parseWeightInput(text)).toBeNull();
    }
  });
});

describe('validateGearInput', () => {
  it('returns the input with a trimmed name', () => {
    expect(validateGearInput({ ...valid, name: '  Tent  ' })).toEqual({
      ok: true,
      value: { name: 'Tent', category: 'Shelter', weightGrams: 850, weightClass: 'Base Weight' },
    });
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

  it.each(['0', '-5', 'abc', '', '12.5', '100001'])('rejects the weight %p', (weightText) => {
    const result = validateGearInput({ ...valid, weightText });
    expect(result).toEqual({ ok: false, errors: { weight: expect.any(String) } });
  });

  it.each(['1', '100000'])('accepts the weight %p', (weightText) => {
    expect(validateGearInput({ ...valid, weightText }).ok).toBe(true);
  });

  it('reports name and weight errors together', () => {
    const result = validateGearInput({ ...valid, name: '', weightText: '' });
    expect(result).toEqual({
      ok: false,
      errors: { name: expect.any(String), weight: expect.any(String) },
    });
  });
});
