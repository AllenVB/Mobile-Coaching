import { File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

import { planHtml, type PlanHtmlInput } from '@/lib/planHtml'
import { progressHtml } from '@/lib/progressHtml'
import type { ProgressReport } from '@/lib/progressReport'

/** The plan as a PDF in the share sheet (save to Files, send on WhatsApp, print). */
export async function sharePlanPdf(input: PlanHtmlInput, fileName: string): Promise<void> {
  await sharePdf(planHtml(input), fileName, 'Programım')
}

/** The monthly progress report, the same way. */
export async function shareProgressPdf(report: ProgressReport, options: { coach: boolean }, fileName: string): Promise<void> {
  await sharePdf(progressHtml(report, options), fileName, 'İlerleme raporu')
}

/**
 * The phone draws the page itself from the HTML, so it works without the server; the web preview opens the browser's
 * print dialog instead.
 */
async function sharePdf(html: string, fileName: string, dialogTitle: string): Promise<void> {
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
  await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle })
}
