import * as Location from 'expo-location';

import { LOCATION_MAX_AGE_MS, LOCATION_TIMEOUT_MS } from '@/constants/limits';
import { getCoordsOrNull } from '@/services/locationService';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const mockGet = jest.mocked(Location.getForegroundPermissionsAsync);
const mockRequest = jest.mocked(Location.requestForegroundPermissionsAsync);
const mockLastKnown = jest.mocked(Location.getLastKnownPositionAsync);
const mockCurrent = jest.mocked(Location.getCurrentPositionAsync);

const permission = (granted: boolean, canAskAgain = true) =>
  ({ granted, canAskAgain }) as Location.LocationPermissionResponse;
const position = (latitude: number, longitude: number) =>
  ({ coords: { latitude, longitude, accuracy: 10 }, timestamp: 0 }) as Location.LocationObject;

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockGet.mockResolvedValue(permission(true));
  mockLastKnown.mockResolvedValue(null);
  mockCurrent.mockResolvedValue(position(48.5, 17.25));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('getCoordsOrNull', () => {
  it('returns the coordinates when the permission is granted', async () => {
    expect(await getCoordsOrNull()).toEqual({ latitude: 48.5, longitude: 17.25 });
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockCurrent).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Balanced });
  });

  it('only accepts a recent last known position', async () => {
    await getCoordsOrNull();

    expect(mockLastKnown).toHaveBeenCalledWith({ maxAge: LOCATION_MAX_AGE_MS });
  });

  it('prefers the last known position', async () => {
    mockLastKnown.mockResolvedValue(position(49, 20));

    expect(await getCoordsOrNull()).toEqual({ latitude: 49, longitude: 20 });
    expect(mockCurrent).not.toHaveBeenCalled();
  });

  it('asks for a missing permission and continues when it is given', async () => {
    mockGet.mockResolvedValue(permission(false));
    mockRequest.mockResolvedValue(permission(true));

    expect(await getCoordsOrNull()).toEqual({ latitude: 48.5, longitude: 17.25 });
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it('returns null without reading the position when denied', async () => {
    mockGet.mockResolvedValue(permission(false));
    mockRequest.mockResolvedValue(permission(false));

    expect(await getCoordsOrNull()).toBeNull();
    expect(mockLastKnown).not.toHaveBeenCalled();
    expect(mockCurrent).not.toHaveBeenCalled();
  });

  it('does not prompt again when canAskAgain is false', async () => {
    mockGet.mockResolvedValue(permission(false, false));

    expect(await getCoordsOrNull()).toBeNull();
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockCurrent).not.toHaveBeenCalled();
  });

  it('returns null when the position takes too long', async () => {
    jest.useFakeTimers();
    mockCurrent.mockReturnValue(new Promise(() => {}));

    const result = getCoordsOrNull();
    await jest.advanceTimersByTimeAsync(LOCATION_TIMEOUT_MS);

    expect(await result).toBeNull();
  });

  it.each([
    ['the permission check', mockGet],
    ['the last known position', mockLastKnown],
    ['the current position', mockCurrent],
  ])('returns null when %s throws', async (_name, mock) => {
    mock.mockRejectedValue(new Error('unavailable'));

    expect(await getCoordsOrNull()).toBeNull();
  });
});
