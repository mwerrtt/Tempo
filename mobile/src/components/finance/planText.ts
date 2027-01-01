import type { RecurrenceRule } from '@tempo/financial-engine';

import { t } from '../../i18n';

/** Aylık tekrar kuralının kısa açıklaması ("Her ayın 15. günü"). */
export function ruleLabel(rule: RecurrenceRule | null): string {
  if (!rule) return '—';
  if (rule.dayOfMonth === 'last') return t('plans.monthlyLast');
  return typeof rule.dayOfMonth === 'number' ? t('plans.monthly', { day: rule.dayOfMonth }) : '—';
}
