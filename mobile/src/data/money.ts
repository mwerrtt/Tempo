import type { Minor } from '@tempo/financial-engine';

/**
 * Sunucu sınırında para (ADR-041). Okuma RPC'leri tutarları kanonik ondalık
 * metin döndürür ('-120000'); burada `BigInt` ile okunur ve güvenli tamsayı
 * aralığı dışındaysa sessizce yuvarlanmak yerine hata verir. Yazarken tutar
 * yine metin gönderilir; ham `BigInt` asla `JSON.stringify`'a verilmez.
 */
const MAX = BigInt(Number.MAX_SAFE_INTEGER);

export class MoneyRangeError extends Error {
  constructor(readonly raw: string) {
    super('amount outside the safe integer range');
    this.name = 'MoneyRangeError';
  }
}

/** Metin ya da (eski satırlarda) JSON sayısı → küçük birim. Ondalık, boş ya da aralık dışı reddedilir. */
export function fromWire(value: unknown): Minor {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new MoneyRangeError(String(value));
    return value;
  }
  if (typeof value !== 'string' || !/^-?\d{1,20}$/.test(value)) throw new TypeError(`invalid amount: ${String(value)}`);
  const big = BigInt(value);
  if (big > MAX || big < -MAX) throw new MoneyRangeError(value);
  // -0 yerine 0.
  return Number(big) || 0;
}

/** Küçük birim → sunucuya giden kanonik metin. */
export function toWire(amount: Minor): string {
  if (!Number.isSafeInteger(amount)) throw new MoneyRangeError(String(amount));
  return String(amount);
}
