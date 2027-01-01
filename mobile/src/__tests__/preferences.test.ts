import { tr } from '../i18n/tr';
import { matchesQuery } from '../lib/search';
import { currencyOptions, timezoneLabel, timezoneOptions } from '../preferences/options';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ regionCode: 'TR', currencyCode: 'TRY', languageTag: 'tr-TR' }],
  getCalendars: () => [{ timeZone: 'Europe/Istanbul' }],
}));

describe('saat dilimi etiketleri', () => {
  // Gerileme: etiket IANA kimliğinden türetildiği için "Istanbul" (noktasız I) görünüyordu
  // (iPhone 17 Simulator, onboarding ve Ayarlar › Dil ve bölge).
  it('katalogdaki şehirler Türkçe adıyla görünür', () => {
    expect(timezoneLabel('Europe/Istanbul')).toBe('İstanbul');
    expect(timezoneLabel('Asia/Istanbul')).toBe('İstanbul');
    expect(timezoneLabel('Europe/London')).toBe('Londra');
    expect(timezoneLabel('Europe/Zurich')).toBe('Zürih');
  });

  it('katalogda olmayan kimlik son bölümünden okunur hâle getirilir', () => {
    expect(timezoneLabel('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(timezoneLabel('UTC')).toBe('UTC');
  });

  it('Türkçe adı olanlar başta (İstanbul ilk), Türk alfabesine göre; seçili değer listede kalır', () => {
    const options = timezoneOptions(['Pacific/Chatham']);
    expect(options[0]).toEqual({ value: 'Europe/Istanbul', label: 'İstanbul', detail: 'Europe/Istanbul' });
    const isNamed = (id: string) => `tz.${id}` in tr;
    const namedCount = options.filter((o) => isNamed(o.value)).length;
    expect(namedCount).toBeGreaterThan(30);
    expect(options.slice(0, namedCount).every((o) => isNamed(o.value))).toBe(true);
    const collator = new Intl.Collator('tr-TR');
    const rest = options.slice(1, namedCount).map((o) => o.label);
    expect(rest).toEqual([...rest].sort(collator.compare));
    expect(options.some((o) => o.value === 'Pacific/Chatham')).toBe(true);
    expect(new Set(options.map((o) => o.value)).size).toBe(options.length);
  });
});

describe('para birimi seçici sırası', () => {
  // Gerileme: liste Türkçe ada göre değil sunucunun ISO kodu sırasıyla geliyordu.
  it('Türk lirası başta, adı olanlar Türk alfabesine göre, adı olmayanlar koda göre sonda', () => {
    const codes = ['AED', 'AFN', 'CHF', 'CNY', 'EUR', 'GBP', 'INR', 'SEK', 'TRY', 'USD', 'XAF'];
    expect(currencyOptions(codes).map((o) => o.value)).toEqual([
      'TRY', // Türk lirası
      'USD', // ABD doları
      'AED', // BAE dirhemi
      'CNY', // Çin yuanı (C'den sonra, D'den önce)
      'EUR', // Euro
      'INR', // Hindistan rupisi
      'GBP', // İngiliz sterlini (I'dan sonra)
      'SEK', // İsveç kronu
      'CHF', // İsviçre frangı
      'AFN',
      'XAF',
    ]);
  });

  it('adı olmayan kod etikette ve ayrıntıda iki kez yazılmaz', () => {
    const [afn] = currencyOptions(['AFN']);
    expect(afn).toEqual({ value: 'AFN', label: 'AFN', detail: undefined });
    expect(currencyOptions(['TRY'])[0]).toEqual({ value: 'TRY', label: 'Türk lirası (TRY)', detail: undefined });
  });
});

describe('seçici araması', () => {
  it('Türkçe I/İ ve ı/i farkı aramayı bozmaz', () => {
    const istanbul = { value: 'Europe/Istanbul', label: 'İstanbul', detail: 'Europe/Istanbul' };
    const chf = { value: 'CHF', label: 'İsviçre frangı (CHF)' };
    expect(matchesQuery(istanbul, 'istanbul')).toBe(true);
    expect(matchesQuery(istanbul, 'İstanbul')).toBe(true);
    expect(matchesQuery(istanbul, 'ISTANBUL')).toBe(true);
    expect(matchesQuery(chf, 'isviçre')).toBe(true);
    expect(matchesQuery(chf, 'Isv')).toBe(true);
    expect(matchesQuery(chf, 'chf')).toBe(true);
    expect(matchesQuery(chf, 'dolar')).toBe(false);
    expect(matchesQuery(chf, '   ')).toBe(true);
  });
});
