/**
 * Ready-made legal texts the coach can start from (Site → Yasal Sayfalar → "Hazır metni kullan"). They are drafted
 * from the law and the Authority's guidance, for what this site and app actually do, and are filled with the coach's
 * own details; the coach reads them and publishes. They are not legal advice, and the screen says so.
 *
 * Sources followed:
 * - 6698 sayılı KVKK, m. 5, 6 (7499 sayılı Kanunla değişik, yürürlük 01.06.2024), 9, 10, 11, 13;
 * - Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ (RG 10.03.2018);
 * - Kurulun 18.02.2026 tarihli, 2026/347 sayılı İlke Kararı: aydınlatma metni ile açık rıza metni ayrı düzenlenir,
 *   iç içe ya da tek onayla sunulmaz (so the health-data consent is a page of its own, "acik-riza").
 * - 6502 sayılı Tüketicinin Korunması Hakkında Kanun m. 48 and the Mesafeli Sözleşmeler Yönetmeliği (RG 27.11.2014,
 *   29188, as amended): pre-contract information, the 14-day right of withdrawal and its exception for services begun
 *   with the consumer's approval before that period ends (m. 15/1-h), refunds within 14 days of the notice (for
 *   "mesafeli-satis" and "iade"; the checkout records that approval separately and the order e-mail carries the
 *   text to the buyer).
 *
 * What they describe has to stay true: if the hosting, the payment provider or what is collected changes, the text
 * changes with it.
 */

export interface LegalTemplateDetails {
  /** The data controller: the coach, a natural person. */
  name: string
  /** Where requests under KVKK m. 11 are sent. */
  email: string
  /** The postal address, for written requests. */
  address: string
  /** The site, e.g. s2000coaching.me. */
  site: string
  /** A telephone for the seller block of the distance-sales contract; optional. */
  phone?: string
  /** Tax office and number (or T.C. kimlik no for a sole trader), when the coach has one; optional. */
  taxInfo?: string
}

/** Which legal pages have a ready-made text. */
export const TEMPLATE_SLUGS = ['kvkk', 'acik-riza', 'kullanim-kosullari', 'mesafeli-satis', 'iade'] as const

export function hasTemplate(slug: string): boolean {
  return (TEMPLATE_SLUGS as readonly string[]).includes(slug)
}

