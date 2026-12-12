import { Column, Spacer, Text } from '@expo/ui/jetpack-compose'
import { background, fillMaxSize, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers'
import { createWidget } from 'expo-widgets'

import { SIGNED_OUT_LINES, type WidgetLines } from '@/lib/widgetData'

/**
 * The Android home-screen widget (Jetpack Compose). The function below is compiled into the widget's own bundle and
 * runs outside the app: it can use only its props and the Compose components, so the colours are written out here.
 */
function TodayWidget(props: WidgetLines) {
  'widget'
  return (
    <Column modifiers={[fillMaxSize(), background('#120d0c'), paddingAll(12)]}>
      <Text color="#ff6b2c" style={{ fontSize: 13, fontWeight: '800' }}>KoçHub</Text>
      <Spacer modifiers={[weight(1)]} />
      <Text color="#a89a94" style={{ fontSize: 11, fontWeight: '600' }}>{props.kicker}</Text>
      <Text color="#ffffff" style={{ fontSize: 17, fontWeight: 'bold' }}>{props.title}</Text>
      <Text color="#a89a94" style={{ fontSize: 11 }}>{props.detail}</Text>
    </Column>
  )
}

export default createWidget('TodayWidget', TodayWidget, SIGNED_OUT_LINES)
