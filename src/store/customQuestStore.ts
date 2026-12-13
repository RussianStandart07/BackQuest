import { create } from 'zustand';

import {
  createCustomQuest,
  deleteCustomQuest,
  listCustomQuests,
  updateCustomQuest,
} from '@/storage/customQuestRepository';
import type { CustomQuestInput, CustomSidequest } from '@/types';

interface CustomQuestState {
  /** Oldest first, deleted ones included: offeredQuests() leaves those out. */
  quests: CustomSidequest[];
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** The write actions resolve to false, and set lastError, when nothing was saved. */
  create: (input: CustomQuestInput) => Promise<boolean>;
  update: (id: string, input: CustomQuestInput) => Promise<boolean>;
  /** Refuses to delete the active quest. */
  remove: (id: string) => Promise<boolean>;
}

export const ACTIVE_QUEST_MESSAGE = 'This quest is active. Abandon it first.';

export const useCustomQuestStore = create<CustomQuestState>()((set, get) => {
  const fail = (message: string, error: unknown) => {
    console.error(message, error);
    set({ lastError: message });
    return false;
  };
  const replace = (id: string, saved: CustomSidequest) =>
    get().quests.map((quest) => (quest.id === id ? saved : quest));

  return {
    quests: [],
    lastError: null,

    async hydrate() {
      try {
        set({ quests: await listCustomQuests(), lastError: null });
      } catch (error) {
        fail('Could not load your sidequests.', error);
        throw error;
      }
    },

    async create(input) {
      try {
        const quest = await createCustomQuest(input);
        set({ quests: [...get().quests, quest], lastError: null });
        return true;
      } catch (error) {
        return fail('Could not save the sidequest.', error);
      }
    },

    async update(id, input) {
      try {
        const saved = await updateCustomQuest(id, input);
        set({ quests: replace(id, saved), lastError: null });
        return true;
      } catch (error) {
        return fail('Could not save the sidequest.', error);
      }
    },

    async remove(id) {
      let deletedAt: string | null;
      try {
        deletedAt = await deleteCustomQuest(id);
      } catch (error) {
        return fail('Could not delete the sidequest.', error);
      }
      if (deletedAt === null) {
        set({ lastError: ACTIVE_QUEST_MESSAGE });
        return false;
      }
      set({
        quests: get().quests.map((quest) => (quest.id === id ? { ...quest, deletedAt } : quest)),
        lastError: null,
      });
      return true;
    },
  };
});
