import { useState } from 'react'
import { View } from 'react-native'

import { Chips } from '@/components/form'
import { SiteAccount } from '@/components/site/Account'
import { SiteContent } from '@/components/site/Content'
import { Visitors } from '@/components/site/Visitors'
import { Body, Eyebrow, Screen, Title } from '@/components/ui'
import { space } from '@/lib/theme'

const SECTIONS = [
  { value: 'ziyaretciler', label: 'Ziyaretçiler' },
  { value: 'icerik', label: 'İçerik' },
  { value: 'hesap', label: 'Hesap' },
] as const
type Section = (typeof SECTIONS)[number]['value']

/** "Site" (website: SitePage): who visits and from where, what the public pages say, and the coach's own account. */
export default function Site() {
  const [section, setSection] = useState<Section>('ziyaretciler')
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Yönetim</Eyebrow>
        <Title>Site</Title>
        <Body muted>Ziyaretçiler, sitedeki metinler ve bağlantılar, hesabın ve e-posta ayarı. Satış ve kuponlar sitede.</Body>
      </View>
      <Chips label="Site bölümleri" options={SECTIONS} value={section} onChange={setSection} />
      {section === 'ziyaretciler' ? <Visitors /> : null}
      {section === 'icerik' ? <SiteContent /> : null}
      {section === 'hesap' ? <SiteAccount /> : null}
    </Screen>
  )
}
