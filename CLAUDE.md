# S2000 Fitness Coaching — mobil uygulama

Kullanıcı Süleyman, online fitness koçu. Ona Türkçe cevap ver ve "kanka" diye hitap et.

## Proje
- **AllenVB/Mobile-Coaching** (bu repo): "S2000 Fitness Coaching" mobil uygulaması. React Native + Expo SDK 58 +
  expo-router (`src/app`), TypeScript, @tanstack/react-query. Commit'ler doğrudan `main`'e push'lanır
  (CI: `.github/workflows/ci.yml` → lint, typecheck, vitest, `expo export --platform ios`).
- **AllenVB/s2000Coaching**: sunucu (Spring Boot 4, Java 21, Postgres, Liquibase) + site (React/Vite, `frontend/`).
  Canlı: https://s2000coaching.me. Bu uygulama o sunucunun API'sini kullanır; veriler ortak. Sitenin API çağrıları
  `frontend/src/api/*.ts`, tipleri `frontend/src/types/*.ts`, ekranları `frontend/src/pages/member` ve
  `frontend/src/pages/admin` altında. Yeni bir mobil özellik yaparken önce sitedeki karşılığını oku, aynı endpoint'leri
  ve iş kurallarını kullan. O repo oturuma ekli değilse kullanıcıdan eklemesini iste.

