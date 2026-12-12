export interface JournalEntry {
  id: number;
  sidequestId: string | null; // null = standalone entry
  title: string;              // trimmed, 1..MAX_NAME_LENGTH; starts as the quest title
  questDescription: string | null;  // snapshot of the linked quest
  mountainRange: string | null;     // standalone entries only; linked entries use the quest's range
  packId: number | null;      // FK → packs.id ON DELETE SET NULL
  photoPath: string | null;   // RELATIVE to Paths.document, e.g. "journal/1752485531000-a3f9.jpg"
  completedAt: string;        // ISO UTC
  latitude: number | null;
  longitude: number | null;   // null together with latitude
  note: string | null;        // ≤ MAX_NOTE_LENGTH
}
export type JournalEntryInput = Omit<JournalEntry, 'id'>;
export interface Coords { latitude: number; longitude: number }
