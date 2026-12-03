/**
 * Faz 1 denetim bulguları (2026-12-04). Her blok önce bulguyu yeniden üretmek
 * için yazıldı; düzeltme sonrası regresyon testi olarak kalır.
 * Bkz. docs/AUDIT_2026-12.md.
 */
import { describe, expect, it } from 'vitest';
import {
  EngineError, addDays, allocate, assertCurrency, assertSelectableCurrency, buildCalendar, convert, currencyInfo,
  eachDay, formatMinor, minorDigits, occurrenceDetails, occurrences, parseMajor, projectCycleEnd, sumMinor,
  supportedCurrencies, CURRENCY_REGISTRY_SOURCE, type PlannedItem,
} from '../src';

const code = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return e instanceof EngineError ? e.code : `non-engine:${String(e)}`;
  }
  return 'no-error';
};

describe('A1 — para birimi kaydı (ISO 4217)', () => {
  it('bilinmeyen ama biçimce geçerli kodları reddeder; hassasiyeti asla varsayılan 2 yapmaz', () => {
    expect(code(() => minorDigits('ABC'))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => assertCurrency('QQQ'))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => convert(1_000, 'TRY', 'ZZZ', '1.5'))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => parseMajor('10', 'ABC'))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => assertCurrency('try'))).toBe('INVALID_CURRENCY');
    expect(code(() => assertCurrency('TRYY'))).toBe('INVALID_CURRENCY');
  });

  it('fon, değerli metal, SDR ve test kodları para birimi olarak kabul edilmez', () => {
    for (const c of ['XAU', 'XAG', 'XDR', 'XTS', 'XXX', 'CLF', 'UYW', 'USN', 'BOV', 'XAD']) {
      expect(code(() => minorDigits(c)), c).toBe('UNSUPPORTED_CURRENCY');
    }
  });

  it('ISO 4217 List One üslerini doğru taşır (0/2/3)', () => {
    const expected: Record<string, number> = {
      TRY: 2, USD: 2, EUR: 2, MKD: 2, JPY: 0, KRW: 0, KWD: 3, BHD: 3, IQD: 3, LYD: 3, OMR: 3, JOD: 3, TND: 3,
      ISK: 0, VND: 0, CLP: 0, PYG: 0, UGX: 0, XAF: 0, XOF: 0, XPF: 0, VUV: 0, GNF: 0, KMF: 0, DJF: 0, RWF: 0, BIF: 0,
      INR: 2, CNY: 2, SAR: 2, AED: 2, MGA: 2, MRU: 2, XCG: 2, ZWG: 2, SLE: 2, VED: 2,
    };
    for (const [c, d] of Object.entries(expected)) expect(minorDigits(c), c).toBe(d);
  });

  it('kaynak ve sürüm bilgisi taşır; aktif itibari para sayısı listeyle eşleşir', () => {
    expect(CURRENCY_REGISTRY_SOURCE.published).toBe('2026-09-17');
    expect(supportedCurrencies()).toHaveLength(155);
    expect(new Set(supportedCurrencies().map((c) => c.numeric)).size).toBe(155);
  });

  it('tarihî kodlar eski kayıtları okumak için bilinir ama yeni kayıt için seçilemez', () => {
    expect(currencyInfo('HRK')).toMatchObject({ status: 'historical', minorDigits: 2, withdrawn: '2023-01' });
    expect(minorDigits('BYR')).toBe(0);
    expect(code(() => assertCurrency('HRK'))).toBe('no-error');
    expect(code(() => assertSelectableCurrency('HRK'))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => assertSelectableCurrency('BGN'))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => assertSelectableCurrency('EUR'))).toBe('no-error');
    // Hırvatistan'ın resmi dönüşüm kuru: 1 EUR = 7,53450 HRK.
    expect(convert(753_450, 'HRK', 'EUR', '0.132722808415')).toBe(100_000);
  });

  it('farklı üsler arasında dönüşüm ve ters yön tek seferde yuvarlanır', () => {
    expect(convert(1_000, 'USD', 'JPY', '151.37')).toBe(1_514); // 10,00 USD → 1.513,7 → 1.514 JPY
    expect(convert(1_514, 'JPY', 'USD', '0.006606')).toBe(1_000); // 10,0148 → 10,00 USD
    expect(convert(1_000, 'KWD', 'TRY', '138.25')).toBe(13_825); // 1,000 KWD → 138,25 TRY
    expect(convert(13_825, 'TRY', 'KWD', '0.007233')).toBe(1_000); // 0,99996 → 1,000 KWD
    expect(convert(100_000, 'EUR', 'MKD', '61.495')).toBe(6_149_500);
    expect(convert(1, 'BHD', 'KRW', '3512.5')).toBe(4); // 0,001 BHD → 3,5125 KRW → 4
  });

  it('üç haneli para biriminde bölüşüm kalıntısı en büyük kalanla dağıtılır', () => {
    expect(allocate(10_000, [1, 1, 1])).toEqual([3_334, 3_333, 3_333]); // 10,000 KWD
    expect(sumMinor(allocate(10_000, [1, 1, 1]))).toBe(10_000);
  });

  it('girdi ayrıştırma ve biçimlendirme üsse uyar', () => {
    expect(parseMajor('1.234', 'JPY')).toBe(1_234);
    expect(code(() => parseMajor('12,5', 'JPY'))).toBe('INVALID_AMOUNT');
    expect(parseMajor('1,250', 'KWD')).toBe(1_250);
    expect(formatMinor(1_250, 'KWD')).toBe('1,250 KWD');
    expect(formatMinor(1_514, 'JPY')).toBe('¥1.514');
  });
});

