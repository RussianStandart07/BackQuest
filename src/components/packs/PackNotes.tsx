import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { SectionHeader } from '@/components/common/SectionHeader';
import { TextField } from '@/components/common/TextField';
import { MAX_NOTE_LENGTH } from '@/constants/limits';
import { usePackStore } from '@/store/packStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

interface PackNotesProps {
  packId: number;
  notes: string | null;
}

/** The "Notes & reminders" card of a pack; tapping it edits the notes. */
export function PackNotes({ packId, notes }: PackNotesProps) {
  const { styles } = useStyles();
  /** The edited text; null while the editor is closed. */
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const open = () => {
    setMessage(null);
    setDraft(notes ?? '');
  };
  const close = () => setDraft(null);

  const save = async () => {
    if (draft === null || saving) return;
    setSaving(true);
    setMessage(null);
    if (await usePackStore.getState().setNotes(packId, draft)) close();
    else setMessage(usePackStore.getState().lastError);
    setSaving(false);
  };

  return (
    <>
      <Pressable accessibilityRole="button" onPress={open} style={styles.card}>
        <SectionHeader title="Notes & reminders" />
        <Text style={notes ? styles.notes : styles.add}>{notes ?? 'Add notes'}</Text>
      </Pressable>

      <Modal
        visible={draft !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
      >
        {/* Android is edge-to-edge, so the window does not resize for the keyboard by itself. */}
        <KeyboardAvoidingView behavior="padding" style={styles.center}>
          <Pressable accessibilityLabel="Cancel" style={styles.backdrop} onPress={close} />
          <View style={styles.sheet}>
            <TextField
              label="Notes & reminders"
              value={draft ?? ''}
              onChangeText={setDraft}
              placeholder="Charge the powerbank, buy fuel…"
              maxLength={MAX_NOTE_LENGTH}
              multiline
              autoFocus
              error={message ?? undefined}
            />
            <View style={styles.actions}>
              <Button label="Cancel" variant="plain" onPress={close} />
              <Button label="Save" onPress={save} disabled={saving} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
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
  notes: {
    ...typography.body,
    color: colors.text,
  },
  add: {
    ...typography.button,
    color: colors.accent,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(21, 39, 43, 0.3)',
  },
  sheet: {
    // Long notes scroll inside the input.
    maxHeight: '100%',
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    elevation: 6,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
}));
