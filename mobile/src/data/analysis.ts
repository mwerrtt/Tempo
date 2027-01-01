import { addDays, allocate, compareDates, cycleFor, diffDays, isWithin, minorDigits, sumMinor, type CurrencyCode, type LocalDate, type Minor } from '@tempo/financial-engine';

import { describeRow } from '../components/finance/describe';
import { t } from '../i18n';
import { rateInputText } from '../lib/amount';
import type { CycleSettings } from './account';
import { correctionStatus, type Category, type LedgerRow, type Wallet } from './finance';
import { categoryLabel, type CycleView } from './hooks';

/** Paylar onbinde birimle (100,00 % = 10.000); toplamları tam olarak 10.000'dir. */
export const SHARE_TOTAL_BP = 10_000;
/** Analiz'de geriye gidilebilen dönem sayısı. */
export const MAX_PAST_PERIODS = 12;

export interface CategoryShare {
  categoryId: string;
  amount: Minor;
  shareBp: number;
}

export interface PeriodAnalysis {
  start: LocalDate;
  lastDay: LocalDate;
  lengthDays: number;
  /** İçinde bulunulan dönemde kaçıncı gün; geçmiş dönemde `null`. */
  dayOfCycle: number | null;
  isCurrent: boolean;
  receivedIncome: Minor;
  expectedIncomeRemaining: Minor;
  commitmentsPaid: Minor;
  commitmentsTotal: Minor;
  commitmentsRemainingCash: Minor;
  /** Fatura bağı olmayan harcama (değerlendirilen + plan dışı zorunlu), iadeler düşülmüş. */
  spent: Minor;
  /** Serbest harcama planı (motorun `discretionaryPool`'u). */
  pool: Minor;
  split: { variable: Minor; discretionary: Minor; exempt: Minor };
  /** Gelen gelir − ödenen faturalar − harcama. Transfer ve kart ödemesi dahil değildir. */
  kept: Minor;
  /** Dönem sonuna kadar harcanabilir plan; yalnızca içinde bulunulan dönemde. */
  freeRemaining: Minor | null;
  categories: CategoryShare[];
  categoriesTotal: Minor;
  /** Faturaya bağlı harcama, kategoriye göre (tempoyu etkilemez). */
  fixed: { categoryId: string; amount: Minor }[];
  /** İadesi harcamasını aşan kategoriler (paya katılmaz, ayrıca belirtilir). */
  netRefunds: { categoryId: string; amount: Minor }[];
}

const byAmountThenId = (a: [string, Minor], b: [string, Minor]) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

/**
 * Dönem özeti: rakamların tamamı motorun dönem değerlendirmesinden ve aynı
 * girdinin harcama kayıtlarından gelir (önizleme verisiyle aynı formüller).
 * Faturaya bağlı harcama faturalarda, kalanı harcamada sayılır; iki kez düşülmez.
 */
