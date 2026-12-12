import { useMemo } from 'react';
import { create } from 'zustand';

import { createGear, deleteGear, listGear, updateGear } from '@/storage/gearRepository';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import type { GearInput, GearItem, WeightSummary } from '@/types';
import { computeWeightSummary } from '@/utils/weight';

import { usePackStore } from './packStore';

interface GearState {
  items: GearItem[];
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** The write actions resolve to false, and set lastError, when nothing was saved. */
  add: (input: GearInput, newPhotoUri?: string | null) => Promise<boolean>;
  update: (id: number, input: GearInput, newPhotoUri?: string | null) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
}

const byName = (a: GearItem, b: GearItem) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id;

/** Imports the new photo (if any), writes the row, and removes the copy again if that fails. */
async function writeWithPhoto(
  input: GearInput,
  newPhotoUri: string | null | undefined,
  write: (input: GearInput) => Promise<GearItem>,
): Promise<GearItem> {
  const imported = newPhotoUri ? await importPhoto(newPhotoUri, 'gear') : null;
  try {
    const item = await write(imported ? { ...input, photoPath: imported } : input);
    if (newPhotoUri) deleteQuietly(newPhotoUri);
    return item;
  } catch (error) {
    if (imported) deletePhoto(imported);
    throw error;
  }
}

export const useGearStore = create<GearState>()((set, get) => {
  const fail = (message: string, error: unknown) => {
    console.error(message, error);
    set({ lastError: message });
    return false;
  };

  return {
    items: [],
    lastError: null,

    async hydrate() {
      try {
        const items = await listGear();
        set({ items: items.sort(byName), lastError: null });
      } catch (error) {
        fail('Could not load your gear.', error);
        throw error;
      }
    },

    async add(input, newPhotoUri) {
      try {
        const item = await writeWithPhoto(input, newPhotoUri, createGear);
        set({ items: [...get().items, item].sort(byName), lastError: null });
        return true;
      } catch (error) {
        return fail('Could not save the item.', error);
      }
    },

    async update(id, input, newPhotoUri) {
      const oldPhoto = get().items.find((item) => item.id === id)?.photoPath;
      try {
        const saved = await writeWithPhoto(input, newPhotoUri, (value) => updateGear(id, value));
        set({
          items: get()
            .items.map((item) => (item.id === id ? saved : item))
            .sort(byName),
          lastError: null,
        });
        if (oldPhoto && oldPhoto !== saved.photoPath) deletePhoto(oldPhoto);
        return true;
      } catch (error) {
        return fail('Could not save the item.', error);
      }
    },

    async remove(id) {
      const photo = get().items.find((item) => item.id === id)?.photoPath;
      try {
        await deleteGear(id);
      } catch (error) {
        return fail('Could not delete the item.', error);
      }
      set({ items: get().items.filter((item) => item.id !== id), lastError: null });
      usePackStore.getState().dropGear(id);
      if (photo) deletePhoto(photo);
      return true;
    },
  };
});

export function useWeightSummary(): WeightSummary {
  const items = useGearStore((state) => state.items);
  return useMemo(() => computeWeightSummary(items), [items]);
}
