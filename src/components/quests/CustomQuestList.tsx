import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { SectionHeader } from '@/components/common/SectionHeader';
import { ACTIVE_QUEST_MESSAGE, useCustomQuestStore } from '@/store/customQuestStore';
import { useQuestStore } from '@/store/questStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { CustomSidequest } from '@/types';

/** "My sidequests": the custom quests that are not deleted. Renders nothing without any. */
export function CustomQuestList({ onEdit }: { onEdit: (questId: string) => void }) {
  const { styles, colors } = useStyles();
  const quests = useCustomQuestStore((state) => state.quests);
  const activeId = useQuestStore((state) => state.active?.sidequestId);
  const [doomed, setDoomed] = useState<CustomSidequest | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const offered = quests.filter((quest) => quest.deletedAt === null);

  if (offered.length === 0) return null;

  const askDelete = (quest: CustomSidequest) => {
    if (quest.id === activeId) {
      setMessage(ACTIVE_QUEST_MESSAGE);
      return;
    }
    setMessage(null);
    setDoomed(quest);
  };

  const remove = async (id: string) => {
    const removed = await useCustomQuestStore.getState().remove(id);
    setMessage(removed ? null : useCustomQuestStore.getState().lastError);
  };

  return (
    <View style={styles.list}>
      <SectionHeader title="My sidequests" />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {offered.map((quest) => (
        <View key={quest.id} style={styles.row}>
          <View style={styles.text}>
            <Text style={styles.title}>{quest.title}</Text>
            <Text style={styles.meta}>
              {quest.mountainRange} · {quest.difficulty}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${quest.title}`}
            hitSlop={spacing.sm}
            onPress={() => onEdit(quest.id)}
            style={styles.action}
          >
            <MaterialCommunityIcons name="pencil-outline" size={22} color={colors.accent} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${quest.title}`}
            hitSlop={spacing.sm}
            onPress={() => askDelete(quest)}
            style={styles.action}
          >
            <MaterialCommunityIcons name="delete-outline" size={22} color={colors.error} />
          </Pressable>
        </View>
      ))}

      <ConfirmDialog
        visible={doomed !== null}
        title="Delete sidequest?"
        message="It will not be generated any more. Your journal entries keep their information."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          setDoomed(null);
          if (doomed) remove(doomed.id);
        }}
      />
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  list: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.md,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  meta: {
    fontSize: 14,
    color: colors.textMuted,
  },
  action: {
    padding: spacing.sm,
  },
  message: {
    ...typography.body,
    color: colors.error,
  },
}));
