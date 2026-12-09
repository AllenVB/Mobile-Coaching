# KoçHub: TestFlight ve Google Play dahili test (EAS Build)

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
açtığın bir **test öğrencisiyle** yap (aynı hesap App Review demo hesabı olarak da kullanılır, bölüm 9).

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
- [ ] Uygulama ikonu, açılış ekranı, giriş ekranı düzgün; klavye alanları kapatmıyor.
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
- [ ] **Uçak modu:** antrenman kaydet → "bekliyor" görünüyor; uçak modunu kapat → kendiliğinden gönderiliyor.

**Ölçüm ve fotoğraf**
- [ ] Haftalık takip gönder; aylık ölçüm gir.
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
- [ ] Panel, Dikkat listesi, öğrenci dosyası (Takip → Kas dahil), plan düzenleme, şablonlar.
- [ ] Antrenmana tepki/yorum, hazır cevap, zamanlı mesaj, toplu duyuru.
- [ ] Koçun telefon bildirimi: öğrenci mesaj atınca koçun telefonuna bildirim geliyor.

## 9. Mağaza bilgileri

- **Ad (mağaza):** KoçHub - Fitness Koçluk Sistemi (30 karakter, Apple sınırı) · **Alt başlık:** Antrenman, beslenme ve takip
  (App Store Connect → App Information; Google Play → Mağaza girişi → Uygulama adı). İkon altındaki ad kısa kalır:
  KoçHub (iPhone ~12 karakterden sonrasını keser).
- **App Review için demo hesap:** canlıda bir test öğrencisi aç ve giriş bilgilerini "App Review Information"a yaz
  (uygulamada üye olma yok; hesabı koç açıyor diye not düş).
- **Gizlilik etiketleri (App Privacy):** Sağlık ve fitness (ölçümler, adım), Fotoğraflar, Ses (sesli mesaj), İletişim bilgisi
  (e-posta, telefon), Kullanıcı içeriği (mesajlar). Hiçbiri izleme/reklam için kullanılmıyor.
- **HealthKit:** yalnızca adım okunur, yazılmaz; açıklama metni `app.json`'da.
- **Google Play:** Uygulama içeriği → Sağlık uygulamaları beyanı (Health Connect, yalnızca "Adımlar" okuma) ve Veri
  güvenliği formu; hesap silme bağlantısı olarak uygulama içi "Hesabımı sil" yolunu yaz.
- **Ödeme yok:** uygulamada satış ve satışa giden bağlantı bulunmuyor (Apple 3.1.1 için gerekçe).

## 10. Sunucu tarafı

- Koçun telefon bildirimi sunucuda canlıda (s2000Coaching #108); `/api/admin/push/config` bayrağı sunucudaki APNs/FCM
  ayarlarına bağlı.
- Eski Capacitor sürümünü zorla güncelletmek istersen sunucuda `MIN_CLIENT_VERSION`'ı yeni derleme numarasına çek
  (eski uygulama 426 alır ve "mağazadan güncelle" der).
