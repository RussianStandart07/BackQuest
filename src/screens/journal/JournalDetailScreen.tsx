import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SectionHeader } from '@/components/common/SectionHeader';
import { formatCoords } from '@/components/journal/JournalCard';
import { photoUri } from '@/services/imageService';
import { useJournalStore } from '@/store/journalStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';
import { formatJournalDate } from '@/utils/date';

export function JournalDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'JournalDetail'>) {
  const { styles, colors } = useStyles();
  const { entryId } = route.params;
  const entry = useJournalStore((state) => state.entries.find((item) => item.id === entryId));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busy = useRef(false);
  const goBack = () => navigation.goBack();

  const deleteEntry = async () => {
    if (busy.current) return;
    busy.current = true;
    setDeleting(true);
    setMessage(null);
    if (await useJournalStore.getState().remove(entryId)) {
      // The user may already have left with the system back button.
      if (navigation.isFocused()) navigation.goBack();
      return;
    }
    busy.current = false;
    setDeleting(false);
    setMessage(useJournalStore.getState().lastError);
  };

  if (!entry) {
    return (
      <Screen>
        <PillHeader title="Entry" onBack={goBack} />
        {/* While this screen deletes the entry, there is nothing to report. */}
        {deleting ? null : (
          <EmptyState icon="alert-circle-outline" title="Entry not found" message="It may be gone." />
        )}
      </Screen>
    );
  }

  const { latitude, longitude } = entry;
  const actions = [
    {
      label: 'Edit entry',
      icon: 'pencil-outline',
      onPress: () => navigation.navigate('JournalForm', { mode: 'edit', entryId }),
    },
    { label: 'Delete entry', icon: 'delete-outline', onPress: () => setConfirmDelete(true) },
  ] as const;

  return (
    <Screen>
      <PillHeader
        title={entry.title}
        onBack={goBack}
        actions={actions.map(({ label, icon, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={deleting}
            hitSlop={spacing.sm}
            onPress={onPress}
          >
            <MaterialCommunityIcons name={icon} size={26} color={colors.text} />
          </Pressable>
        ))}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {entry.photoPath ? (
          <View style={styles.photo}>
            <Image
              accessibilityLabel="Journal photo"
              source={{ uri: photoUri(entry.photoPath) }}
              resizeMode="contain"
              style={styles.image}
            />
          </View>
        ) : null}
        {entry.questDescription ? (
          <Text style={styles.body}>{entry.questDescription}</Text>
        ) : null}
        <Text style={styles.meta}>{formatJournalDate(entry.completedAt)}</Text>
        {latitude !== null && longitude !== null ? (
          <Text selectable style={styles.meta}>
            {formatCoords({ latitude, longitude })}
          </Text>
        ) : null}
        {entry.note ? (
          <>
            <SectionHeader title="Note" />
            <Text style={styles.body}>{entry.note}</Text>
          </>
        ) : null}
        {message ? (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete entry?"
        message="The entry and its photo will be removed."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteEntry();
        }}
      />
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  content: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  photo: {
    height: 360,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  meta: {
    fontSize: 14,
    color: colors.textMuted,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
