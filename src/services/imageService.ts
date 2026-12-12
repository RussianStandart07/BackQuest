import * as ImagePicker from 'expo-image-picker';

import { PHOTO_QUALITY } from '@/constants/limits';
import { resolvePhotoUri } from '@/storage/photoStorage';

export interface PickedPhoto {
  uri: string;
}
export interface CameraDenied {
  permissionDenied: true;
}

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: PHOTO_QUALITY,
};

function toPhoto(result: ImagePicker.ImagePickerResult): PickedPhoto | null {
  return result.canceled ? null : { uri: result.assets[0].uri };
}

/** The camera permission is requested here, only once the user asks for the camera. */
export async function pickFromCamera(): Promise<PickedPhoto | CameraDenied | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { permissionDenied: true };
  return toPhoto(await ImagePicker.launchCameraAsync(OPTIONS));
}

/** The system photo picker needs no storage permission. */
export async function pickFromGallery(): Promise<PickedPhoto | null> {
  return toPhoto(await ImagePicker.launchImageLibraryAsync(OPTIONS));
}

/** Returns a photo taken just before Android destroyed the activity, if there is one. */
export async function recoverPendingPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.getPendingResultAsync();
  if (!result || 'code' in result) return null;
  return toPhoto(result);
}

/** Display URI of a stored photo. */
export function photoUri(relativePath: string): string {
  return resolvePhotoUri(relativePath);
}
