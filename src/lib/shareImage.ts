import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'
import type Svg from 'react-native-svg'

/** The story size; an iPhone draws at its own screen's density instead (3× of the view, the same on most). */
const WIDTH = 1080
const HEIGHT = 1920

/** How wide the drawing that is exported has to be on screen: at 3× this is the story size. */
export const EXPORT_WIDTH = WIDTH / 3

/** A drawing on the screen as a PNG in the share sheet (Instagram, WhatsApp, Photos). The web preview downloads it. */
export async function shareDrawing(drawing: Svg, fileName: string): Promise<void> {
  const base64 = await pngOf(drawing)
  if (Platform.OS === 'web') {
    const link = document.createElement('a')
    link.href = `data:image/png;base64,${base64}`
    link.download = fileName
    link.click()
    return
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu telefonda paylaşma açılamadı.')
  const file = new File(Paths.cache, fileName)
  if (file.exists) file.delete()
  await file.write(base64, { encoding: 'base64' })
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Antrenmanı paylaş' })
}

function pngOf(drawing: Svg): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Görsel hazırlanamadı, tekrar dene.')), 8000)
    // iOS draws the view at its own size and scales it by the screen; the others fill the size that is asked for.
    const size = Platform.OS === 'ios' ? { width: EXPORT_WIDTH, height: (EXPORT_WIDTH * HEIGHT) / WIDTH } : { width: WIDTH, height: HEIGHT }
    drawing.toDataURL((data?: string) => {
      clearTimeout(timer)
      if (data) resolve(data.replace(/\s/g, ''))
      else reject(new Error('Görsel hazırlanamadı, tekrar dene.'))
    }, size)
  })
}
