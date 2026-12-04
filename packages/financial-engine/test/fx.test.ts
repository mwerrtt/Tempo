/**
 * Kur temelleri (ADR-029): anlık kur kaydı, ters yön, eskime, karışık para
 * birimi değerlemesi ve tarihî değişmezlik. Beklenen değerler motordan değil,
 * kesirli aritmetikle (Python Fraction + half-even) bağımsız hesaplandı.
 * Kurlar sentetiktir; gerçek piyasa verisi değildir.
 */
import { describe, expect, it } from 'vitest';
import {
  EngineError, bookConversion, classifyRate, compareInstants, convertWithSnapshot, groupBalances, instantToEpochMicros,
  instantToEpochMinutes, pickRate,
  simplifyDebts, subtotalsByCurrency, sumMinor, sumSameCurrency, valueHoldings, type GroupExpense, type RateSnapshot,
} from '../src';

const code = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return e instanceof EngineError ? e.code : `non-engine:${String(e)}`;
  }
  return 'no-error';
};

const snap = (base: string, quote: string, rate: string, observedAt: string, source: RateSnapshot['source'] = 'manual'): RateSnapshot => ({
  base, quote, rate, observedAt, source,
});

describe('anlık kur kaydı ve ters yön', () => {
  const eurTry = snap('EUR', 'TRY', '49.0215', '2026-12-04T09:00Z');

  it('tek kayıt iki yönde de kullanılır; ters yön yuvarlanmış ters kur üretmez', () => {
    expect(convertWithSnapshot(204, 'EUR', 'TRY', eurTry)).toBe(10_000);
    expect(convertWithSnapshot(10_000, 'TRY', 'EUR', eurTry)).toBe(204);
    // ₺1.000.000 → €: kesin bölme 20.399,21; 0,0204 gibi yuvarlanmış ters kur 20.400,00 verirdi.
    expect(convertWithSnapshot(100_000_000, 'TRY', 'EUR', eurTry)).toBe(2_039_921);
  });

  it('farklı üsler: JPY/KRW (0) ve KWD/BHD (3) iki yönde', () => {
    const jpyKrw = snap('JPY', 'KRW', '9.1834', '2026-12-04T09:00Z');
    expect(convertWithSnapshot(12_345, 'JPY', 'KRW', jpyKrw)).toBe(113_369);
    expect(convertWithSnapshot(113_369, 'KRW', 'JPY', jpyKrw)).toBe(12_345);
    const kwdBhd = snap('KWD', 'BHD', '1.2265', '2026-12-04T09:00Z');
    expect(convertWithSnapshot(1_234_567, 'KWD', 'BHD', kwdBhd)).toBe(1_514_196); // 1.514,1964255 → 1.514,196
    expect(convertWithSnapshot(1_514_197, 'BHD', 'KWD', kwdBhd)).toBe(1_234_567);
  });

  it('yarım değerler half-even yuvarlanır', () => {
    const half = snap('TRY', 'EUR', '0.5', '2026-12-04T09:00Z');
    expect([5, 15, 25].map((a) => convertWithSnapshot(a, 'TRY', 'EUR', half))).toEqual([2, 8, 12]);
  });

  it('geçersiz ve desteklenmeyen girdileri açıkça reddeder', () => {
    expect(code(() => convertWithSnapshot(100, 'XAU', 'TRY', snap('XAU', 'TRY', '3000', '2026-12-04T09:00Z')))).toBe('UNSUPPORTED_CURRENCY');
    expect(code(() => convertWithSnapshot(100, 'TRY', 'TRY', snap('TRY', 'TRY', '1', '2026-12-04T09:00Z')))).toBe('INVALID_RATE');
    expect(code(() => convertWithSnapshot(100, 'EUR', 'TRY', snap('EUR', 'TRY', '0', '2026-12-04T09:00Z')))).toBe('INVALID_RATE');
    expect(code(() => convertWithSnapshot(100, 'EUR', 'TRY', snap('EUR', 'TRY', '1.0000000000001', '2026-12-04T09:00Z')))).toBe('INVALID_RATE');
    expect(code(() => convertWithSnapshot(100, 'USD', 'TRY', eurTry))).toBe('CURRENCY_MISMATCH');
    expect(code(() => convertWithSnapshot(100, 'EUR', 'TRY', snap('EUR', 'TRY', '49', '2026-12-04 09:00')))).toBe('INVALID_DATE');
    expect(code(() => convertWithSnapshot(100, 'EUR', 'TRY', snap('EUR', 'TRY', '49', '2026-02-30T09:00Z')))).toBe('INVALID_DATE');
  });

  it('zaman damgası ofseti cihaz saat diliminden bağımsız çözülür', () => {
    expect(instantToEpochMinutes('2026-12-04T12:00+03:00')).toBe(instantToEpochMinutes('2026-12-04T09:00Z'));
    expect(instantToEpochMinutes('2026-12-04T09:00:59Z')).toBe(instantToEpochMinutes('2026-12-04T09:00Z'));
  });
});

