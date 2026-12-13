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
import { entryPlace, questById } from '@/data/sidequests';
import { photoUri } from '@/services/imageService';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useJournalStore } from '@/store/journalStore';
import { usePackLoadout } from '@/store/packSelectors';
import { usePackStore } from '@/store/packStore';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';
import { formatJournalDate } from '@/utils/date';
import { formatGramsAndKg } from '@/utils/weight';

export function JournalDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'JournalDetail'>) {
  const { styles, colors } = useStyles();
  const { entryId } = route.params;
  const entry = useJournalStore((state) => state.entries.find((item) => item.id === entryId));
  const customQuests = useCustomQuestStore((state) => state.quests);
  const pack = usePackStore((state) => state.packs.find((item) => item.id === entry?.packId));
  // Ids start at 1, so 0 is a pack without anything in it.
  const packWeight = usePackLoadout(entry?.packId ?? 0).plannedGrams;
  const weightFormat = useSettingsStore((state) => state.settings.weightFormat);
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
  // Distance, elevation and the like belong to the linked sidequest, also a deleted one.
  const quest = entry.sidequestId === null ? null : questById(entry.sidequestId, customQuests);
  const { mountainRange, region } = entryPlace(entry, customQuests);
  const details = [
    ['Date', formatJournalDate(entry.completedAt)],
    ['Sidequest', quest?.title],
    ['Theme', quest?.theme],
    ['Difficulty', quest?.difficulty],
    ['Place', quest?.place],
    ['Mountain range', mountainRange],
    ['Region', region],
    ['Elevation', quest ? `${String(quest.elevationM).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} m` : null],
    ['Distance', quest ? `≈ ${quest.distanceKm} km` : null],
    ['Duration', quest ? (quest.days === 1 ? 'Day hike' : `${quest.days} days`) : null],
    ['Coordinates', latitude !== null && longitude !== null ? formatCoords({ latitude, longitude }) : null],
    ['Pack', pack ? `${pack.name} · ${formatGramsAndKg(packWeight, weightFormat)}` : null],
  ].filter((detail): detail is [string, string] => Boolean(detail[1]));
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
        <View style={styles.details}>
          {details.map(([label, value]) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: ${value}`}
              style={styles.detail}
            >
              <Text style={styles.label}>{label}</Text>
              <Text selectable style={styles.value}>
                {value}
              </Text>
            </View>
          ))}
        </View>
        {quest?.note ? <Text style={styles.body}>{quest.note}</Text> : null}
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
  details: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.field,
  },
  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: {
    fontSize: 14,
    color: colors.textMuted,
  },
  value: {
    ...typography.body,
    flex: 1,
    textAlign: 'right',
    color: colors.text,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
