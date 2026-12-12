import { create } from 'zustand';

import {
  createEntry,
  deleteEntry,
  listEntries,
  updateEntry,
} from '@/storage/journalRepository';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import type { JournalEntry, JournalEntryInput } from '@/types';

interface JournalState {
  /** Newest first. */
  entries: JournalEntry[];
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** Store only: the entry has already been saved by completeQuest. */
  addEntry: (entry: JournalEntry) => void;
  /** The write actions resolve to false, and set lastError, when nothing was saved. */
  create: (input: JournalEntryInput, newPhotoUri?: string | null) => Promise<boolean>;
  update: (id: number, input: JournalEntryInput, newPhotoUri?: string | null) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
  /** Store only: a deleted pack is already unlinked in the database (ON DELETE SET NULL). */
  unlinkPack: (packId: number) => void;
}

/** The order of listEntries. */
const newestFirst = (a: JournalEntry, b: JournalEntry) =>
  b.completedAt.localeCompare(a.completedAt) || b.id - a.id;

/** Imports the new photo (if any), writes the row, and removes the copy again if that fails. */
async function writeWithPhoto(
  input: JournalEntryInput,
  newPhotoUri: string | null | undefined,
  write: (input: JournalEntryInput) => Promise<JournalEntry>,
): Promise<JournalEntry> {
  const imported = newPhotoUri ? await importPhoto(newPhotoUri, 'journal') : null;
  try {
    const entry = await write(imported ? { ...input, photoPath: imported } : input);
    if (newPhotoUri) deleteQuietly(newPhotoUri);
    return entry;
  } catch (error) {
    if (imported) deletePhoto(imported);
    throw error;
  }
}

export const useJournalStore = create<JournalState>()((set, get) => {
  const fail = (message: string, error: unknown) => {
    console.error(message, error);
    set({ lastError: message });
    return false;
  };

  return {
    entries: [],
    lastError: null,

    async hydrate() {
      try {
        set({ entries: await listEntries(), lastError: null });
      } catch (error) {
        fail('Could not load your journal.', error);
        throw error;
      }
    },

    addEntry(entry) {
      set({ entries: [entry, ...get().entries].sort(newestFirst), lastError: null });
    },

    async create(input, newPhotoUri) {
      try {
        get().addEntry(await writeWithPhoto(input, newPhotoUri, createEntry));
        return true;
      } catch (error) {
        return fail('Could not save the entry.', error);
      }
    },

    async update(id, input, newPhotoUri) {
      const oldPhoto = get().entries.find((entry) => entry.id === id)?.photoPath;
      try {
        const saved = await writeWithPhoto(input, newPhotoUri, (value) => updateEntry(id, value));
        set({
          entries: get()
            .entries.map((entry) => (entry.id === id ? saved : entry))
            .sort(newestFirst),
          lastError: null,
        });
        if (oldPhoto && oldPhoto !== saved.photoPath) deletePhoto(oldPhoto);
        return true;
      } catch (error) {
        return fail('Could not save the entry.', error);
      }
    },

    async remove(id) {
      const photo = get().entries.find((entry) => entry.id === id)?.photoPath;
      try {
        await deleteEntry(id);
      } catch (error) {
        return fail('Could not delete the entry.', error);
      }
      set({ entries: get().entries.filter((entry) => entry.id !== id), lastError: null });
      if (photo) deletePhoto(photo);
      return true;
    },

    unlinkPack(packId) {
      set({
        entries: get().entries.map((entry) =>
          entry.packId === packId ? { ...entry, packId: null } : entry,
        ),
      });
    },
  };
});
