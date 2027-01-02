import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular'
import { Jost_400Regular_Italic } from '@expo-google-fonts/jost/400Regular_Italic'
import { Jost_500Medium } from '@expo-google-fonts/jost/500Medium'
import { Jost_500Medium_Italic } from '@expo-google-fonts/jost/500Medium_Italic'
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold'
import { Jost_600SemiBold_Italic } from '@expo-google-fonts/jost/600SemiBold_Italic'
import { Jost_700Bold } from '@expo-google-fonts/jost/700Bold'
import { Jost_700Bold_Italic } from '@expo-google-fonts/jost/700Bold_Italic'
import { Jost_800ExtraBold } from '@expo-google-fonts/jost/800ExtraBold'
import { Jost_800ExtraBold_Italic } from '@expo-google-fonts/jost/800ExtraBold_Italic'

/** Only the weights lib/fonts.ts maps to (400–800), not the whole family: each file adds to the app's size. */
export const FONT_ASSETS = {
  Jost_400Regular,
  Jost_400Regular_Italic,
  Jost_500Medium,
  Jost_500Medium_Italic,
  Jost_600SemiBold,
  Jost_600SemiBold_Italic,
  Jost_700Bold,
  Jost_700Bold_Italic,
  Jost_800ExtraBold,
  Jost_800ExtraBold_Italic,
}
