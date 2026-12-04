/**
 * Generates the standalone Gelgit preview's inputs and fails when a committed
 * copy is stale:
 *  - design/preview/preview-data.js  ← @tempo/financial-engine on synthetic fixtures
 *  - design/preview/tokens.css       ← design/tokens/gelgit.tokens.json
 * Every amount the preview draws comes from here; the HTML formats nothing
 * itself except dates. Regenerate with: npm run preview:build
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  addDays, allocate, buildCalendar, createInstallmentPlan, cycleFor, cycleSeries, debtTotals, evaluateCycle,
  evaluateGoals, formatMinor, groupBalances, groupBudgetStatus, mulDiv, normalizeExpense, pairwiseDebts, renderInsightTr,
  simplifyDebts, simulatePurchase, subtotalsByCurrency, sumMinor, summarizeDebt, valueHoldings,
  type CurrencyCode, type CycleInput, type Debt, type FormatOptions, type Minor, type RateSnapshot,
} from '../../packages/financial-engine/src';
import {
  homeScenario, prototypeGoals, prototypePlannedItems, tripExpenses, tripMembers,
} from '../../packages/financial-engine/test/fixtures';

const UPDATE = process.env.UPDATE_PREVIEW === '1';
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** Engine-formatted amount. The UI shows a true minus sign (U+2212). */
interface Money { minor: Minor; text: string }
const M = (minor: Minor, currency: CurrencyCode = 'TRY', options: FormatOptions = {}): Money => ({
  minor,
  text: formatMinor(minor, currency, options).replace(/^-/, '−'),
});
const Ms = (minor: Minor, currency: CurrencyCode = 'TRY') => M(minor, currency, { signDisplay: 'always' });

/** Category names the engine's Turkish insight renderer needs (same keys as the preview dictionary). */
const CATEGORY_TR: Record<string, string> = {
  groceries: 'Market', dining: 'Yeme-içme', fuel: 'Akaryakıt', shopping: 'Alışveriş', coffee: 'Kahve',
  rent: 'Kira', phone: 'Telefon', health: 'Sağlık',
};

function scaled(input: CycleInput, k: number): CycleInput {
  const x = (v: Minor) => v * k;
  return {
    ...input,
    incomes: input.incomes.map((i) => ({ ...i, amount: x(i.amount) })),
    commitments: input.commitments.map((c) => ({ ...c, amount: x(c.amount) })),
    savings: input.savings.map((s) => ({ ...s, planned: x(s.planned), contributed: x(s.contributed) })),
    spending: input.spending.map((s) => ({ ...s, amount: x(s.amount) })),
    categoryBudgets: (input.categoryBudgets ?? []).map((b) => ({ ...b, limit: x(b.limit) })),
    spendableCash: x(input.spendableCash!),
    receivables: (input.receivables ?? []).map((r) => ({ ...r, amount: x(r.amount) })),
  };
}

function todayBlock(input: CycleInput) {
  const e = evaluateCycle(input);
  const s = cycleSeries(input, e);
  if (!s || !e.projection) throw new Error('scenario needs spendable cash');
  return {
    e,
    s,
    view: {
      date: input.today,
      cycle: { start: input.cycle.start, lastDay: addDays(input.cycle.end, -1), lengthDays: input.cycle.lengthDays },
      dayOfCycle: e.pace.elapsedDays,
      daysToPayday: e.allowance.remainingDays,
      elapsedPercent: mulDiv(e.pace.elapsedDays, 100, input.cycle.lengthDays, 'floor'),
      leftToday: M(e.allowance.leftToday),
      dailyAllowance: M(e.allowance.dailyAllowance),
      dailyFromTomorrow: M(e.allowance.dailyFromTomorrow),
      spentToday: M(e.breakdown.spentToday),
      freeNow: M(e.allowance.cashCapacityAfterToday!),
      spendableCash: M(input.spendableCash!),
      pace: {
        state: e.pace.state,
        expectedByNow: M(e.pace.expectedByNow, 'TRY', { trimZeroFraction: true }),
        actual: M(e.pace.actual, 'TRY', { trimZeroFraction: true }),
        recoveryDaily: M(e.pace.recoveryDaily),
      },
      projection: {
        atPlan: Ms(e.projection.atPlan),
        atCurrentPace: Ms(e.projection.atCurrentPace),
        averageDailySpend: M(e.projection.averageDailySpend),
        receivablesExpected: M(e.projection.receivablesExpected, 'TRY', { trimZeroFraction: true }),
      },
      insights: e.insights.map((i) => ({ code: i.code, tone: i.tone, text: renderInsightTr(i, 'TRY', CATEGORY_TR) })),
      series: {
        opening: s.opening,
        min: s.min,
        max: s.max,
        planEnd: Ms(s.planEnd),
        paceEnd: Ms(s.paceEnd),
        points: s.points.map((p) => ({
          date: p.date, phase: p.phase, actual: p.actual, plan: p.plan, pace: p.pace,
          actualText: p.actual === null ? null : M(p.actual).text, planText: M(p.plan).text, paceText: p.pace === null ? null : M(p.pace).text,
        })),
      },
    },
  };
}

