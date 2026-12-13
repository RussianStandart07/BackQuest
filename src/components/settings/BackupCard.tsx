import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { BusyOverlay } from '@/components/common/BusyOverlay';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  applyImport,
  discardImport,
  exportBackup,
  prepareImport,
  type ImportPlan,
} from '@/services/backupService';
import { hydrateAll } from '@/store/bootstrap';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import { BackupError } from '@/utils/backup';
import { formatJournalDate } from '@/utils/date';

interface Notice {
  text: string;
  isError: boolean;
}

const counted = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

function summaryOf({ data, counts }: ImportPlan): string {
  return (
    `This backup from ${formatJournalDate(data.exportedAt)} holds ` +
    `${counted(counts.gear, 'gear item')}, ${counted(counts.packs, 'pack')}, ` +
    `${counted(counts.journal, 'journal entry', 'journal entries')}, ` +
    `${counted(counts.quests, 'custom sidequest')} and ` +
    `${counted(counts.photos, 'photo')}. All data on this phone will be replaced.`
  );
}

/** Export and import of everything the app stores. `onRestored` runs after a restore. */
export function BackupCard({ onRestored }: { onRestored: () => void }) {
  const { styles } = useStyles();
  const [busy, setBusy] = useState<string | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Set at once, unlike state, so that a second tap cannot start a second run.
  const running = useRef(false);

  const run = async (message: string, fallback: string, task: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(message);
    setNotice(null);
    try {
      await task();
    } catch (error) {
      console.error(fallback, error);
      setNotice({ text: error instanceof BackupError ? error.message : fallback, isError: true });
    } finally {
      running.current = false;
      setBusy(null);
    }
  };

  const onExport = () => {
    run('Creating the backup…', 'Could not export the backup.', async () => {
      const { missingPhotos } = await exportBackup();
      if (missingPhotos > 0) {
        const text =
          `${counted(missingPhotos, 'photo')} could not be found on this phone ` +
          `and ${missingPhotos === 1 ? 'is' : 'are'} not in the backup.`;
        setNotice({ text, isError: false });
      }
    });
  };

  const onPick = () => {
    run('Reading the backup…', 'Could not read the backup.', async () => {
      setPlan(await prepareImport());
    });
  };

  const onConfirm = () => {
    if (!plan) return;
    setPlan(null);
    run('Restoring your data…', 'Could not import the backup. Nothing was changed.', async () => {
      await applyImport(plan);
      try {
        await hydrateAll();
      } catch {
        throw new BackupError('The backup was restored. Restart BackQuest to see your data.');
      }
      onRestored();
    });
  };

  const onCancel = () => {
    setPlan(null);
    discardImport();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.hint}>
        A backup file contains your photos and locations and is not encrypted.
      </Text>
      <Button label="Export full backup" onPress={onExport} disabled={busy !== null} />
      <Button label="Import full backup" variant="plain" onPress={onPick} disabled={busy !== null} />
      {notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.hint, notice.isError && styles.error]}
        >
          {notice.text}
        </Text>
      ) : null}

      <ConfirmDialog
        visible={plan !== null}
        title="Import this backup?"
        message={plan ? summaryOf(plan) : ''}
        confirmLabel="Replace all data"
        destructive
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
      <BusyOverlay message={busy} />
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  hint: {
    ...typography.body,
    color: colors.textMuted,
  },
  error: {
    color: colors.error,
  },
}));
