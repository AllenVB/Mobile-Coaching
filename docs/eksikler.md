# Site ↔ KoçHub eksik özellik envanteri

Kaynak: s2000Coaching `master` (3d4341f) — `frontend/src/pages/member`, `pages/admin`, `components`, `api`.
Görünüm referansı: `master/s2000-fitness-coaching` (yalnızca görünüm; kod körlemesine kopyalanmaz).
İşaretler: ✅ mobilde var · 🟡 kısmen · ❌ yok · ⛔ uygulamaya girmeyecek.

## Öğrenci (site `/uye`)

| Site | Mobil | Durum | Not |
|---|---|---|---|
| Alt menü: Planlar · Ölçüm · **Ana Menü** · Mesajlar · Profil | aynı | ✅ | Görünüm: kapsül alt menü + SVG ikon (bkz. Görünüm) |
| Ana Menü: selam, zil, kas amblemi, kutular | var | ✅ | |
| Ana Menü: **Yaklaşan randevu şeridi** (`UpcomingAppointmentBanner`) | aynı | ✅ | |
| Ana Menü: **Üyelik bitiyor uyarısı** (`RenewalNotice`) | aynı, yalnızca tarih/kalan gün | ✅ | Satın alma bağlantısı yok (Apple) |
| Ana Menü: **Bugün kartı** (`TodayCard`: bugünkü antrenman, kalori hedefi/kalan, haftanın 7 dairesi) | aynı | ✅ | Günlük kalori girişi ekranı 4. adımda |
| Ana Menü: **Programlarım** kutusu | aynı | ✅ | |
| Ana Menü: **Hesapla** kutusu (1RM, protein, kalori) | aynı (`app/hesapla.tsx`) | ✅ | Sitedeki makro dağılımı ve vücut kompozisyonu hesapları yok |
| Ana Menü: **Son kayıtlarım** (`RecentRecordsCard`), **Son 30 gün** (`MonthSummaryCard`) | aynı | ✅ | |
| Planlarım: antrenman/beslenme/kardiyo planı, PDF, kendi programlarım | var | ✅ | |
| Planlarım → Beslenme: **Günlük kalori/makro/su girişi** (`DailyIntakeLog`, `/api/member/intake`) + geçmişi | aynı (`takip/beslenme`) | ✅ | |
| Planlarım → Beslenme: öğün fotoğrafı | var | ✅ | |
| Planlarım → Beslenme: **Haftalık beslenme albümü** (`WeeklyNutritionAlbum`, `/api/member/weekly-nutrition`) | aynı | ✅ | Sitedeki "tarihten hafta seç" yerine ‹ › ile 52 hafta |
| Planlarım → Kardiyo: **Adım/kardiyo dakikası girişi** (`ActivityLog`, `/api/member/activity`) + geçmişi | aynı (`takip/aktivite`) | ✅ | |
| Antrenman günü: **hareket görseli ve videosu** (`ExerciseImage`, `ExerciseVideo`; tipte `hasImage`, `videoUrl` var) | var; video YouTube'da açılır | ✅ | Uygulama içi oynatıcı yok (yeni paket gerekmesin diye) |
| Ölçüm: haftalık · aylık · fotoğraf, grafikler | var | ✅ | |
| Mesajlar: yazı/foto/ses | var | ✅ | |
| Mesajlar: **üç bölüm** Mesaj · Hareket formu · Randevu | aynı, konu çipleriyle | ✅ | |
| Mesajlar → **Randevu**: boş saatler, al/iptal, takvime ekle (.ics), görüşme bağlantısı | aynı | ✅ | |
| Profil: Bilgilerim, Şifre, Bildirimler, Gizlilik (rıza, indir, sil) | var | ✅ | |
| Profil: **Üyelik kartı** (`MembershipCard`, `/api/member/memberships`) | aynı | ✅ | Satın alma bağlantısı yok |
| Profil: **Hikâye onayı** (`StoryConsentPanel`, `/api/member/success-stories`) | aynı | ✅ | Koç önerince görünür |
| Profil: uygulama ayarları (Face ID, rozet, hatırlatma, adım) | var (`hesap/telefon`) | ✅ | |
| Günlük ruh hali sorusu (`/api/member/mood`) | — | ⛔ | Sitede de Ana Menü'den kaldırıldı |
| Ölçüm: **2 haftada bir, ayda en çok 3 kontrol** (`BodyCheckLimit`) | aynı (`src/lib/checks.ts`) | ✅ | Tartı ve tablo aynı gün tek kontrol; kural sunucuda |
| — | Haftalık form ve 1 aylık ortalama, antrenman özeti, paylaşım kartı | ✅ | Yalnız uygulamada; ortalama sitede koçun öğrenci dosyasında da var |
| Gizlilik: **ayrı rızalar, sağlık verisi rızasını geri çekme** (s2000Coaching 27752f5) | geri çekme var (`hesap/gizlilik`) | ✅ | Geri çekince telefondan adım aktarımı da kapanır; üyelik kaydındaki ayrı rızalar uygulamada yok (hesabı koç açar) |

