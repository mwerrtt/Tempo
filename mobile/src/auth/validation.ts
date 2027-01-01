import type { MessageKey } from '../i18n';

/** Yerel config.jsonc `minimum_password_length` ile aynı (ADR-037). */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_NAME_LENGTH = 60;

// Kasıtlı olarak gevşek: son karar sunucunun; burada yalnızca bariz yazım hataları yakalanır.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export function validateEmail(value: string): MessageKey | null {
  return EMAIL.test(normalizeEmail(value)) ? null : 'validation.emailInvalid';
}

export function validatePassword(value: string): MessageKey | null {
  return value.length >= MIN_PASSWORD_LENGTH ? null : 'validation.passwordShort';
}

export function validateName(value: string): MessageKey | null {
  const length = value.trim().length;
  return length >= 1 && length <= MAX_NAME_LENGTH ? null : 'validation.nameRequired';
}

export function validateCode(value: string): MessageKey | null {
  return /^\d{6}$/.test(value.trim()) ? null : 'validation.codeInvalid';
}
