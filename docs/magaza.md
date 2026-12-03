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

```powershell
eas build --platform ios --profile production
```

```powershell
eas build --platform android --profile production
```

`preview` profili, mağazaya göndermeden telefona kurulacak bir APK (Android) ya da kayıtlı cihazlar için iOS derlemesi
üretir.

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

- Giriş, şifremi unuttum, Face ID ile giriş (şifreli girişten sonra sorulur), elle çıkıştan sonra kendiliğinden istenmemesi.
- Profil → Bu telefonda: bildirimleri aç; koçtan mesaj gelince bildirim gelmesi ve dokununca doğru ekranın açılması.
- Hatırlatmalar (antrenman/öğün/su) zamanında gelmesi.
- Adımlarımı telefondan al: Apple Sağlık / Health Connect izni ve Takibim'e adım yazılması.
- Takibim: kamera ve galeriden ilerleme ve öğün fotoğrafı.
- Mesajlar: fotoğraf, sesli mesaj kaydı (mikrofon izni) ve dinleme.
- Planlarım → PDF olarak paylaş.
- Uçak modunda antrenman kaydı, bağlantı gelince gönderilmesi.
- Profil → Verilerimi indir (zip paylaşım penceresi), Hesabımı sil talebi.
- Koç: Panel, öğrenci dosyası, plan düzenleme, hazır cevap / zamanlama, telefon bildirimi (sunucu deploy'undan sonra).

## 9. Mağaza bilgileri

- **Ad:** KoçHub · **Alt başlık:** Fitness & Yaşam Koçluğu (App Store Connect → App Information).
- **App Review için demo hesap:** canlıda bir test öğrencisi aç ve giriş bilgilerini "App Review Information"a yaz
  (uygulamada üye olma yok; hesabı koç açıyor diye not düş).
- **Gizlilik etiketleri (App Privacy):** Sağlık ve fitness (ölçümler, adım), Fotoğraflar, Ses (sesli mesaj), İletişim bilgisi
  (e-posta, telefon), Kullanıcı içeriği (mesajlar). Hiçbiri izleme/reklam için kullanılmıyor.
- **HealthKit:** yalnızca adım okunur, yazılmaz; açıklama metni `app.json`'da.
- **Google Play:** Uygulama içeriği → Sağlık uygulamaları beyanı (Health Connect, yalnızca "Adımlar" okuma) ve Veri
  güvenliği formu; hesap silme bağlantısı olarak uygulama içi "Hesabımı sil" yolunu yaz.
- **Ödeme yok:** uygulamada satış ve satışa giden bağlantı bulunmuyor (Apple 3.1.1 için gerekçe).

## 10. Sunucu tarafı

- Koçun telefon bildirimi için s2000Coaching'deki `feat/coach-native-push` değişikliği canlıya çıkmalı.
- Eski Capacitor sürümünü zorla güncelletmek istersen sunucuda `MIN_CLIENT_VERSION`'ı yeni derleme numarasına çek
  (eski uygulama 426 alır ve "mağazadan güncelle" der).
