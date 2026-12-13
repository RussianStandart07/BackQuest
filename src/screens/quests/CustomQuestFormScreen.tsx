import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { FilterChips } from '@/components/common/FilterChips';
import { OptionPicker } from '@/components/common/OptionPicker';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/constants/limits';
import { MOUNTAIN_RANGES, regionOfRange } from '@/data/sidequests';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { CustomSidequest, QuestDifficulty, QuestRegion, RootStackParamList } from '@/types';
import { matchesQuery } from '@/utils/search';
import {
  validateCustomQuestInput,
  type CustomQuestFormErrors,
  type CustomQuestFormValues,
} from '@/utils/validation';

/** The picker value that stands for "not picked yet". */
const UNSET = '';
const REGIONS: QuestRegion[] = ['Western & Central', 'Eastern & Southern', 'Higher Ranges'];
const DIFFICULTIES: QuestDifficulty[] = ['Easy', 'Medium', 'Hard'];

function initialValues(quest: CustomSidequest | undefined): CustomQuestFormValues {
  return {
    title: quest?.title ?? '',
    mountainRange: quest?.mountainRange ?? '',
    region: quest?.region ?? null,
    elevationText: quest ? String(quest.elevationM) : '',
    distanceText: quest ? String(quest.distanceKm) : '',
    daysText: quest ? String(quest.days) : '',
    difficulty: quest?.difficulty ?? null,
    description: quest?.description ?? '',
  };
}

export function CustomQuestFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'CustomQuestForm'>) {
  const { styles } = useStyles();
  const questId = route.params.mode === 'edit' ? route.params.questId : null;
  const [existing] = useState(() =>
    useCustomQuestStore
      .getState()
      .quests.find((quest) => quest.id === questId && quest.deletedAt === null),
  );
  const [values, setValues] = useState(() => initialValues(existing));
  const [errors, setErrors] = useState<CustomQuestFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const setField = <K extends keyof CustomQuestFormValues>(
    key: K,
    value: CustomQuestFormValues[K],
    errorKey: keyof CustomQuestFormErrors,
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [errorKey]: undefined }));
  };

  const setRange = (mountainRange: string) => {
    setValues((current) => ({
      ...current,
      mountainRange,
      // A region that came with a catalog range does not stay behind when the range changes.
      region: regionOfRange(current.mountainRange.trim()) === null ? current.region : null,
    }));
    setErrors((current) => ({ ...current, mountainRange: undefined, region: undefined }));
  };

  const goBack = () => navigation.goBack();
  const catalogRegion = regionOfRange(values.mountainRange.trim());
  const suggestions = MOUNTAIN_RANGES.filter((range) => matchesQuery(values.mountainRange, range));

  const save = async () => {
    if (busy.current) return;
    const result = validateCustomQuestInput(values, catalogRegion);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    busy.current = true;
    setSaving(true);
    setMessage(null);
    const { create, update } = useCustomQuestStore.getState();
    const saved = await (existing ? update(existing.id, result.value) : create(result.value));
    if (saved) {
      // The user may already have left with the system back button.
      if (navigation.isFocused()) navigation.goBack();
      return;
    }
    busy.current = false;
    setSaving(false);
    setMessage(useCustomQuestStore.getState().lastError);
  };

  if (questId !== null && !existing) {
    return (
      <Screen>
        <PillHeader title="Edit sidequest" onBack={goBack} />
        <EmptyState
          icon="alert-circle-outline"
          title="Sidequest not found"
          message="It may be gone."
        />
      </Screen>
    );
  }

  return (
    // Android is edge-to-edge, so the window does not resize for the keyboard by itself.
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen>
        <PillHeader title={existing ? 'Edit sidequest' : 'New sidequest'} onBack={goBack} />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <TextField
              label="Title*"
              value={values.title}
              onChangeText={(text) => setField('title', text, 'title')}
              maxLength={MAX_NAME_LENGTH}
              error={errors.title}
            />
            <View style={styles.divided}>
              <TextField
                label="Mountain range*"
                value={values.mountainRange}
                onChangeText={setRange}
                maxLength={MAX_NAME_LENGTH}
                error={errors.mountainRange}
              />
              {suggestions.length > 0 ? (
                <View style={styles.suggestions}>
                  <FilterChips
                    chips={suggestions.map((range) => ({ value: range }))}
                    value={values.mountainRange}
                    onChange={setRange}
                  />
                </View>
              ) : null}
            </View>
            <View style={styles.divided}>
              {catalogRegion ? (
                <View style={styles.fixed}>
                  <Text style={styles.label}>Region</Text>
                  <Text style={styles.value}>{catalogRegion}</Text>
                </View>
              ) : (
                <OptionPicker<string>
                  label="Region*"
                  value={values.region ?? UNSET}
                  options={REGIONS}
                  format={(value) => value || 'Choose a region'}
                  onChange={(value) => setField('region', value as QuestRegion, 'region')}
                />
              )}
              {errors.region ? <Text style={styles.error}>{errors.region}</Text> : null}
            </View>
          </View>

          <View style={styles.section}>
            <TextField
              label="Elevation* (m)"
              value={values.elevationText}
              onChangeText={(text) => setField('elevationText', text, 'elevation')}
              keyboardType="number-pad"
              error={errors.elevation}
            />
            <View style={styles.divided}>
              <TextField
                label="Distance* (km)"
                value={values.distanceText}
                onChangeText={(text) => setField('distanceText', text, 'distance')}
                keyboardType="decimal-pad"
                error={errors.distance}
              />
            </View>
            <View style={styles.divided}>
              <TextField
                label="Duration* (days)"
                value={values.daysText}
                onChangeText={(text) => setField('daysText', text, 'days')}
                keyboardType="number-pad"
                error={errors.days}
              />
            </View>
            <View style={styles.divided}>
              <OptionPicker<string>
                label="Difficulty*"
                value={values.difficulty ?? UNSET}
                options={DIFFICULTIES}
                format={(value) => value || 'Choose a difficulty'}
                onChange={(value) =>
                  setField('difficulty', value as QuestDifficulty, 'difficulty')
                }
              />
              {errors.difficulty ? <Text style={styles.error}>{errors.difficulty}</Text> : null}
            </View>
          </View>

          <View style={styles.section}>
            <TextField
              label="Description*"
              value={values.description}
              onChangeText={(text) => setField('description', text, 'description')}
              maxLength={MAX_NOTE_LENGTH}
              multiline
              error={errors.description}
            />
          </View>

          {message ? (
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {message}
            </Text>
          ) : null}
          <Button label="Save Sidequest" onPress={save} disabled={saving} />
        </ScrollView>
      </Screen>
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
  suggestions: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  fixed: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  value: {
    ...typography.body,
    color: colors.text,
  },
  error: {
    fontSize: 13,
    color: colors.error,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
