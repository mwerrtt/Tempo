import type { LocalDate } from '@tempo/financial-engine';

import { locale } from '../i18n';

/**
 * Takvim günü, kullanıcının saat diliminde (motor `LocalDate` bekler: "YYYY-MM-DD").
 * Saat dilimi tanınmazsa cihazın yerel günü kullanılır.
 */
export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value;
    const y = get('year');
    const m = get('month');
    const d = get('day');
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Aşağıdaki cihaz gününe düşer.
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toUtcDate(value: LocalDate): Date {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

/** "4 Aralık" */
export function formatDayMonth(value: LocalDate): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(toUtcDate(value));
}

/** "4 Aralık Cuma" */
export function formatLongDate(value: LocalDate): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }).format(
    toUtcDate(value),
  );
}

/** "4 Ara" (grafik ekseni ve sıkışık satırlar) */
export function formatShortDate(value: LocalDate): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(toUtcDate(value));
}

/** "Cuma, 4 Aralık" (Bugün üst satırı, önizlemeyle aynı sıra) */
export function formatWeekdayDate(value: LocalDate): string {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(toUtcDate(value));
  return `${weekday}, ${formatDayMonth(value)}`;
}

/** "4 Aralık"; `today` ile aynı yılda değilse "4 Aralık 2027". */
export function formatDate(value: LocalDate, today: LocalDate): string {
  if (value.slice(0, 4) === today.slice(0, 4)) return formatDayMonth(value);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(toUtcDate(value));
}
