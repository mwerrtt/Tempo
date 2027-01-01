import type { CurrencyCode } from '../currency';
import type { Insight, InsightCode } from '../insights';
import { formatMinor } from '../money';

/**
 * Turkish copy for engine insights. Tone rules (spec §10, §18): short,
 * warm, constructive, never shaming. Grammar rule: no Turkish suffix is
 * attached directly to an interpolated value (e.g. avoid "{x}'e"), because
 * vowel harmony depends on how the value is pronounced.
 */
type Params = Readonly<Record<string, string>>;

const templates: Record<InsightCode, (p: Params) => string> = {
  'plan.deficit': (p) =>
    `Bu dönem gelirin sabit giderlerini ve birikim planını karşılamıyor. Açık: ${p.deficit}. Birikim tutarını esnetmeyi düşünebilirsin.`,
  'plan.cash_limited': (p) =>
    `Hesaplarındaki para şimdilik günlük ${p.dailyAllowance} harcamaya izin veriyor. Beklenen gelir yattığında bu tutar açılacak.`,
  'pace.below': (p) => `Planının gerisinde harcıyorsun. Bu dönem ${p.flex} esneklik yarattın.`,
  'pace.on_pace': () => 'Harcaman planınla uyumlu. Böyle devam.',
  'pace.above': (p) => `Tempon biraz hızlandı. Yarından itibaren günlük ${p.recoveryDaily} ile planında kalırsın.`,
  'pace.at_risk': (p) =>
    `Bu hızla dönem sonunda planı ${p.overshoot} aşabilirsin. Yarından itibaren günlük ${p.recoveryDaily} ile toparlanırsın.`,
  'pace.exceeded': (p) => `Bu dönemin esnek bütçesi ${p.over} aşıldı. Planı birlikte güncelleyelim.`,
  'spending.unplanned_essential': (p) =>
    `Beklenmedik zorunlu harcamalar (${p.amount}) planından düşüldü ama temponu etkilemedi.`,
  'category.warning': (p) => `${p.categoryName}: bütçenin %${p.percent} kısmı kullanıldı. Kalan: ${p.remaining}.`,
  'category.exceeded': (p) => `${p.categoryName}: bütçe ${p.over} aşıldı.`,
};

const MONEY_PARAMS = new Set(['deficit', 'dailyAllowance', 'flex', 'recoveryDaily', 'overshoot', 'over', 'amount', 'remaining']);

export function renderInsightTr(
  insight: Insight,
  currency: CurrencyCode,
  categoryNames: Readonly<Record<string, string>> = {},
): string {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(insight.params)) {
    params[key] = MONEY_PARAMS.has(key) && typeof value === 'number'
      ? formatMinor(value, currency, { trimZeroFraction: true })
      : String(value);
  }
  if (typeof insight.params.categoryId === 'string') {
    params.categoryName = categoryNames[insight.params.categoryId] ?? 'Kategori';
  }
  return templates[insight.code](params);
}