describe('kur seçimi ve eskime', () => {
  const old = snap('EUR', 'TRY', '48.10', '2026-12-01T09:00Z');
  const fresh = snap('TRY', 'EUR', '0.0204', '2026-12-04T08:00Z');
  const future = snap('EUR', 'TRY', '50.00', '2026-12-05T09:00Z');

  it('değerleme anından önceki en yeni kaydı seçer; sonraki kayıtları yok sayar', () => {
    expect(pickRate([old, fresh, future], 'EUR', 'TRY', '2026-12-04T12:00Z')).toBe(fresh);
    expect(pickRate([old, fresh, future], 'EUR', 'TRY', '2026-12-02T00:00Z')).toBe(old);
    expect(pickRate([old], 'USD', 'TRY', '2026-12-04T12:00Z')).toBeNull();
  });

  it('eşikten eski kur "stale" olur; gelecekteki kur değerlemede kullanılamaz', () => {
    expect(classifyRate(fresh, '2026-12-04T12:00Z', 24 * 60)).toBe('fresh');
    expect(classifyRate(old, '2026-12-04T12:00Z', 24 * 60)).toBe('stale');
    expect(code(() => classifyRate(future, '2026-12-04T12:00Z', 60))).toBe('INVALID_RATE');
    expect(code(() => classifyRate(fresh, '2026-12-04T12:00Z', -1))).toBe('INVALID_INPUT');
  });
});

describe('karışık para birimleri asla ham toplanmaz', () => {
  const holdings = [
    { amount: 1_337_500, currency: 'TRY' }, { amount: 86_500, currency: 'TRY' }, { amount: 150_000, currency: 'USD' },
    { amount: 20_000, currency: 'EUR' }, { amount: 615_000, currency: 'MKD' }, { amount: 12_345, currency: 'JPY' },
  ];
  const rates = [
    snap('USD', 'TRY', '42.5', '2026-12-04T09:00Z'),
    snap('EUR', 'TRY', '49.0215', '2026-12-01T09:00Z'),
    snap('MKD', 'TRY', '0.7972', '2026-12-04T09:00Z'),
  ];

  it('para birimi başına kesin ara toplam verir', () => {
    expect(subtotalsByCurrency(holdings)).toEqual([
      { currency: 'EUR', amount: 20_000 }, { currency: 'JPY', amount: 12_345 }, { currency: 'MKD', amount: 615_000 },
      { currency: 'TRY', amount: 1_424_000 }, { currency: 'USD', amount: 150_000 },
    ]);
    expect(code(() => sumSameCurrency(holdings, 'TRY'))).toBe('CURRENCY_MISMATCH');
    expect(sumSameCurrency(holdings.slice(0, 2), 'TRY')).toBe(1_424_000);
  });

  it('eksik kur toplamı boş bırakır, eski kuru işaretler; tahmin uydurmaz', () => {
    const v = valueHoldings(holdings, 'TRY', rates, '2026-12-04T12:00Z', { maxAgeMinutes: 24 * 60 });
    expect(v.kind).toBe('indicative');
    expect(v.total).toBeNull();
    expect(v.missing).toEqual(['JPY']);
    expect(v.stale).toEqual(['EUR']);
    expect(v.lines.map((l) => [l.currency, l.converted, l.status])).toEqual([
      ['EUR', 980_430, 'stale'], ['JPY', null, 'missing'], ['MKD', 490_278, 'fresh'],
      ['TRY', 1_424_000, 'same_currency'], ['USD', 6_375_000, 'fresh'],
    ]);
    expect(v.convertedSubtotal).toBe(9_269_708);
  });

  it('tüm kurlar varsa gösterge toplamı verir; raporlama para birimini değiştirmek kaynakları değiştirmez', () => {
    const before = JSON.stringify(holdings);
    const withJpy = [...rates, snap('JPY', 'TRY', '0.2541', '2026-12-04T09:00Z')];
    const v = valueHoldings(holdings, 'TRY', withJpy, '2026-12-04T12:00Z', { maxAgeMinutes: 7 * 24 * 60 });
    expect(v.missing).toEqual([]);
    expect(v.total).toBe(9_269_708 + 313_686); // ¥12.345 × 0,2541 = ₺3.136,8645 → 313.686 kuruş
    const inEur = valueHoldings(holdings, 'EUR', withJpy, '2026-12-04T12:00Z', { maxAgeMinutes: 7 * 24 * 60 });
    expect(inEur.reportingCurrency).toBe('EUR');
    expect(inEur.total).toBeNull(); // USD/EUR, MKD/EUR, JPY/EUR kuru yok: çapraz kur uydurulmaz
    expect(JSON.stringify(holdings)).toBe(before);
  });

  it('tarihî para birimi resmi kurla okunabilir (HRK → EUR)', () => {
    const v = valueHoldings([{ amount: 753_450, currency: 'HRK' }], 'EUR',
      [snap('HRK', 'EUR', '0.132722808415', '2023-01-01T00:00Z', 'official')], '2023-01-01T00:00Z', { maxAgeMinutes: 0 });
    expect(v.total).toBe(100_000);
  });
});

