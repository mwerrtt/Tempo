import { computeShares, EngineError, type CurrencyCode, type MemberId, type Minor, type SplitSpec } from '@tempo/financial-engine';

import type { MessageKey } from '../i18n';
import { parseAmount } from '../lib/amount';

export type SplitMethod = SplitSpec['method'];

/** "33,3" → 3330 onbinde. En çok iki ondalık basamak; geçersizse `null`. */
export function parsePercent(text: string): number | null {
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!m) return null;
  const bp = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return bp <= 10_000 ? bp : null;
}

export type SplitResult = { ok: true; split: SplitSpec; shares: Map<MemberId, Minor> } | { ok: false; key: MessageKey };

/**
 * Formdaki bölüşüm alanlarını motorun kuralına çevirir ve payları hesaplar.
 * Toplam tutmuyorsa kuruş farkı sessizce dağıtılmaz; kullanıcıya söylenir.
 */
export function buildSplit(
  method: SplitMethod,
  total: Minor,
  currency: CurrencyCode,
  included: ReadonlySet<MemberId>,
  values: Readonly<Record<MemberId, string>>,
  order: readonly MemberId[],
): SplitResult {
  const members = order.filter((m) => included.has(m));
  if (members.length === 0) return { ok: false, key: 'expense.noMembers' };
  let split: SplitSpec;
  if (method === 'equal') split = { method, members };
  else {
    const parsed: Record<MemberId, number> = {};
    for (const m of members) {
      const text = values[m] ?? '';
      if (method === 'exact') {
        const a = parseAmount(text, currency, { emptyAsZero: true, allowZero: true });
        if (!a.ok) return { ok: false, key: a.key };
        parsed[m] = a.value;
      } else if (method === 'percent') {
        const bp = text.trim() ? parsePercent(text) : 0;
        if (bp === null) return { ok: false, key: 'expense.percentInvalid' };
        parsed[m] = bp;
      } else {
        const w = text.trim() || '1';
        if (!/^\d{1,3}$/.test(w)) return { ok: false, key: 'expense.sharesInvalid' };
        if (Number(w) > 0) parsed[m] = Number(w);
      }
    }
    const sum = Object.values(parsed).reduce((a, b) => a + b, 0);
    if (method === 'exact') {
      if (sum !== total) return { ok: false, key: 'expense.exactMismatch' };
      split = { method, amounts: parsed };
    } else if (method === 'percent') {
      if (sum !== 10_000) return { ok: false, key: 'expense.percentMismatch' };
      split = { method, basisPoints: parsed };
    } else {
      if (sum === 0) return { ok: false, key: 'expense.noMembers' };
      split = { method, shares: parsed };
    }
  }
  try {
    return { ok: true, split, shares: computeShares(total, split, order) };
  } catch (e) {
    if (e instanceof EngineError) return { ok: false, key: 'amount.tooLarge' };
    throw e;
  }
}
