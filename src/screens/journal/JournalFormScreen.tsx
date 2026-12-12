import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { OptionPicker } from '@/components/common/OptionPicker';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { ERROR_COLOR, TextField } from '@/components/common/TextField';
import { PhotoPickerHeader } from '@/components/gear/PhotoPickerHeader';
import { MOUNTAIN_RANGES, SIDEQUEST_POOL } from '@/data/sidequests';
import {
  photoUri,
  pickFromCamera,
  pickFromGallery,
  recoverPendingPhoto,
} from '@/services/imageService';
import { useJournalStore } from '@/store/journalStore';
import { usePackStore } from '@/store/packStore';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { JournalEntry, RootStackParamList } from '@/types';
import { nowIso, toLocalDateTimeParts } from '@/utils/date';
import {
  validateJournalInput,
  type JournalFormErrors,
  type JournalFormValues,
} from '@/utils/validation';

/** The picker value that stands for "none". */
const NONE = '';

function initialValues(entry: JournalEntry | undefined): JournalFormValues {
  return {
    title: entry?.title ?? '',
    sidequestId: entry?.sidequestId ?? null,
    questDescription: entry?.questDescription ?? null,
    ...toLocalDateTimeParts(entry?.completedAt ?? nowIso()),
    mountainRange: entry?.mountainRange ?? null,
    packId: entry?.packId ?? null,
    note: entry?.note ?? '',
    photoPath: entry?.photoPath ?? null,
    latitude: entry?.latitude ?? null,
    longitude: entry?.longitude ?? null,
    completedAt: entry?.completedAt ?? null,
  };
}

/** The stored value stays selectable even when the list no longer offers it. */
function withCurrent(options: string[], current: string | null | undefined): string[] {
  return current && !options.includes(current) ? [...options, current] : options;
}