describe('tarihî değişmezlik: kaydedilmiş değer kurla değişmez', () => {
  const booked = snap('TRY', 'EUR', '0.0204', '2026-12-01T09:00Z');
  const later = snap('TRY', 'EUR', '0.0198', '2026-12-04T09:00Z');

  it('kayıt anındaki dönüşüm donar; sonraki kur yalnızca gösterge değerini etkiler', () => {
    const record = bookConversion(900_000, 'TRY', 'EUR', booked, '2026-12-01T10:15Z');
    const copy = JSON.stringify(record);
    expect(record.converted).toEqual({ amount: 18_360, currency: 'EUR' });
    expect(Object.isFrozen(record) && Object.isFrozen(record.rate) && Object.isFrozen(record.converted)).toBe(true);
    expect(() => {
      (record.converted as { amount: number }).amount = 1;
    }).toThrow(TypeError);

    const today = valueHoldings([record.original], 'EUR', [booked, later], '2026-12-04T12:00Z', { maxAgeMinutes: 24 * 60 });
    expect(today.total).toBe(17_820);
    const thatDay = valueHoldings([record.original], 'EUR', [booked, later], '2026-12-02T12:00Z', { maxAgeMinutes: 48 * 60 });
    expect(thatDay.total).toBe(18_360); // geçmiş değerleme tekrarlanabilir
    expect(JSON.stringify(record)).toBe(copy);
  });
});

describe('çok para birimli gezi: TRY uçuş, EUR konaklama, MKD yemek; grup EUR ile hesaplaşır', () => {
  const members = ['me', 'm2', 'm3'];
  const expenses: GroupExpense[] = [
    { id: 'flights', total: 900_000, currency: 'TRY', payers: { me: 900_000 }, split: { method: 'equal', members }, rateToGroupCurrency: '0.0204' },
    { id: 'stay', total: 45_000, currency: 'EUR', payers: { m2: 45_000 }, split: { method: 'shares', shares: { me: 2, m2: 2, m3: 1 } } },
    { id: 'food', total: 615_000, currency: 'MKD', payers: { m3: 615_000 }, split: { method: 'equal', members }, rateToGroupCurrency: '0.01626' },
  ];

  it('bakiyeler grup para biriminde kesin, toplamı sıfır; kalıntı en büyük kalanla dağılır', () => {
    // Uçuş €183,60 → 61,20 ×3. Yemek ден6.150 × 0,01626 = €99,999 → €100,00 → 33,34 / 33,33 / 33,33.
    const balances = groupBalances(expenses, [], 'EUR', members);
    expect([...balances]).toEqual([['me', -9_094], ['m2', 17_547], ['m3', -8_453]]);
    expect(sumMinor([...balances.values()])).toBe(0);
    expect(simplifyDebts(balances, members)).toEqual([
      { from: 'me', to: 'm2', amount: 9_094 },
      { from: 'm3', to: 'm2', amount: 8_453 },
    ]);
  });

  it('üyenin kişisel raporlama para birimi grup hesabını değiştirmez', () => {
    const balances = groupBalances(expenses, [], 'EUR', members);
    const mine = { amount: balances.get('me') ?? 0, currency: 'EUR' };
    const shownInTry = valueHoldings([mine], 'TRY', [snap('EUR', 'TRY', '49.0215', '2026-12-04T09:00Z')], '2026-12-04T12:00Z', { maxAgeMinutes: 60 * 24 });
    expect(shownInTry.total).toBe(-445_802); // −€90,94 × 49,0215 = −₺4.458,01521 → −₺4.458,02
    expect([...groupBalances(expenses, [], 'EUR', members)]).toEqual([...balances]);
  });
});

