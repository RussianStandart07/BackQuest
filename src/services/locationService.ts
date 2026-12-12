import * as Location from 'expo-location';

import { LOCATION_MAX_AGE_MS, LOCATION_TIMEOUT_MS } from '@/constants/limits';
import type { Coords } from '@/types';

/** Asks for the permission only when it is missing and Android still allows a prompt. */
async function hasPermission(): Promise<boolean> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

async function currentPositionWithTimeout(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** The device position, or null when it cannot be had. Never throws. */
export async function getCoordsOrNull(): Promise<Coords | null> {
  try {
    if (!(await hasPermission())) return null;
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: LOCATION_MAX_AGE_MS })) ??
      (await currentPositionWithTimeout());
    if (!position) return null;
    const { latitude, longitude } = position.coords;
    return { latitude, longitude };
  } catch (error) {
    console.warn('Could not get the location', error);
    return null;
  }
}
