export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestTheme =
  | 'Nature' | 'Photography' | 'Mindfulness' | 'Fitness' | 'Exploration' | 'Camp Life';

/** Static entry bundled in src/data/sidequests.json. Never written to SQLite. */
export interface Sidequest {
  id: string;                 // "q-001" … "q-024", unique
  title: string;
  description: string;
  theme: QuestTheme;
  difficulty: QuestDifficulty;
}

/** The single accepted quest (persisted). */
export interface ActiveQuest {
  sidequestId: string;
  acceptedAt: string;         // ISO UTC
}
