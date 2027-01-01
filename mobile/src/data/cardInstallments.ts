import { addMonthsClamped, compareDates, type LocalDate } from '@tempo/financial-engine';

export const INSTALLMENT_COUNTS = [1, 2, 3, 4, 6, 9, 12] as const;

/**
 * Kartla alışverişin ilk taksit vadesi: alışverişin girdiği ekstrenin (hesap
 * kesim günü) ardından gelen son ödeme günü. Kartın günleri girilmemişse bir ay
 * sonrası önerilir; kullanıcı tarihi değiştirebilir.
 */
export function firstInstallmentDue(date: LocalDate, card: { statementDay: number | null; paymentDueDay: number | null }): LocalDate {
  if (!card.statementDay || !card.paymentDueDay) return addMonthsClamped(date, 1);
  let statement = addMonthsClamped(date, 0, card.statementDay);
  if (compareDates(statement, date) < 0) statement = addMonthsClamped(date, 1, card.statementDay);
  const due = addMonthsClamped(statement, 0, card.paymentDueDay);
  return compareDates(due, statement) > 0 ? due : addMonthsClamped(statement, 1, card.paymentDueDay);
}
