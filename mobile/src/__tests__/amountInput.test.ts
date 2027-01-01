import { amountInputText, money, parseAmount, parseRate, rateInputText } from '../lib/amount';
import { applyKey, keypadText } from '../components/finance/Keypad';

const typeKeys = (keys: string[], currency: 'TRY' | 'JPY' | 'KWD' = 'TRY') => keys.reduce((text, k) => applyKey(text, k, currency), '');

describe('hızlı ekleme tuş takımı', () => {
  it('tek virgül, para biriminin ondalığı kadar kesir, baştaki sıfır yok', () => {
    expect(typeKeys(['0', '0', '5'])).toBe('5');
    expect(typeKeys([',', '5'])).toBe('0,5');
    expect(typeKeys(['1', ',', ',', '2', '5', '9'])).toBe('1,25');
    expect(typeKeys(['1', ',', '5', 'back', 'back'])).toBe('1');
    expect(typeKeys(['back'])).toBe('');
  });

  it('ondalığı olmayan para biriminde virgül yok; üç ondalıklıda üç basamak', () => {
    expect(typeKeys(['1', ',', '5'], 'JPY')).toBe('15');
    expect(typeKeys(['1', ',', '2', '3', '4', '5'], 'KWD')).toBe('1,234');
  });

  it('tam kısım 13 basamakla sınırlı: küçük birim güvenli tamsayıda kalır', () => {
    const text = typeKeys(Array.from({ length: 20 }, () => '9'));
    expect(text).toHaveLength(13);
    const parsed = parseAmount(`${text},99`, 'TRY');
    expect(parsed.ok && Number.isSafeInteger(parsed.value)).toBe(true);
  });

  it('düzenleme metni tuşlarla yazılabilir biçimdedir ve aynı tutara döner', () => {
    expect(keypadText(15_000, 'TRY')).toBe('150');
    expect(keypadText(125_050, 'TRY')).toBe('1250,5');
    expect(keypadText(125_055, 'TRY')).toBe('1250,55');
    expect(keypadText(5, 'TRY')).toBe('0,05');
    expect(keypadText(-12_000, 'TRY')).toBe('120');
    expect(keypadText(1500, 'JPY')).toBe('1500');
    for (const minor of [1, 99, 100, 123_456_789, 900_719_925_474_099]) {
      const back = parseAmount(keypadText(minor, 'TRY'), 'TRY');
      expect(back).toEqual({ ok: true, value: minor });
    }
  });
});

describe('ekrandaki tutar', () => {
  it('eksi tutar eksi işaretiyle yazılır; giriş alanı metni klavyedeki çizgiyi korur', () => {
    expect(money(-50_000, 'TRY')).toBe('−₺500,00');
    expect(money(50_000, 'TRY', { signDisplay: 'always' })).toBe('+₺500,00');
    expect(amountInputText(-50_000, 'TRY')).toBe('-500,00');
  });
});

describe('elle girilen kur', () => {
  it('virgül ya da nokta kabul eder, pozitif ve sınırlı olmalı', () => {
    expect(parseRate('36,50')).toBe('36.50');
    expect(parseRate(' 36.5 ')).toBe('36.5');
    expect(parseRate('0,000123')).toBe('0.000123');
    expect(parseRate('0')).toBeNull();
    expect(parseRate('-1')).toBeNull();
    expect(parseRate('1,2,3')).toBeNull();
    expect(parseRate('abc')).toBeNull();
    expect(parseRate('1234567890123')).toBeNull();
    expect(parseRate('1,1234567890123')).toBeNull();
  });

  it('saklanan kuru Türkçe yazımla gösterir', () => {
    expect(rateInputText('36.500000000000')).toBe('36,5');
    expect(rateInputText('1.000000000000')).toBe('1');
    expect(rateInputText('0.027397260274')).toBe('0,027397260274');
  });
});