## Koç (site `/yonetim`)

| Site | Mobil | Durum | Not |
|---|---|---|---|
| Alt menü: Panel · Öğrenci · Plan · Mesaj · Site (Satış hariç) | aynı | ✅ | |
| Panel: sayılar, Dikkat, yanıt/onay bekleyen, silme talepleri, haftalık rapor | var | ✅ | |
| Panel: **Bugün ajandası** (`TodayAgendaCard`: günün randevuları + bugün gidecek zamanlı mesajlar) | aynı | ✅ | |
| Panel: **İletişim kartı** (`CommunicationCard`, `/api/admin/communication/metrics`) | aynı | ✅ | Ruh hali satırı yok (veri toplanmıyor) |
| Panel: **Son hareketler zili** (`CoachActivityBell`, `/api/admin/activity`) | Panel başlığında zil → `son-girilenler` | ✅ | Okundu ve temizlenenler telefonda |
| **Randevular** (`AdminAppointmentsPage`: saat aç, toplu aç, bağlantı yaz, sil) | aynı (`app/randevular.tsx`) | ✅ | |
| Öğrenciler listesi + arama | var | ✅ | |
| **Yeni öğrenci** (`CreateMemberForm`; boy/kilo yok) + doğrulama kodu yeniden gönder + kaydı tamamla | aynı (`ogrenci/yeni`, Bilgiler'de kod) | ✅ | `/api/admin/members` POST, `/verification-code`, `/verification` |
| **Toplu veriler / öğrenci veri gezgini** (`MemberDataPage`: tablolar + istenen değerin grafiği, vücut yağı/FFMI tahmini) | öğrenci dosyası → Takip → Veriler | ✅ | Ayrı öğrenci seçici yok (dosyanın içinde); fotoğraf karşılaştırma Fotoğraf sekmesinde değil, eksik | `lib/bodyMetrics.ts` |
| Öğrenci dosyası: Özet, Planlar, Takip (antrenman/haftalık/ölçüm/foto/form), Bilgiler + notlar | var | ✅ | |
| Dosya: **Beslenme kayıtları** (günlük giriş geçmişi, haftalık albüm) | Takip → Beslenme | ✅ | `/members/{id}/intake`, `/weekly-nutrition`, `/activity` |
| Dosya: **Analiz** (`MemberAnalysisTab`, `/members/{id}/analysis`) | Takip → Analiz | ✅ | Kalori-kilo dağılım grafiği yerine yalnız korelasyon sayıları |
| Dosya: **Değişimlerim** (başarı hikâyesi: yaz → öğrenciye gönder → onay → yayınla) | Takip → Değişimler | ✅ | `/api/admin/success-stories` |
| Dosya → Bilgiler: **üyelik ver/sil**, **başlangıç anketi**, **öğrenci şifresi belirle**, **öğrenciyi sil**, doğrulama | aynı | ✅ | Siparişler hariç (⛔) |
| Dosya → Özet: ruh hali eğilimi, ilerleme raporu PDF | PDF raporu var | ✅ | Ruh hali ⛔ (veri artık toplanmıyor) |
| Plan araçları: düzenleme, şablonlar, şablonu öğrencilere ver | var | ✅ | |
| Plan: **geçmiş sürümler / geri yükleme** (`PlanHistoryDialog`), **öğrenciye değişikliği bildir** (`NotifyStudentDialog`, `/change-summary`) | planın "Geçmiş" ve aktif planda "Öğrenciye bildir" | ✅ | `plan/gecmis`, `plan/bildir` |
| **Egzersiz kataloğu** (`ExerciseCatalogPage`: ekle/düzenle/sil, görsel, video, kas payları, kas önerisi) | Plan → Hareketler | ✅ | Hareket düzenleyicide ad yazarken katalogdan öneri |
| Mesajlar: gelen kutusu, yazışma, toplu duyuru, zamanlı, hazır cevap, karşılama | var | ✅ | |
| Mesajlar: **yanıt süresi istatistiği** (`/api/admin/messages/stats`) | Mesajlar başlığının altında | ✅ | |
| **Lead'ler / başvurular** (`LeadsPage`: durum, sil) | Panel → Başvurular (`basvurular`) | ✅ | Ara, WhatsApp, dönüş yapıldı, sil |
| Siparişler, kuponlar, paketler | — | ⛔ | Apple kuralı |
| Site → **Ziyaretçiler** (`VisitorsPage`, `/api/admin/analytics`, `/analytics/people`) | aynı | ✅ | Satış hunisinin paket/ödeme adımları ve "ödeme yaptı" etiketi uygulamada yok (Apple) |
| Site → **İçerik**: sosyal bağlantılar, **yasal metinler** (`SiteSettingsEditor`, hazır metinler) + **Tecrübelerim** | aynı | ✅ | Sitede de istatistik düzenleyici yok; Tecrübelerim salt okunur |
| Site → **Hesap**: şifre, test e-postası, telefon bildirimi | aynı | ✅ | |

## Görünüm

| Site / referans | Mobil | Durum |
|---|---|---|
| Fontlar: Bricolage Grotesque (başlık), Plus Jakarta Sans (gövde) | aynı | ✅ |
| SVG çizgi ikonlar (sitenin `ui/icons.tsx`) | aynı (`components/icons.tsx`) | ✅ |
| Kapsül (cam) alt menü, ortada yükseltilmiş Ana Menü | aynı | ✅ |
| Kartlar ve renkler (`#ff6b2c`, koyu tema) | aynı palet | ✅ (kartlar fonta göre yeniden ayarlanacak) |

## Eklenen bağımlılıklar (onaylandı)

- `react-native-svg` **15.16.0** (SDK 58 `bundledNativeModules` sürümü) — SVG ikonlar.
- `@expo-google-fonts/plus-jakarta-sans` **0.4.2** (2025-09) ve `@expo-google-fonts/bricolage-grotesque` **0.4.1**
  (0.4.2 2026-12-09'da çıktı, 2 haftalık kuralına takılıyor). `expo-font` zaten var.
- Takvime ekleme: yeni paket yok; `.ics` dosyası `expo-file-system` + `expo-sharing` ile paylaşılır (sitedeki `lib/ics.ts`).

## Önerilen sıra

1. Görünüm temeli: fontlar, SVG ikonlar, kapsül alt menü, koçta 5 sekme (Panel · Öğrenci · Plan · Mesaj · Site).
2. Öğrenci Mesajlar: üç bölüm + Randevu (al/iptal, takvime ekle, bağlantı) · koç Randevular + Panel'de Bugün ajandası.
3. Öğrenci Ana Menü: randevu şeridi, üyelik uyarısı, Bugün kartı, Programlarım ve Hesapla kutuları (+ Hesapla ekranı), Son kayıtlarım / Son 30 gün.
4. Öğrenci Planlarım: günlük beslenme girişi, haftalık beslenme albümü, kardiyo/adım girişi; Profil'de üyelik kartı ve hikâye onayı.
5. Koç Öğrenci: yeni öğrenci formu, Bilgiler'de üyelik/anket/şifre/silme, Analiz, Değişimlerim, beslenme kayıtları, toplu veri gezgini.
6. Koç Plan: egzersiz kataloğu, plan geçmişi/geri yükleme, öğrenciye bildir.
7. Koç Site: ziyaretçiler, içerik (sosyal, istatistik, yasal metinler, tecrübelerim), hesap (test e-postası); Panel'de lead'ler, iletişim kartı, son hareketler, mesaj istatistiği.
8. Yayın hazırlığı: `docs/magaza.md` (build/yükleme komutları, App Review notu şablonu, 6,9" ekran görüntüleri, mağaza metinleri). ✅ Ekran görüntüleri `store/ios-6.9/`. Mağaza adı 30 karakteri geçiyordu; öneri "KoçHub: Fitness Koçluk Sistemi".

1–8 tamam; ilerleme raporu PDF'i de eklendi.