function today(): string {
  return new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function legalTemplate(slug: string, d: LegalTemplateDetails): string | null {
  if (slug === 'kvkk') return privacyNotice(d)
  if (slug === 'acik-riza') return healthConsent(d)
  if (slug === 'kullanim-kosullari') return terms(d)
  if (slug === 'mesafeli-satis') return distanceSales(d)
  if (slug === 'iade') return refunds(d)
  return null
}

function privacyNotice({ name, email, address, site }: LegalTemplateDetails): string {
  return `KİŞİSEL VERİLERİN İŞLENMESİNE İLİŞKİN AYDINLATMA METNİ VE GİZLİLİK POLİTİKASI

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10. maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, ${site} internet sitesi ve mobil uygulaması (birlikte "Platform") üzerinden sunulan online koçluk hizmeti kapsamında kişisel verilerinizin nasıl işlendiğini açıklamak için hazırlanmıştır. Bu metin bir bilgilendirmedir; sizden onay istemez. Sağlık verileriniz için açık rızanız ayrıca ve ayrı bir metinle ("Sağlık Verisi Açık Rıza Metni") istenir.

1. VERİ SORUMLUSU
Veri sorumlusu: ${name}
Adres: ${address}
E-posta: ${email}
Web: https://${site}

2. İŞLENEN KİŞİSEL VERİLER
Platformu nasıl kullandığınıza göre aşağıdaki veriler işlenir:
- Kimlik: ad, soyad, yaş, cinsiyet.
- İletişim: e-posta adresi, telefon numarası.
- Müşteri işlem: satın alınan paket, sipariş ve ödeme durumu, üyelik başlangıç ve bitiş tarihleri, koçla yazışmalar. Kart bilgileriniz Platformda tutulmaz; kartla ödemede bilgileri doğrudan lisanslı ödeme kuruluşu alır.
- Spor ve yaşam tarzı: hedefleriniz, antrenman geçmişiniz, ekipman bilgisi, antrenman programınız ve girdiğiniz antrenman kayıtları (tekrar, kilo), adım ve kardiyo kayıtları (mobil uygulamada isterseniz telefonunuzun sağlık uygulamasından — Apple Sağlık ya da Health Connect — yalnızca günlük adım sayınız okunur; başka hiçbir sağlık verisi okunmaz ve sağlık uygulamasına veri yazılmaz), beslenme kayıtları ve öğün fotoğrafları.
- Sağlık (özel nitelikli kişisel veri): boy, kilo, vücut çevre ölçüleri, bunlardan hesaplanan vücut yağ oranı tahmini, başlangıç anketindeki sağlık soruları (ör. hastalık, sakatlık, ilaç kullanımı), haftalık ve günlük durum bildirimleri (enerji, uyku, motivasyon, stres), ilerleme fotoğrafları ve mesajlarda paylaştığınız fotoğraf ve ses kayıtları. Bu veriler yalnızca açık rızanız bulunduğunda işlenir.
- Görsel ve işitsel: ilerleme ve öğün fotoğrafları, mesajlarda gönderdiğiniz fotoğraf ve ses kayıtları.
- İşlem güvenliği: oturum bilgisi, giriş kodları, uygulama bildirimleri için cihazınıza ait bildirim anahtarı. Mobil uygulamada yüz tanıma ya da parmak iziyle girişi açarsanız biyometrik veriniz Platforma hiç gelmez; doğrulamayı telefonunuz yapar ve giriş bilgileriniz yalnızca telefonunuzun güvenli kasasında saklanır.
- Ziyaret istatistiği: sitenin herkese açık sayfalarını ziyaretiniz çerezsiz ve kimliğinizi belirlemeden sayılır; IP adresiniz kaydedilmez, yalnızca yaklaşık ülke ve şehir bilgisi tutulur. Ön değerlendirme formunu doldurduğunuzda veya hesap açtığınızda hangi bağlantıdan geldiğiniz ve yaklaşık şehriniz kaydınızla birlikte saklanır.

3. İŞLEME AMAÇLARI VE HUKUKİ SEBEPLER
- Üyeliğinizin kurulması, paketin satışı, size özel antrenman ve beslenme planının hazırlanması, koçla iletişim, hatırlatma ve bildirimlerin gönderilmesi: sözleşmenin kurulması ve ifası (KVKK m. 5/2-c).
- Fatura, muhasebe ve vergi kayıtlarının tutulması, yetkili makamların taleplerinin karşılanması: hukuki yükümlülüğün yerine getirilmesi (KVKK m. 5/2-ç).
- Hesap ve sistem güvenliği, kötüye kullanımın önlenmesi, hizmetin iyileştirilmesi için kimliksiz ziyaret istatistikleri: meşru menfaat (KVKK m. 5/2-f), temel hak ve özgürlüklerinize zarar vermemek kaydıyla.
- Bir hakkın tesisi, kullanılması veya korunması (ör. uyuşmazlık hâlinde): KVKK m. 5/2-e.
- Sağlık verilerinizin ilerleme takibi ve programın size göre ayarlanması amacıyla işlenmesi: açık rızanız (KVKK m. 6). Rıza vermezseniz Platformun ölçüm, fotoğraf ve sağlık bildirimi bölümleri kapalı kalır; üyeliğin diğer kısımları çalışmaya devam eder.

4. TOPLAMA YÖNTEMİ
Veriler; Platformdaki formlar, başlangıç anketi, ölçüm, antrenman ve beslenme ekranları, mesajlaşma, ödeme adımı ve uygulama bildirim izni aracılığıyla, elektronik ortamda ve kısmen otomatik yollarla, doğrudan sizden toplanır.

5. AKTARIM
Kişisel verileriniz satılmaz ve reklam amacıyla kullanılmaz. Yalnızca hizmetin yürütülmesi için gerekli olduğu kadarıyla şu alıcı gruplarına aktarılır:
- Barındırma ve yedekleme hizmeti sağlayıcısı (Microsoft Azure; sunucular Avrupa Birliği'nde, İrlanda'da): Platformun ve yedeklerinin çalıştığı altyapı.
- E-posta gönderim hizmeti sağlayıcısı: giriş kodları ve hatırlatmaların iletilmesi.
- Bildirim hizmetleri (Apple Push Notification Service ve Google Firebase Cloud Messaging): mobil uygulamaya bildirim gönderilmesi. Bildirimlerde sağlık verisi yer almaz; yalnızca ne yapmanız gerektiği yazar.
- Lisanslı ödeme kuruluşu ve bankalar: ödemenin alınması.
- Yetkili kamu kurum ve kuruluşları ile yargı mercileri: kanunen zorunlu hâllerde.
Barındırma, yedekleme ve bildirim hizmetleri yurt dışında bulunduğundan verileriniz yurt dışına aktarılmaktadır. Bu aktarım KVKK m. 9'da öngörülen güvencelere (Kurulca ilan edilen standart sözleşme gibi) dayanılarak; bunun mümkün olmadığı hâllerde açık rızanıza dayanılarak yapılır.

6. SAKLAMA SÜRELERİ
- Hesap ve hizmet verileri: üyeliğiniz devam ettiği sürece. Hesabınızın silinmesini istediğinizde, kanunen saklanması gerekenler dışındaki tüm verileriniz (ölçümler, fotoğraflar, mesajlar, kayıtlar dâhil) en geç 30 gün içinde silinir.
- Öğün fotoğrafları: fotoğrafın ait olduğu günden itibaren 90 gün; bu süre sonunda kendiliğinden silinir.
- Fatura ve ödeme kayıtları: ilgili vergi ve ticaret mevzuatında öngörülen süre boyunca (genel olarak 10 yıl).
- Ziyaret istatistikleri: 400 gün.
- Yedekler: en fazla 14 gün; bu süre sonunda kendiliğinden silinir.

7. HESABINIZI VE VERİLERİNİZİ SİLME
Uygulamada Profil → Güvenlik bölümünden "Hesabımı sil" talebi gönderebilirsiniz. Uygulamaya erişemiyorsanız, kayıtlı e-posta adresinizden ${email} adresine "Hesap silme talebi" konulu bir e-posta göndermeniz yeterlidir. Talebiniz en geç 30 gün içinde sonuçlandırılır. Verilerinizin bir kopyasını Profil bölümündeki "Verilerimi indir" ile her zaman alabilirsiniz.

8. HAKLARINIZ (KVKK m. 11)
Veri sorumlusuna başvurarak şu haklarınızı kullanabilirsiniz:
a) Kişisel verilerinizin işlenip işlenmediğini öğrenme,
b) İşlenmişse buna ilişkin bilgi talep etme,
c) İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,
ç) Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,
d) Eksik veya yanlış işlenmişse düzeltilmesini isteme,
e) KVKK m. 7'deki şartlar çerçevesinde silinmesini veya yok edilmesini isteme,
f) (d) ve (e) bentlerine göre yapılan işlemlerin, verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,
g) İşlenen verilerin münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,
ğ) Kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme.

9. BAŞVURU
Başvurularınızı Türkçe olarak; yazılı şekilde ${address} adresine, kayıtlı elektronik posta (KEP) ile ya da Platformda kayıtlı e-posta adresinizden ${email} adresine iletebilirsiniz. Başvurunuz en geç 30 gün içinde ücretsiz olarak sonuçlandırılır. İşlemin ayrıca bir maliyet gerektirmesi hâlinde Kişisel Verileri Koruma Kurulunca belirlenen tarife uygulanabilir.

10. ÇEREZLER VE CİHAZDA SAKLANAN BİLGİLER
Platform reklam veya izleme çerezi kullanmaz. Oturumunuzun açık kalması, uygulamanın internetsiz açılabilmesi ve titreşim gibi tercihleriniz için tarayıcınızda veya cihazınızda zorunlu bilgiler saklanır.

11. 18 YAŞINDAN KÜÇÜKLER
Hizmet 18 yaşından büyükler içindir. 18 yaşından küçükler hizmetten yalnızca veli veya vasisinin onayıyla yararlanabilir.

12. DEĞİŞİKLİKLER
Bu metin, işleme faaliyetlerinde değişiklik olduğunda güncellenir; güncel hâli her zaman https://${site}/yasal/kvkk adresindedir.

Son güncelleme: ${today()}`
}

function healthConsent({ name, email, site }: LegalTemplateDetails): string {
  return `SAĞLIK VERİLERİNİN İŞLENMESİNE İLİŞKİN AÇIK RIZA METNİ

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 6. maddesi uyarınca özel nitelikli kişisel verilerinizin işlenmesi için açık rızanızı almak amacıyla, Aydınlatma Metni'nden ayrı olarak hazırlanmıştır. Verilerinizin nasıl işlendiğine dair ayrıntılı bilgi https://${site}/yasal/kvkk adresindeki Aydınlatma Metni'nde yer alır.

1. HANGİ VERİLER
Platformda kendi girdiğiniz veya paylaştığınız:
- boy, kilo ve vücut çevre ölçüleriniz ile bunlardan hesaplanan vücut yağ oranı tahmini,
- başlangıç anketindeki sağlık soruları (hastalık, sakatlık, ilaç kullanımı ve benzerleri) ve cevaplarınız,
- haftalık ve günlük durum bildirimleriniz (enerji, uyku, motivasyon, stres),
- ilerleme fotoğraflarınız,
- mesajlarda paylaştığınız fotoğraf ve ses kayıtları.

2. AMAÇ
Bu veriler yalnızca;
- size özel antrenman ve beslenme programının hazırlanması ve gerektiğinde güncellenmesi,
- ilerlemenizin sizin ve koçunuz tarafından takip edilmesi,
- programın sağlık durumunuza uygun ve güvenli olup olmadığının değerlendirilmesi
amacıyla işlenir. Reklam, profil satışı veya başka bir amaçla kullanılmaz.

3. KİMLER ERİŞEBİLİR
Verilerinize yalnızca siz ve veri sorumlusu koçunuz ${name} erişebilir. Platformun barındırıldığı altyapı sağlayıcısı (Microsoft Azure, Avrupa Birliği'nde, İrlanda'da) verilerin teknik olarak saklandığı yerdir; verileri kendi amaçları için kullanamaz.

4. YURT DIŞINDA SAKLANMA
Platformun sunucuları ve yedekleri Avrupa Birliği'nde (İrlanda) bulunduğundan, sağlık verileriniz yurt dışında saklanır.

5. RIZA VERMEMEK VE RIZAYI GERİ ALMAK
Açık rıza vermek zorunda değilsiniz. Rıza vermezseniz ölçüm, fotoğraf ve sağlık bildirimi bölümleri kapalı kalır; antrenman programınız, mesajlaşma ve üyeliğin diğer kısımları çalışmaya devam eder.
Rızanızı dilediğiniz zaman, gerekçe göstermeden geri alabilirsiniz. Bunun için koçunuza Platform üzerinden yazmanız ya da kayıtlı e-posta adresinizden ${email} adresine e-posta göndermeniz yeterlidir. Geri alma, o tarihten sonrası için geçerlidir; talep etmeniz hâlinde o güne kadar girilen sağlık verileriniz de silinir.

6. ÖNEMLİ NOT
Bu hizmet bir sağlık veya tıbbi hizmet değildir; tanı ve tedavi amacı taşımaz. Sağlık sorununuz varsa programa başlamadan önce hekiminize danışınız.

ONAY
"Onaylıyorum" düğmesine basarak; yukarıda sayılan sağlık verilerimin, belirtilen amaçlarla ${name} tarafından işlenmesine ve yurt dışında (Avrupa Birliği) bulunan sunucularda saklanmasına özgür irademle açık rıza verdiğimi beyan ederim.

Son güncelleme: ${today()}`
}

function terms({ name, email, site }: LegalTemplateDetails): string {
  return `KULLANIM KOŞULLARI

Bu koşullar, ${site} internet sitesi ve mobil uygulaması ("Platform") ile ${name} ("Koç") tarafından sunulan online koçluk hizmetinin kullanımına ilişkindir. Platformu kullanarak bu koşulları kabul etmiş olursunuz.

1. HİZMET
Koç; size özel antrenman, beslenme ve kardiyo programı hazırlar, Platform üzerinden ilerlemenizi takip eder ve mesajlaşma yoluyla destek verir. Paketlerin kapsamı ve süresi satın alma sırasında gösterilir.

2. SAĞLIK UYARISI
- Hizmet bir sağlık veya tıbbi hizmet değildir; tanı, tedavi veya tıbbi tavsiye yerine geçmez.
- Bilinen bir hastalığınız, sakatlığınız, hamileliğiniz varsa ya da düzenli ilaç kullanıyorsanız programa başlamadan önce hekiminizin onayını almanız gerekir.
- Başlangıç anketindeki sağlık sorularını doğru ve eksiksiz cevaplamanız, programın güvenli hazırlanması için şarttır.
- Egzersiz sırasında ağrı, baş dönmesi, nefes darlığı veya olağan dışı bir durum hissederseniz egzersizi hemen bırakın ve bir sağlık profesyoneline başvurun.
- Programı kendi sorumluluğunuzda, uygun teknik ve güvenli bir ortamda uygularsınız.

3. HESAP
- Hesap bilgilerinizin doğru olmasından ve giriş bilgilerinizin gizliliğinden siz sorumlusunuz.
- Hesabınız kişiseldir; başkasıyla paylaşılamaz.
- Hesabınızın ve verilerinizin silinmesini Profil → Güvenlik bölümünden dilediğiniz zaman talep edebilirsiniz; talep en geç 30 gün içinde sonuçlandırılır.

4. İÇERİK VE FİKRİ HAKLAR
Size hazırlanan programlar, Platformdaki metinler, görseller ve videolar Koç'a aittir; yalnızca kişisel kullanımınız içindir, çoğaltılamaz, satılamaz ve başkalarıyla paylaşılamaz. Sizin yüklediğiniz fotoğraf ve kayıtlar size aittir; Koç bunları yalnızca size hizmet vermek için kullanır.

5. KULLANIM KURALLARI
Platform hukuka aykırı, başkalarının haklarını ihlal eden veya Platformun çalışmasını bozan şekilde kullanılamaz. Bu kurallara aykırılık hâlinde hesap askıya alınabilir veya kapatılabilir.

6. ÜCRET, İPTAL VE İADE
Paket ücretleri, ödeme yöntemleri, cayma hakkı ve iade koşulları Mesafeli Satış Sözleşmesi ile İptal ve İade Koşulları sayfalarında yer alır.

7. SORUMLULUĞUN SINIRI
Koç, programın özenle ve size göre hazırlanması için azami çabayı gösterir; ancak sonuçlar kişiden kişiye değişir ve belirli bir sonuç garanti edilmez. Sağlık uyarılarına uyulmaması veya bilgilerin eksik ya da yanlış verilmesinden doğan sonuçlardan Koç sorumlu tutulamaz. Bu sınırlama, kanunen sınırlandırılamayan sorumlulukları etkilemez.

8. KİŞİSEL VERİLER
Kişisel verileriniz Aydınlatma Metni ve Gizlilik Politikası'na (https://${site}/yasal/kvkk) uygun olarak işlenir.

9. DEĞİŞİKLİKLER
Koşullar güncellenebilir; güncel hâli her zaman bu sayfadadır. Önemli değişiklikler Platform üzerinden duyurulur.

10. UYGULANACAK HUKUK VE İLETİŞİM
Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır. Tüketici uyuşmazlıklarında Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir. Sorularınız için: ${email}

Son güncelleme: ${today()}`
}

/** The seller block both sales texts open with; phone and tax details only when given. */
function sellerBlock({ name, email, address, site, phone, taxInfo }: LegalTemplateDetails): string {
  return [
    `Adı soyadı: ${name}`,
    `Adres: ${address}`,
    phone?.trim() ? `Telefon: ${phone.trim()}` : null,
    `E-posta: ${email}`,
    `İnternet sitesi: https://${site}`,
    taxInfo?.trim() ? `Vergi bilgisi: ${taxInfo.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}

function distanceSales(d: LegalTemplateDetails): string {
  const { email, site } = d
  return `ÖN BİLGİLENDİRME FORMU VE MESAFELİ SATIŞ SÖZLEŞMESİ

Bu metin, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca, ${site} internet sitesi üzerinden satın alınan online koçluk paketlerine ilişkin ön bilgilendirmeyi ve sözleşme hükümlerini içerir. Siparişi tamamlamadan önce bu metni okuduğunuzu ve kabul ettiğinizi ödeme ekranında ayrıca onaylarsınız.

BÖLÜM A — ÖN BİLGİLENDİRME

1. SATICI / HİZMET SAĞLAYICI
${sellerBlock(d)}
(Bundan sonra "Koç" olarak anılacaktır.)

2. HİZMETİN TEMEL NİTELİKLERİ
Online koçluk hizmeti: Koç, alıcıya ("Danışan") özel antrenman, beslenme ve kardiyo programı hazırlar; ${site} internet sitesi ve mobil uygulaması ("Platform") üzerinden ilerlemeyi takip eder ve mesajlaşma yoluyla destek verir. Satın alınan paketin adı, süresi ve kapsamı, paket sayfasında ve ödeme ekranındaki sipariş özetinde gösterilir. Hizmet bir sağlık veya tıbbi hizmet değildir; tanı ve tedavi amacı taşımaz.

3. FİYAT VE ÖDEME
- Paketin tüm vergiler dahil toplam fiyatı, varsa uygulanan indirim kodu ile birlikte ödeme ekranındaki sipariş özetinde gösterilir. Hizmet dijital olarak sunulduğundan teslimat veya kargo ücreti yoktur.
- Ödeme, ödeme ekranında sunulan yöntemlerle yapılır: banka havalesi / EFT (IBAN) ya da sunulduğu hâlde lisanslı ödeme kuruluşu aracılığıyla kart. Kart bilgileriniz Platformda saklanmaz.
- Havale / EFT ile ödemede, ödeme Koç tarafından hesaba geçtiği görülerek onaylanır.

4. HİZMETİN BAŞLAMASI VE SÜRESİ
Üyelik, ödemenin onaylandığı anda başlar ve paketin süresi boyunca devam eder. Koç, üyelik başladıktan sonra makul süre içinde (başlangıç anketinin doldurulmasını takiben) programı hazırlayıp Platformda paylaşır.

5. CAYMA HAKKI
- Danışan, sözleşmenin kurulduğu günden itibaren 14 (on dört) gün içinde herhangi bir gerekçe göstermeksizin ve cezai şart ödemeksizin sözleşmeden cayma hakkına sahiptir.
- Mesafeli Sözleşmeler Yönetmeliği'nin 15. maddesinin birinci fıkrasının (h) bendi uyarınca, cayma hakkı süresi sona ermeden önce Danışanın onayı ile ifasına başlanan hizmetlere ilişkin sözleşmelerde cayma hakkı kullanılamaz. Danışan, ödeme ekranında hizmetin cayma süresi dolmadan, ödemenin onaylanmasıyla hemen başlamasını ayrıca ve açıkça onaylar; bu onay ile hizmetin ifasına başlandığı andan itibaren cayma hakkı sona erer.
- Hizmetin ifasına başlanmadan önce (örneğin havale henüz onaylanmadan ya da onay verilmemişken) cayma hakkı 14 günlük süre içinde kullanılabilir.
- Cayma bildirimi, süre içinde ${email} adresine e-posta ile ya da yukarıdaki adrese yazılı olarak yapılır. Bildirimde ad soyad, sipariş numarası ve cayma talebi yer almalıdır.
- Cayma hâlinde ödenen tutar, bildirimin Koça ulaştığı tarihten itibaren en geç 14 gün içinde, ödemede kullanılan yönteme uygun şekilde (kartla ödemede karta, havale / EFT'de Danışanın bildireceği IBAN'a) ve Danışana ek bir maliyet yüklenmeden iade edilir.

6. ŞİKÂYET VE İTİRAZLAR
Şikâyetlerinizi ${email} adresine iletebilirsiniz. Danışan, Ticaret Bakanlığınca her yıl ilan edilen parasal sınırlar dahilinde yerleşim yerindeki ya da işlemin yapıldığı yerdeki Tüketici Hakem Heyetine (e-Devlet üzerinden TÜBİS ile de başvurulabilir), bu sınırların üzerindeki uyuşmazlıklarda Tüketici Mahkemesine başvurabilir.

BÖLÜM B — MESAFELİ SATIŞ SÖZLEŞMESİ

MADDE 1 — TARAFLAR
Satıcı / Hizmet Sağlayıcı: Bölüm A'nın 1. maddesinde bilgileri yazılı Koç.
Alıcı / Danışan: Siparişi veren ve ödeme ekranında ad soyad, e-posta ve telefon bilgilerini yazan kişi.

MADDE 2 — KONU
Sözleşmenin konusu, Danışanın Platform üzerinden elektronik ortamda sipariş verdiği koçluk paketinin hizmet koşulları ile tarafların 6502 sayılı Kanun ve Mesafeli Sözleşmeler Yönetmeliği'ne göre hak ve yükümlülükleridir. Sipariş özeti (paket adı, süresi, toplam fiyat, ödeme yöntemi, sipariş numarası ve tarihi) bu sözleşmenin ayrılmaz parçasıdır.

MADDE 3 — SÖZLEŞMENİN KURULMASI VE SAKLANMASI
Sözleşme, Danışanın ödeme ekranında bu metni onaylayıp siparişi tamamlamasıyla kurulur. Sipariş özeti, verilen onaylar ve bu metin, siparişin ardından Danışanın e-posta adresine gönderilir; Danışan bu e-postayı saklayabilir. Metin her zaman https://${site}/yasal/mesafeli-satis adresinde de görülebilir. Sözleşmenin dili Türkçedir.

MADDE 4 — HİZMETİN İFASI
- Koç, programı Danışanın başlangıç anketindeki bilgilere göre özenle hazırlar ve paket süresi boyunca Platform üzerinden takip ve destek verir.
- Danışan, sağlık bilgilerini doğru ve eksiksiz vermekle, Kullanım Koşulları'ndaki sağlık uyarılarına uymakla ve gerekli hâllerde programa başlamadan önce hekim onayı almakla yükümlüdür.
- Hizmetin sonuçları kişiden kişiye değişir; belirli bir sonuç garanti edilmez.

MADDE 5 — CAYMA HAKKI
Cayma hakkı, kullanılma şartları ve istisnası Bölüm A'nın 5. maddesinde ve İptal ve İade Koşulları sayfasında (https://${site}/yasal/iade) açıklandığı gibidir.

MADDE 6 — AYIPLI HİZMET
Hizmetin sözleşmeye aykırı ya da ayıplı ifası hâlinde Danışanın 6502 sayılı Kanun'dan doğan seçimlik hakları (hizmetin yeniden görülmesi, ayıp oranında bedel indirimi, sözleşmeden dönme) saklıdır.

MADDE 7 — KİŞİSEL VERİLER
Danışanın kişisel verileri KVKK Aydınlatma Metni'ne (https://${site}/yasal/kvkk) uygun olarak işlenir; sağlık verileri yalnızca ayrıca verilen açık rıza ile işlenir.

MADDE 8 — UYUŞMAZLIKLAR
Bu sözleşmeye Türkiye Cumhuriyeti hukuku uygulanır. Uyuşmazlıklarda Bölüm A'nın 6. maddesinde belirtilen Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir.

Son güncelleme: ${today()}`
}

function refunds(d: LegalTemplateDetails): string {
  const { email, site } = d
  return `İPTAL VE İADE KOŞULLARI

Bu sayfa, ${site} üzerinden satın alınan online koçluk paketlerinde iptal, cayma ve iade koşullarını özetler. Ayrıntılar Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi'nde (https://${site}/yasal/mesafeli-satis) yer alır.

1. ÖDEME ONAYLANMADAN ÖNCE
Havale / EFT ile verilen ve ödemesi henüz onaylanmamış bir siparişten ücretsiz vazgeçebilirsiniz; ödeme yapmadıysanız siparişi yok saymanız yeterlidir, ödeme yaptıysanız aşağıdaki 4. maddedeki adrese yazmanız yeterlidir.

2. 14 GÜNLÜK CAYMA HAKKI
Sözleşmenin kurulduğu günden itibaren 14 gün içinde, gerekçe göstermeden cayabilirsiniz. Ödediğiniz tutarın tamamı iade edilir.

3. HİZMET BAŞLADIKTAN SONRA
Ödeme ekranında, hizmetin 14 günlük cayma süresi dolmadan ödemenin onaylanmasıyla hemen başlamasını ayrıca onaylarsınız. Mesafeli Sözleşmeler Yönetmeliği'nin 15. maddesinin birinci fıkrasının (h) bendi uyarınca, bu onayla hizmetin ifasına başlandığı andan itibaren cayma hakkı kullanılamaz. Hizmetin sözleşmeye aykırı ya da ayıplı sunulması hâlinde 6502 sayılı Kanun'dan doğan haklarınız (hizmetin yeniden görülmesi, bedel indirimi, sözleşmeden dönme) bundan etkilenmez.

4. NASIL BAŞVURULUR
Cayma, iptal veya iade talebinizi ${email} adresine e-posta ile iletin. Ad soyadınızı, sipariş numaranızı (sipariş e-postasında yazar) ve talebinizi yazın; havale / EFT ile ödediyseniz iadenin yapılacağı, adınıza kayıtlı IBAN'ı da ekleyin.

5. İADE SÜRESİ VE YÖNTEMİ
Haklı bir cayma veya iade talebinde tutar, talebin ulaşmasından itibaren en geç 14 gün içinde ödemede kullanılan yönteme uygun şekilde (kartla ödemede karta, havale / EFT'de bildirdiğiniz IBAN'a) ve size ek bir maliyet yüklenmeden iade edilir. Karta iadenin hesabınıza yansıma süresi bankanıza göre değişebilir.

6. ŞİKÂYET
Çözülemeyen uyuşmazlıklarda Ticaret Bakanlığınca ilan edilen parasal sınırlar dahilinde Tüketici Hakem Heyetine (e-Devlet üzerinden TÜBİS ile de) veya Tüketici Mahkemesine başvurabilirsiniz.

Son güncelleme: ${today()}`
}
