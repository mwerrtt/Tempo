import { publisher } from './publisher';

/**
 * Yasal metinler. Arayüz metni değil belge oldukları için `tr.ts` dışında
 * tutulur. Bir metin değişince sürümü de değişir; kayıt sırasında sürüm
 * sunucuya yazılır. Metinler yayın öncesi hukukçu incelemesi bekler
 * (docs/RELEASE_PLAN.md).
 */
export type LegalDocId = 'terms' | 'privacy';
export const LEGAL_VERSIONS: Record<LegalDocId, string> = { terms: '2026-12-24', privacy: '2026-12-24' };

export interface LegalSection {
  heading: string;
  body: string[];
}

const missing = '[bu sürümde tanımlı değil]';
const name = publisher.name ?? missing;
const address = publisher.address ?? missing;
const email = publisher.email ?? missing;
const location = publisher.dataLocation ?? missing;

const privacy: LegalSection[] = [
  {
    heading: '1. Veri sorumlusu',
    body: [
      `6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) bakımından veri sorumlusu: ${name}.`,
      `Adres: ${address}. E-posta: ${email}.`,
    ],
  },
  {
    heading: '2. İşlediğimiz veriler',
    body: [
      'Hesap: e-posta adresin, parolanın geri döndürülemez özeti ve adın.',
      'Tercihler: bölge, saat dilimi, para birimi ve maaş günün.',
      'Finans kayıtların: cüzdanlar, bakiyeler, gelirler, giderler, planlar, bütçeler, hedefler, borçlar ve yazdığın notlar.',
      'Grup kayıtların: gruptaki adın, ortak giderler, paylar, ödeşmeler ve grup hareketleri.',
      'Güvenlik kayıtları: oturum açma zamanı, IP adresi ve cihaz türü gibi teknik kayıtlar.',
      'Banka şifreni, kart numaranı, kimlik numaranı, konumunu, rehberini ve fotoğraflarını istemeyiz. Yüz ya da parmak izi verin cihazından çıkmaz; uygulama yalnızca doğrulamanın başarılı olup olmadığını öğrenir.',
      'Not ve kategori alanlarına sağlık, inanç, sendika üyeliği gibi özel nitelikli bilgi yazmamanı öneririz.',
    ],
  },
  {
    heading: '3. Hangi amaçla ve hangi hukuki sebeple',
    body: [
      'Hesabını açmak, kayıtlarını saklamak, günlük harcama tutarını ve grup bakiyelerini hesaplamak: sözleşmenin kurulması ve ifası (KVKK m.5/2-c).',
      'Hesabı korumak, kötüye kullanımı önlemek ve hataları gidermek: meşru menfaat (KVKK m.5/2-f).',
      'Yetkili kurumların usulüne uygun taleplerini karşılamak ve başvurulara yanıt vermek: hukuki yükümlülük (KVKK m.5/2-ç).',
      'Verilerini reklam, profil çıkarma ya da kredi değerlendirmesi için kullanmayız; satmayız. Finansal verini yapay zekâ servislerine göndermeyiz.',
    ],
  },
  {
    heading: '4. Nasıl topluyoruz',
    body: ['Verileri uygulamaya kendin yazarak verirsin. Teknik kayıtlar, uygulama sunucuya bağlandığında elektronik ortamda otomatik oluşur. Banka hesabına bağlanmayız.'],
  },
  {
    heading: '5. Kimlerle paylaşıyoruz',
    body: [
      'Grup üyeleri: yalnızca gruptaki adını ve o gruptaki kayıtları görür. Gelirini, bakiyelerini, hedeflerini, borçlarını ve kişisel giderlerini göremez.',
      `Barındırma hizmeti (veri işleyen): veritabanı ve kimlik doğrulama için Supabase altyapısı kullanılır. Sunucunun yeri: ${location}.`,
      'Yetkili kamu kurumları: yalnızca kanunun zorunlu kıldığı hâllerde.',
    ],
  },
  {
    heading: '6. Yurt dışına aktarım',
    body: ['Sunucu Türkiye dışındaysa verilerin KVKK m.9 kapsamında yurt dışına aktarılır. Aktarım, Kişisel Verileri Koruma Kurulu’nun ilan ettiği standart sözleşme gibi kanunda öngörülen uygun güvencelerden birine dayanır.'],
  },
  {
    heading: '7. Ne kadar saklıyoruz',
    body: [
      'Kayıtların hesabın açık olduğu sürece saklanır. Hesabını sildiğinde kişisel kayıtların hemen silinir; şifreli yedeklerden en geç 30 gün içinde düşer.',
      'Diğer üyelerin hesabı bozulmasın diye ortak giderlerdeki payın grupta “Eski üye” adıyla, seninle bağı koparılmış olarak kalır.',
    ],
  },
  {
    heading: '8. Üçüncü kişilere ait bilgiler',
    body: ['Borç ya da grup kaydına uygulamayı kullanmayan birinin adını yazabilirsin. Yalnızca gerekli olanı yaz; takma ad kullanabilirsin.'],
  },
  {
    heading: '9. Hakların',
    body: [
      'KVKK m.11 uyarınca verilerinin işlenip işlenmediğini öğrenme, bilgi isteme, amacına uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı kişileri bilme, düzeltilmesini, silinmesini isteme, bu işlemlerin aktarılan kişilere bildirilmesini isteme, otomatik analizle aleyhine çıkan sonuca itiraz etme ve zararının giderilmesini isteme hakların vardır.',
      'Verilerini Ayarlar > Verilerim bölümünden indirebilir, hesabını aynı yerden silebilirsin.',
      `Diğer başvurular için ${email} adresine yazabilirsin. Başvurular en geç 30 gün içinde ücretsiz sonuçlandırılır; yanıt yeterli değilse Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin.`,
    ],
  },
];

