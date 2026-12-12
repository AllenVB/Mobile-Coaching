import type { WidgetLines } from '@/lib/widgetData'

/** The web preview has no home screen: the widget is a no-op there (the phone gets the .ios / .android files). */
const TodayWidget = {
  updateSnapshot(_lines: WidgetLines): void {},
}

export default TodayWidget
