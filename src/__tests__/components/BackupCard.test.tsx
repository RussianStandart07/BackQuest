import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import type { ComponentProps } from 'react';

import { DEFAULT_SETTINGS } from '@/constants/settings';
import { SettingsScreen } from '@/screens/settings/SettingsScreen';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { useGearStore } from '@/store/gearStore';
import { useSettingsStore } from '@/store/settingsStore';

import { PICKED, seedData } from '../helpers/backupFixtures';
import { CACHE, DOCUMENT, files, resetFileSystem } from '../helpers/fakeFileSystem';
import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () =>
  jest.requireActual('../helpers/fakeFileSystem'),
);
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const shareAsync = jest.mocked(Sharing.shareAsync);
const getDocumentAsync = jest.mocked(DocumentPicker.getDocumentAsync);
const navigation = { goBack: jest.fn(), reset: jest.fn() };

let db: ReturnType<typeof createTestDb>;

beforeEach(async () => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  resetFileSystem();
  db = createTestDb();
  __setDbForTests(db);
  await migrate(db);
  await seedData(db);
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, lastError: null });
  useGearStore.setState({ items: [], lastError: null });
});

const renderSettings = () => {
  const props = { navigation, route: {} };
  return render(
    <SettingsScreen {...(props as unknown as ComponentProps<typeof SettingsScreen>)} />,
  );
};

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

function pick(archive: Uint8Array): void {
  files.set(PICKED, archive);
  getDocumentAsync.mockResolvedValue({
    canceled: false,
    assets: [{ uri: PICKED, name: 'backup.zip', lastModified: 0 }],
  });
}

/** Exports through the screen and returns the shared file. */
async function exportFromScreen(): Promise<Uint8Array> {
  await press('Export full backup');
  await waitFor(() => expect(shareAsync).toHaveBeenCalled());
  return files.get(shareAsync.mock.lastCall![0])!;
}

const gearNames = async () =>
  (await db.getAllAsync<{ name: string }>('SELECT name FROM gear_items ORDER BY id')).map(
    (row) => row.name,
  );

describe('the data card', () => {
  it('says what a backup contains', async () => {
    await renderSettings();

    expect(screen.getByText('Data')).toBeOnTheScreen();
    expect(
      screen.getByText('A backup file contains your photos and locations and is not encrypted.'),
    ).toBeOnTheScreen();
  });

  it('opens the share sheet on export', async () => {
    await renderSettings();

    await exportFromScreen();

    expect(shareAsync).toHaveBeenCalledWith(
      expect.stringContaining(`${CACHE}/BackQuest-backup-`),
      expect.objectContaining({ mimeType: 'application/zip' }),
    );
  });

  it('covers the app while exporting', async () => {
    let finish = () => {};
    shareAsync.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await renderSettings();

    await press('Export full backup');

    expect(screen.getByText('Creating the backup…')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Import full backup' })).toBeDisabled();
    await waitFor(() => expect(shareAsync).toHaveBeenCalled());
    finish();
    await waitFor(() => expect(screen.queryByText('Creating the backup…')).toBeNull());
  });

  it('counts the photos that are missing from an export', async () => {
    files.delete(`${DOCUMENT}/gear/100-aaaa.jpg`);
    await renderSettings();

    await exportFromScreen();

    expect(
      await screen.findByText(
        '1 photo could not be found on this phone and is not in the backup.',
      ),
    ).toBeOnTheScreen();
  });

  it('asks before replacing the data, and changes nothing when cancelled', async () => {
    await renderSettings();
    pick(await exportFromScreen());
    await db.execAsync("UPDATE gear_items SET name = 'Changed'");

    await press('Import full backup');

    expect(
      await screen.findByText(
        /2 gear items, 1 pack, 2 journal entries, 1 custom sidequest and 2 photos\. All data on this phone will be replaced\./,
      ),
    ).toBeOnTheScreen();
    await press('Cancel');

    expect(screen.queryByText(/will be replaced/)).toBeNull();
    expect(await gearNames()).toEqual(['Changed', 'Changed']);
    expect([...files.keys()].filter((uri) => uri.startsWith(`${CACHE}/restore/`))).toEqual([]);
    expect(navigation.reset).not.toHaveBeenCalled();
  });

  it('restores, reloads the stores and returns to My Packs when confirmed', async () => {
    await renderSettings();
    pick(await exportFromScreen());
    await db.execAsync("UPDATE gear_items SET name = 'Changed'");

    await press('Import full backup');
    await screen.findByText(/will be replaced/);
    await press('Replace all data');

    await waitFor(() =>
      expect(navigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Tabs' }] }),
    );
    expect(await gearNames()).toEqual(['Tent', 'Stove']);
    expect(useGearStore.getState().items.map((item) => item.name)).toEqual(['Stove', 'Tent']);
    expect(useSettingsStore.getState().settings.currency).toBe('CZK');
  });

  it('shows why a file cannot be imported', async () => {
    await renderSettings();
    pick(new Uint8Array(50));

    await press('Import full backup');

    expect(
      await screen.findByText('This file is damaged or is not a BackQuest backup.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/will be replaced/)).toBeNull();
  });

  it('shows an error when the restore fails', async () => {
    await renderSettings();
    pick(await exportFromScreen());
    await press('Import full backup');
    await screen.findByText(/will be replaced/);
    jest.spyOn(db, 'runAsync').mockRejectedValue(new Error('disk full'));

    await press('Replace all data');

    expect(
      await screen.findByText('Could not import the backup. Nothing was changed.'),
    ).toBeOnTheScreen();
    expect(navigation.reset).not.toHaveBeenCalled();
  });
});
