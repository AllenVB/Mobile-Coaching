import { HStack, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui'
import { activityBackgroundTint, font, foregroundStyle, frame, monospacedDigit, multilineTextAlignment, padding, tint } from '@expo/ui/swift-ui/modifiers'
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets'

/**
 * The rest timer on the lock screen and in the Dynamic Island. Like the home-screen widget, the function is compiled
 * into the widget's own bundle: it can use only its props and the SwiftUI components. The phone counts down by itself
 * between the two times; when the end has passed (`isStale`) it says so without the app running.
 */
function RestActivity(props: { startsAt: number; endsAt: number }, environment: LiveActivityEnvironment) {
  'widget'
  const range = { lower: new Date(props.startsAt), upper: new Date(props.endsAt) }
  const over = environment.isStale === true
  const title = over ? 'Dinlenme bitti' : 'Dinleniyorsun'
  const detail = over ? 'Sıradaki sete geç' : 'Sıradaki set birazdan'
  const clock = (size: number, width: number) =>
    over ? (
      <Text modifiers={[font({ size, weight: 'bold' }), foregroundStyle('#ff6b2c')]}>0:00</Text>
    ) : (
      <Text
        timerInterval={range}
        countsDown
        modifiers={[font({ size, weight: 'bold' }), monospacedDigit(), foregroundStyle('#ff6b2c'), multilineTextAlignment('trailing'), frame({ width })]}
      />
    )
  return {
    banner: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 16 }), activityBackgroundTint('#120d0c')]}>
        <HStack>
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 12, weight: 'heavy' }), foregroundStyle('#ff6b2c')]}>KoçHub</Text>
            <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle('#ffffff')]}>{title}</Text>
            <Text modifiers={[font({ size: 13 }), foregroundStyle('#a89a94')]}>{detail}</Text>
          </VStack>
          <Spacer />
          {clock(36, 110)}
        </HStack>
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint('#ff6b2c')]} />}
      </VStack>
    ),
    compactLeading: <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle('#ff6b2c')]}>Set</Text>,
    compactTrailing: clock(14, 44),
    minimal: clock(11, 32),
    expandedLeading: <Text modifiers={[font({ size: 15, weight: 'bold' }), foregroundStyle('#ffffff')]}>{title}</Text>,
    expandedTrailing: clock(24, 80),
    expandedBottom: <Text modifiers={[font({ size: 13 }), foregroundStyle('#a89a94')]}>{detail}</Text>,
  }
}

export default createLiveActivity('RestActivity', RestActivity)
