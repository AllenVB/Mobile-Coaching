import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular'
import { Jost_800ExtraBold } from '@expo-google-fonts/jost/800ExtraBold'
import { Asset } from 'expo-asset'
import { File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

import { planHtml, type PlanHtmlInput } from '@/lib/planHtml'
import { progressHtml } from '@/lib/progressHtml'
import type { ProgressReport } from '@/lib/progressReport'

/** The plan as a PDF in the share sheet (save to Files, send on WhatsApp, print). */
export async function sharePlanPdf(input: PlanHtmlInput, fileName: string): Promise<void> {
  const nutritionOnly = Boolean(input.nutrition) && !input.training && !input.cardio
  const html = planHtml(input, new Date(), nutritionOnly ? { fontCss: await fontCss(), onIphone: Platform.OS === 'ios' } : {})
  await sharePdf(html, fileName, 'Programım', nutritionOnly ? A4 : undefined)
}

/** A4 in points, with the nutrition sheet's margins (read on an iPhone only; elsewhere the page's CSS holds them). */
const A4 = { width: 595, height: 842, margins: { top: 40, bottom: 40, left: 45, right: 45 } }

/**
 * The app's typeface inside the page itself: the printer cannot reach the app's files. If a file cannot be read the
 * sheet is still made, in the phone's own font.
 */
async function fontCss(): Promise<string> {
  try {
    const faces = await Promise.all(
      (
        [
          [400, Jost_400Regular],
          [800, Jost_800ExtraBold],
        ] as const
      ).map(async ([weight, module]) => {
        const asset = await Asset.fromModule(module).downloadAsync()
        if (!asset.localUri) throw new Error('font')
        return `@font-face { font-family: Jost; font-weight: ${weight}; src: url(data:font/ttf;base64,${await new File(asset.localUri).base64()}); }`
      }),
    )
    return faces.join('\n')
  } catch {
    return ''
  }
}

/** The monthly progress report, the same way. */
export async function shareProgressPdf(report: ProgressReport, options: { coach: boolean }, fileName: string): Promise<void> {
  await sharePdf(progressHtml(report, options), fileName, 'İlerleme raporu')
}

/**
 * The phone draws the page itself from the HTML, so it works without the server; the web preview opens the browser's
 * print dialog instead.
 */
async function sharePdf(html: string, fileName: string, dialogTitle: string, paper: Partial<typeof A4> = {}): Promise<void> {
  if (Platform.OS === 'web') {
    await Print.printAsync({ html })
    return
  }
  const { uri } = await Print.printToFileAsync({ html, ...paper })
  // A readable name in the share sheet and in Files, rather than the printer's random one.
  const named = new File(Paths.cache, fileName)
  if (named.exists) named.delete()
  new File(uri).move(named)
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu telefonda paylaşma açılamadı.')
  await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle })
}