export function analyzePeriod(view: CycleView): PeriodAnalysis {
  const { ctx, evaluation, today, isCurrent } = view;
  const { plan, breakdown, allowance } = evaluation;
  const { cycle } = ctx;
  const counted = (d: LocalDate) => isWithin(d, cycle.start, cycle.end) && compareDates(d, today) <= 0;

  const judged = new Map<string, Minor>();
  const fixed = new Map<string, Minor>();
  for (const s of ctx.input.spending) {
    if (!counted(s.date)) continue;
    const target = s.commitmentId !== undefined ? fixed : judged;
    target.set(s.categoryId, sumMinor([target.get(s.categoryId) ?? 0, s.amount]));
  }
  const positive = [...judged].filter(([, v]) => v > 0).sort(byAmountThenId);
  const shares = positive.length > 0 ? allocate(SHARE_TOTAL_BP, positive.map(([, v]) => v)) : [];
  const spent = sumMinor([breakdown.pacedThroughToday, breakdown.exemptThroughToday]);

  return {
    start: cycle.start,
    lastDay: addDays(cycle.end, -1),
    lengthDays: cycle.lengthDays,
    dayOfCycle: isCurrent ? diffDays(cycle.start, today) + 1 : null,
    isCurrent,
    receivedIncome: plan.receivedIncome,
    expectedIncomeRemaining: plan.expectedIncomeRemaining,
    commitmentsPaid: plan.commitmentsPaid,
    commitmentsTotal: plan.commitmentsTotal,
    commitmentsRemainingCash: plan.commitmentsRemainingCash,
    spent,
    pool: plan.discretionaryPool,
    split: {
      variable: breakdown.variableThroughToday,
      discretionary: sumMinor([breakdown.pacedThroughToday, -breakdown.variableThroughToday]),
      exempt: breakdown.exemptThroughToday,
    },
    kept: sumMinor([plan.receivedIncome, -plan.commitmentsPaid, -spent]),
    freeRemaining: isCurrent ? sumMinor([allowance.effectiveRemaining, -breakdown.spentToday]) : null,
    categories: positive.map(([categoryId, amount], i) => ({ categoryId, amount, shareBp: shares[i]! })),
    categoriesTotal: sumMinor(positive.map(([, v]) => v)),
    fixed: [...fixed].filter(([, v]) => v !== 0).sort(byAmountThenId).map(([categoryId, amount]) => ({ categoryId, amount })),
    netRefunds: [...judged].filter(([, v]) => v < 0).map(([categoryId, amount]) => ({ categoryId, amount })),
  };
}

/** Bugün'deki "Döküm": nakit + beklenen − faturalar − ayrılan + bugünkü harcama = serbest. */
export interface CashBreakdown {
  cash: Minor;
  expected: Minor;
  bills: Minor;
  /** Birikim planı ve diğer nakit yükümlülükleri (motorun faturalar dışında ayırdığı tutar). */
  reserved: Minor;
  /** Bugün yapılan, faturaya bağlı olmayan harcama: nakitten düşmüştür, gün başındaki serbest tutara geri eklenir. */
  spentToday: Minor;
  /** Gün başında dönem için serbest tutar (motorun `cashCapacityAfterToday + spentToday`'i). */
  free: Minor;
}

/**
 * Döküm satırları: görünen satırlar toplandığında tam olarak `free` çıkar
 * (ekranda "20.200 − 0 = 23.000" gibi açıklanamayan bir fark kalmaz).
 * Nakit bilgisi yoksa `null`.
 */
export function cashBreakdown(view: CycleView): CashBreakdown | null {
  const { ctx, evaluation } = view;
  const capacity = evaluation.allowance.cashCapacityAfterToday;
  const cash = ctx.input.spendableCash;
  if (capacity === null || cash === undefined) return null;
  const expected = evaluation.plan.expectedIncomeRemaining;
  const bills = evaluation.plan.commitmentsRemainingCash;
  const spentToday = evaluation.breakdown.spentToday;
  return {
    cash,
    expected,
    bills,
    reserved: sumMinor([cash, expected, -bills, -capacity]),
    spentToday,
    free: sumMinor([capacity, spentToday]),
  };
}

/** Yüzde metni: 3688 → "36,88". */
export const shareText = (bp: number) => `${Math.floor(bp / 100)},${String(bp % 100).padStart(2, '0')}`;

/** Parça/bütün yüzdesi (aşağı yuvarlanmış tam sayı); bütün sıfırsa 0. */
export const percentOf = (part: Minor, whole: Minor) => (whole > 0 && part > 0 ? Math.floor((part * 100) / whole) : 0);

/**
 * `offset` dönem öncesinin değerlendirme günü: 0 → bugün, -1 → önceki dönemin
 * son günü… Dönem sınırları motorun `cycleFor` hesabından gelir.
 */
export function periodAnchor(settings: CycleSettings, today: LocalDate, offset: number): LocalDate {
  let anchor = today;
  for (let i = 0; i < -offset; i++) {
    anchor = addDays(cycleFor({ type: 'monthly', payday: settings.payday, adjust: settings.adjust }, anchor).start, -1);
  }
  return anchor;
}

// -----------------------------------------------------------------------------
// CSV dışa aktarma
// -----------------------------------------------------------------------------

