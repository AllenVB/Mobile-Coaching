# S2000 Fitness Coaching — mobil uygulama (React Native / Expo)

Öğrencilerin ve koçun telefondan kullandığı uygulama. Site (`AllenVB/s2000Coaching`) satış ve tanıtım için kalır; öğrenciler
programlarına bu uygulamadan girer. Koç hem sitedeki yönetim panelinden hem bu uygulamadan girebilir.

Uygulama sitenin kullandığı **aynı sunucuyu** (`backend/`, `https://s2000coaching.me`) kullanır: veriler ortaktır,
birinde yapılan değişiklik ötekinde görünür.

## Şu an neler var

- **Giriş:** Öğrenci / Koç seçimi; öğrenci için "Şifremi unuttum" (e-postaya gelen kodla şifre belirleme). Uygulamada
  üye olma yok: öğrencinin hesabını koç açar.
- **Öğrenci → Planlarım:** antrenman günleri, gün ayrıntısı (her set: tekrar, ağırlık yüzdesi, set türü, drop, küme,
  süper set, not), beslenme (antrenman/dinlenme günü, hedefler, öğünler), kardiyo. Aşağı çekince yenilenir.
- **Öğrenci → Antrenman kaydı:** günün her seti için kilo ve tekrar; "Geçen sefer" satırı ve "Kiloları aktar"; bugün ya
  da önceki bir gün; o güne kayıt varsa dolu açılır ve güncellenir.
- **Öğrenci → Kayıtlarım:** kaydedilen antrenmanlar, koçun tepkisi ve yorumu; düzenleme ve silme.
- **Mesajlar:** öğrenci ile koç arasında yazışma (15 saniyede bir yenilenir, "Görüldü", sekmede okunmamış sayısı).
- **Koç → Öğrenciler:** liste ve Türkçe harf duyarlı arama; öğrenciye dokununca yazışma açılır.
- **Koç → Mesajlar:** gelen kutusu, cevap bekleyenler önde.
- Oturum telefonun güvenli kasasında (iOS Keychain / Android Keystore) tutulur.

Sırada: ölçümler ve fotoğraflar, bildirimler, Face ID, sekme ikonları; koç için öğrenci dosyası (planlar, kayıtlar, ölçümler).

## Çalıştırma (geliştirme)

```bash
npm ci
npx expo start
```

Telefona **Expo Go** uygulamasını kur, terminaldeki QR kodu okut. Varsayılan olarak canlı sunucuya bağlanır. Kendi
bilgisayarındaki sunucuyla denemek için:

```bash
EXPO_PUBLIC_API_BASE_URL=http://BILGISAYARIN-IP:7001 npx expo start
```

Telefon "timed out" / bağlanamıyor derse (güvenlik duvarı ya da ağ ayrımı), tünelle başlat:

```bash
npx expo start --tunnel
```

## Kontroller

```bash
npm run lint
npm run typecheck
npm test
```

## Yapı

- `src/app/` — ekranlar (expo-router: dosya adı = adres). `giris`, `uye/` (öğrenci), `koc/` (koç), `antrenman/[dayId]`.
- `src/lib/` — API istemcisi, oturum, veri sorguları, plan okuma yardımcıları (testleri yanında).
- `src/components/` — ortak arayüz parçaları.
- `src/types/` — veri tipleri ve yardımcılar (antrenman, beslenme, kardiyo, üye, koç). Bunlar sitenin
  (`AllenVB/s2000Coaching` → `frontend/src/types`) aynı dosyalarının kopyasıdır. Sunucuda bir alan değiştiğinde iki
  tarafta da güncellenmeli.

Uygulamanın görünen adı "S2000 Fitness Coaching". Sunucu ve site ayrı repoda: `AllenVB/s2000Coaching`.

## Mağaza

Uygulama kimliği `me.s2000coaching.app`, yani mağazadaki mevcut uygulamanın yerine **güncelleme** olarak çıkacak;
öğrenciler yeniden indirmez. Sürüm bu uygulamaya geçene kadar mağaza derlemeleri `s2000Coaching` reposundaki mevcut
uygulamadan yapılmaya devam eder. Paket sürümleri en az iki haftalık ve sabittir (`.npmrc`: `legacy-peer-deps`,
vitest'in eş bağımlılıkları yüzünden).
