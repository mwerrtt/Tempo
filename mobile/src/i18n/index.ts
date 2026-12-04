import { tr } from './tr';

export type MessageKey = keyof typeof tr;
export type MessageParams = Record<string, string | number>;

/** Uygulama dili şimdilik yalnızca Türkçe; diğer diller V2 (ADR-028). */
export const locale = 'tr-TR';

/**
 * Anahtarı çevirir ve `{ad}` yer tutucularını doldurur. Verilmeyen parametre
 * metinde görünür kalır, böylece eksik veri sessizce kaybolmaz.
 */
export function t(key: MessageKey, params?: MessageParams): string {
  const message: string = tr[key];
  if (!params) return message;
  return message.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
