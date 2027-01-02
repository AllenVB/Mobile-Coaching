import { useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import { useCoachSession } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import { confirmAction } from '@/lib/confirm'
import { hasTemplate, legalTemplate, type LegalTemplateDetails } from '@/lib/legalTemplates'
import { longDate } from '@/lib/profileForm'
import { useAdminSiteSettings, useExperienceCategories, useStoredJson, useUpdateAppLinks, useUpdateLegal, useUpdateSocial } from '@/lib/siteQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { AdminSiteSettings, LegalDocument, SiteAppLinks } from '@/types/site'

const DETAILS_KEY = 's2000.legalDetails'
const isEmail = (value: string) => /\S+@\S+\.\S+/.test(value)

/** "İçerik" (website: SiteSettingsEditor + ExperiencePage): what the public site shows, edited without a deployment. */
export function SiteContent() {
  const settings = useAdminSiteSettings()
  return (
    <View style={{ gap: space.md }}>
      {settings.isLoading ? <Loading /> : null}
      {settings.isError ? <ErrorText>Site ayarları yüklenemedi: {settings.error.message}</ErrorText> : null}
      {settings.data ? (
        <>
          <SocialCard settings={settings.data} />
          {settings.data.app ? <AppLinksCard links={settings.data.app} /> : null}
          <LegalCard documents={settings.data.legal} />
        </>
      ) : null}
      <ExperienceCard />
    </View>
  )
}

function Saved({ error, saved }: { error: Error | null; saved: boolean }) {
  if (error) return <ErrorText>{error.message}</ErrorText>
  return saved ? <Text style={[styles.small, { color: colors.success }]}>Kaydedildi</Text> : null
}

function SocialCard({ settings }: { settings: AdminSiteSettings }) {
  const update = useUpdateSocial()
  const [instagram, setInstagram] = useState(settings.social.instagram ?? '')
  const [youtube, setYoutube] = useState(settings.social.youtube ?? '')
  const [whatsapp, setWhatsapp] = useState(settings.social.whatsapp ?? '')
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper('Sosyal bağlantılar')}</Text>
      <Text style={styles.small}>Sitenin altında yalnızca doldurdukların görünür; boş bıraktığın bağlantı hiç gösterilmez.</Text>
      <Field label="Instagram" placeholder="@kullaniciadi ya da instagram.com adresi" autoCapitalize="none" autoCorrect={false} value={instagram} onChangeText={setInstagram} />
      <Field label="YouTube" placeholder="youtube.com ya da youtu.be adresi" autoCapitalize="none" autoCorrect={false} keyboardType="url" value={youtube} onChangeText={setYoutube} />
      <Field label="WhatsApp" placeholder="+90 555 111 22 33 ya da wa.me adresi" autoCapitalize="none" autoCorrect={false} value={whatsapp} onChangeText={setWhatsapp} />
      <Button label="Kaydet" busy={update.isPending} onPress={() => update.mutate({ instagram, youtube, whatsapp })} />
      <Saved error={update.error} saved={update.isSuccess} />
    </Card>
  )
}

function AppLinksCard({ links }: { links: SiteAppLinks }) {
  const update = useUpdateAppLinks()
  const [ios, setIos] = useState(links.ios ?? '')
  const [android, setAndroid] = useState(links.android ?? '')
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper('Uygulama bağlantıları')}</Text>
      <Text style={styles.small}>Uygulama mağazada yayınlanınca adresini yapıştır: sitede "Uygulamayı indir" düğmesi çıkar. Boş bıraktığın gösterilmez.</Text>
      <Field label="App Store" placeholder="https://apps.apple.com/…" autoCapitalize="none" autoCorrect={false} keyboardType="url" value={ios} onChangeText={setIos} />
      <Field label="Google Play" placeholder="https://play.google.com/…" autoCapitalize="none" autoCorrect={false} keyboardType="url" value={android} onChangeText={setAndroid} />
      <Button label="Kaydet" busy={update.isPending} onPress={() => update.mutate({ ios, android })} />
      <Saved error={update.error} saved={update.isSuccess} />
    </Card>
  )
}

/**
 * The legal pages the site, its checkout and this app link to. Each has a ready-made text (lib/legalTemplates.ts, from
 * the site) filled with the coach's details, which stay on this phone; the coach reads it and saves. An empty text takes
 * the page off the site.
 */