export function JournalFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'JournalForm'>) {
  const entryId = route.params.mode === 'edit' ? route.params.entryId : null;
  // Looked up once: the form keeps its own copy, so deleting the entry does not blank the screen.
  const [existing] = useState(() =>
    useJournalStore.getState().entries.find((entry) => entry.id === entryId),
  );
  const packs = usePackStore((state) => state.packs);
  const [values, setValues] = useState(() => initialValues(existing));
  const [newPhotoUri, setNewPhotoUri] = useState<string | null>(null);
  const [errors, setErrors] = useState<JournalFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'cameraDenied' | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    recoverPendingPhoto().then(
      (photo) => photo && setNewPhotoUri((current) => current ?? photo.uri),
      (error: unknown) => console.warn('Could not recover a pending photo', error),
    );
  }, []);

  const setField = <K extends keyof JournalFormValues>(key: K, value: JournalFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    // Date and time are judged together, so a change to either clears both messages.
    setErrors((current) =>
      key === 'date' || key === 'time'
        ? { ...current, date: undefined, time: undefined }
        : { ...current, [key]: undefined },
    );
  };

  const linkQuest = (sidequestId: string | null) => {
    const quest = SIDEQUEST_POOL.find((item) => item.id === sidequestId);
    setValues((current) => {
      if (sidequestId === null) {
        return { ...current, sidequestId, questDescription: null };
      }
      return {
        ...current,
        sidequestId,
        // Going back to the saved quest restores its snapshot rather than today's catalog text.
        questDescription:
          sidequestId === existing?.sidequestId
            ? existing.questDescription
            : (quest?.description ?? null),
        title: current.title.trim() ? current.title : (quest?.title ?? current.title),
        mountainRange: null,
      };
    });
    setErrors((current) => ({ ...current, title: undefined }));
  };

  const takePhoto = async () => {
    setMessage(null);
    try {
      const result = await pickFromCamera();
      if (!result) return;
      if ('permissionDenied' in result) {
        setConfirm('cameraDenied');
        return;
      }
      setNewPhotoUri(result.uri);
    } catch (error) {
      console.warn('Camera failed', error);
      setMessage('Could not open the camera.');
    }
  };

  const choosePhoto = async () => {
    setMessage(null);
    try {
      const result = await pickFromGallery();
      if (result) setNewPhotoUri(result.uri);
    } catch (error) {
      console.warn('Gallery failed', error);
      setMessage('Could not open the gallery.');
    }
  };

  const removePhoto = () => {
    setNewPhotoUri(null);
    setValues((current) => ({ ...current, photoPath: null }));
  };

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
    setMessage(useJournalStore.getState().lastError);
  };

  const goBack = () => navigation.goBack();

  const save = () => {
    const result = validateJournalInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const { create, update } = useJournalStore.getState();
    submit(
      () =>
        existing
          ? update(existing.id, result.value, newPhotoUri)
          : create(result.value, newPhotoUri),
      goBack,
    );
  };

  if (entryId !== null && !existing) {
    return (
      <Screen>
        <PillHeader title="Edit entry" onBack={goBack} />
        <EmptyState icon="alert-circle-outline" title="Entry not found" message="It may be gone." />
      </Screen>
    );
  }

  const shownPhoto = newPhotoUri ?? (values.photoPath ? photoUri(values.photoPath) : null);
  const questLabel = (id: string) => {
    if (id === NONE) return 'None';
    const quest = SIDEQUEST_POOL.find((item) => item.id === id);
    return quest ? `${quest.title} (${quest.place})` : 'Unknown quest';
  };

  return (
    // Android is edge-to-edge, so the window does not resize for the keyboard by itself.
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen>
        <PillHeader
          title={existing ? 'Edit entry' : 'New entry'}
          onBack={goBack}
          actions={
            existing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete entry"
                disabled={saving}
                hitSlop={spacing.md}
                onPress={() => setConfirm('delete')}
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
          <PhotoPickerHeader
            uri={shownPhoto}
            imageLabel="Journal photo"
            onCamera={takePhoto}
            onGallery={choosePhoto}
            onRemove={removePhoto}
          />

          <View style={styles.section}>
            <TextField
              label="Title*"
              value={values.title}
              onChangeText={(text) => setField('title', text)}
              error={errors.title}
            />
            <View style={styles.divided}>
              <OptionPicker
                label="Linked sidequest"
                value={values.sidequestId ?? NONE}
                options={withCurrent(
                  [NONE, ...SIDEQUEST_POOL.map((quest) => quest.id)],
                  existing?.sidequestId,
                )}
                format={questLabel}
                onChange={(id) => linkQuest(id || null)}
              />
            </View>
            <View style={styles.divided}>
              <TextField
                label="Date* (YYYY-MM-DD)"
                value={values.date}
                onChangeText={(text) => setField('date', text)}
                error={errors.date}
              />
            </View>
            <View style={styles.divided}>
              <TextField
                label="Time* (HH:mm)"
                value={values.time}
                onChangeText={(text) => setField('time', text)}
                error={errors.time}
              />
            </View>
            {values.sidequestId === null ? (
              <View style={styles.divided}>
                <OptionPicker
                  label="Mountain range"
                  value={values.mountainRange ?? NONE}
                  options={withCurrent([NONE, ...MOUNTAIN_RANGES], existing?.mountainRange)}
                  format={(value) => value || 'None'}
                  onChange={(value) => setField('mountainRange', value || null)}
                />
              </View>
            ) : null}
            <View style={styles.divided}>
              <OptionPicker
                label="Pack"
                value={values.packId === null ? NONE : String(values.packId)}
                options={[NONE, ...packs.map((pack) => String(pack.id))]}
                format={(value) =>
                  packs.find((pack) => String(pack.id) === value)?.name ?? 'None'
                }
                onChange={(value) => setField('packId', value ? Number(value) : null)}
              />
            </View>
          </View>

          <View style={styles.section}>
            <TextField
              label="Notes (Optional)"
              value={values.note}
              onChangeText={(text) => setField('note', text)}
              placeholder="What do you want to remember?"
              multiline
              error={errors.note}
            />
          </View>

          {message ? (
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {message}
            </Text>
          ) : null}
          <Button label="Save Entry" onPress={save} disabled={saving} />
        </ScrollView>
      </Screen>

      <ConfirmDialog
        visible={confirm === 'delete'}
        title="Delete entry?"
        message="The entry and its photo will be removed."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          // Back to the journal: a detail screen underneath has nothing left to show.
          if (existing) {
            submit(
              () => useJournalStore.getState().remove(existing.id),
              () => navigation.popToTop(),
            );
          }
        }}
      />
      <ConfirmDialog
        visible={confirm === 'cameraDenied'}
        title="Camera access denied"
        message="You can choose a photo from your gallery instead."
        confirmLabel="Open gallery"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          choosePhoto();
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
    color: ERROR_COLOR,
    textAlign: 'center',
  },
});
