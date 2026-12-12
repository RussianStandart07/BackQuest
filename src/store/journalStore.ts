import { create } from 'zustand';

import { listEntries } from '@/storage/journalRepository';
import type { JournalEntry } from '@/types';

interface JournalState {
  /** Newest first. */
  entries: JournalEntry[];
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** Store only: the entry has already been saved by completeQuest. */
  addEntry: (entry: JournalEntry) => void;
}

export const useJournalStore = create<JournalState>()((set, get) => ({
  entries: [],
  lastError: null,

  async hydrate() {
    try {
      set({ entries: await listEntries(), lastError: null });
    } catch (error) {
      console.error('Could not load your journal.', error);
      set({ lastError: 'Could not load your journal.' });
      throw error;
    }
  },

  addEntry(entry) {
    set({ entries: [entry, ...get().entries], lastError: null });
  },
}));
