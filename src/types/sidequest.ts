export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestTheme =
  | 'Nature' | 'Photography' | 'Mindfulness' | 'Fitness' | 'Exploration' | 'Camp Life';

export type QuestRegion = 'Western & Central' | 'Eastern & Southern' | 'Higher Ranges';

/** A bundled entry of src/data/sidequests.json (never written to SQLite), or a custom quest. */
export interface Sidequest {
  id: string;                 // "q-001" … "q-035" bundled, "c-<row id>" custom
  title: string;
  description: string;
  theme: QuestTheme | null;   // null for a custom quest
  difficulty: QuestDifficulty;
  place: string | null;       // destination, Slovak proper name; null for a custom quest
  mountainRange: string;      // e.g. "Malé Karpaty"
  region: QuestRegion;
  elevationM: number;         // metres above sea level, integer
  distanceKm: number;         // approximate total walking distance
  days: number;               // 1..30 (bundled: 1..3); nights = days - 1
  note: string | null;        // access, protection or safety note
  custom?: boolean;           // true for a quest of the user
}

/** A quest of the user, stored in the custom_sidequests table. */
export interface CustomSidequest extends Sidequest {
  custom: true;
  theme: null;
  place: null;
  note: null;
  deletedAt: string | null;   // set = not offered any more, still resolved for past entries
}

export type CustomQuestInput = Pick<
  Sidequest,
  | 'title'
  | 'description'
  | 'mountainRange'
  | 'region'
  | 'elevationM'
  | 'distanceKm'
  | 'days'
  | 'difficulty'
>;

/** The single accepted quest (persisted). */
export interface ActiveQuest {
  sidequestId: string;
  acceptedAt: string;         // ISO UTC
}
