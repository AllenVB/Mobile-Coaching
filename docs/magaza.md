# KoçHub: derleme, TestFlight ve App Store (EAS Build)

Uygulama `me.s2000coaching.app` kimliğiyle, mağazadaki mevcut Capacitor uygulamasının **güncellemesi** olarak çıkar
(sürüm 2.0.0). Derlemeyi Expo'nun bulut servisi EAS yapar; Mac gerekmez. Sırlar (APNs anahtarı, keystore,
`google-services.json`, Play hizmet hesabı) **repoya girmez**, yalnızca EAS'e yüklenir.

Komutların hepsi bu klasörde (`Koçum Cepte`) çalışır.

## 1. Bir kez: EAS'e bağlan

```powershell
npm install -g eas-cli
eas login
eas init
```

`eas init` `app.json`'a `extra.eas.projectId` ekler; bunu commit'le.

## 2. Bir kez: derleme numaralarını mağazayla eşitle

Numaralar EAS'te tutulur ve her mağaza derlemesinde kendiliğinden artar (`eas.json` → `appVersionSource: remote`,
`autoIncrement`). Başlangıç olarak mağazadaki **son** numaraları gir:

- iOS: App Store Connect → uygulama → TestFlight → en yüksek "Build" numarası.
- Android: Play Console → Test ve yayınlama → App bundle gezgini → en yüksek "Sürüm kodu".

```powershell
eas build:version:set --platform ios
eas build:version:set --platform android
```

## 3. Bir kez: iOS kimlik bilgileri

```powershell
eas credentials --platform ios
```

- Apple Developer hesabınla gir; dağıtım sertifikası ve provisioning profile'ı EAS oluşturur.
- **Push Notifications key:** sunucuda (`APNS_*` ayarları) kullanılan **aynı .p8 anahtarını** yükle; yenisini oluşturursan
  sunucudakini de değiştirmen gerekir.
- HealthKit yetkisi `app.json`'dan gelir; Apple Developer'da App ID'de **HealthKit** ve **Push Notifications** açık olmalı.

## 4. Bir kez: Android kimlik bilgileri (dikkat)

Play'deki mevcut uygulamanın üzerine güncelleme yüklemek için **aynı yükleme anahtarı (upload keystore)** gerekir.

```powershell
eas credentials --platform android
```

- "Upload keystore"u Codemagic'te kullanılan keystore dosyasıyla değiştir (alias ve şifreleri sen girersin).
- Keystore elinde yoksa: Play Console → Kurulum → Uygulama imzalama → "Yükleme anahtarını sıfırla" ile EAS'in
  oluşturduğu anahtarı kaydettir (Play App Signing açıksa mümkün).

## 5. Bir kez: Android bildirimleri için Firebase dosyası

Firebase konsolundan `google-services.json`'ı indir (paket adı `me.s2000coaching.app`) ve EAS'e dosya değişkeni
olarak yükle; repoya koyma:

```powershell
eas env:create --name GOOGLE_SERVICES_JSON --type file --value .\google-services.json --environment production --environment preview --visibility secret
```

Sunucuda Android bildirimleri için FCM ayarları da açık olmalı (`/api/member/push/config` → `androidEnabled: true`).

## 6. Derle

İlk deneme turu için en kısa yol:

- **iPhone:** `production` derlemesi → TestFlight (bölüm 7). Cihaz kaydı gerekmez; TestFlight uygulamasından kurulur.
- **Android:** `preview` derlemesi bir APK verir; EAS'in verdiği bağlantıyı telefonda açıp doğrudan kurarsın, Play'e
  göndermek gerekmez. Telefonda mağazadaki eski uygulama varsa imza farklı olduğu için APK üstüne kurulmaz; önce eskisini
  kaldır (veriler sunucuda, kaybolmaz).

```powershell
eas build --platform ios --profile production
```

```powershell
eas build --platform android --profile preview
```

