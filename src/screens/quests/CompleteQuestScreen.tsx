import { StackActions } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { PhotoPickerHeader } from '@/components/gear/PhotoPickerHeader';
import { formatCoords } from '@/components/journal/JournalCard';
import { PackPicker } from '@/components/journal/PackPicker';
import { MAX_NOTE_LENGTH } from '@/constants/limits';
import { questById } from '@/data/sidequests';
import { completeQuest } from '@/services/completeQuestService';
import { pickFromCamera, pickFromGallery, recoverPendingPhoto } from '@/services/imageService';
import { getCoordsOrNull } from '@/services/locationService';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useJournalStore } from '@/store/journalStore';
import { useQuestStore } from '@/store/questStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { Coords, RootStackParamList } from '@/types';

/** `undefined` while the position is still being looked up. */
function locationStatus(coords: Coords | null | undefined): string {
  if (coords === undefined) return 'Getting your location…';
  if (coords === null) return 'Location unavailable. The entry will be saved without it.';
  return `Location: ${formatCoords(coords)}`;
}

export function CompleteQuestScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'CompleteQuest'>) {
  const { styles } = useStyles();
  const { sidequestId } = route.params;
  // Looked up once: completing clears the active quest, which must not blank the screen.
  const [quest] = useState(() =>
    useQuestStore.getState().active?.sidequestId === sidequestId
      ? questById(sidequestId, useCustomQuestStore.getState().quests)
      : null,
  );
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [packId, setPackId] = useState<number | null>(null);
  const [coords, setCoords] = useState<Coords | null | undefined>(undefined);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);
  const busy = useRef(false);
  const coordsRequest = useRef<Promise<Coords | null> | null>(null);

  useEffect(() => {
    recoverPendingPhoto().then(
      (recovered) => recovered && setPhoto((current) => current ?? recovered.uri),
      (error: unknown) => console.warn('Could not recover a pending photo', error),
    );
    coordsRequest.current = getCoordsOrNull();
    coordsRequest.current.then(setCoords);
  }, []);

  const takePhoto = async () => {
    setMessage(null);
    try {
      const result = await pickFromCamera();
      if (!result) return;
      if ('permissionDenied' in result) {
        setCameraDenied(true);
        return;
      }
      setPhoto(result.uri);
    } catch (error) {
      console.warn('Camera failed', error);
      setMessage('Could not open the camera.');
    }
  };

  const choosePhoto = async () => {
    setMessage(null);
    try {
      const result = await pickFromGallery();
      if (result) setPhoto(result.uri);
    } catch (error) {
      console.warn('Gallery failed', error);
      setMessage('Could not open the gallery.');
    }
  };

  const save = async () => {
    if (busy.current || !quest || !photo) return;
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const entry = await completeQuest({
        sidequest: quest,
        sourceUri: photo,
        note,
        packId,
        // The lookup never rejects and gives up after a timeout, so this cannot block for long.
        coords: await coordsRequest.current,
      });
      useQuestStore.getState().clearActive();
      useJournalStore.getState().addEntry(entry);
      // The user may already have left with the system back button.
      if (navigation.isFocused()) {
        navigation.dispatch(StackActions.popTo('Tabs', { screen: 'Journal' }));
      }
    } catch (error) {
      console.error('Could not save the journal entry.', error);
      busy.current = false;
      setSaving(false);
      setMessage('Could not save your journal entry.');
    }
  };

  const goBack = () => navigation.goBack();

  if (!quest) {
    return (
      <Screen>
        <PillHeader title="Complete quest" onBack={goBack} />
        <EmptyState
          icon="alert-circle-outline"
          title="Quest not active"
          message="Accept a sidequest before completing it."
        />
      </Screen>
    );
  }

  return (
    // Android is edge-to-edge, so the window does not resize for the keyboard by itself.
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen>
        <PillHeader title="Complete quest" onBack={goBack} />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text accessibilityRole="header" style={styles.title}>
            {quest.title}
          </Text>
          <Text style={styles.body}>{quest.description}</Text>

          <PhotoPickerHeader
            uri={photo}
            imageLabel="Quest photo"
            onCamera={takePhoto}
            onGallery={choosePhoto}
            onRemove={() => setPhoto(null)}
          />

          <View style={styles.section}>
            <PackPicker value={packId} onChange={setPackId} />
          </View>

          <View style={styles.section}>
            <TextField
              label="Note (Optional)"
              value={note}
              onChangeText={setNote}
              placeholder="What do you want to remember?"
              maxLength={MAX_NOTE_LENGTH}
              multiline
            />
          </View>

          <Text accessibilityLiveRegion="polite" style={styles.status}>
            {locationStatus(coords)}
          </Text>

          {message ? (
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {message}
            </Text>
          ) : null}
          <Button label="Save" onPress={save} disabled={!photo || saving} />
        </ScrollView>
      </Screen>

      <ConfirmDialog
        visible={cameraDenied}
        title="Camera access denied"
        message="You can choose a photo from your gallery instead."
        confirmLabel="Open gallery"
        onCancel={() => setCameraDenied(false)}
        onConfirm={() => {
          setCameraDenied(false);
          choosePhoto();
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
  title: {
    ...typography.title,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  section: {
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  status: {
    fontSize: 14,
    color: colors.textMuted,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