function buildPreviewData() {
  const input = homeScenario();
  const { e, view: today } = todayBlock(input);
  const stress = todayBlock(scaled(input, 100_000)).view;
  const planned = prototypePlannedItems();

  // Today: category to watch and the next planned items after today.
  const watch = e.categories.find((c) => c.state !== 'ok') ?? null;
  const upcoming = planned.filter((p) => p.date > input.today && p.kind !== 'payday').slice(0, 3)
    .map((p) => ({ id: p.id, date: p.date, kind: p.kind, amount: M(p.amount, 'TRY', { trimZeroFraction: true }) }));

  // Wallets (preview-only synthetic balances). Spendable wallets add up to the scenario's cash.
  const wallets = [
    { id: 'bank', kind: 'bank', currency: 'TRY', balance: 1_337_500, spendable: true },
    { id: 'cash', kind: 'cash', currency: 'TRY', balance: 86_500, spendable: true },
    { id: 'savings', kind: 'savings', currency: 'TRY', balance: 7_000_000, spendable: false },
    { id: 'usd', kind: 'fx', currency: 'USD', balance: 150_000, spendable: false },
  ] as const;
  const spendable = sumMinor(wallets.filter((w) => w.spendable).map((w) => w.balance));
  expect(spendable).toBe(input.spendableCash);
  const holdings = wallets.map((w) => ({ amount: w.balance, currency: w.currency }));
  const byCurrency = new Map<CurrencyCode, Minor>(subtotalsByCurrency(holdings).map((h) => [h.currency, h.amount]));
  // Synthetic manual rate snapshot: illustrates the FX rules, not a market quote.
  const usdTry: RateSnapshot = { base: 'USD', quote: 'TRY', rate: '42.5', observedAt: '2026-12-03T09:00Z', source: 'manual' };
  const valuation = valueHoldings(holdings, 'TRY', [usdTry], '2026-12-03T12:00Z', { maxAgeMinutes: 24 * 60 });
  expect(valuation.missing).toEqual([]);
  expect(valuation.stale).toEqual([]);
  const usdInTry = valuation.lines.find((l) => l.currency === 'USD')!.converted!;
  const indicativeTotal = valuation.total!;
  expect(indicativeTotal).toBe(14_799_000);
  const rate = { base: usdTry.base, quote: usdTry.quote, rate: usdTry.rate, source: usdTry.source, asOf: '2026-12-03', synthetic: true };
  const goalsInput = prototypeGoals();
  expect(sumMinor(goalsInput.map((g) => g.saved))).toBe(wallets[2].balance);

  // Month overview (this cycle so far) from the plan and the spending breakdown.
  const { plan, breakdown, allowance } = e;
  const discretionarySpent = breakdown.pacedThroughToday - breakdown.variableThroughToday;
  const contributed = sumMinor(input.savings.map((s) => s.contributed));
  const spentFree = sumMinor([breakdown.pacedThroughToday, breakdown.exemptThroughToday]);
  const pct = (part: Minor, whole: Minor) => (whole > 0 ? mulDiv(part, 100, whole, 'floor') : 0);
  const month = {
    income: M(plan.receivedIncome, 'TRY', { trimZeroFraction: true }),
    expectedIncomeRemaining: M(plan.expectedIncomeRemaining, 'TRY', { trimZeroFraction: true }),
    rows: [
      { id: 'fixed', done: M(plan.commitmentsPaid, 'TRY', { trimZeroFraction: true }), planned: M(plan.commitmentsTotal, 'TRY', { trimZeroFraction: true }), percent: pct(plan.commitmentsPaid, plan.commitmentsTotal) },
      { id: 'savings', done: M(contributed, 'TRY', { trimZeroFraction: true }), planned: M(plan.savingsReserved, 'TRY', { trimZeroFraction: true }), percent: pct(contributed, plan.savingsReserved) },
      { id: 'free', done: M(spentFree, 'TRY', { trimZeroFraction: true }), planned: M(plan.discretionaryPool, 'TRY', { trimZeroFraction: true }), percent: pct(spentFree, plan.discretionaryPool) },
    ],
    split: {
      variable: M(breakdown.variableThroughToday, 'TRY', { trimZeroFraction: true }),
      discretionary: M(discretionarySpent, 'TRY', { trimZeroFraction: true }),
      exempt: M(breakdown.exemptThroughToday, 'TRY', { trimZeroFraction: true }),
    },
    kept: M(sumMinor([plan.receivedIncome, -plan.commitmentsPaid, -spentFree, -contributed]), 'TRY', { trimZeroFraction: true }),
    carried: M(sumMinor([input.spendableCash!, -plan.receivedIncome, plan.commitmentsPaid, spentFree, contributed]), 'TRY', { trimZeroFraction: true }),
    remaining: {
      commitments: M(plan.commitmentsRemainingCash, 'TRY', { trimZeroFraction: true }),
      savings: M(plan.savingsRemaining, 'TRY', { trimZeroFraction: true }),
      free: M(allowance.effectiveRemaining - breakdown.spentToday),
    },
  };

  // Category analysis: judged + exempt spending by category, shares that sum to exactly 100,00 %.
  const judged = new Map<string, Minor>();
  const fixed = new Map<string, Minor>();
  for (const s of input.spending) {
    const target = s.commitmentId !== undefined ? fixed : judged;
    target.set(s.categoryId, sumMinor([target.get(s.categoryId) ?? 0, s.amount]));
  }
  const judgedRows = [...judged].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const shares = allocate(10_000, judgedRows.map(([, v]) => v));
  expect(sumMinor(shares)).toBe(10_000);
  const categories = {
    total: M(sumMinor(judgedRows.map(([, v]) => v)), 'TRY', { trimZeroFraction: true }),
    rows: judgedRows.map(([id, v], i) => {
      const budget = e.categories.find((c) => c.categoryId === id);
      return {
        id,
        spent: M(v, 'TRY', { trimZeroFraction: true }),
        shareBp: shares[i]!,
        budget: budget ? { limit: M(budget.limit, 'TRY', { trimZeroFraction: true }), remaining: M(budget.remaining, 'TRY', { trimZeroFraction: true }), state: budget.state, percent: budget.limit > 0 ? mulDiv(budget.spent, 100, budget.limit, 'half_up') : 100 } : null,
      };
    }),
    fixed: [...fixed].map(([id, v]) => ({ id, spent: M(v, 'TRY', { trimZeroFraction: true }) })),
  };

  // Quick add: preview of a 150 TL dining expense.
  const sim = simulatePurchase(input, { amount: 15_000, categoryId: 'dining', spendingClass: 'discretionary' });
  const dining = sim.after.categories.find((c) => c.categoryId === 'dining')!;
  const quickAdd = {
    amount: M(15_000, 'TRY', { trimZeroFraction: true }),
    categoryId: 'dining',
    leftToday: { before: M(sim.before.allowance.leftToday), after: M(sim.after.allowance.leftToday) },
    dailyFromTomorrow: { before: M(sim.before.allowance.dailyFromTomorrow), after: M(sim.after.allowance.dailyFromTomorrow) },
    category: { state: dining.state, over: M(Math.max(0, -dining.remaining), 'TRY', { trimZeroFraction: true }) },
    projectedEnd: { before: Ms(sim.projectedEndBefore!), after: Ms(sim.projectedEndAfter!) },
    verdict: sim.verdict,
  };

  // Group: trip balances, simplified plan and the expense list.
  const members = [...tripMembers];
  const expenses = tripExpenses();
  const balances = groupBalances(expenses, [], 'TRY', members);
  const transfers = simplifyDebts(balances, members);
  const naive = pairwiseDebts(expenses, [], 'TRY', members);
  const budget = groupBudgetStatus(expenses, 'TRY', members, 2_000_000);
  const paidByMe = sumMinor(expenses.map((x) => x.payers.me ?? 0));
  const group = {
    id: 'trip',
    dates: { start: '2026-11-28', end: '2026-11-30' },
    members,
    myBalance: Ms(balances.get('me')!),
    paidByMe: M(paidByMe, 'TRY', { trimZeroFraction: true }),
    myShare: M(budget.perMember.get('me')!.consumed),
    budget: { spent: M(budget.spent, 'TRY', { trimZeroFraction: true }), limit: M(budget.budget, 'TRY', { trimZeroFraction: true }), remaining: M(budget.remaining, 'TRY', { trimZeroFraction: true }), percent: pct(budget.spent, budget.budget) },
    transfers: transfers.map((t) => ({ from: t.from, to: t.to, amount: M(t.amount) })),
    naiveTransferCount: naive.length,
    expenses: expenses.map((x) => {
      const n = normalizeExpense(x, 'TRY', members);
      const payer = Object.keys(x.payers)[0]!;
      return {
        id: x.id, payer, total: M(x.total, 'TRY', { trimZeroFraction: true }), method: x.split.method,
        memberCount: n.shares.size, myShare: n.shares.has('me') ? M(n.shares.get('me')!) : null,
      };
    }),
  };

  // Goals: capacity waterfall from the 5.000 TL monthly savings plan.
  const g = evaluateGoals(goalsInput, 500_000, input.today);
  const goals = {
    contributedThisCycle: M(contributed, 'TRY', { trimZeroFraction: true }),
    plannedThisCycle: M(plan.savingsReserved, 'TRY', { trimZeroFraction: true }),
    capacity: M(g.monthlyCapacity, 'TRY', { trimZeroFraction: true }),
    feasible: g.feasible,
    items: g.goals.map((r) => {
      const goal = goalsInput.find((x) => x.id === r.goalId)!;
      return {
        id: r.goalId,
        target: M(goal.target, 'TRY', { trimZeroFraction: true }),
        saved: M(goal.saved, 'TRY', { trimZeroFraction: true }),
        percent: pct(goal.saved, goal.target),
        deadline: goal.deadline ?? null,
        status: r.status,
        allocatedMonthly: M(r.allocatedMonthly),
        requiredMonthly: M(r.requirement.perMonth),
        projectedCompletion: r.projectedCompletion,
        delayDays: r.delayDays,
        extraMonthlyNeeded: r.suggestion ? M(r.suggestion.extraMonthlyNeeded) : null,
      };
    }),
  };

  // Calendar: December, projected from today's real cash.
  const actual = input.spending.map((s, i) => ({ id: `s${i}`, date: s.date, label: s.categoryId, cashEffect: -s.amount }));
  const days = buildCalendar({
    from: '2026-12-01', toExclusive: '2027-01-01', today: input.today, currentCash: input.spendableCash!,
    actual, planned, dailyDiscretionaryEstimate: allowance.dailyFromTomorrow,
  });
  const inCycle = days.filter((d) => d.date < input.cycle.end && d.projectedCashEnd !== null);
  const calendar = {
    month: '2026-12',
    estimate: M(allowance.dailyFromTomorrow),
    scaleMax: Math.max(...inCycle.map((d) => d.projectedCashEnd!)),
    cycleEnd: { date: addDays(input.cycle.end, -1), cash: M(days.find((d) => d.date === addDays(input.cycle.end, -1))!.projectedCashEnd!) },
    billsRemaining: M(sumMinor(planned.filter((p) => p.date > input.today && p.date < input.cycle.end && ['bill', 'subscription'].includes(p.kind)).map((p) => p.amount)), 'TRY', { trimZeroFraction: true }),
    days: days.map((d) => ({
      date: d.date,
      phase: d.phase,
      nextCycle: d.date >= input.cycle.end,
      cash: d.projectedCashEnd,
      cashText: d.projectedCashEnd === null ? null : M(d.projectedCashEnd).text,
      actualNet: d.actual.length ? M(d.actualNet).text : null,
      actual: d.actual.map((a) => ({ category: a.label, amount: M(a.cashEffect).text })),
      planned: d.planned.map((p) => ({ id: p.id, kind: p.kind, certain: p.certain, direction: p.direction, amount: (p.direction === 'in' ? Ms(p.amount) : Ms(-p.amount)).text })),
      markers: d.markers,
    })),
  };

  // Debts and receivables (preview-only synthetic records; the open loan is the scenario's receivable).
  const debts: Debt[] = [
    { id: 'friend-loan', direction: 'lent', principal: 250_000, currency: 'TRY', createdOn: '2026-11-10', dueOn: '2026-12-18', events: [] },
    { id: 'colleague-loan', direction: 'lent', principal: 120_000, currency: 'TRY', createdOn: '2026-10-20', dueOn: '2026-11-30', events: [{ type: 'payment', date: '2026-11-15', amount: 40_000 }] },
    { id: 'family-loan', direction: 'borrowed', principal: 300_000, currency: 'TRY', createdOn: '2026-11-01', installments: createInstallmentPlan(300_000, 3, '2027-01-15'), events: [] },
  ];
  expect(input.receivables?.[0]).toMatchObject({ date: debts[0]!.dueOn, amount: debts[0]!.principal });
  const totals = debtTotals(debts, input.today, 'TRY');
  const debtView = {
    totals: { receivable: M(totals.receivable, 'TRY', { trimZeroFraction: true }), payable: M(totals.payable, 'TRY', { trimZeroFraction: true }), overdueReceivable: M(totals.overdueReceivable, 'TRY', { trimZeroFraction: true }) },
    fromGroups: M(sumMinor(transfers.filter((t) => t.to === 'me').map((t) => t.amount))),
    items: debts.map((d) => {
      const s = summarizeDebt(d, input.today);
      return {
        id: d.id, direction: d.direction, principal: M(d.principal, 'TRY', { trimZeroFraction: true }), outstanding: M(s.outstanding, 'TRY', { trimZeroFraction: true }),
        paid: M(s.paid, 'TRY', { trimZeroFraction: true }), status: s.status, dueOn: s.effectiveDueOn, overdueDays: s.overdueDays,
        nextDue: s.nextDue ? { dueOn: s.nextDue.dueOn, amount: M(s.nextDue.amount, 'TRY', { trimZeroFraction: true }) } : null,
        installments: s.installments?.length ?? null,
      };
    }),
  };

  // Onboarding: the cycle the payday answer produces, with and without weekend adjustment.
  const onboarding = {
    payday: 22,
    plain: cycleFor({ type: 'monthly', payday: 22 }, input.today),
    previousBusinessDay: cycleFor({ type: 'monthly', payday: 22, adjust: 'previous_business_day' }, input.today),
  };

  return {
    meta: {
      note: 'Sentetik veri. Tüm tutarlar @tempo/financial-engine çıktısıdır; elle düzenlemeyin (npm run preview:build).',
      scenario: 'homeScenario + tripExpenses + prototypeGoals + prototypePlannedItems (packages/financial-engine/test/fixtures.ts)',
      today: input.today,
    },
    today: { ...today, watch: watch ? { categoryId: watch.categoryId, percent: watch.limit > 0 ? mulDiv(watch.spent, 100, watch.limit, 'half_up') : 100, remaining: M(watch.remaining, 'TRY', { trimZeroFraction: true }), limit: M(watch.limit, 'TRY', { trimZeroFraction: true }), spent: M(watch.spent, 'TRY', { trimZeroFraction: true }), state: watch.state } : null, upcoming },
    stress: { leftToday: stress.leftToday, dailyFromTomorrow: stress.dailyFromTomorrow, spendableCash: stress.spendableCash, freeNow: stress.freeNow, projection: stress.projection, series: stress.series },
    wallets: {
      items: wallets.map((w) => ({ ...w, balanceText: M(w.balance, w.currency).text })),
      totalsByCurrency: [...byCurrency].map(([c, v]) => ({ currency: c, total: M(v, c) })),
      spendable: M(spendable),
      reserved: { commitments: M(plan.commitmentsRemainingCash), savings: M(plan.savingsRemaining) },
      freeNow: today.freeNow,
      rate,
      usdInTry: M(usdInTry),
      indicativeTotal: M(indicativeTotal),
      earmarks: goalsInput.map((x) => ({ goalId: x.id, amount: M(x.saved, 'TRY', { trimZeroFraction: true }) })),
    },
    month,
    categories,
    quickAdd,
    group,
    goals,
    calendar,
    debts: debtView,
    onboarding,
  };
}

