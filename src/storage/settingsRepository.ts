import { DEFAULT_SETTINGS } from '@/constants/settings';
import type { Settings } from '@/types';
import { isSettingKey, readSetting } from '@/utils/settings';

import { getDb } from './database';

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Every setting. A missing row, or a value that does not parse or is not allowed, gives the
 * default; unknown keys are ignored.
 */
export async function loadSettings(): Promise<Settings> {
  const rows = await getDb().getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const stored: Partial<Record<keyof Settings, unknown>> = {};
  for (const { key, value } of rows) {
    if (!isSettingKey(key)) continue;
    const read = readSetting(key, parseJson(value));
    if (read !== undefined) stored[key] = read;
  }
  return { ...DEFAULT_SETTINGS, ...(stored as Partial<Settings>) };
}

export async function saveSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    key,
    JSON.stringify(value),
  );
}
