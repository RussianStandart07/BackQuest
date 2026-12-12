export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestTheme =
  | 'Nature' | 'Photography' | 'Mindfulness' | 'Fitness' | 'Exploration' | 'Camp Life';

export type QuestRegion = 'Western & Central' | 'Eastern & Southern' | 'Higher Ranges';

/** Static entry bundled in src/data/sidequests.json. Never written to SQLite. */
export interface Sidequest {
  id: string;                 // "q-001" … "q-035", unique
  title: string;
  description: string;
  theme: QuestTheme;
  difficulty: QuestDifficulty;
  place: string;              // destination, Slovak proper name with diacritics
  mountainRange: string;      // e.g. "Malé Karpaty"
  region: QuestRegion;
  elevationM: number;         // metres above sea level, integer
  distanceKm: number;         // approximate total walking distance
  days: number;               // 1..3; nights = days - 1
  note: string | null;        // access, protection or safety note
}

/** The single accepted quest (persisted). */
export interface ActiveQuest {
  sidequestId: string;
  acceptedAt: string;         // ISO UTC
}