Mağazaya çıkacak Android derlemesi `production` profiliyle alınır (bölüm 4'teki yükleme anahtarıyla imzalanır):

```powershell
eas build --platform android --profile production
```

`preview` iOS'ta yalnızca `eas device:create` ile kaydedilmiş cihazlara kurulur; TestFlight daha zahmetsiz.

Derlemeler canlı sunucuya (`https://s2000coaching.me`) bağlanır. Denemeyi gerçek öğrencilerle değil, koç panelinden
açtığın bir **test öğrencisiyle** yap (aynı hesap App Review demo hesabı olarak da kullanılır, bölüm 12).

## 7. Test kanallarına gönder

iOS → TestFlight:

```powershell
eas submit --platform ios --latest
```

Android → Google Play dahili test: Play Console → Kurulum → API erişimi'nden bir hizmet hesabı oluştur, "Yayın
yöneticisi" yetkisi ver, JSON anahtarını `google-play-service-account.json` adıyla bu klasöre koy (repoya girmez),
sonra:

```powershell
eas submit --platform android --latest
```

## 8. Telefonda denenecekler (web önizlemede denenemeyenler)

Her maddede sorun çıkarsa ekran görüntüsü + telefon modeli + ne yaptığını yaz; yeter.

**Açılış ve giriş**
- [ ] Uygulama ikonu (çapraz dumbell), açılış efekti (dumbell kalkar, halka, KoçHub) sıçramadan akıyor; klavye alanları kapatmıyor.
- [ ] Kayıt ol: yeni bir e-postayla iki adım + kod; uygulamaya giriyor. E-postadaki "Uygulamada aç" uygulamayı kodu dolu açıyor.
- [ ] Oturum açıkken uygulamayı kapatıp aç: Face ID soruyor, yanlış yüzde açılmıyor, "Şifreyle gir" çalışıyor.
- [ ] Bilgiler önce telefondaki son haliyle hemen görünüyor, sonra yenileniyor (uçak modunda da açılıyor).
- [ ] Öğrenci girişi, "Şifremi unuttum" kodu e-postaya geliyor ve şifre belirleniyor.
- [ ] Face ID / parmak izi: şifreli girişten sonra bir kez soruluyor; uygulamayı kapatıp açınca onunla giriliyor; elle
      çıkıştan sonra kendiliğinden istenmiyor.

**Ana Menü ve kas haritası (3D)**
- [ ] Ana Menü'de kas figürü görünüyor ve akıcı dönüyor; uygulama açılışı belirgin yavaşlamıyor, telefon ısınmıyor.
- [ ] Figüre dokununca Kas haritam açılıyor; parmakla döndürme, iki parmakla yakınlaştırma, kasa dokunup seçme çalışıyor;
      döndürürken sayfa kaymıyor.
- [ ] Kas detayında hareket listesi ve son 8 hafta grafiği görünüyor; geri dönünce Ana Menü figürü yerinde.

**Antrenman**
- [ ] Antrenmanı kaydet → set kilo/tekrar girişi, tarih çipleri, kaydet. ★ en güçlü set ve geçen seferle kıyas görünüyor.
- [ ] Planlarım → Kendi programlarım: program oluştur, hareket ekle, o günü kaydet.
- [ ] Planlarım → PDF olarak paylaş (paylaşım penceresi açılıyor, PDF düzgün).
- [ ] iPhone: seti ✓ ile bitir, ekranı kilitle → kilit ekranında (ve Dynamic Island'da) geri sayım; bitince "Dinlenme bitti"; uygulamaya dönünce kayboluyor.
- [ ] ✓ hafif, yeni rekor belirgin titreşim veriyor.
- [ ] Antrenmanı bitir → özet ekranı (süre, rekorlar, geçen sefere göre fark, seri). "Hikâyende paylaş" → paylaşım penceresi
      açılıyor, kart 1080×1920 ve yazı tipi uygulamadakiyle aynı.
- [ ] **Uçak modu:** mesaj yaz → "Tekrar dene" ile duruyor; uçak modunu kapatıp dokununca bir kez gidiyor.
- [ ] **Uçak modu:** antrenman kaydet → "bekliyor" görünüyor; uçak modunu kapat → kendiliğinden gönderiliyor.

**Ölçüm ve fotoğraf**
- [ ] Ölçüm → kilo − / + ile tek dokunuşta kaydediliyor; 14 gün dolmadan ikinci kontrol alınmıyor (ayda en çok 3).
- [ ] Haftalık takip gönder; aynı haftayı yeniden açınca puanlar ve not dolu geliyor, son 1 ayın ortalaması görünüyor.
- [ ] Fotoğraf: her poz tek tek kaydediliyor; aynı pozun ilk ve son hali yan yana.
- [ ] İlerleme fotoğrafı kameradan ve galeriden; öğün fotoğrafı (Planlarım → "+").

**Mesajlar**
- [ ] Yazı, fotoğraf (kamera/galeri), sesli mesaj kaydı (mikrofon izni) ve dinleme; form kontrol bağlantısı.

**Bildirimler ve telefon özellikleri** (Profil → Bildirimler ve hatırlatmalar)
- [ ] Telefon bildirimini aç → koç hesabından öğrenciye mesaj at → bildirim geliyor; dokununca doğru ekran açılıyor
      (uygulama kapalıyken ve arka plandayken ayrı ayrı).
- [ ] Hatırlatmalar (antrenman/öğün/su) saatinde geliyor.
- [ ] Adım aktarımı: Apple Sağlık / Health Connect izni soruluyor, son günlerin adımı koçun gördüğü tarafa yazılıyor.

**Hesap**
- [ ] Profil düzenleme, şifre değiştirme, sağlık verisi rızası.
- [ ] Verilerimi indir (zip paylaşılıyor); Hesabımı sil talebi ve geri alma.
- [ ] Çıkış: tekrar girişte eski kullanıcının verisi görünmüyor.

**Koç hesabı**
- [ ] Panel (Dikkat en üstte), öğrenci dosyası (Özet → "Son 1 haftada ne değişti", Takip'in 5 başlığı), plan düzenleme, şablonlar.
- [ ] Yanıt sırası: mesaj, form ve takip tek listede; yanıtlayınca sıradakine geçiyor, "Sonraya bırak" sona atıyor.
- [ ] Antrenmana tepki/yorum, hazır cevap, zamanlı mesaj, toplu duyuru.
- [ ] Koçun telefon bildirimi: öğrenci mesaj atınca koçun telefonuna bildirim geliyor.

## 9. App Store'a gönderme (sürüm 2.0.0)

Sıra: derle → TestFlight'a yükle → telefonda dene (bölüm 8) → App Store Connect'te sürümü doldur → incelemeye gönder.

```powershell
eas build --platform ios --profile production
```

```powershell
eas submit --platform ios --latest
```

`eas submit` derlemeyi App Store Connect'e yükler; Apple'ın işlemesi 10–30 dk sürer ve TestFlight'ta görünür. Sonra App Store
Connect → uygulama → **iOS Uygulaması** → "+" ile sürüm **2.0.0** aç ve:

1. **Derleme:** az önce yüklenen derlemeyi seç ("Encryption" sorusu sorulmaz; `usesNonExemptEncryption: false`).
2. **Ekran görüntüleri:** 6,9" (iPhone) alanına `store/ios-6.9/` içindeki dosyaları sırayla sürükle (bölüm 10). iPad yok
   (`supportsTablet: false`).
3. **Metinler:** bölüm 11'deki ad, alt başlık, tanıtım metni, açıklama, anahtar kelimeler ve "Bu sürümdeki yenilikler".
4. **App Review Information:** bölüm 12'deki demo hesap ve not.
5. **App Privacy:** bölüm 13'teki etiketler; gizlilik politikası adresi bölüm 11'de.
6. **Yaş derecesi:** anketteki her soruya "Yok/Hayır" (tıbbi/tedavi bilgisi yok; antrenman ve beslenme planı) → 4+.
7. "İncelemeye gönder". Onaydan sonra "elle yayınla" seçiliyse yayın düğmesine sen basarsın.

Mağazadaki eski (Capacitor) uygulamanın kullanıcıları bu sürümü güncelleme olarak alır; aynı kimlik `me.s2000coaching.app`.

## 10. Ekran görüntüleri (`store/ios-6.9/`)

1290 × 2796 piksel (6,9" iPhone; Apple bunları küçük ekranlar için kendisi küçültür). Web çıktısından, yerel sunucudaki
uydurma bir öğrenciyle ("Mert Kaya", `mert.kaya@example.com`) çekildi; hiçbirinde gerçek kişi, e-posta ya da telefon yok.
Önerilen sıra (dosya adındaki numara):

| # | Ekran | Üstündeki başlık |
|---|---|---|
| 01 | Ana Menü | "Bugün ne yapacağın tek ekranda" |
| 02 | Planlarım | "Koçunun programı hep cebinde" |
| 03 | Antrenman kaydı | "Setini kaydet, dinlenme başlasın" |
| 04 | Antrenman özeti | "Rekorlarını anında gör" |
| 05 | Paylaşım kartı | "Antrenmanını hikâyende paylaş" |
| 06 | Kas haritam | "Kaslarını 3D takip et" |
| 07 | Gelişim kayıtlarım | "Güçlendiğini grafikte gör" |
| 08 | Ölçüm | "Kilonu saniyede gir" |
| 09 | Beslenme kaydı | "Kalori ve makron kontrol altında" |
| 10 | Mesajlar | "Koçun bir mesaj uzağında" |

Notlar:
- Görüntülerde telefonun üst durum çubuğu (saat, pil) yok; Apple bunu şart koşmaz.
- Google Play bu boyutu kabul etmez (uzun kenar kısa kenarın en çok 2 katı olabilir). Play için ayrıca 1080 × 1920 gerekir.
- Yeniden çekmek gerekirse: yerel sunucuya karşı `npx expo export --platform web`, 430 × 932 görünüm ve 3 kat piksel
  oranıyla Playwright; canlı sunucudan çekme (gerçek öğrenciler görünür).

## 11. Mağaza metinleri (Türkçe)

Sınırlar Apple'ın: ad ve alt başlık 30, tanıtım metni 170, anahtar kelimeler 100 karakter, açıklama 4000.

**Ad (30):** `KoçHub: Fitness Koçluk Sistemi` (30 karakter).
> Dikkat: daha önce kararlaştırılan "KoçHub - Fitness Koçluk Sistemi" **31 karakter**, App Store Connect kabul etmez.
> Ya iki nokta üst üste kullan (yukarıdaki gibi) ya da "KoçHub - Fitness Koçluk". Google Play'de sınır 30; aynı adı kullan.

**Alt başlık (30):** `Antrenman, beslenme ve takip`

**Anahtar kelimeler (100, virgülle, boşluksuz):**
`koç,antrenman,program,beslenme,diyet,kalori,ölçüm,kilo,spor,gym,kas,protein,1rm,online koç`
(Addaki kelimeleri tekrar yazmaya gerek yok; "fitness" bu yüzden yok.)

**Tanıtım metni (170, incelemesiz değiştirilebilir):**
Koçunun hazırladığı antrenman ve beslenme planı, set set kayıt, 3D kas haritası ve gelişim grafikleri tek uygulamada.

**Açıklama:**

```
KoçHub, S2000 Fitness Coaching öğrencilerinin koçlarıyla birlikte çalıştığı uygulamadır. Uygulamada ücretsiz kayıt olursun; hesabını koçun açtıysa "Şifremi unuttum" ile kendi şifreni belirlersin.

ANTRENMAN
• Koçunun hazırladığı programı gün gün gör, hareketlerin görselini ve videosunu aç.
• Setleri kilo ve tekrarla kaydet; ✓ ile seti bitir, dinlenme sayacı kendiliğinden başlasın; iPhone'da kilit ekranında geri saysın.
• Geçen seferki kilolarını gör, bugün için yük önerisi al.
• Bitirince özetini gör: süre, rekorlar, geçen sefere göre fark ve haftalık serin. İstersen kartını hikâyende paylaş.
• İnternet yokken de kaydet; bağlantı gelince kendiliğinden gönderilir.
• Kendi programlarını koçunun hareket listesinden oluştur.

GELİŞİM
• 3D kas haritası: hangi kasın haftalık hedefe ulaştığını, hangisinin geride kaldığını renklerle gör.
• Her hareket için tahmini 1 tekrar maksimumu ve yeni rekorlar.
• İki haftada bir kilo ve ölçü kontrolü, grafikler, haftalık takip formu.
• İlerleme fotoğraflarında ilk ve son halin yan yana.

BESLENME
• Koçunun beslenme planı, günlük kalori, makro ve su hedefi.
• Günlük beslenme kaydı ve hedefe kalan; öğün fotoğrafları ve haftalık albüm.
• Adım ve kardiyo kaydı; istersen Apple Sağlık'tan günlük adım aktarımı.

KOÇUNLA İLETİŞİM
• Yazılı, fotoğraflı ve sesli mesaj.
• Hareket formunu kontrol ettirmek için video bağlantısı gönder.
• Koçunun açtığı saatlerden görüntülü görüşme randevusu al, takvimine ekle.

DAHA FAZLASI
• Kalori, protein ve 1RM hesaplayıcıları.
• Antrenman, öğün ve su hatırlatmaları; Face ID ile hızlı giriş.
• Ana ekran widget'ı: sıradaki antrenmanın ve haftalık antrenman sayın.
• Planını PDF olarak paylaş.

GİZLİLİK
Sağlık verilerin yalnızca açık rızanla işlenir ve yalnızca koçunla paylaşılır. Verilerini istediğin an indirebilir, hesabını uygulamanın içinden silebilirsin. Apple Sağlık'tan yalnızca adım sayısı okunur, hiçbir şey yazılmaz.

KoçHub bir sağlık ya da tıbbi tedavi uygulaması değildir; antrenmana başlamadan önce sağlık durumun için hekimine danış.
```

**Bu sürümdeki yenilikler (2.0.0):**

```
Uygulama baştan yenilendi:
• Yeni Ana Menü, dinlenme sayacı ve ana ekran widget'ı
• 3D kas haritası ve haftalık hedefler
• Daha hızlı antrenman kaydı, yük önerisi ve gelişim kayıtları
• Beslenme, adım ve kardiyo kaydı
• Sesli ve fotoğraflı mesaj, randevu
• İnternet yokken kayıt, Face ID ile giriş
• Uygulamadan kayıt, kilit ekranında dinlenme sayacı, haftalık seri
• Antrenman özeti ve hikâyede paylaşım kartı
• İlk ve son fotoğraf yan yana, kilo tek dokunuşla
```

**Adresler:**
- Destek URL'si: `https://s2000coaching.me`
- Pazarlama URL'si (isteğe bağlı): `https://s2000coaching.me`
- Gizlilik politikası URL'si: `https://s2000coaching.me/yasal/kvkk` — göndermeden önce tarayıcıda açılıp dolu olduğunu
  kontrol et (Site → İçerik → Yasal sayfalar; boşsa "Hazır metni kullan" ile doldurup kaydet).
- Telif hakkı: `2026 S2000 Fitness Coaching`
- Kategori: Birincil **Sağlık ve Fitness**, ikincil (isteğe bağlı) **Yaşam Tarzı**.

## 12. App Review: demo hesap ve not

Canlıda gerçek öğrencilerden ayrı bir **demo öğrenci** aç (Öğrenciler → "+ Yeni"), Bilgiler'den şifresini sen belirle,
sağlık rızasını ver, ona bir antrenman ve beslenme planı ata, birkaç antrenman ve ölçüm gir. İnceleme bitene kadar silme
ve şifresini değiştirme. Koç hesabını verme: gerçek öğrencilerin verisini gösterir.

App Store Connect → App Review Information:
- **Sign-in required:** açık · **User name:** `<DEMO_OGRENCI_EPOSTA>` · **Password:** `<DEMO_OGRENCI_SIFRE>`
- **Contact:** ad, telefon, e-posta (Apple'ın ulaşacağı kişi; mağazada görünmez).
- **Notes** (İngilizce yaz; Apple'ın ekibi İngilizce okur):

```
KoçHub is the companion app for clients of S2000 Fitness Coaching, a one-to-one online personal training service.

Sign in: tap "Giriş yap" (sign in) and use the demo account above. New clients can also create a free account with "Kayıt ol" (sign up); it needs a code sent by e-mail.

The demo account already has a training plan, a nutrition plan, logged workouts and measurements, so every screen has data:
- Ana Menü (home): rest timer, 3D muscle map, today's workout and calories.
- Planlar: the coach's plan; "+" logs today's workout.
- Ölçüm: weekly check-in, measurements and progress photos.
- Mesajlar: chat with the coach (text, photo, voice), form-check videos, appointments.
- Profil: account, notifications and reminders, privacy and data.

No purchases: the app sells nothing and contains no links or prompts to buy. Coaching is arranged directly between the client and the coach outside the app.

Account deletion: Profil → Gizlilik ve verilerim → Hesabımı sil.

Permissions: camera and photos (progress and meal photos, chat), microphone (voice messages), Face ID (optional sign-in), notifications, and Apple Health read access to daily step count only (optional; nothing is written to Health).

A second mode for the coach (the business owner) exists behind the same login screen; it is used only by the coach and is not needed to review the client experience.

Health data (weight, measurements, photos) is processed only with the client's explicit consent, shown in the app, and is shared only with their coach.
```

## 13. Gizlilik etiketleri ve diğer beyanlar

- **App Privacy** (hepsi "kullanıcıya bağlı", hiçbiri izleme/reklam için değil, amaç "Uygulama işlevi"):
  Sağlık ve fitness (ölçümler, adım), Fotoğraflar ve videolar, Ses verisi (sesli mesaj), İletişim bilgisi (ad, e-posta,
  telefon), Kullanıcı içeriği (mesajlar), Tanımlayıcılar (kullanıcı kimliği).
- **Tanılama → Çökme verisi (Crash Data):** hata kaydını içeren sürümle birlikte işaretle; "kullanıcıya bağlı **değil**",
  izleme yok, amaç "Uygulama işlevi". Kayıt kendi sunucumuza gider: hata metni, ekranın adı, platform, sürüm; kişi yok,
  90 gün sonra silinir. Google Play'de aynı şey Veri güvenliği → Uygulama bilgileri ve performansı → Kilitlenme günlükleri.
- **HealthKit:** yalnızca adım okunur, yazılmaz; açıklama metni `app.json`'da.
- **Google Play:** Uygulama içeriği → Sağlık uygulamaları beyanı (Health Connect, yalnızca "Adımlar" okuma) ve Veri
  güvenliği formu; hesap silme bağlantısı olarak uygulama içi "Hesabımı sil" yolunu yaz.
- **Ödeme yok:** uygulamada satış ve satışa giden bağlantı bulunmuyor (Apple 3.1.1 için gerekçe).

## 14. Sunucu tarafı

- **Bu sürümden önce sunucuyu güncelle:** uzayan oturum, e-postadaki "Uygulamada aç", `/uygulama` sayfası, 2 haftada bir
  kontrol kuralı ve koçun yanıt sırası sunucudan gelir.
- **Uygulama yayına girince** App Store bağlantısını koç hesabında Site → İçerik → Uygulama bağlantıları'na yapıştır; site ana
  sayfasında, üye ana sayfasında ve altbilgide indirme düğmesi o zaman görünür. Boşken hiçbir yerde görünmez.
- Koçun telefon bildirimi sunucuda canlıda (s2000Coaching #108); `/api/admin/push/config` bayrağı sunucudaki APNs/FCM
  ayarlarına bağlı.
- Eski Capacitor sürümünü zorla güncelletmek istersen sunucuda `MIN_CLIENT_VERSION`'ı yeni derleme numarasına çek
  (eski uygulama 426 alır ve "mağazadan güncelle" der).
