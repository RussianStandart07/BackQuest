import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { usePackStore } from '@/store/packStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';
import { validatePackInput, type PackFormErrors } from '@/utils/packSummary';

export function PackFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'PackForm'>) {
  const { styles, colors } = useStyles();
  const packId = route.params.mode === 'edit' ? route.params.packId : null;
  // Looked up once: the form keeps its own copy, so deleting the pack does not blank the screen.
  const [existing] = useState(() =>
    usePackStore.getState().packs.find((pack) => pack.id === packId),
  );
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [errors, setErrors] = useState<PackFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy = useRef(false);

  /** Runs one write at a time and calls `leave` when it succeeds. */
  const submit = async (write: () => Promise<boolean>, leave: () => void) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setMessage(null);
    if (await write()) {
      // The user may already have left with the system back button.
      if (navigation.isFocused()) leave();
      return;
    }
    busy.current = false;
    setSaving(false);
    setMessage(usePackStore.getState().lastError);
  };

  const goBack = () => navigation.goBack();

  const save = () => {
    const result = validatePackInput({ name, description });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const { create, update } = usePackStore.getState();
    submit(
      () => (existing ? update(existing.id, result.value) : create(result.value)),
      goBack,
    );
  };

  if (packId !== null && !existing) {
    return (
      <Screen>
        <PillHeader title="Edit pack" onBack={goBack} />
        <EmptyState icon="alert-circle-outline" title="Pack not found" message="It may be gone." />
      </Screen>
    );
  }

  return (
    // Android is edge-to-edge, so the window does not resize for the keyboard by itself.
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen>
        <PillHeader
          title={existing ? 'Edit pack' : 'New pack'}
          onBack={goBack}
          actions={
            existing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete pack"
                disabled={saving}
                hitSlop={spacing.md}
                onPress={() => setConfirmDelete(true)}
              >
                <MaterialCommunityIcons name="delete-outline" size={28} color={colors.text} />
              </Pressable>
            ) : undefined
          }
        />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <TextField
              label="Pack Name*"
              value={name}
              onChangeText={(text) => {
                setName(text);
                setErrors((current) => ({ ...current, name: undefined }));
              }}
              error={errors.name}
            />
            <View style={styles.divided}>
              <TextField
                label="Description (Optional)"
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  setErrors((current) => ({ ...current, description: undefined }));
                }}
                error={errors.description}
              />
            </View>
          </View>

          {message ? (
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {message}
            </Text>
          ) : null}
          <Button label="Save Pack" onPress={save} disabled={saving} />
        </ScrollView>
      </Screen>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete pack?"
        message="Your gear stays in the Gear Locker."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          // Back to My Packs: the detail screen underneath has nothing left to show.
          if (existing) {
            submit(
              () => usePackStore.getState().remove(existing.id),
              () => navigation.popToTop(),
            );
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const useStyles = createThemedStyles((colors) => ({
  flex: {
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  section: {
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
