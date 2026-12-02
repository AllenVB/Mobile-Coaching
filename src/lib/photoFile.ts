import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { Platform } from 'react-native'

/** A photo ready to upload: an upright JPEG no wider or taller than the server keeps. */
export interface PickedPhoto {
  uri: string
  width: number
  height: number
}

export class PhotoPermissionError extends Error {}

/**
 * Takes a photo with the camera or picks one from the gallery, then shrinks it the way the website does before sending
 * (s2000Coaching → frontend/src/lib/shrinkImage.ts): JPEG, longest side at most `maxSide`. The server strips the
 * metadata and re-encodes anyway; shrinking first keeps uploads quick on mobile data. Null when the member cancels.
 */
export async function pickPhoto(source: 'camera' | 'library', maxSide: number, quality = 0.9): Promise<PickedPhoto | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) throw new PhotoPermissionError('Kamera izni verilmedi. Telefonun Ayarlar bölümünden izin verebilirsin.')
  } else if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) throw new PhotoPermissionError('Fotoğraflara erişim izni verilmedi. Telefonun Ayarlar bölümünden izin verebilirsin.')
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false }
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  if (result.canceled || result.assets.length === 0) return null
  const asset = result.assets[0]

  const longest = Math.max(asset.width, asset.height)
  const context = ImageManipulator.manipulate(asset.uri)
  if (longest > maxSide) {
    if (asset.width >= asset.height) context.resize({ width: maxSide })
    else context.resize({ height: maxSide })
  }
  const image = await context.renderAsync()
  const saved = await image.saveAsync({ compress: quality, format: SaveFormat.JPEG })
  return { uri: saved.uri, width: saved.width, height: saved.height }
}

/**
 * Adds a local file to a form. On the phone, React Native sends `{ uri, name, type }` as a file part; the web preview
 * has a blob: or data: address, which is read into a real Blob first.
 */
export async function appendFile(form: FormData, field: string, file: { uri: string; name: string; type: string }): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(file.uri)).blob()
    form.append(field, blob, file.name)
    return
  }
  // React Native's FormData takes this shape in place of a Blob.
  form.append(field, file as unknown as Blob)
}
