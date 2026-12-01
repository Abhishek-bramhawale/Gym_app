import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export async function pickFromGallery(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });

  if (result.canceled || !result.assets[0]?.uri) return null;
  return compressPhoto(result.assets[0].uri);
}

export async function capturePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;

  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });

  if (result.canceled || !result.assets[0]?.uri) return null;
  return compressPhoto(result.assets[0].uri);
}

/** Gallery picker for transformation photos — supports multi-select. */
export async function pickTransformationGallery(): Promise<string[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return [];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: true,
    selectionLimit: 20,
  });

  if (result.canceled || !result.assets.length) return [];

  const uris: string[] = [];
  for (const asset of result.assets) {
    if (!asset.uri) continue;
    uris.push(await compressPhotoLarge(asset.uri));
  }
  return uris;
}

export async function captureTransformationPhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchCameraAsync({ quality: 1 });
  if (result.canceled || !result.assets[0]?.uri) return null;
  return compressPhotoLarge(result.assets[0].uri);
}

/** @deprecated Prefer pickTransformationGallery / captureTransformationPhoto */
export async function pickTransformationSource(
  source: 'camera' | 'gallery'
): Promise<string | null> {
  if (source === 'gallery') {
    const uris = await pickTransformationGallery();
    return uris[0] ?? null;
  }
  return captureTransformationPhoto();
}

export async function compressPhoto(uri: string): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 800 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
  );
  return manipulated.uri;
}

/** Transformation photos: ~2048px wide, 90% quality */
export async function compressPhotoLarge(uri: string): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 2048 } }],
    { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
  );
  return manipulated.uri;
}
