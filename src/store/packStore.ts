import { create } from 'zustand';

import {
  addItem,
  createPack,
  deletePack,
  listPackItems,
  listPacks,
  removeItem,
  setPacked,
  updatePack,
} from '@/storage/packRepository';
import type { Pack, PackInput, PackItem } from '@/types';

import { useJournalStore } from './journalStore';

interface PackState {
  packs: Pack[];
  /** The memberships of all packs. */
  rows: PackItem[];
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** The write actions resolve to false, and set lastError, when nothing was saved. */
  create: (input: PackInput) => Promise<boolean>;
  update: (id: number, input: PackInput) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
  setItemInPack: (packId: number, gearId: number, inPack: boolean) => Promise<boolean>;
  togglePacked: (packId: number, gearId: number) => Promise<boolean>;
  /** Forgets a deleted gear item; its rows are already gone from the database (cascade). */
  dropGear: (gearId: number) => void;
}

const isRow = (packId: number, gearId: number) => (row: PackItem) =>
  row.packId === packId && row.gearItemId === gearId;

export const usePackStore = create<PackState>()((set, get) => {
  const fail = (message: string, error: unknown) => {
    console.error(message, error);
    set({ lastError: message });
    return false;
  };

  return {
    packs: [],
    rows: [],
    lastError: null,

    async hydrate() {
      try {
        const [packs, rows] = await Promise.all([listPacks(), listPackItems()]);
        set({ packs, rows, lastError: null });
      } catch (error) {
        fail('Could not load your packs.', error);
        throw error;
      }
    },

    async create(input) {
      try {
        const pack = await createPack(input);
        set({ packs: [...get().packs, pack], lastError: null });
        return true;
      } catch (error) {
        return fail('Could not save the pack.', error);
      }
    },

    async update(id, input) {
      try {
        const saved = await updatePack(id, input);
        set({ packs: get().packs.map((pack) => (pack.id === id ? saved : pack)), lastError: null });
        return true;
      } catch (error) {
        return fail('Could not save the pack.', error);
      }
    },

    async remove(id) {
      try {
        await deletePack(id);
      } catch (error) {
        return fail('Could not delete the pack.', error);
      }
      set({
        packs: get().packs.filter((pack) => pack.id !== id),
        rows: get().rows.filter((row) => row.packId !== id),
        lastError: null,
      });
      useJournalStore.getState().unlinkPack(id);
      return true;
    },

    async setItemInPack(packId, gearId, inPack) {
      try {
        if (inPack) {
          const added = await addItem(packId, gearId);
          const rows = get().rows.filter((row) => row.id !== added.id);
          set({ rows: [...rows, added], lastError: null });
        } else {
          await removeItem(packId, gearId);
          const match = isRow(packId, gearId);
          set({ rows: get().rows.filter((row) => !match(row)), lastError: null });
        }
        return true;
      } catch (error) {
        return fail('Could not update the pack.', error);
      }
    },

    async togglePacked(packId, gearId) {
      const match = isRow(packId, gearId);
      // An item that is not in the state is written as packed; the repository rejects it.
      const packed = !get().rows.find(match)?.isPacked;
      try {
        await setPacked(packId, gearId, packed);
        set({
          rows: get().rows.map((row) => (match(row) ? { ...row, isPacked: packed } : row)),
          lastError: null,
        });
        return true;
      } catch (error) {
        return fail('Could not update the checklist.', error);
      }
    },

    dropGear(gearId) {
      set({ rows: get().rows.filter((row) => row.gearItemId !== gearId) });
    },
  };
});
