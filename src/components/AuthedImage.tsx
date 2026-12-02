import { Image, type ImageStyle } from 'expo-image'
import { useEffect, useState } from 'react'
import { Platform, View, type StyleProp } from 'react-native'

import { useAuth } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import { colors } from '@/lib/theme'

/**
 * A photo the server only gives with the session token (progress photos, meal photos, message pictures). On the phone
 * expo-image sends the token as a header and caches the image; the web preview cannot add headers to an <img>, so it
 * reads the bytes with fetch and shows them from a blob address.
 */
export function AuthedImage({ path, style, contentFit = 'cover' }: { path: string; style?: StyleProp<ImageStyle>; contentFit?: 'cover' | 'contain' }) {
  const { session } = useAuth()
  const token = session?.token ?? ''
  const url = `${API_BASE_URL}${path}`
  const webUri = useWebBlob(Platform.OS === 'web' ? url : null, token)

  if (Platform.OS === 'web') {
    return webUri ? <Image source={{ uri: webUri }} style={style} contentFit={contentFit} /> : <View style={[{ backgroundColor: colors.surfaceHigh }, style as object]} />
  }
  return (
    <Image
      source={{ uri: url, headers: { Authorization: `Bearer ${token}` }, cacheKey: path }}
      style={[{ backgroundColor: colors.surfaceHigh }, style]}
      contentFit={contentFit}
      transition={150}
    />
  )
}

/** On the web preview, the bytes of a token-protected file as a blob: address; null until read (and on the phone). */
export function useWebBlob(url: string | null, token: string): string | null {
  const [uri, setUri] = useState<string | null>(null)
  useEffect(() => {
    if (!url) return
    let cancelled = false
    let objectUrl: string | null = null
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        if (!blob || cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setUri(objectUrl)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, token])
  return uri
}