function LegalCard({ documents }: { documents: LegalDocument[] }) {
  const session = useCoachSession()
  const blank: LegalTemplateDetails = { name: session?.coach.fullName ?? '', email: '', address: '', site: 's2000coaching.me', phone: '', taxInfo: '' }
  const [details, setDetails] = useStoredJson<LegalTemplateDetails>(DETAILS_KEY, blank)
  if (!details) return <Loading />
  const change = (patch: Partial<LegalTemplateDetails>) => setDetails({ ...details, ...patch })

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.title}>{upper('Yasal sayfalar')}</Text>
      <Text style={styles.small}>
        Sitenin altındaki, ödeme penceresindeki ve uygulamadaki bağlantılar bu metinleri gösterir. Yazılmamış bir sayfa ziyaretçiye "henüz yayınlanmadı" der;
        metni silip kaydetmek sayfayı yayından kaldırır.
      </Text>
      <View style={styles.details}>
        <Text style={styles.label}>{upper('Hazır metinler için bilgilerin')}</Text>
        <Text style={styles.small}>
          Aydınlatma metni, sağlık verisi açık rıza metni ve kullanım koşulları KVKK'ya ve Kurulun 2026 tarihli ilke kararına; mesafeli satış sözleşmesi ve
          iade koşulları Tüketicinin Korunması Hakkında Kanun ile Mesafeli Sözleşmeler Yönetmeliği'ne göre hazırlandı. "Hazır metni kullan" metni bu
          bilgilerle doldurur; okuyup kaydet. Bu metinler hukuki danışmanlık değildir; imkânın olduğunda bir avukata göstermen iyi olur. Bilgiler yalnızca
          bu telefonda kalır.
        </Text>
        <Field label="Ad soyad (veri sorumlusu)" value={details.name} onChangeText={(name) => change({ name })} />
        <Field label="KVKK başvuru e-postası" autoCapitalize="none" keyboardType="email-address" value={details.email} onChangeText={(email) => change({ email })} />
        <Field label="Yazışma adresi" value={details.address} onChangeText={(address) => change({ address })} />
        <Field label="Telefon (satış metinleri için)" keyboardType="phone-pad" value={details.phone ?? ''} onChangeText={(phone) => change({ phone })} />
        <Field label="Vergi dairesi / no (varsa)" value={details.taxInfo ?? ''} onChangeText={(taxInfo) => change({ taxInfo })} />
      </View>
      {documents.map((document) => (
        <LegalEditor key={`${document.slug}-${document.updatedAt ?? 'new'}`} document={document} details={details} />
      ))}
    </Card>
  )
}

function LegalEditor({ document, details }: { document: LegalDocument; details: LegalTemplateDetails }) {
  const update = useUpdateLegal()
  const [content, setContent] = useState(document.content ?? '')
  const ready = details.name.trim() !== '' && isEmail(details.email) && details.address.trim() !== ''

  const fill = () => {
    const text = legalTemplate(document.slug, {
      name: details.name.trim(),
      email: details.email.trim(),
      address: details.address.trim(),
      site: details.site,
      phone: details.phone?.trim() ?? '',
      taxInfo: details.taxInfo?.trim() ?? '',
    })
    if (!text) return
    if (content.trim() === '') setContent(text)
    else confirmAction('Hazır metin kullanılsın mı?', `${document.title} kutusundaki metin hazır metinle değişir. Kaydetmeden yayındaki hâli değişmez.`, 'Değiştir', () => setContent(text))
  }

  return (
    <View style={styles.legal}>
      <View style={styles.legalHead}>
        <Text style={styles.legalTitle}>{document.title}</Text>
        <Text style={[styles.small, { color: document.content ? colors.success : colors.textMuted }]}>
          {document.content ? `Yayında${document.updatedAt ? ` · ${longDate(document.updatedAt)}` : ''}` : 'Yayınlanmadı'}
        </Text>
      </View>
      <Field
        label={`${document.title} metni`}
        multiline
        maxLength={100_000}
        placeholder="Metni buraya yapıştır…"
        value={content}
        onChangeText={setContent}
        style={{ minHeight: 140, maxHeight: 320, textAlignVertical: 'top', paddingTop: space.md }}
      />
      <Button label="Kaydet" busy={update.isPending} onPress={() => update.mutate({ slug: document.slug, content })} />
      {hasTemplate(document.slug) ? <Button label="Hazır metni kullan" variant="secondary" disabled={!ready} onPress={fill} /> : null}
      {hasTemplate(document.slug) && !ready ? <Text style={styles.small}>Hazır metin için önce ad, e-posta ve adres yaz.</Text> : null}
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`${API_BASE_URL}/yasal/${document.slug}`)}>
        <Text style={styles.link}>Sayfayı gör</Text>
      </Pressable>
      <Saved error={update.error} saved={update.isSuccess} />
    </View>
  )
}

/** "Tecrübelerim": the coach's notes by category and topic, off the public home page and read only for now. */
function ExperienceCard() {
  const categories = useExperienceCategories()
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [topicId, setTopicId] = useState<string | null>(null)
  const list = categories.data ?? []
  const category = list.find((entry) => entry.id === categoryId) ?? list[0]
  const topic = category?.topics.find((entry) => entry.id === topicId) ?? category?.topics[0]

  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper('Tecrübelerim')}</Text>
      <Text style={styles.small}>Ana sayfadan kaldırıldı; yalnızca yönetimde görünür. İçeriği daha sonra düzenlenecek.</Text>
      {categories.isLoading ? <Loading /> : null}
      {categories.isError ? <ErrorText>{categories.error.message}</ErrorText> : null}
      {categories.isSuccess && list.length === 0 ? <Text style={styles.small}>Henüz not yok.</Text> : null}
      {category ? (
        <>
          <Chips
            label="Alan"
            options={list.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={category.id}
            onChange={(id) => {
              setCategoryId(id)
              setTopicId(null)
            }}
            bleed={space.lg + space.lg}
          />
          {category.topics.length > 0 && topic ? (
            <Chips label="Konu" options={category.topics.map((entry) => ({ value: entry.id, label: entry.name }))} value={topic.id} onChange={setTopicId} bleed={space.lg + space.lg} />
          ) : null}
          {!topic || topic.notes.length === 0 ? <Text style={styles.small}>Bu alanda henüz not yok.</Text> : null}
          {topic?.notes.map((note) => (
            <Text key={note.id} style={styles.note}>
              • {note.content}
            </Text>
          ))}
        </>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  details: { gap: space.sm, borderWidth: 1, borderColor: colors.outline, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surfaceElevated },
  legal: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
  legalHead: { gap: 2 },
  legalTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  link: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  note: { color: colors.textSecondary, fontSize: 15, lineHeight: 20 },
})
