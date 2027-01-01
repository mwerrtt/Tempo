import { addDays, compareDates, occurrenceDetails, parseLocalDate, summarizeDebt, type LocalDate } from '@tempo/financial-engine';

import { openDebtDues, type PlanOccurrence } from '../data/cycleInput';
import type { DebtRecord } from '../data/debts';
import type { Commitment } from '../data/finance';
import { t } from '../i18n';
import { money } from '../lib/amount';
import { formatDayMonth } from '../lib/dates';

export interface ReminderSettings {
  enabled: boolean;
  /** Bildirimlerin gönderileceği tek saat; bu saat dışında bildirim gitmez. */
  hour: number;
  /** Kilit ekranında tutar görünsün mü? Varsayılan: hayır. */
  showAmounts: boolean;
}

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
}

export const REMINDER_HOURS = [9, 12, 18, 20] as const;
export const DEFAULT_REMINDERS: ReminderSettings = { enabled: false, hour: 9, showAmounts: false };
/** iOS bir uygulamada en çok 64 bekleyen yerel bildirim tutar. */
const MAX_PENDING = 60;
const HORIZON_DAYS = 90;
const DEBT_LEAD_DAYS = 1;

const atHour = (d: LocalDate, hour: number) => {
  const p = parseLocalDate(d);
  return new Date(p.year, p.month - 1, p.day, hour, 0, 0);
};

/** Yaklaşan ödeme hatırlatıcıları (saf): hatırlatması açık sabit giderler ve borç vadeleri. */
export function planReminders(
  data: { commitments: readonly Commitment[]; occurrences: readonly PlanOccurrence[]; debts: readonly DebtRecord[] },
  settings: ReminderSettings,
  today: LocalDate,
  now: Date,
): Reminder[] {
  if (!settings.enabled) return [];
  const settled = new Set(data.occurrences.filter((o) => o.settledBy).map((o) => o.key));
  const list: Reminder[] = [];
  const add = (id: string, due: LocalDate, lead: number, title: string, amount: string) => {
    const at = atHour(addDays(due, -lead), settings.hour);
    if (at.getTime() <= now.getTime()) return;
    const when = lead === 0 ? t('reminder.today') : lead === 1 ? t('reminder.tomorrow') : t('reminder.on', { date: formatDayMonth(due) });
    list.push({ id, at, title, body: settings.showAmounts ? t('reminder.bodyAmount', { when, amount }) : t('reminder.body', { when }) });
  };
  for (const c of data.commitments) {
    if (c.reminderDays === null) continue;
    for (const o of occurrenceDetails(c.recurrence, today, addDays(today, HORIZON_DAYS))) {
      if (settled.has(`${c.id}:${o.scheduledOn}`)) continue;
      add(`${c.id}:${o.scheduledOn}`, o.dueOn, c.reminderDays, t('reminder.title', { name: c.name }), money(c.amount, c.currency));
    }
  }
  for (const d of data.debts) {
    if (d.direction !== 'borrowed' || summarizeDebt(d, today).status === 'settled') continue;
    for (const due of openDebtDues(d, today)) {
      if (compareDates(due.dueOn, today) >= 0) add(`${d.id}:${due.dueOn}`, due.dueOn, DEBT_LEAD_DAYS, t('reminder.debtTitle'), money(due.amount, d.currency));
    }
  }
  return list.sort((a, b) => a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : 1)).slice(0, MAX_PENDING);
}
