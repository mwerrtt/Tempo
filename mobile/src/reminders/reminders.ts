import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { t } from '../i18n';
import { devicePref } from '../lib/devicePrefs';
import { DEFAULT_REMINDERS, REMINDER_HOURS, type Reminder, type ReminderSettings } from './plan';

const CHANNEL = 'payments';

export const reminderPref = devicePref<ReminderSettings>('tempo.reminders', DEFAULT_REMINDERS, (raw) => {
  const r = (raw ?? {}) as Partial<ReminderSettings>;
  return {
    enabled: r.enabled === true,
    hour: (REMINDER_HOURS as readonly number[]).includes(r.hour ?? -1) ? r.hour! : DEFAULT_REMINDERS.hour,
    showAmounts: r.showAmounts === true,
  };
});

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 13+ izin penceresi ancak bir kanal varken gösterilir.
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t('reminder.channel'),
      // eslint-disable-next-line import/namespace -- derlenmiş enum'u eslint çözümleyemiyor; tür denetimi doğruluyor
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

let queue: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = queue.then(fn, fn);
  queue = next.catch(() => {});
  return next;
};

/** Bekleyen bütün bildirimleri verilen listeyle değiştirir. Sunucu ya da push servisi kullanılmaz. */
export const scheduleReminders = (list: readonly Reminder[]) =>
  serial(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of list) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  });

export const cancelReminders = () => serial(() => Notifications.cancelAllScheduledNotificationsAsync());
