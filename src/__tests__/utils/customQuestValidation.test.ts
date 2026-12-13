import { regionOfRange } from '@/data/sidequests';
import { validateCustomQuestInput, type CustomQuestFormValues } from '@/utils/validation';

const values = (changes: Partial<CustomQuestFormValues> = {}): CustomQuestFormValues => ({
  title: ' My ridge ',
  mountainRange: ' Home Hills ',
  region: 'Higher Ranges',
  elevationText: '1500',
  distanceText: '12,5',
  daysText: '3',
  difficulty: 'Easy',
  description: ' Walk it. ',
  ...changes,
});

const errorsOf = (changes: Partial<CustomQuestFormValues>) => {
  const result = validateCustomQuestInput(values(changes), null);
  return result.ok ? [] : Object.keys(result.errors);
};

describe('validateCustomQuestInput', () => {
  it('trims the texts and reads the numbers', () => {
    expect(validateCustomQuestInput(values(), null)).toEqual({
      ok: true,
      value: {
        title: 'My ridge',
        mountainRange: 'Home Hills',
        region: 'Higher Ranges',
        elevationM: 1500,
        distanceKm: 12.5,
        days: 3,
        difficulty: 'Easy',
        description: 'Walk it.',
      },
    });
  });

  it('takes the region of a catalog range over a picked one', () => {
    const range = 'Malá Fatra';
    const result = validateCustomQuestInput(
      values({ mountainRange: range, region: null }),
      regionOfRange(range),
    );

    expect(result).toMatchObject({ ok: true, value: { region: 'Higher Ranges' } });
  });

  it('requires every field', () => {
    expect(
      errorsOf({
        title: ' ',
        mountainRange: '',
        region: null,
        elevationText: '',
        distanceText: '',
        daysText: '',
        difficulty: null,
        description: ' ',
      }).sort(),
    ).toEqual(
      [
        'days', 'description', 'difficulty', 'distance', 'elevation', 'mountainRange', 'region',
        'title',
      ],
    );
  });

  it.each<[keyof CustomQuestFormValues, string, string]>([
    ['title', 'x'.repeat(81), 'title'],
    ['description', 'x'.repeat(501), 'description'],
    ['elevationText', '0', 'elevation'],
    ['elevationText', '9001', 'elevation'],
    ['elevationText', '12.5', 'elevation'],
    ['distanceText', '0.09', 'distance'],
    ['distanceText', '1000.1', 'distance'],
    ['distanceText', '-3', 'distance'],
    ['daysText', '0', 'days'],
    ['daysText', '31', 'days'],
  ])('rejects the %s %p', (key, value, error) => {
    expect(errorsOf({ [key]: value })).toEqual([error]);
  });

  it.each<[keyof CustomQuestFormValues, string]>([
    ['elevationText', '1'],
    ['elevationText', '9000'],
    ['distanceText', '0.1'],
    ['distanceText', '1000'],
    ['daysText', '30'],
  ])('accepts the %s %p', (key, value) => {
    expect(errorsOf({ [key]: value })).toEqual([]);
  });
});
