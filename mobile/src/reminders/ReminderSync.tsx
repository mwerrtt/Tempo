import { useEffect } from 'react';

import { useCycleView } from '../data/hooks';
import { planReminders } from './plan';
import { cancelReminders, reminderPref, scheduleReminders } from './reminders';

function Sync() {
  const settings = reminderPref.use();
  const { view } = useCycleView();
  useEffect(() => {
    if (!view) return;
    const list = planReminders({ commitments: view.plans.commitments, occurrences: view.ctx.occurrences, debts: view.debts.debts }, settings, view.today, new Date());
    scheduleReminders(list).catch(() => {});
  }, [view, settings]);
  // Kapatılınca ve oturum kapanınca bekleyen bildirim kalmaz.
  useEffect(() => () => void cancelReminders().catch(() => {}), []);
  return null;
}

/** Hatırlatıcılar açıkken planlar değiştikçe yerel bildirimleri yeniden kurar. */
export function ReminderSync() {
  return reminderPref.use().enabled ? <Sync /> : null;
}
