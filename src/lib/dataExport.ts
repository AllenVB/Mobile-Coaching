import { Directory, File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

import { API_BASE_URL } from '@/lib/client'
import { todayIso } from '@/lib/workout'

/**
 * "Verilerimi indir" (KVKK article 11): the server packs everything it keeps about the member into one ZIP. The phone
 * downloads it with the session token into its cache and opens the share sheet (save to Files, send by e-mail).
 */
export async function downloadMyData(token: string): Promise<void> {
  if (Platform.OS === 'web') throw new Error('Verilerini indirmek için uygulamayı telefonda kullan.')
  const folder = new Directory(Paths.cache, 'verilerim')
  if (!folder.exists) folder.create()
  const target = new File(folder, `verilerim-${todayIso()}.zip`)
  let file: File
  try {
    file = await File.downloadFileAsync(`${API_BASE_URL}/api/member/me/export`, target, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/zip' },
      idempotent: true,
    })
  } catch {
    // The server answers 429 when the member downloaded a little while ago; any other failure reads the same to them.
    throw new Error('Dosya indirilemedi. Kısa süre önce indirdiysen biraz sonra tekrar dene; bağlantını da kontrol et.')
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu telefonda paylaşma açılamadı.')
  await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: 'Verilerim' })
}
