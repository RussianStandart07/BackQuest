import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { CustomQuestList } from '@/components/quests/CustomQuestList';
import { QuestCard } from '@/components/quests/QuestCard';
import { useActiveSidequest, useQuestStore } from '@/store/questStore';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';

export function SidequestsScreen() {
  const { styles } = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const candidate = useQuestStore((state) => state.candidate);
  const isActive = useQuestStore((state) => state.active !== null);
  const lastError = useQuestStore((state) => state.lastError);
  const activeQuest = useActiveSidequest();
  const { generate, reroll, accept, abandon } = useQuestStore.getState();
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async (action: () => Promise<boolean>) => {
    setSaving(true);
    await action();
    setSaving(false);
  };

  const content = () => {
    if (isActive) {
      return (
        <>
          <Text style={styles.heading}>Active quest</Text>
          {activeQuest ? (
            <>
              <QuestCard quest={activeQuest} />
              <Button
                label="Complete"
                onPress={() =>
                  navigation.navigate('CompleteQuest', { sidequestId: activeQuest.id })
                }
                disabled={saving}
              />
            </>
          ) : (
            <Text style={styles.body}>This quest is no longer available.</Text>
          )}
          <Button
            label="Abandon"
            variant="plain"
            onPress={() => setConfirmAbandon(true)}
            disabled={saving}
          />
        </>
      );
    }
    if (candidate) {
      return (
        <>
          <QuestCard quest={candidate} />
          <Button label="Accept" onPress={() => save(accept)} disabled={saving} />
          <Button label="Reroll" variant="plain" onPress={reroll} disabled={saving} />
        </>
      );
    }
    return (
      <>
        <EmptyState
          icon="compass"
          title="Find your next sidequest"
          message="Get a random challenge for your next trip in the Slovak mountains."
        />
        <Button label="Generate" onPress={generate} />
      </>
    );
  };

  return (
    <Screen withTabBar>
      <PillHeader
        title="Sidequests"
        onSettings={() => navigation.navigate('Settings')}
      />
      <ScrollView
        // A new quest starts at the top of the card.
        key={candidate?.id ?? 'none'}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {content()}
        {lastError ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {lastError}
          </Text>
        ) : null}
        <Button
          label="+ Custom Sidequest"
          variant="plain"
          onPress={() => navigation.navigate('CustomQuestForm', { mode: 'create' })}
        />
        <CustomQuestList
          onEdit={(questId) => navigation.navigate('CustomQuestForm', { mode: 'edit', questId })}
        />
      </ScrollView>

      <ConfirmDialog
        visible={confirmAbandon}
        title="Abandon quest?"
        message="You can generate a new one afterwards."
        confirmLabel="Abandon"
        destructive
        onCancel={() => setConfirmAbandon(false)}
        onConfirm={() => {
          setConfirmAbandon(false);
          save(abandon);
        }}
      />
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  content: {
    flexGrow: 1,
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  heading: {
    ...typography.button,
    color: colors.textMuted,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  error: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
