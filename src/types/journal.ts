export interface JournalEntry {
  id: number;
  sidequestId: string;
  questTitle: string;         // snapshot at completion
  questDescription: string;   // snapshot at completion
  photoPath: string;          // RELATIVE to Paths.document, e.g. "journal/1752485531000-a3f9.jpg"
  completedAt: string;        // ISO UTC
  latitude: number | null;
  longitude: number | null;   // null together with latitude
  note: string | null;        // ≤ MAX_NOTE_LENGTH
}
export type JournalEntryInput = Omit<JournalEntry, 'id'>;
export interface Coords { latitude: number; longitude: number }
