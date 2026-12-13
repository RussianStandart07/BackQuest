import { create } from 'zustand';

import { offeredQuests, questById } from '@/data/sidequests';
import { clearActiveQuest, getActiveQuest, setActiveQuest } from '@/storage/questRepository';
import type { ActiveQuest, Sidequest } from '@/types';
import { nowIso } from '@/utils/date';
import { pickRandomQuest } from '@/utils/questPicker';

import { useCustomQuestStore } from './customQuestStore';

interface QuestState {
  /** The generated quest that has not been accepted; kept in memory only. */
  candidate: Sidequest | null;
  active: ActiveQuest | null;
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** Generate and reroll do nothing while a quest is active. */
  generate: () => void;
  reroll: () => void;
  /** The write actions resolve to false when nothing was saved. */
  accept: () => Promise<boolean>;
  abandon: () => Promise<boolean>;
  /** Store only: for after completion, which deletes the row itself. */
  clearActive: () => void;
}

export const useQuestStore = create<QuestState>()((set, get) => {
  const fail = (message: string, error: unknown) => {
    console.error(message, error);
    set({ lastError: message });
    return false;
  };

  const pick = (excludeIds: string[]) => {
    if (get().active) return;
    const pool = offeredQuests(useCustomQuestStore.getState().quests);
    set({ candidate: pickRandomQuest(pool, excludeIds), lastError: null });
  };

  return {
    candidate: null,
    active: null,
    lastError: null,

    async hydrate() {
      try {
        const active = await getActiveQuest();
        set({ candidate: null, active, lastError: null });
      } catch (error) {
        fail('Could not load your sidequest.', error);
        throw error;
      }
    },

    generate() {
      pick([]);
    },

    reroll() {
      const { candidate } = get();
      pick(candidate ? [candidate.id] : []);
    },

    async accept() {
      const { candidate, active } = get();
      if (!candidate || active) return false;
      const quest: ActiveQuest = { sidequestId: candidate.id, acceptedAt: nowIso() };
      try {
        await setActiveQuest(quest.sidequestId, quest.acceptedAt);
      } catch (error) {
        return fail('Could not accept the quest.', error);
      }
      set({ candidate: null, active: quest, lastError: null });
      return true;
    },

    async abandon() {
      try {
        await clearActiveQuest();
      } catch (error) {
        return fail('Could not abandon the quest.', error);
      }
      set({ active: null, lastError: null });
      return true;
    },

    clearActive() {
      set({ active: null });
    },
  };
});

// A custom quest can be edited or deleted while it is the candidate.
useCustomQuestStore.subscribe(({ quests }) => {
  const { candidate } = useQuestStore.getState();
  if (!candidate?.custom) return;
  const current = offeredQuests(quests).find((quest) => quest.id === candidate.id) ?? null;
  if (current !== candidate) useQuestStore.setState({ candidate: current });
});

/** The details of the active quest. */
export function useActiveSidequest(): Sidequest | null {
  const id = useQuestStore((state) => state.active?.sidequestId);
  const custom = useCustomQuestStore((state) => state.quests);
  return id === undefined ? null : questById(id, custom);
}
