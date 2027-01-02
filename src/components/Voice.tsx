import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from 'expo-audio'
import { useEffect, useRef, useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { useWebBlob } from '@/components/AuthedImage'
import { useAuth } from '@/lib/auth'
import { MAX_VOICE_SECONDS, durationText } from '@/lib/chat'
import { API_BASE_URL } from '@/lib/client'
import { colors, radius, space } from '@/lib/theme'

/** A voice note in a bubble: play/pause and the time. The server gives the file only with the session token. */
export function VoiceNote({ path, seconds, mine }: { path: string; seconds: number | null; mine: boolean }) {
  const { session } = useAuth()
  const token = session?.token ?? ''
  const url = `${API_BASE_URL}${path}`
  // The phone's player sends the token as a header; a browser's <audio> cannot, so the web preview reads the file first.
  const webUri = useWebBlob(Platform.OS === 'web' ? url : null, token)
  const player = useAudioPlayer(Platform.OS === 'web' ? (webUri ? { uri: webUri } : null) : { uri: url, headers: { Authorization: `Bearer ${token}` } })
  const status = useAudioPlayerStatus(player)
  const tint = mine ? colors.canvas : colors.textPrimary

  useEffect(() => {
    // Back to the start once it has played through, so the next tap plays it again.
    if (status.didJustFinish) void player.seekTo(0)
  }, [status.didJustFinish, player])

  const toggle = () => {
    if (status.playing) player.pause()
    else player.play()
  }
  const total = seconds ?? status.duration
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={status.playing ? 'Sesli mesajı durdur' : 'Sesli mesajı dinle'} onPress={toggle} style={styles.note}>
      <Icon name={status.playing ? 'pause' : 'play'} size={22} color={tint} />
      <Text style={[styles.noteTime, { color: tint }]}>
        {status.playing || status.currentTime > 0 ? `${durationText(status.currentTime)} / ` : ''}
        {durationText(total || 0)}
      </Text>
    </Pressable>
  )
}

export interface RecordedVoice {
  uri: string
  seconds: number
  type: string
  name: string
}

/**
 * Recording a voice note: tap to start, tap to stop (it stops by itself at 90 seconds), then send or throw away. The
 * phone records AAC in an .m4a file, which the server takes as audio/mp4; the web preview records WebM.
 */
export function VoiceRecorder({ onDone, onCancel, onError }: { onDone: (voice: RecordedVoice) => void; onCancel: () => void; onError: (message: string) => void }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const [elapsed, setElapsed] = useState(0)
  const [recording, setRecording] = useState(false)
  const startedAt = useRef(0)
  // The timer may fire again while stop() is still running; this lets the recording end only once.
  const finished = useRef(false)

  const finish = async () => {
    if (finished.current || !startedAt.current) return
    finished.current = true
    setRecording(false)
    const seconds = Math.min(MAX_VOICE_SECONDS, (Date.now() - startedAt.current) / 1000)
    await recorder.stop()
    await setAudioModeAsync({ allowsRecording: false })
    if (!recorder.uri || seconds < 1) {
      onError('Kayıt çok kısa oldu.')
      return
    }
    const web = Platform.OS === 'web'
    onDone({ uri: recorder.uri, seconds, type: web ? 'audio/webm' : 'audio/mp4', name: web ? 'ses.webm' : 'ses.m4a' })
  }
  // The effects below run once; they reach the latest callbacks through these.
  const latest = useRef({ finish, onError })
  useEffect(() => {
    latest.current = { finish, onError }
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) {
        latest.current.onError('Mikrofon izni verilmedi. Telefonun Ayarlar bölümünden izin verebilirsin.')
        return
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      if (cancelled) return
      recorder.record()
      startedAt.current = Date.now()
      setRecording(true)
    })().catch(() => latest.current.onError('Kayıt başlatılamadı.'))
    return () => {
      cancelled = true
    }
  }, [recorder])

  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => {
      const seconds = (Date.now() - startedAt.current) / 1000
      setElapsed(seconds)
      if (seconds >= MAX_VOICE_SECONDS) void latest.current.finish()
    }, 250)
    return () => clearInterval(timer)
  }, [recording])

  const cancel = async () => {
    finished.current = true
    setRecording(false)
    if (recorder.isRecording) await recorder.stop()
    await setAudioModeAsync({ allowsRecording: false })
    onCancel()
  }

  return (
    <View style={styles.recorder}>
      <View style={styles.dot} />
      <Text style={styles.recordTime}>
        {durationText(elapsed)} / {durationText(MAX_VOICE_SECONDS)}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Kaydı iptal et" onPress={() => void cancel()} style={styles.recordButton}>
        <Icon name="trash" size={20} color={colors.textSecondary} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Kaydı bitir" onPress={() => void finish()} style={[styles.recordButton, styles.stop]}>
        <Icon name="stop" size={20} color={colors.onAction} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minWidth: 140, paddingVertical: 2 },
  noteTime: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  recorder: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.outline },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.error },
  recordTime: { flex: 1, color: colors.textPrimary, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  recordButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stop: { backgroundColor: colors.action },
})