const kebab = (s: string) => s.replace(/\./g, '-').replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function flatten(node: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}) {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    const name = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && '$value' in value) out[name] = (value as { $value: unknown }).$value;
    else if (value && typeof value === 'object') flatten(value as Record<string, unknown>, name, out);
  }
  return out;
}

function buildTokensCss(): string {
  const t = JSON.parse(readFileSync(here('../tokens/gelgit.tokens.json'), 'utf8'));
  const colorBlock = (theme: 'light' | 'dark') => {
    const lines = Object.entries(flatten(t.color[theme])).map(([k, v]) => `  --${kebab(k)}: ${v};`);
    lines.push(`  --overlay-scrim: ${t.overlay[theme].scrim.$value};`);
    lines.push(`  color-scheme: ${theme};`);
    return lines.join('\n');
  };
  const root: string[] = [];
  for (const [k, v] of Object.entries(flatten(t.space))) root.push(`  --space-${kebab(k)}: ${v}px;`);
  for (const [k, v] of Object.entries(flatten(t.radius))) root.push(`  --radius-${kebab(k)}: ${v}px;`);
  for (const [k, v] of Object.entries(flatten(t.borderWidth))) root.push(`  --border-${kebab(k)}: ${v}px;`);
  for (const [k, v] of Object.entries(flatten(t.motion.duration))) root.push(`  --duration-${k}: ${v};`);
  for (const [k, v] of Object.entries(flatten(t.motion.easing))) root.push(`  --easing-${k}: cubic-bezier(${(v as number[]).join(', ')});`);
  const fam = (v: string[]) => v.map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ');
  root.push(`  --font-display: ${fam(t.typography.family.display.$value)};`);
  root.push(`  --font-text: ${fam(t.typography.family.text.$value)};`);
  for (const [k, v] of Object.entries(t.typography.scale) as [string, { $value: Record<string, string | number> }][]) {
    const s = v.$value;
    const n = kebab(k);
    root.push(`  --type-${n}-family: var(--font-${s.fontFamily});`, `  --type-${n}-weight: ${s.fontWeight};`);
    root.push(`  --type-${n}-size: ${s.fontSize}px;`, `  --type-${n}-line: ${s.lineHeight}px;`, `  --type-${n}-tracking: ${s.letterSpacing}px;`);
  }
  const L = t.layout.tabBar.$value;
  root.push(`  --tabbar-height: ${L.height}px;`, `  --tabbar-inset-x: ${L.insetX}px;`, `  --tabbar-inset-bottom: ${L.insetBottom}px;`, `  --fab-size: ${L.fabSize}px;`, `  --fab-hit: ${L.fabHitSize}px;`);
  root.push(`  --target-min: ${t.a11y.minTarget.$value.ios}px;`);
  return [
    '/* Üretilmiş dosya — kaynak: design/tokens/gelgit.tokens.json. Elle düzenlemeyin: npm run preview:build */',
    `:root {\n${root.join('\n')}\n}`,
    `[data-theme="light"],\n[data-theme="system"] {\n${colorBlock('light')}\n}`,
    `[data-theme="dark"] {\n${colorBlock('dark')}\n}`,
    `@media (prefers-color-scheme: dark) {\n  [data-theme="system"] {\n${colorBlock('dark').replace(/^/gm, '  ')}\n  }\n}`,
    '',
  ].join('\n\n');
}