describe('zaman damgası doğrulaması ve kronolojik sıra (Faz 2 inceleme bulgusu)', () => {
  const at = (observedAt: string, rate = '49') => snap('EUR', 'TRY', rate, observedAt);

  it('saniyeler sıralamada sayılır: aynı dakikadaki sonraki kur, değerleme anından önce kullanılmaz', () => {
    const early = at('2026-12-04T09:00:10Z', '49.10');
    const late = at('2026-12-04T09:00:50Z', '49.50');
    // Eskiden saniyeler atılıyordu; 09:00:45 kaydı 09:00:30 değerlemesinde kullanılabiliyordu.
    expect(pickRate([early, late], 'EUR', 'TRY', '2026-12-04T09:00:30Z')).toBe(early);
    expect(pickRate([late], 'EUR', 'TRY', '2026-12-04T09:00:30Z')).toBeNull();
    expect(pickRate([late, early], 'EUR', 'TRY', '2026-12-04T09:01Z')).toBe(late);
  });

  it("Postgres timestamptz biçimi (6 haneye kadar kesir, +00:00) kabul edilir ve kesir sırayı belirler", () => {
    const a = at('2026-12-04T09:00:00.100+00:00');
    const b = at('2026-12-04T09:00:00.200001+00:00');
    expect(pickRate([b, a], 'EUR', 'TRY', '2026-12-04T09:00:00.2Z')).toBe(a);
    expect(instantToEpochMicros('2026-12-04T09:00:00.000001Z') - instantToEpochMicros('2026-12-04T09:00Z')).toBe(1n);
    expect(code(() => instantToEpochMicros('2026-12-04T09:00:00.1234567Z'))).toBe('INVALID_DATE');
  });

  it('geçersiz saniye ve saat reddedilir', () => {
    for (const v of ['2026-12-04T09:00:60Z', '2026-12-04T09:00:99Z', '2026-12-04T24:00Z', '2026-12-04T09:60Z', '2026-12-04T09:00:5Z']) {
      expect(code(() => instantToEpochMicros(v)), v).toBe('INVALID_DATE');
    }
  });

  it('geçersiz saat dilimi ofsetleri reddedilir; geçerli uç değerler kabul edilir', () => {
    for (const v of [
      '2026-12-04T09:00+25:00', '2026-12-04T09:00+03:60', '2026-12-04T09:00+14:01', '2026-12-04T09:00-12:30',
      '2026-12-04T09:00-00:00', '2026-12-04T09:00+3:00', '2026-12-04T09:00+0300', '2026-12-04T09:00z', '2026-12-04 09:00Z',
    ]) {
      expect(code(() => instantToEpochMicros(v)), v).toBe('INVALID_DATE');
    }
    expect(compareInstants('2026-12-04T23:00+14:00', '2026-12-04T09:00Z')).toBe(0);
    expect(compareInstants('2026-12-03T21:00-12:00', '2026-12-04T09:00Z')).toBe(0);
    expect(compareInstants('2026-12-04T14:45+05:45', '2026-12-04T09:00+00:00')).toBe(0);
  });

  it('farklı ofsetlerdeki anlar saniye düzeyinde doğru sıralanır', () => {
    expect(compareInstants('2026-12-04T12:00:30+03:00', '2026-12-04T09:00:20Z')).toBe(1);
    expect(compareInstants('2026-12-04T12:00:10+03:00', '2026-12-04T09:00:20Z')).toBe(-1);
  });

  it('eskime kesin yaşla hesaplanır (4 dk 59 sn, 4 dakikadan eskidir)', () => {
    expect(classifyRate(at('2026-12-04T10:00:00Z'), '2026-12-04T10:04:59Z', 4)).toBe('stale');
    expect(classifyRate(at('2026-12-04T10:00:59Z'), '2026-12-04T10:04:59Z', 4)).toBe('fresh');
    expect(code(() => classifyRate(at('2026-12-04T10:00:30Z'), '2026-12-04T10:00:29Z', 60))).toBe('INVALID_RATE');
  });

  it('aynı andaki iki kayıttan listede sonraki seçilir (gösterimden bağımsız)', () => {
    const first = at('2026-12-04T12:00+03:00', '49.10');
    const second = at('2026-12-04T09:00Z', '49.20');
    expect(pickRate([first, second], 'EUR', 'TRY', '2026-12-04T10:00Z')).toBe(second);
    expect(pickRate([second, first], 'EUR', 'TRY', '2026-12-04T10:00Z')).toBe(first);
  });

  it('kayıt, kayıt anından sonra gözlenen kurla yapılamaz', () => {
    const rate = at('2026-12-04T09:00:30Z', '49.0215');
    expect(code(() => bookConversion(204, 'EUR', 'TRY', rate, '2026-12-04T09:00:29Z'))).toBe('INVALID_RATE');
    expect(bookConversion(204, 'EUR', 'TRY', rate, '2026-12-04T12:00:30+03:00').converted.amount).toBe(10_000);
  });

  it('dize olmayan zaman damgası çökmeden INVALID_DATE verir', () => {
    expect(code(() => instantToEpochMicros(1733302800000 as unknown as string))).toBe('INVALID_DATE');
  });
});