## Karar verilmiş yapı
- Uygulamanın adı **KoçHub** (ikon altında; `plugins/withDisplayName.js`). `app.json` `name` ASCII kalır (`KocHub`): EAS'in Xcode adımı "ç"li adı prebuild'den farklı bir klasör adına çeviriyor ve iOS derlemesi düşüyor; mağazadaki ad App Store Connect / Play Console'dan girilir ve 30 karakteri geçemez: "KoçHub - Fitness Koçluk Sistemi" 31 karakter, öneri "KoçHub: Fitness Koçluk Sistemi" (`docs/magaza.md` bölüm 11); giriş ekranındaki satır "Fitness Koçluk Sistemi".
- Site satış/tanıtım sayfası olacak. Öğrenciler yalnızca bu uygulamadan girecek (sitedeki üye alanı, uygulama App Store
  ve Google Play'de yayınlanınca kapanacak). Koç hem siteden (/yonetim) hem uygulamadan girebilir.
- Uygulamada **ücretsiz üye olma var** (Kayıt ol; sitedeki formla aynı uç), satış/ödeme yok (Apple kuralı); satışa giden
  bağlantı da yok. Koçun açtığı hesapta öğrenci "Şifremi unuttum" ile kod alıp şifre belirler. Satış, kupon ve site
  ayarları sitede kalır.
- Uygulama kimliği `me.s2000coaching.app`: mağazadaki mevcut (Capacitor) uygulamanın yerine güncelleme olarak çıkacak.

## Şu an olanlar
Öğrenci alt menüsü düz bir çubuk: Planlar · Ölçüm · **Ana Menü** (uygulama burada açılır; `src/app/uye/index.tsx`) · Mesajlar ·
Profil. Ana Menü tek iş gösterir: selam + zil, varsa uyarılar (üyelik bitiyor/bitti, son 14 gün, yalnızca tarih, satın alma
bağlantısı yok, `/api/member/memberships`; 48 saat içindeki randevu) ve "İlk adımların"; sonra bugünün antrenmanı ile küçük
kas figürü (`src/components/muscle/MuscleEmblem.tsx`, son 7 günün renkleri `weekTints`; dokununca Kas haritam), tek büyük düğme
("Antrenmana başla" / "Kaydını aç" / "Planlarıma bak"; `useTodayWorkout`), haftanın 7 dairesi + seri (`WeekStrip`) ve iki kutu
(kalori, kilo; `TodayTiles`, `calorieTile`). Kartlar `src/components/home.tsx`, mantık `src/lib/home.ts`. Haftanın ayrıntısı, "Son 30 gün"
ve "Son kayıtlarım" Özetim'de (`src/app/gecmis/ozet.tsx`, Profil ya da hafta şeridi açar). Dinlenme sayacı
(`src/components/RestTimer.tsx`, mantık `src/lib/restTimer.ts`: 60/90/120/180 sn, seçim telefonda kalır; basınca akar, bitince titrer
ve telefon kilitliyse yerel bildirim `scheduleRestEnd`) kayıt ekranının alt çubuğunda ve Planlarım → Antrenman'ın altında.
Hesapla (`src/app/hesapla.tsx`, Profil'den açılır; mantık `src/lib/calculators.ts`, sitedeki hesaplayıcılar): Kalori (Mifflin–St Jeor
+ VKİ) · Protein (ISSN aralıkları) · 1RM (Epley/Brzycki/Lombardi ortalaması, yüzde tablosu); profil bilgileriyle dolu gelir,
hiçbir şey kaydedilmez. Planlarım (`src/app/uye/planlar.tsx`): üç sekme hep
görünür (koç atamadıysa "hazırlanıyor" kartı), sağ üstte PDF ve "+" (antrenman → bugünkü kayıt, beslenme → öğün
fotoğrafı), planın altında "Geçmiş verilerim" (`src/app/gecmis/antrenman.tsx`, öğün fotoğrafları). Ölçüm
(`src/app/uye/takip.tsx`) tek ekran, üç sekme: Haftalık · Aylık · Fotoğraf (`?sekme=haftalik|aylik|fotograf`; ayrı günlük
ölçüm formu yok). Beslenme kaydı (`src/app/takip/beslenme.tsx`, Planlarım → Beslenme "+" ve "Geçmiş verilerim", `?sekme=haftalik`,
`?tarih=`): Günlük (gün türü, kalori, su, makrolar; koçun hedefine kalan ve kalan makro; girilen günler düzenle/sil;
`/api/member/intake`) · Haftalık albüm (hafta toplam kalori + makro %, toplam 100; gram ve günlük ortalama; haftaya bir
fotoğraf; girilmemiş son haftalar; `/api/member/weekly-nutrition`). Adım ve kardiyo (`src/app/takip/aktivite.tsx`,
Planlarım → Kardiyo "+" ve geçmiş; `/api/member/activity`). Mantık `src/lib/nutritionLog.ts`. Antrenman gününde hareket
görseli ve "Nasıl yapılır? Videoyu izle" (YouTube uygulamada/tarayıcıda açılır, uygulama içinde oynatıcı yok; kayıt ekranında
görsel hep açık, altında "Nasıl yapılır?"; `src/components/ExerciseMedia.tsx`, `src/lib/exerciseMedia.ts`). Profil'de "Paketim" (yalnızca tarih ve
kalan gün) ve koç önerdiyse "Başarı hikâyem" onayı (onayla / kabul etme / geri çek; `src/components/profile.tsx`,
`src/lib/story.ts`, `/api/member/success-stories`). Profil ayar listesi (`src/components/SettingsList.tsx`): Bilgilerim, Şifre, Bildirimler ve hatırlatmalar
(`hesap/telefon`, e-posta hatırlatmaları dahil), Gizlilik ve verilerim (`src/app/hesap/gizlilik.tsx`: rıza, verilerimi
indir, hesabımı sil); koçun Site sekmesi de aynı liste. Kayıt ekranında tarih ve plan günü "Bugün · gün adı ▾"
satırına dokununca açılır (gün değişince `router.setParams`). Renk: sitenin canlı turuncusu (`#ff6b2c`,
`primarySoft` ikon/çip zemini); kullanıcı yumuşatılmış tonu beğenmedi, geri dönüldü.
Kas haritam (`src/app/kas-haritasi.tsx`, Ana Menü'deki figür; içerik `src/components/muscle/MuscleInsights.tsx`, koçta öğrenci
dosyası → Takip → Kas aynı bileşen `memberId` ile): döndürülebilir 3D kas figürü (`src/components/muscle/`: `three` +
`@react-three/fiber`, web'de `r3f.ts`, telefonda `r3f.native.ts` + `expo-gl`; `MuscleBody` kas→renk haritası alır).
İki renk modu: "Haftalık hedef" (kasın haftalık etkili setinin hedef aralığına göre: çalışılmadı · az · bakım · hedefte ·
yüksek; 30 günde haftalık ortalama) ve "Isı" (en çok çalışana göre yeşil→kırmızı). Hedef aralıkları ve denge
`src/lib/muscleVolume.ts` (çoğu kas haftada 10–20 set; bileşik hareketlerin yüklediği ön omuz/trapez/ön kol/yan karın/iç
bacak 4–12; ~30 üstü ek fayda yok; Pelland ve ark. 2024, Schoenfeld ve ark. 2017). Kasa dokununca `MuscleDetail`: hedef
çubuğu, öneri cümlesi, son çalışma (48 saatten yeniyse not), hangi hareketlerden (sunucu `exercises`), son 8 hafta çubukları
(`/muscle-load/weekly`, `useMuscleWeeks`), öğrencide katalogdan o kas için hareketler (`exercisesFor`). Özet kartı (bölge
sayıları, en çok geride kalan, en çok çalışan), `BalanceCard` (itiş/çekiş, ön/arka bacak, ön/arka gövde; 1,5 kat üstü
uyarı), "Nasıl hesaplanıyor?" ve kaynaklar. Model `assets/models/muscles.glb`
(hoik/gymmetry-muscle-model, Z-Anatomy/BodyParts3D, **CC BY-SA 4.0**, atıf ekranda), bölge→kas eşlemesi ve renkler
`src/lib/muscleMap.ts`, veri `GET /api/member/muscle-load?days=` (`useMuscleLoad`; sunucuda yoksa 404 → "çok yakında").
Etkili set: hareketin kasları yüzdeli pay (5'in katı, toplam 100; ör. chest press göğüs 60 · ön omuz 20 · triceps 20);
tekrarı > 0 her set en yüksek paylı kasa 1, diğerlerine `pay / en yüksek pay` yazar. Pay koçun sitede girdiği, yoksa
hareketin adından (sunucu `MuscleShares` tablosu), o da yoksa kas grubundan; `effectiveMuscleShares` + `muscleSource`
(s2000Coaching `feat/muscle-shares`). Kendi programımın hareket seçicisinde dağılım yazılır (`sharesText`). Telefonda GL performansı gerçek cihazda doğrulanmadı.
Gelişim kaydı (1RM): her antrenmanda her hareketin en güçlü seti, Epley kg × (1 + tekrar/30) en yüksek olan (12 tekrar
üstü ve kilosuz set sayılmaz; `src/lib/oneRepMax.ts`, sunucu `TrainingStatsCalculator` ile aynı). Kayıt ekranında o set ★
ile işaretlenir ve geçen seferle kıyaslanır; Planlarım → "Gelişim kayıtlarım" (`src/app/gecmis/gelisim.tsx`,
`/api/member/training-stats`, `useTrainingStats`): hareket başına en iyi 1RM, açılınca 1RM grafiği
(`src/components/tracking/LiftProgress.tsx`, mantık `src/lib/liftProgress.ts`): her antrenman bir nokta, noktalar çizgiyle
birleşir, 1/3/6 ay/Tümü, altındaki satırlarda not olarak kullanılan ağırlık ("Not: 100 kg × 5 · İtiş"). Yalnızca 12 tekrar
üstü yapılan antrenman da nokta olur ama rekor sayılmaz. Sunucu kayıtları programdan ayrı `exercise_record` tablosunda tutar
(s2000Coaching `feat/exercise-records`): plan, gün ya da hareket silinse veya değişse de kalır; kas haritası set
kayıtlarından hesaplanmaya devam eder.
Koçun 1RM takibi (Panel → "1RM takibi", `src/app/guc`, mantık `src/lib/strength.ts`): her öğrencide son 4/8/12 haftanın en
iyi tahmini 1RM'i önceki aynı süreyle kıyaslanır (±%2,5 içi "aynı"), gerileyenler üstte, süzgeçli; öğrenciye dokununca
hareketleri küçük grafiklerle alt alta, dokunulan hareket büyük grafikle açılır, altta önceki/sonraki öğrenci. Uç
`GET /api/admin/reports/strength?days=` (s2000Coaching `feat/plan-notice-and-coach-tools`; yoksa 404 → "Sunucu güncellemesi bekleniyor").
Öğrenci listesi (`src/lib/studentList.ts`): son antrenman ve üyelik bitişi satırda, süzgeç ve sıralama;
`GET /api/admin/member-overview`, yoksa liste eskisi gibi çalışır.
İlerleme raporu PDF'i (`src/lib/progressReport.ts`, `progressHtml.ts`, `ProgressReportButton`): son 30 gün; öğrencide Ana
Menü → Son 30 gün, koçta dosya → Özet. Hareketler sitedeki gibi en ağır setle değil tahmini 1RM ile kıyaslanır.
Aşağı çekince Ana Menü, Panel ve Öğrenciler ekranda açık her şeyi yeniler (`useRefreshAll`).
Bildirim izni kişi başına bir kez, içeri girince sorulur (`useAskForPush`, kural `src/lib/pushPrompt.ts`). Açıklamada tek
düğme var ("Devam"): "sonra" düğmesi App Review'da ret sebebi. Plan atanınca sunucu, koç planlara 10 dakika dokunmayınca
öğrenciye tek bildirim atar; bildirim Planlarım'ı ilgili sekmede açar (`/uye/planlar?sekme=`).
Hata ekranı ve kaydı (`CrashScreen`, `src/lib/crashReporter.ts`): çizilemeyen ekran uygulamayı kapatmaz; JavaScript hatası
önce telefona yazılır, sonra `POST /api/client-errors`'a gider (kim olduğu yok, dış servis yok). Koç Site → Hesap →
"Uygulama hataları"nda görür. Telefonun kendi (native) çökmeleri buradan geçmez: App Store Connect / Play Console.
Yük önerisi (`src/lib/loadSuggestion.ts`, sunucu `TrainingStatsCalculator.suggest` ile aynı kural): kayıt ekranında
"Geçen sefer"in altında "Bugün X kg dene / ile devam" ve "Çalışma setlerine X kg yaz" (yalnız NORMAL setler, dolu kutuya
dokunmaz). Geçen seferin en ağır setleri çalışma setidir; hepsi tekrar hedefinin üstüne ulaştıysa ve ort. RPE ≤ 8,5 ise
+2,5 kg (100 kg'dan itibaren +5), RPE > 9 ise aynı kilo, alt hedefin altındaysa aynı kiloda tekrar artır. Tekrar hedefi
set başına yazıldıysa çalışma setlerinin ortak hedefi (`repTargetOf`; piramitte öneri yok). Koç öğrenci dosyasında
Takip → Antrenman'ın üstünde "Sonraki antrenman önerileri" (`nextLoads`, aktif plan).
Kayıt ekranı (`src/app/kayit/[dayId].tsx`) her ekranda bir hareket gösterir, süper setin hareketleri birlikte; üstte "1 / 4" ve dokunulabilir çubuklar, altta dinlenme + sonraki hareket, sonda liste + not + "Antrenmanı bitir" (`src/lib/workoutSteps.ts`: `workoutSteps`, `firstOpenStep` kalınan yerden açar, `restDue` süper sette iki hareket de bitince dinlendirir). Yük önerisi, son setler ve "Geçen seferin kilolarını yaz" hareketin altındaki tek satırda açılır. Kolay giriş ve otomatik kayıt: her setin sonunda ✓ (boş kutuları gri görünen değerle doldurur, o hareketin dinlenmesiyle alttaki sayacı başlatır; tekrar basınca tekrarı siler). Gri değer `setFill` (`src/lib/setEntry.ts`): kilo bugün aynı türdeki önceki set → (çalışma setinde) yük önerisi → geçen seferin aynı seti; tekrar hedef aralığındaysa geçen seferki, değilse alt sınır. Kapanış ekranında gelişim (`workoutProgress`: x/y set, hacim, aynı günün geçen seferine göre fark, ★ kaç harekette gelişim kaydı). Taslak (`src/lib/workoutDraft.ts`, `s2000.workoutDrafts.<üye>`): her değişiklik 400 ms sonra telefona yazılır, ekran yeniden açılınca geri gelir (14 gün tutulur); ekrandan çıkınca (`useFocusEffect`), gün/tarih değişince ve uygulama arka plana gidince sunucuya sessizce gönderilir (sunucu aynı gün+tarihi değiştirir, yan etkisi yok; değişmediyse gönderilmez; çevrimdışıysa kuyruk). "Antrenmanı bitir" kaydedip taslağı siler; sunucuya gitmiş ama kaydı silinmiş taslak geri gelmez (`draftStillWanted`).
Set türü renkleri (`src/lib/setTone.ts`): ısınma ve hissetme soluk turuncu, çalışma ve backoff ortalama turuncu, tükeniş ve drop koyu turuncu (dolu, beyaz yazı); antrenman günü, kayıt ekranı, plan düzenleyici ve PDF aynı tonları kullanır.
Kendi programlarım (Planlarım → Antrenman → "Kendi programlarım", `src/app/programlarim/`): öğrenci koçun planının
yanında en çok 10 program yazar (en çok 7 gün); hareketler yalnızca koçun katalogundan (`/api/member/exercises`), set
sayısı + aynı tekrar hedefi + dinlenme + not (`src/lib/ownPlan.ts`). Hiçbiri aktif plan olmaz; kayıt ekranı
(`kayit/[dayId]`) günü koç planında bulamazsa kendi programlarında arar, kayıtlar kas haritasına ve gelişim kayıtlarına
girer. Koç öğrenci dosyasında (Planlar → Antrenman) ve sitede salt okunur görür; sunucu koçun bu planları
düzenlemesini/aktifleştirmesini reddeder (s2000Coaching `feat/member-own-plans`, `MemberOwnPlanController`). Sorgular
`src/lib/ownPlanQueries.ts`. Çevrimdışı önbellek yok (koç planı gibi telefonda tutulmuyor).
Giriş (`src/app/giris.tsx`, formlar `src/components/auth/`): telefonda kimse girmediyse "Giriş yap" / "Kayıt ol", sonra
doğrudan giriş formu (son e-posta hatırlanır). Rol seçimi yok: `POST /api/auth/login` koç mu öğrenci mi söyler
(`src/lib/signIn.ts`). Kayıt iki adım (`src/lib/register.ts`, siteyle aynı kurallar; sağlık rızası ayrı ve isteğe bağlı,
rızasız boy/kilo gönderilmez) + e-posta kodu. Kod e-postasındaki bağlantı sitedeki `/uygulama` sayfasından
`s2000fitness://giris?adim=sifre|onay&kod=&eposta=` ile kodu dolu açar.
Oturum SecureStore'da (`src/lib/auth.tsx`, `src/lib/sessionStore.ts`) ve kullanıldıkça sunucuda uzar (30 gün dokunulmazsa
ya da 180 günde biter; `PhoneSessionPolicy`): telefondaki `expiresAt` yalnızca ilk tarihtir, **oturumu 401 bitirir**.
Bu yüzden açılışta ve 15 dakikadan uzun arka plandan dönüşte `AppLock` Face ID / parmak izi sorar (koçta her zaman,
öğrencide açtıysa; `src/lib/appLock.ts`).
Açılış efekti `src/components/StartUp.tsx`: telefonun açılış resmiyle aynı yerde aynı dumbell (`src/components/Logo.tsx`;
`assets/` ikonlarıyla aynı çizim, 200 px `app.json` `imageWidth` ile eş kalmalı). Hareketi azalt açıksa yalnızca solma.
Son cevaplar telefonda (`src/lib/queryCache.ts`, hesap başına ayrı anahtarlar, 7 gün, sürüm değişince atılır): ekranlar
dolu açılır, arkada yenilenir. Koçta yalnızca liste ve panel; tek öğrencinin dosyası tutulmaz. Giriş ve çıkışta silinir;
Android yedeği kapalı (`allowBackup`). Yeni bir sorguyu saklatmak/saklatmamak `isKept`'te.
Mesaj gönderme (`useOutbox`, `src/lib/outbox.ts`): balon hemen görünür; gönderilemeyen "Tekrar dene / Sil" ile durur,
uygulama kapansa da kalır; cevabı kaybolup sunucuya varmış mesaj ikinci kez gönderilmez.
Antrenman sonu özeti (`src/app/antrenman-ozeti.tsx`, mantık `src/lib/workoutResult.ts`): süre (ilk setten son sete, 5–300 dk arası değilse
gösterilmez), yeni rekorlar, hareket başına geçen sefere göre 1RM farkı, seri. Paylaşım kartı (`src/components/ShareCard.tsx`,
`src/lib/shareImage.ts`: SVG → 1080×1920 PNG; ad, kilo, ölçü yazmaz). Mağaza puanı (`src/lib/rating.ts`, `expo-store-review`): yalnızca
rekor ya da 4+ haftalık seriden sonra, en çok 120 günde bir; puan için ön soru sorulmaz (App Review kuralı).
Ana Menü'de "İlk adımların" (`src/lib/firstSteps.ts`, ilk 30 gün) ve haftalık seri (`src/lib/streak.ts`: haftada 2 gün
yeter, süren hafta seriyi bozmaz). Beslenme kaydında "Dünküyü tekrarla" (`dayToRepeat`, son 14 gün).
Dinlenme sayacı iPhone kilit ekranında ve Dynamic Island'da (`src/widgets/RestActivity.ios.tsx`, `showRestOnLockScreen`):
Live Activity, `app.json` `widgets[]`'e **eklenmez**. Titreşim `src/lib/haptics.ts`. İkisi ve AppLock gerçek cihazda denenmedi.
Öğrenci: Planlarım (önerilen gün: bugün kaydedilen, yoksa son kaydedilenden sonraki, yoksa ilk gün; `suggestedDayId`),
antrenman günü, antrenman kaydı (`src/app/kayit/[dayId].tsx`,
`src/lib/workout.ts`), geçmiş antrenmanlar, Mesajlar (`src/components/Chat.tsx`).
Öğrenci Profil alt sayfaları: düzenleme (`src/app/hesap/profil.tsx`), şifre değiştir/belirle
(`src/app/hesap/sifre.tsx`), sağlık verisi açık rızası (`src/components/HealthConsent.tsx`) ve geri alma (`hesap/gizlilik`; adım aktarımını da kapatır), "Verilerimi indir" (zip,
paylaşma; `src/lib/dataExport.ts`), "Hesabımı sil" talebi ve geri alma. Sorgular
`src/lib/accountQueries.ts`; dönen üye oturuma yazılır (`updateMember`). Doğrulama `src/lib/profileForm.ts`, şifre
kuralı `src/lib/password.ts` (siteden kopya).
Kilo ve ölçü grafikleri (`src/components/tracking/TrendChart.tsx`, kütüphanesiz; mantık `src/lib/trend.ts`): Ölçüm sekmesinde tartılar ve ölçü tabloları tek seride (`bodySeries`); koçta öğrenci dosyası → Takip → Ölçüm'de ikisi de. Seri başına çip, son değer ve ilk-son farkı, son 12 nokta.
Öğrenci Ölçüm sekmesi (`src/app/uye/takip.tsx`, rıza yoksa rıza kartı), sekmeler Ölçüm (varsayılan) · Haftalık · Fotoğraf. **Kontrol
kuralı** (`src/lib/checks.ts`, sunucuda `BodyCheckLimit`): kilo ve ölçü 2 haftada bir, ayda en çok 3; aynı günün tartısı ve tablosu tek
kontroldür. Kilo − / + ile (`tracking/WeightCard.tsx`), değiştirilemez ölçü tablosu (`tracking/MonthlyView.tsx`). Haftalık: uyku/stres/
enerji/açlık 1–5, uyum, not; kilo sorulmaz, **yalnızca saklanır** ve son 1 ayın ortalaması gösterilir (`monthAverages`,
`tracking/Averages.tsx`; `WeeklyCheckView.tsx`). Fotoğraf (ayda 5 poz, tek tek kaydedilir, silinemez; `tracking/PhotosView.tsx`), aynı pozun
ilk ve son hali yan yana (`tracking/PhotoCompare.tsx`, koçta da); eski
`takip/haftalik|olcumler|fotograflar` yolları sekmeye yönlenir. Öğün
fotoğrafları (30 gün geriye, silinebilir; `takip/ogunler.tsx`). Mantık `src/lib/tracking.ts`, sorgular
`src/lib/trackingQueries.ts`, foto seçme/küçültme `src/lib/photoFile.ts`, yetkili görsel `src/components/AuthedImage.tsx`,
onay `src/lib/confirm.ts`. `api.ts` FormData gövdesini multipart gönderir.
Mesajlar (öğrenci ve koç, `src/components/Chat.tsx`): yazı, fotoğraf (kamera/galeri) ve sesli mesaj (expo-audio, en çok
90 sn; `src/components/Voice.tsx`). Ekler `useSendAttachment` ile multipart gider; sunucu eksiz ekin gövdesine
"📷 Fotoğraf"/"🎤 Sesli mesaj" yazar, `captionOf` bunu gizler. Öğrencinin Mesajlar ekranı sitedeki gibi üç bölüm
(`src/app/uye/mesajlar.tsx`, `?sekme=form|randevu`): Mesaj (konu çipleri kutuyu doldurur, `Chat` `initialDraft`) · Hareket
formu (`src/components/FormCheckPanel.tsx`: YouTube bağlantısı + not, koç yanıtı, silme; sunucu yalnızca YouTube kabul
ediyor) · Randevu (`MemberAppointments`, `src/components/appointments.tsx`: koçun açtığı saatler güne göre, dokununca
alınır; tek bir yaklaşan randevu; "Görüşmeye katıl" (yalnızca https bağlantı, yoksa koçun yazdığı metin), "Takvime ekle"
(.ics paylaşma, 30 dk önce alarm; `src/lib/shareCalendar.ts`), başlamadan iptal). Sunucu 2 saatten yakın saatleri
öğrenciye göstermez. Koç Randevular (`src/app/randevular.tsx`, Panel'den ve "Bugün" kartından): gün çipleri + başlangıç/
bitiş + süre (15–60 dk) ile arka arkaya saat açar (en çok 50, geçmiş saatler atlanır), alınan saate bağlantı yazar
(öğrenciye bildirim gider), siler. Panel'in üstünde "Bugün" kartı (`TodayAgendaCard`: günün randevuları, bugün gidecek
zamanlı mesajlar). Mantık ve .ics `src/lib/appointments.ts`, sorgular `src/lib/appointmentQueries.ts`
(`/api/member/appointments`, `/api/admin/appointments`).
Çevrimdışı (`src/lib/offline.ts`, `src/lib/phoneStore.ts`): antrenman planı ve geçmiş kayıtlar telefonda tutulur
(bağlantı yokken okunur); bağlantı yokken kaydedilen antrenman kuyruğa girer, uygulama açılınca / öne gelince / bağlantı
dönünce (NetInfo) gönderilir; aynı gün+tarih kuyrukta yenisiyle değişir, sunucunun reddettiği atılır. Kayıtlarım'da
bekleyenler ve "Şimdi gönder". Çıkışta önbellek silinir, gönderilmemiş kayıtlar sahibine kalır.
Plan PDF'i: Planlarım'da açık sekmenin planı "PDF olarak paylaş" (`src/components/PdfButton.tsx`); sayfa telefonda
`src/lib/planHtml.ts` ile HTML olarak çizilir (sitedeki `lib/pdf/planPdf.ts` düzeni), `expo-print` ile PDF olur ve
paylaşılır (`src/lib/sharePlan.ts`); web önizlemede yazdırma penceresi açılır. Yalnızca antrenman planı PDF'i sitedeki yeni tasarım: koyu dikey sayfa, günler alt alta kart, her set kendi kutusunda (set no/tür üstte, tekrar büyük), altında dinlenme/hedef kilo/drop/küme/not (`trainingSheet`, `chipsOf`, `detailsOf`); yalnızca beslenme planı beyaz tablo sayfasıdır (`src/lib/nutritionHtml.ts`, içerik `src/lib/nutritionSheet.ts`; Jost dosyaları sayfaya base64 gömülür, iPhone'da A4 595 px ve kenar boşluğu `printToFileAsync`'e verilir); kardiyo ve birleşik çıktı eski tasarımda kalır.
Bildirimler: Planlarım başlığında zil + rozet, liste (`src/app/bildirimler.tsx`; açılınca okundu, sil/temizle).
Sunucunun web yolları (`linkPath`, push'taki `url`) `src/lib/notificationLinks.ts` ile uygulama ekranına çevrilir.
"Bu telefonda" (`src/app/hesap/telefon.tsx`, `src/lib/phone.ts`): telefon bildirimi (ham APNs/FCM token →
`/api/member/push/devices`; `/push/config` kapalıysa kapalı), yerel hatırlatmalar (`src/lib/reminders.ts`), Face ID
ile girişi kapatma, adım aktarımı (Apple Sağlık `@kingstinct/react-native-healthkit` / Health Connect
`react-native-health-connect`; yalnızca günlük adım, son 7 gün, yarım saatte bir, uygulama açılınca; `src/lib/steps.ts`,
`src/lib/stepsSync.ts`; gerçek cihazda doğrulanmadı). Face ID (`src/lib/biometric.ts`): şifreli girişten sonra bir kez sorulur, giriş bilgisi SecureStore'da
biyometrik kilitle; elle çıkıştan sonra kendiliğinden istenmez; 401'de silinir. Çıkışta push token silinir, hatırlatmalar
iptal edilir (`forgetPhoneSession`). Koçun telefon bildirimi: aynı ekran koçta da var (`/api/admin/push/devices`; sunucu tarafı s2000Coaching
`feat/coach-native-push` branch'inde, canlıya çıkana kadar `/push/config` bayrak vermez ve düğme kapalı kalır).
Koç Panel sekmesi (`src/app/koc/index.tsx`): en üstte "Dikkat" (ilk 6, "Tümünü göster"), "Yanıt sırası (n)", sayılar, "Haftalık rapor" (`src/app/rapor.tsx`, `/api/admin/reports/weekly?week=`, `useWeeklyReport`; mantık `src/lib/weeklyReport.ts`: Pazartesi–Pazar, varsayılan biten hafta; öğrenci başına antrenman / plan günü, takip, haftanın kilosu ve farkı, yeni 1RM rekoru, son antrenman; "Önce dikkat" sırası; sunucu s2000Coaching `feat/weekly-student-report`, yalnız uygulamada, e-posta yok), hesap silme talepleri, onay bekleyenler. Dikkat'in neden etiketleri
ilgili yere götürür (`src/lib/attentionLinks.ts`).
Yanıt sırası (`src/app/yanit-sirasi.tsx`, `src/lib/replyQueue.ts`): bekleyen mesaj, form ve haftalık takip notu tek listede, en eskisi
önce; yanıtla → sıradaki, "Sonraya bırak" o oturumda sona atar. Uç `GET /api/admin/reply-queue` (yoksa Panel eski listeyi gösterir);
yanıt yalnızca ekranda görülen ana kadarki mesajları okundu yapar (`seenUntil`).
Öğrenci dosyası (`src/app/ogrenci/[memberId].tsx`, Öğrenciler listesinden) dört bölüm: Özet ("Son 1 haftada ne değişti" `src/lib/weekChanges.ts`, aktif planlar, son durum),
Planlar, Takip (beş başlık, `TRACKING_GROUPS`; içlerinde: Antrenman · Kas · Beslenme (yemek kayıtları hedefe göre, adım/kardiyo, öğün fotoğrafları, haftalık albüm;
`components/student/Eating.tsx`) · Haftalık (koç yanıtı) · Ölçüm (+aylık) · Veriler (sitedeki "Üye Verileri": gelişim özeti,
ölçü tabloları, Navy yağ %/FFMI tahmini, her değerin grafiği; `MemberData.tsx`, mantık `src/lib/memberData.ts`,
`bodyMetrics.ts`, `progressSummary.ts`) · Fotoğraf · Form (koç yanıtı) · Analiz (`/members/{id}/analysis`; `Analysis.tsx`,
`src/lib/analysis.ts`; dağılım grafiği yok, yerine sayılar) · Değişimler (başarı hikâyesi: fotoğraf seç → taslak → öğrenciye onaya
gönder → yayınla/kaldır, düzenle, telefondan ya da öğrencinin fotoğraflarından ekle; `Stories.tsx`)), Bilgiler (düzenleme; boy/kilo
yalnızca sağlık rızası varsa; onay bekleyen hesapta kod girme/tekrar gönderme, koçun şifre belirlemesi, sağlık anketi, üyelik süresi
ver/sil, öğrenciyi sil; `components/student/account.tsx`, mantık `src/lib/studentAdmin.ts`; ve koç notları). `?sekme=haftalik` gibi
eski bağlantılar Takip'in o parçasını açar (`studentSectionOf`). Yeni öğrenci: Öğrenciler → "+ Yeni" (`src/app/ogrenci/yeni.tsx`;
boy/kilo yok, özet onayı, sonra dosyanın Bilgiler'i `?davet=` ile e-postanın gidip gitmediğini söyler). Sorgular `src/lib/coachQueries.ts`.
Antrenman sistemleri (s2000Coaching #128; 6'lı set, piramit, A-B-A, rest-pause ...): koçta Plan → Sistemler (`src/components/plans/TrainingSystems.tsx`, ad + ilke + adımlar, `/api/admin/training-systems`, `useTrainingSystems`, doğrulama `src/lib/trainingSystemDraft.ts`); hareket düzenleyicide "Antrenman sistemi" seçimi (`systemId`); öğrenci antrenman gününde "Sistem" notu, kayıt ekranında açılır kutu (`src/components/SystemNote.tsx`), plan PDF'inde "Sistem" satırı (`systemText`). Tip `src/types/trainingSystem.ts` siteden kopya.
Ağırlık takibi: öğrenci dosyası → Takip → Antrenman'ın en üstünde (`src/components/student/WeightTracker.tsx`, `useStudentTrainingStats`): aynı 1RM grafiği (`LiftProgress`), hareket → dönem; gün çipleri ("Tüm günler" varsayılan) o adlı günde yapılanlara daraltır. Programın kayıtları silinmiş olsa da görünür.
Koç plan araçları: öğrenci dosyasında Planlar sekmesi ve Plan sekmesindeki şablonlar (`src/app/koc/planlar.tsx`), ikisi de
`src/components/plans/PlansList.tsx` (yeni boş / şablondan, aktif yap, sil, şablonu öğrencilere ver). Düzenleme
`src/app/plan/[kind]/[planId].tsx` (`?uye=` öğrencinin planı, yoksa şablon): antrenman (`TrainingEditor`: günler, sıralama
`/layout`), hareket (`src/app/plan/hareket.tsx`: set tekrar/tür, drop, küme, süper set, dinlenme; doğrulama
`src/lib/exerciseDraft.ts`), beslenme (`NutritionEditor`: hedefler, su, öğün; `MealEditor`: öğünün saati, notu, kopyası; `FoodEntry`: koçun besin listesinden arama, makro hesabı `src/lib/foods.ts`, sitedeki dosyayla aynı kalmalı; altta yazılan/hedef çubuğu `PlanTotalsBar`) ve kardiyo (`CardioEditor`, bütün
olarak kaydedilir); doğrulama `src/lib/planDrafts.ts`, sorgular `src/lib/planQueries.ts`. Her değişiklik planın tamamını
döner ve listedeki kopyanın yerine geçer. Her planda "Geçmiş" (`src/app/plan/gecmis.tsx`: planın değiştiği günler, o günün
salt okunur hâli, "Bu hâlini geri yükle" yanına yeni plan ekler, aktif plan değişmez; `/api/admin/plans/{id}/history`), öğrencinin
aktif planında "Öğrenciye bildir" (`src/app/plan/bildir.tsx`: sunucunun yazdığı değişiklik özeti `/change-summary`, düzeltilip
yazışmaya gönderilir). Plan sekmesinde "Hareketler" kataloğu (`src/components/plans/ExerciseCatalog.tsx`: ekle, ara, video,
görsel (kamera/galeri), kas payları (%5 adım, toplam 100; "Ada göre öner/bırak"; `src/lib/muscleShares.ts`), sil — plandaki
hareket silinemez); hareket düzenleyicide ad yazarken katalogdan öneri (`catalogueMatches`, `src/lib/catalogue.ts`).
Koç iletişim araçları (`src/lib/commsQueries.ts`): öğrenci dosyasının Antrenman sekmesinde tepki (👍🔥💪👏🎯) ve
yorum (`ReactionBox`, `src/components/comms.tsx`); yazışmada hazır cevap ve "Zamanla" + bekleyenleri iptal
(`src/components/ThreadTools.tsx`, Chat'in `composerTools`'u); Mesajlar → Araçlar (`src/app/iletisim.tsx`): toplu duyuru
(şimdi ya da zamanlı), tüm zamanlanmış mesajlar, hazır cevaplar, karşılama mesajı. Zaman doğrulaması `src/lib/schedule.ts`
(en az 1 dk ileri, en çok 60 gün).
Koç alt menüsü sitedeki gibi Panel · Öğrenci · Plan · Mesaj · Site (`src/app/koc/_layout.tsx`; Satış sitede kalır). Site
(`koc/site.tsx`) üç bölüm: Ziyaretçiler (`components/site/Visitors.tsx`: 7/30/90 gün, günlük çubuk, ziyaretten öğrenciye
(paket/ödeme adımları yok), sayfa/kaynak/ülke/şehir/cihaz/tarayıcı, son başvuranlar ve kayıt olanlar, gizlilik notu) · İçerik
(`components/site/Content.tsx`: sosyal bağlantılar, yasal sayfalar + hazır metinler `src/lib/legalTemplates.ts` (siteden kopya;
bilgiler telefonda `s2000.legalDetails`), Tecrübelerim salt okunur) · Hesap (`components/site/Account.tsx`: bildirim, şifre,
test e-postası, çıkış). Panel başlığında zil (`ActivityBell`, `src/components/coachPanel.tsx`): öğrencilerin kaydettiği
antrenmanlar, son bakıştan beri sayı; liste `src/app/son-girilenler.tsx` (okundu ve temizlenenler telefonda,
`useStoredJson`). Panel'de "İletişim" kartı (`/api/admin/communication/metrics`) ve "Başvurular" (`src/app/basvurular.tsx`:
ara, WhatsApp, dönüş yapıldı, sil). Mesajlar başlığının altında ortalama cevap süresi (`/api/admin/messages/stats`). Sorgular
`src/lib/siteQueries.ts`, metinler `src/lib/coachInsights.ts`.
Koç: Öğrenciler (arama; `koc/ogrenciler.tsx`), Mesajlar gelen kutusu, yazışma (`src/app/sohbet/[memberId].tsx`), şifre değiştirme (koç için
en az 10 karakter; yanlış mevcut şifre 401 döner, bu yüzden `keepSessionOn401`).
Ana ekran widget'ı (`expo-widgets` + `@expo/ui`, `app.json` eklentisi, iOS küçük boy + Android 2×2; App Group `group.me.s2000coaching.app`): "Sıradaki antrenman" / "Kaydın hazır ✓" ve "Bu hafta x/y antrenman". Görünüm `src/widgets/TodayWidget.ios.tsx` (SwiftUI) ve `.android.tsx` (Compose), web'de boş `TodayWidget.tsx`; satırlar `src/lib/widgetData.ts`. Ana Menü açılınca `showOnWidget` ile yazılır, çıkışta "Giriş yap"a döner; modül tembel yüklenir (yerel parçası olmayan derlemede çökmez). Widget fonksiyonu ayrı pakette çalışır: yalnızca props ve UI bileşenlerini kullanabilir. Gerçek cihazda doğrulanmadı.
Mağaza derlemesi: EAS (`eas.json`: `preview` iç dağıtım, `production` mağaza; derleme numaraları EAS'te, otomatik artar),
`app.config.js` Firebase dosyasını EAS dosya değişkeni `GOOGLE_SERVICES_JSON`'dan alır; sürüm 2.0.0. Adım adım rehber
`docs/magaza.md`: derleme ve TestFlight, App Store'a gönderme sırası, mağaza metinleri (ad, alt başlık, anahtar kelimeler,
açıklama, yenilikler), App Review demo hesap notu (yer tutuculu) ve gizlilik etiketleri. 6,9" ekran görüntüleri (1290 × 2796)
`store/ios-6.9/`: yerel sunucudaki uydurma öğrenciyle web çıktısından çekildi, gerçek kişi bilgisi yok; Play için ayrıca
1080 × 1920 gerekir. Sırlar (.p8, keystore, google-services.json, Play hizmet hesabı) EAS'te, repoda değil.
Görünüm: sitenin yazı tipi Jost, başlıkta ve gövdede (`src/lib/fonts.ts`, dosyalar `src/lib/fontAssets.ts`, kök `_layout` `useFonts` ile yükler). React Native'in `Text`/`TextInput`'u yerine her yerde `@/components/Text` kullanılır (fontWeight'e göre doğru font dosyasını seçer). İkonlar sitenin SVG çizgi ikonları (`src/components/icons.tsx`, `<Icon name=… />`, `react-native-svg`); Ionicons kullanılmıyor. Görünüm beyaz ve sade (site ile aynı renkler): kutular ince çizgili ya da açık gri, turuncu dolgu (`colors.action`) yalnızca ana düğmede, siyah dolgu seçili sekmede; yazı boyutu yalnızca 13, 15, 17, 20, 24, 30, 40, 48; her yazı her zeminde en az 4,5:1 (`src/lib/theme.test.ts` denetler, `src/widgets` hariç). Alt menü düz çubuk (`TabBar`, `src/components/tabs.tsx`). `assets/` altında ikon, adaptive ikon, açılış ekranı.
Ortak tipler `src/types/` altında; s2000Coaching'deki `frontend/src/types` dosyalarının **kopyası**. Sunucuda bir alan
değişirse ikisini de güncelle; yeni bir tip dosyası gerekirse oradan kopyala.

## Yapılacaklar (sitedeki her şey mobile taşınacak; sırayla öner, kullanıcı onaylayınca yap)
1. ✅ **Görünüm:** sekme ikonları, uygulama ikonu ve açılış ekranı (siteyle aynı koyu tema ve turuncu marka rengi).
2. ✅ **Profil ve hesap:** profil düzenleme, şifre değiştirme, sağlık verisi açık rızası, "Verilerimi indir",
   "Hesabımı sil" (Apple zorunlu tutuyor).
3. ✅ **Takip ve ölçüm:** haftalık takip, aylık ölçüm, ilerleme fotoğrafları (kamera/galeri), öğün fotoğrafları.
4. ✅ **Mesajlar:** mesajda fotoğraf ve sesli mesaj, form kontrol videoları.
5. 🟡 **Bildirimler ve telefon özellikleri** (koç push'u sunucu deploy'unu bekliyor): bildirim listesi, telefon bildirimleri (APNs/FCM; sunucuda device token
   uçları var), Face ID ile giriş, hatırlatmalar (yerel bildirim), adım aktarımı (Apple Sağlık / Health Connect).
6. ✅ **PDF:** plan PDF'ini indirme/paylaşma (Planlarım).
7. ✅ **İnternet yokken kayıt kuyruğu:** bağlantı yokken antrenman kaydını telefonda sırada tut, bağlantı gelince gönder
   (sitede `frontend/src/lib/offline.ts`).
8. ✅ **Koç paneli:** Panel ve "Dikkat" listesi; öğrenci dosyası (özet, planlar, takip, bilgiler).
9. ✅ **Koç plan araçları:** plan düzenleme (antrenman, beslenme, kardiyo; set türleri, drop/süper set/küme) ve şablonlar.
10. ✅ **Koç iletişim araçları:** antrenmana tepki ve yorum, toplu duyuru, zamanlı mesaj, hazır cevaplar.
11. ✅ **Mağaza derlemesi:** bu uygulama için Codemagic (Mac'siz) ya da EAS derleme ayarı; TestFlight ve Google Play
    dahili test.

Bir madde bitince bu listeyi ve "Şu an olanlar" bölümünü güncelle.

## Kurallar
- npm paketleri en az 2 haftalık ve sabit sürüm (`^` ya da `~` yok). Expo modülleri SDK 58'in
  `node_modules/expo/bundledNativeModules.json` dosyasındaki sürümlerle uyumlu olsun. `.npmrc`'de
  `legacy-peer-deps=true` var (vitest'in eş bağımlılıkları yüzünden); vitest'in istediği `vite` ayrıca kurulu.
- Türkçe büyük harfi `upper()` ile yap (`src/lib/text.ts`); React Native'in `textTransform: 'uppercase'`'i "GİRİŞ"
  yerine "GIRIŞ" yazar. Düğmelerin erişilebilirlik etiketi doğal yazımla kalır.
- Saf mantığı `src/lib` altında yaz ve yanına vitest testi ekle (React Native içermeyen dosyalar Node'da test edilir).
- Ekranları bitirince `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:PORT npx expo export --platform web` ile web çıktısı
  alıp Playwright ile 390 px telefon boyutunda dene: yatay taşma olmasın, akış baştan sona çalışsın; ekran
  görüntülerine bak. Satır içi kutularda `flex: 1` yanında `flexBasis: 0, minWidth: 0` kullan (web'de taşmayı önler).
- Yerel test için s2000Coaching'deki backend'i yerel Postgres ile çalıştır (`CORS_ALLOWED_ORIGINS`'e web çıktısını
  sunduğun adresi ekle). Canlı sunucuya test verisi yazma.
- Commit: her yapılacaklar maddesi (ya da anlamlı bir parçası) bitip typecheck, lint ve test yeşil olunca kullanıcıya
  sormadan `main`'e commit at (yalnızca ilgili dosyaları ekle, conventional commit mesajı). `git push`, `git pull`,
  merge, rebase ve amend'i kendin çalıştırma; push/merge için komutu kullanıcıya ver ve onun çalıştırmasını bekle.
- Commit mesajlarında model adı yazma. Sır (anahtar, şifre, .p8, keystore, google-services.json) asla repoya ya da
  sohbete girmesin; bunlar Codemagic/EAS ayarlarına kullanıcı tarafından girilir.
- Kullanıcının e-postası ve kişisel bilgileri dış servislere gönderilmesin.
- s2000Coaching'de değişiklik gerekirse (örneğin yeni bir API ucu) orada ayrı bir branch'te yap, PR açıp CI yeşil
  olunca merge et; canlıya alma komutunu kullanıcıya ver, deploy'u kendin yapma.
