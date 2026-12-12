import { Spacer, Text, VStack } from '@expo/ui/swift-ui'
import { containerBackground, font, foregroundStyle } from '@expo/ui/swift-ui/modifiers'
import { createWidget } from 'expo-widgets'

import { SIGNED_OUT_LINES, type WidgetLines } from '@/lib/widgetData'

/**
 * The iPhone home-screen widget (SwiftUI). The function below is compiled into the widget's own bundle and runs
 * outside the app: it can use only its props and the SwiftUI components, so the colours are written out here.
 */
function TodayWidget(props: WidgetLines) {
  'widget'
  return (
    <VStack alignment="leading" spacing={2} modifiers={[containerBackground('#120d0c', 'widget')]}>
      <Text modifiers={[font({ size: 13, weight: 'heavy' }), foregroundStyle('#ff6b2c')]}>KoçHub</Text>
      <Spacer />
      <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle('#a89a94')]}>{props.kicker}</Text>
      <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle('#ffffff')]}>{props.title}</Text>
      <Text modifiers={[font({ size: 11 }), foregroundStyle('#a89a94')]}>{props.detail}</Text>
    </VStack>
  )
}

export default createWidget('TodayWidget', TodayWidget, SIGNED_OUT_LINES)
