import { MAX_NOTE_LENGTH } from '@/constants/limits';
import { insertEntryAndClearActiveQuest } from '@/storage/journalRepository';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import type { Coords, JournalEntry, Sidequest } from '@/types';
import { nowIso } from '@/utils/date';

export interface CompleteQuestInput {
  sidequest: Sidequest;
  /** The picker's cache file. */
  sourceUri: string;
  note: string | null;
  coords: Coords | null;
  /** The pack taken on the quest, if the user chose one. */
  packId: number | null;
}

/**
 * Saves the photo and the journal entry and ends the active quest. When the entry cannot be
 * written, the copied photo is removed again, the quest stays active and the error is rethrown.
 */
export async function completeQuest({
  sidequest,
  sourceUri,
  note,
  coords,
  packId,
}: CompleteQuestInput): Promise<JournalEntry> {
  const photoPath = await importPhoto(sourceUri, 'journal');
  let entry: JournalEntry;
  try {
    entry = await insertEntryAndClearActiveQuest({
      sidequestId: sidequest.id,
      title: sidequest.title,
      questDescription: sidequest.description,
      mountainRange: null,
      packId,
      photoPath,
      completedAt: nowIso(),
      latitude: coords?.latitude ?? null,
      longitude: coords?.longitude ?? null,
      note: note?.trim().slice(0, MAX_NOTE_LENGTH) || null,
    });
  } catch (error) {
    deletePhoto(photoPath);
    throw error;
  }
  deleteQuietly(sourceUri);
  return entry;
}
