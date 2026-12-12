import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { OptionPicker } from '@/components/common/OptionPicker';
import { PillHeader } from '@/components/common/PillHeader';
import { Screen } from '@/components/common/Screen';
import { SectionHeader } from '@/components/common/SectionHeader';
import { TextField } from '@/components/common/TextField';
import { PhotoPickerHeader } from '@/components/gear/PhotoPickerHeader';
import { GEAR_CATEGORIES, WEIGHT_CLASSES, WEIGHT_UNITS } from '@/constants/gear';
import {
  photoUri,
  pickFromCamera,
  pickFromGallery,
  recoverPendingPhoto,
} from '@/services/imageService';
import { CURRENCY_SYMBOLS } from '@/constants/settings';
import { useGearStore } from '@/store/gearStore';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type {
  GearFormErrors,
  GearFormValues,
  GearItem,
  RootStackParamList,
} from '@/types';
import { validateGearInput } from '@/utils/validation';

function initialValues(item: GearItem | undefined): GearFormValues {
  return {
    name: item?.name ?? '',
    brand: item?.brand ?? '',
    category: item?.category ?? 'Other',
    // Stored weights are whole grams, so editing starts in grams without any rounding.
    weightText: item ? String(item.weightGrams) : '',
    weightUnit: 'g',
    priceText: item && item.price !== null ? item.price.toFixed(2) : '',
    weightClass: item?.weightClass ?? 'Base Weight',
    notes: item?.notes ?? '',
    photoPath: item?.photoPath ?? null,
  };
}

/** The error shown under each text field is cleared as soon as that field changes. */
const ERROR_KEY: Partial<Record<keyof GearFormValues, keyof GearFormErrors>> = {
  name: 'name',
  brand: 'brand',
  weightText: 'weight',
  weightUnit: 'weight',
  priceText: 'price',
  notes: 'notes',
};

export function GearFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'GearForm'>) {
  const { styles, colors } = useStyles();
  const currency = useSettingsStore((state) => state.settings.currency);
  const gearId = route.params.mode === 'edit' ? route.params.gearId : null;
  // Looked up once: the form keeps its own copy, so deleting the item does not blank the screen.
  const [existing] = useState(() =>
    useGearStore.getState().items.find((item) => item.id === gearId),
  );
  const [values, setValues] = useState(() => initialValues(existing));
  const [newPhotoUri, setNewPhotoUri] = useState<string | null>(null);
  const [errors, setErrors] = useState<GearFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'cameraDenied' | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    recoverPendingPhoto().then(
      (photo) => photo && setNewPhotoUri(photo.uri),
      (error: unknown) => console.warn('Could not recover a pending photo', error),
    );
  }, []);

  const setField = <K extends keyof GearFormValues>(key: K, value: GearFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    const errorKey = ERROR_KEY[key];
    if (errorKey) setErrors((current) => ({ ...current, [errorKey]: undefined }));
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
    setField('photoPath', null);
  };

  /** Runs one write at a time and leaves the screen when it succeeds. */
  const submit = async (write: () => Promise<boolean>) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setMessage(null);
    if (await write()) {
      // The user may already have left with the system back button.
      if (navigation.isFocused()) navigation.goBack();
      return;
    }
    busy.current = false;
    setSaving(false);
    setMessage(useGearStore.getState().lastError);
  };

  const save = () => {
    const result = validateGearInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const { add, update } = useGearStore.getState();
    submit(() =>
      existing ? update(existing.id, result.value, newPhotoUri) : add(result.value, newPhotoUri),
    );
  };

  const goBack = () => navigation.goBack();

  if (gearId !== null && !existing) {
    return (
      <Screen>
        <PillHeader title="Edit item" onBack={goBack} />
        <EmptyState icon="alert-circle-outline" title="Item not found" message="It may be gone." />
      </Screen>
    );
  }

  const shownPhoto = newPhotoUri ?? (values.photoPath ? photoUri(values.photoPath) : null);

  return (
    // Android is edge-to-edge, so the window does not resize for the keyboard by itself.
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen>
        <PillHeader
          title={existing ? 'Edit item' : 'New item'}
          onBack={goBack}
          actions={
            existing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete item"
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
            onCamera={takePhoto}
            onGallery={choosePhoto}
            onRemove={removePhoto}
          />

          <SectionHeader title="Basic Info" />
          <View style={styles.section}>
            <TextField
              label="Item Name*"
              value={values.name}
              onChangeText={(text) => setField('name', text)}
              error={errors.name}
            />
            <View style={styles.divided}>
              <TextField
                label="Brand"
                value={values.brand}
                onChangeText={(text) => setField('brand', text)}
                error={errors.brand}
              />
            </View>
            <View style={[styles.divided, styles.weightRow]}>
              <View style={styles.weight}>
                <TextField
                  label="Weight*"
                  value={values.weightText}
                  onChangeText={(text) => setField('weightText', text)}
                  keyboardType={values.weightUnit === 'g' ? 'number-pad' : 'decimal-pad'}
                  error={errors.weight}
                />
              </View>
              <View style={styles.unit}>
                <OptionPicker
                  label="Unit"
                  value={values.weightUnit}
                  options={WEIGHT_UNITS}
                  onChange={(unit) => setField('weightUnit', unit)}
                />
              </View>
            </View>
            <View style={styles.divided}>
              <TextField
                label={`Price (${CURRENCY_SYMBOLS[currency]})`}
                value={values.priceText}
                onChangeText={(text) => setField('priceText', text)}
                keyboardType="decimal-pad"
                error={errors.price}
              />
            </View>
          </View>

          <SectionHeader title="Extra Info" />
          <View style={styles.section}>
            <OptionPicker
              label="Category*"
              value={values.category}
              options={GEAR_CATEGORIES}
              onChange={(category) => setField('category', category)}
            />
            <View style={styles.divided}>
              <OptionPicker
                label="Weight Class*"
                value={values.weightClass}
                options={WEIGHT_CLASSES}
                onChange={(weightClass) => setField('weightClass', weightClass)}
              />
            </View>
          </View>

          <SectionHeader title="Notes" />
          <View style={styles.section}>
            <TextField
              label="Notes (Optional)"
              value={values.notes}
              onChangeText={(text) => setField('notes', text)}
              placeholder="Add details about fit, season, or usage"
              multiline
              error={errors.notes}
            />
          </View>

          {message ? (
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {message}
            </Text>
          ) : null}
          <Button label="Save Item" onPress={save} disabled={saving} />
        </ScrollView>
      </Screen>

      <ConfirmDialog
        visible={confirm === 'delete'}
        title="Delete item?"
        message="It will also be removed from every pack that contains it."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (existing) submit(() => useGearStore.getState().remove(existing.id));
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
  weightRow: {
    flexDirection: 'row',
  },
  weight: {
    flex: 1,
  },
  unit: {
    width: 100,
    borderLeftWidth: 1,
    borderLeftColor: colors.cardBorder,
  },
  message: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
}));