/**
 * Hesap tablosunun formül sayabileceği başlangıçlar (OWASP "CSV injection"):
 * =, +, -, @ (önünde boşluk olsa da), sekme ve satır başı. Bu hücrelerin başına
 * kesme işareti eklenir; değer metin olarak açılır.
 */
const FORMULA_START = /^(\s*[=+\-@＝＋－＠]|[\t\r\n])/;

/** Kullanıcı metni hücresi: formül etkisizleştirilir, satır sonları boşluk olur, tırnak çiftlenir. */
export function csvText(value: string | null | undefined): string {
  let v = (value ?? '').replace(/\r\n|\r|\n/g, ' ');
  if (FORMULA_START.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
}

/** Tutar hücresi: binlik ayırıcısız, virgüllü ondalık, para biriminin tüm basamakları ("-1250,50"). */
export function csvAmount(amount: Minor, currency: CurrencyCode): string {
  const digits = minorDigits(currency);
  const abs = Math.abs(amount);
  const factor = 10 ** digits;
  const int = String(Math.trunc(abs / factor));
  const body = digits === 0 ? int : `${int},${String(abs % factor).padStart(digits, '0')}`;
  return amount < 0 ? `-${body}` : body;
}

export const CSV_COLUMNS = ['date', 'kind', 'note', 'category', 'wallet', 'toWallet', 'amount', 'currency', 'toAmount', 'toCurrency', 'fx', 'status', 'id'] as const;

/**
 * Dönem kayıtlarının CSV'si: UTF-8 (BOM'lu), noktalı virgül ayırıcı ve virgüllü
 * ondalık (Türkçe hesap tablosu varsayılanı), ISO tarih, CRLF satır sonu.
 * Yalnızca etkin kayıtlar yazılır; düzeltme izleri dışarıda kalır, böylece
 * tutar sütunu toplandığında doğru sonuç verir. Gizli bilgi (oturum, anahtar) yazılmaz.
 */
export function ledgerCsv(rows: readonly LedgerRow[], wallets: readonly Wallet[], categories: readonly Category[]): string {
  const walletName = (id: string | undefined) => wallets.find((w) => w.id === id)?.name ?? '';
  const lines = [CSV_COLUMNS.map((c) => csvText(t(`csv.${c}`))).join(';')];
  const effective = rows
    .filter((r) => ['active', 'replacement'].includes(correctionStatus(r)))
    .sort((a, b) => compareDates(a.occurredOn, b.occurredOn) || (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  for (const row of effective) {
    const d = describeRow(row, wallets, categories);
    const walletEntries = row.entries.filter((e) => e.account.type === 'wallet');
    const kind = d.isCardPayment ? t('tx.kind.cardPayment') : t(`tx.kind.${row.kind}`);
    const category = d.categoryId ? categoryLabel(categories.find((c) => c.id === d.categoryId)) : '';
    let from = walletEntries[0];
    let to: (typeof walletEntries)[number] | undefined;
    if (row.kind === 'transfer') {
      from = walletEntries.find((e) => e.amount < 0);
      to = walletEntries.find((e) => e.amount > 0);
    }
    const idOf = (e: typeof from) => (e?.account.type === 'wallet' ? e.account.id : undefined);
    const fx = row.fx ? `1 ${row.fx.base} = ${rateInputText(row.fx.rate)} ${row.fx.quote}` : '';
    lines.push(
      [
        row.occurredOn,
        csvText(kind),
        csvText(row.description),
        csvText(category),
        csvText(walletName(idOf(from))),
        csvText(to ? walletName(idOf(to)) : ''),
        from ? csvAmount(from.amount, from.currency) : '',
        from ? from.currency : '',
        to ? csvAmount(to.amount, to.currency) : '',
        to ? to.currency : '',
        csvText(fx),
        csvText(t(`tx.status.${correctionStatus(row)}`)),
        row.id,
      ].join(';'),
    );
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** Dosya adı: yalnızca tarih aralığı (ad, e-posta gibi kişisel bilgi içermez). */
export const csvFileName = (from: LocalDate, to: LocalDate) => `tempo-${from}_${to}.csv`;
