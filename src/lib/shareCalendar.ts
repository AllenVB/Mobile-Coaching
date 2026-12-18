import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

import { bookingEvent, calendarFile, calendarFileName, type MyBooking } from '@/lib/appointments'

/**
 * "Takvime ekle": the booking as a calendar file (.ics) with an alarm half an hour before. On the phone the share sheet
 * offers the calendar; the web preview downloads the file. No calendar permission is asked for.
 */
export async function shareBookingToCalendar(booking: MyBooking): Promise<void> {
  const text = calendarFile(bookingEvent(booking))
  const name = calendarFileName(booking.startsAt)
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  const file = new File(Paths.cache, name)
  if (file.exists) file.delete()
  file.create()
  await file.write(text)
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu telefonda paylaşma açılamadı.')
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'public.calendar-event', dialogTitle: 'Takvime ekle' })
}