const terms: LegalSection[] = [
  {
    heading: '1. Taraflar ve hizmet',
    body: [
      `Bu koşullar, Tempo uygulamasını sunan ${name} (${address}) ile kullanıcı arasında geçerlidir.`,
      'Tempo; gelir ve giderlerini kaydetmene, dönem bütçeni izlemene, hedef ve borçlarını takip etmene ve ortak giderleri paylaşmana yarayan bir kayıt ve hesaplama uygulamasıdır.',
    ],
  },
  {
    heading: '2. Tempo ne değildir',
    body: [
      'Banka, ödeme kuruluşu ya da elektronik para kuruluşu değildir. Para tutmaz, göndermez ve almaz; ödeme emri iletmez, banka hesabına bağlanmaz.',
      'Yatırım, kredi, vergi ya da hukuk danışmanlığı vermez. Gösterilen tutar ve tahminler senin yazdığın kayıtlardan hesaplanır; kararların sana aittir.',
      'Gruptaki ödeşme kaydı bir makbuz değildir; ödemeyi kendi bankandan yaparsın.',
    ],
  },
  {
    heading: '3. Kimler kullanabilir',
    body: ['Uygulamayı 18 yaşını doldurmuş kişiler kullanabilir. Hesap bilgilerini doğru vermek ve parolanı korumak senin sorumluluğundadır.'],
  },
  {
    heading: '4. Ücret',
    body: ['Uygulama ücretsizdir; uygulama içi satın alma ve reklam yoktur. İleride ücretli bir özellik eklenirse önceden bilgilendirilirsin ve onayın olmadan ücret alınmaz.'],
  },
  {
    heading: '5. Kabul edilebilir kullanım',
    body: [
      'Başkalarının kişisel verisini gerekenden fazla yazma, gruplara hakaret ya da yasa dışı içerik ekleme, hizmeti aksatacak ya da güvenliği aşacak girişimlerde bulunma.',
      'Bu kurallara aykırı kullanımda hesap askıya alınabilir. Kanunen engel yoksa önce sana bildirilir ve verini indirmen için süre tanınır.',
    ],
  },
  {
    heading: '6. Grup kayıtları',
    body: ['Bir gruba eklediğin gider bütün üyelere görünür. Gruptan ayrılsan ya da hesabını silsen de geçmiş giderler diğer üyelerin hesabı için kalır.'],
  },
  {
    heading: '7. Hizmetin sürekliliği ve sorumluluk',
    body: [
      'Hizmeti özenle sunarız; ancak bakım, arıza ya da internet kesintisi nedeniyle erişim kesilebilir. Önemli kayıtların için verini düzenli indirmeni öneririz.',
      'Kast ve ağır kusur hâlleri ile tüketici mevzuatından doğan hakların saklıdır; bu koşullar onları sınırlamaz.',
    ],
  },
  {
    heading: '8. Sona erme',
    body: ['Hesabını istediğin zaman Ayarlar > Verilerim bölümünden silebilirsin. Silme işlemi geri alınamaz.'],
  },
  {
    heading: '9. Değişiklikler',
    body: ['Koşullar değişirse yeni metin uygulamada tarihiyle yayımlanır. Aleyhine esaslı bir değişiklik olursa yürürlükten önce ayrıca bilgilendirilirsin.'],
  },
  {
    heading: '10. Uyuşmazlık',
    body: [
      'Türk hukuku uygulanır. Tüketiciler, parasal sınırlara göre yerleşim yerlerindeki tüketici hakem heyetine ya da tüketici mahkemesine başvurabilir.',
      `Önce bize yazarsan sorunu çözmeye çalışırız: ${email}.`,
    ],
  },
];

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalSection[]> = { terms, privacy };