describe('A5 — yineleme genişletme penceresi', () => {
  it('uzun tatil öncesine çekilen ödeme aralığın sonundan 7 günden uzak olsa da bulunur', () => {
    // Aralık 1–30 Haziran. 9 Temmuz'daki ödeme, 1–9 Temmuz tatili yüzünden 30 Haziran'a çekilir.
    const holidays = new Set(eachDay('2027-07-01', '2027-07-10'));
    const rule = { freq: 'monthly' as const, start: '2027-01-09', adjust: 'previous_business_day' as const };
    expect(occurrences(rule, '2027-06-01', '2027-07-01', holidays)).toEqual(['2027-06-09', '2027-06-30']);
  });

  it('çakışan düzeltmeler ayrı ödemeler olarak kalır ve planlanan tarihleriyle ayırt edilir', () => {
    // Cumartesi + pazar, önceki iş gününe → ikisi de cuma.
    const rule = { freq: 'weekly' as const, start: '2027-03-06', weekdays: [5, 6], adjust: 'previous_business_day' as const };
    expect(occurrences(rule, '2027-03-01', '2027-03-08')).toEqual(['2027-03-05', '2027-03-05']);
    expect(occurrenceDetails(rule, '2027-03-01', '2027-03-08')).toEqual([
      { scheduledOn: '2027-03-06', dueOn: '2027-03-05' },
      { scheduledOn: '2027-03-07', dueOn: '2027-03-05' },
    ]);
  });

  it('artık yıl ve ay sonu kırpma', () => {
    expect(occurrences({ freq: 'yearly', start: '2028-02-29' }, '2028-01-01', '2033-01-01'))
      .toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
    expect(occurrences({ freq: 'monthly', start: '2027-01-31' }, '2027-02-01', '2027-05-01'))
      .toEqual(['2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('tarih hesabı işlem saat diliminden bağımsızdır (yaz saati geçişleri)', () => {
    // Motor Node tiplerine bağımlı değil; ortam değişkenine globalThis üzerinden erişilir.
    const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
    const original = env.TZ;
    try {
      for (const tz of ['America/Sao_Paulo', 'Pacific/Apia', 'Europe/Istanbul', 'America/St_Johns']) {
        env.TZ = tz;
        expect(eachDay('2027-03-26', '2027-04-02'), tz).toHaveLength(7);
        expect(addDays('2027-10-30', 2), tz).toBe('2027-11-01');
        expect(addDays('2027-03-13', 2), tz).toBe('2027-03-15');
      }
    } finally {
      env.TZ = original;
    }
  });
});

describe('A6 — takvim ve taşma', () => {
  const planned: PlannedItem[] = [
    { id: 'rent', date: '2026-12-10', kind: 'rent', label: 'Kira', amount: 1_500_000, direction: 'out', certain: true },
    { id: 'card', date: '2026-12-12', kind: 'card_payment', label: 'Kart', amount: 400_000, direction: 'out', certain: true },
    { id: 'sub', date: '2026-12-11', kind: 'subscription', label: 'Abonelik (karta)', amount: 30_000, direction: 'out', certain: true, affectsCash: false },
    { id: 'loan', date: '2026-12-11', kind: 'receivable', label: 'Alacak', amount: 200_000, direction: 'in', certain: false },
  ];
  const base = { today: '2026-12-04', currentCash: 3_000_000, actual: [], planned, dailyDiscretionaryEstimate: 50_000 };

  it('bugünden sonra başlayan aralık, aradaki günlerin planını ve günlük tahmini atlamaz', () => {
    const full = buildCalendar({ ...base, from: '2026-12-04', toExclusive: '2026-12-20' });
    const later = buildCalendar({ ...base, from: '2026-12-11', toExclusive: '2026-12-20' });
    expect(later.map((d) => d.projectedCashEnd)).toEqual(full.filter((d) => d.date >= '2026-12-11').map((d) => d.projectedCashEnd));
    expect(later[0]!.phase).toBe('future');
  });

  it('karta yansıyan abonelik ve kart ödemesi iki kez düşülmez; alacak tahmine eklenmez', () => {
    const days = buildCalendar({ ...base, from: '2026-12-04', toExclusive: '2026-12-13' });
    const byDate = Object.fromEntries(days.map((d) => [d.date, d]));
    expect(byDate['2026-12-11']!.projectedOut).toBe(0);
    expect(byDate['2026-12-11']!.projectedIn).toBe(0);
    expect(byDate['2026-12-12']!.projectedOut).toBe(400_000);
    // 3.000.000 − 8 gün × 50.000 − kira − kart
    expect(byDate['2026-12-12']!.projectedCashEnd).toBe(3_000_000 - 8 * 50_000 - 1_500_000 - 400_000);
  });

  it('güvenli tamsayı aralığını aşan projeksiyon sessizce yuvarlanmaz', () => {
    const huge = Number.MAX_SAFE_INTEGER - 10;
    expect(code(() => buildCalendar({
      ...base, currentCash: huge, planned: [{ ...planned[0]!, direction: 'in' }], from: '2026-12-04', toExclusive: '2026-12-12',
    }))).toBe('UNSAFE_INTEGER');
  });

  it('dönem sonu projeksiyonu da taşmayı yakalar', () => {
    const huge = Number.MAX_SAFE_INTEGER - 5;
    const cycle = { start: '2026-12-01', end: '2027-01-01', lengthDays: 31 };
    const input = {
      cycle, today: '2026-12-04', currency: 'TRY', incomes: [], commitments: [], savings: [], spending: [],
      spendableCash: huge,
    };
    const plan = { expectedIncomeRemaining: 10, estimatedIncomeRemaining: 0, commitmentsRemainingCash: 0, savingsRemaining: 0 };
    const breakdown = { spentToday: 0, pacedThroughToday: 0 };
    const allowance = { effectiveRemaining: 0, daysAfterToday: 27 };
    expect(code(() => projectCycleEnd(input as never, plan as never, breakdown as never, allowance as never))).toBe('UNSAFE_INTEGER');
  });
});