function syncFile(relative: string, content: string) {
  const path = here(relative);
  if (UPDATE) {
    writeFileSync(path, content);
    return;
  }
  let current = '';
  try {
    current = readFileSync(path, 'utf8');
  } catch {
    // reported below
  }
  expect(current, `${relative} güncel değil: npm run preview:build`).toBe(content);
}

describe('Gelgit preview inputs', () => {
  it('preview-data.js matches the engine output', () => {
    const data = buildPreviewData();
    // Spot checks against the figures the old prototypes printed (prototype-scenario.test.ts).
    expect(data.today.leftToday.text).toBe('₺192,63');
    expect(data.today.projection.atPlan.text).toBe('+₺1.240,00');
    expect(data.today.projection.atCurrentPace.text).toBe('−₺1.009,94');
    expect(data.group.myBalance.text).toBe('+₺6.284,16');
    expect(data.group.naiveTransferCount).toBeGreaterThan(data.group.transfers.length);
    expect(data.quickAdd.leftToday.after.text).toBe('₺42,63');
    expect(data.calendar.cycleEnd.cash.text).toBe('₺1.240,06');
    expect(data.month.carried.text).toBe('₺1.240');
    expect(data.onboarding.plain).toEqual({ start: '2026-11-22', end: '2026-12-22', lengthDays: 30 });
    const body = `/* Üretilmiş dosya — kaynak: design/tools/preview-data.test.ts. Elle düzenlemeyin: npm run preview:build */\nwindow.TEMPO_PREVIEW = ${JSON.stringify(data, null, 1)};\n`;
    syncFile('../preview/preview-data.js', body);
  });

  it('tokens.css matches the token file', () => {
    syncFile('../preview/tokens.css', buildTokensCss());
  });
});
