import { File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

import { planHtml, type PlanHtmlInput } from '@/lib/planHtml'

/**
 * The plan as a PDF in the share sheet (save to Files, send on WhatsApp, print). The phone draws the page itself
 * (`planHtml`), so it works without the server; the web preview opens the browser's print dialog instead.
 */
export async function sharePlanPdf(input: PlanHtmlInput, fileName: string): Promise<void> {
  const html = planHtml(input)
  if (Platform.OS === 'web') {
    await Print.printAsync({ html })
    return
  }
  const { uri } = await Print.printToFileAsync({ html })
  // A readable name in the share sheet and in Files, rather than the printer's random one.
  const named = new File(Paths.cache, fileName)
  if (named.exists) named.delete()
  new File(uri).move(named)
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu telefonda paylaşma açılamadı.')
  await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Programım' })
}
