export type EngineErrorCode =
  | 'UNSAFE_INTEGER'
  | 'INVALID_AMOUNT'
  | 'INVALID_CURRENCY'
  | 'UNSUPPORTED_CURRENCY'
  | 'CURRENCY_MISMATCH'
  | 'INVALID_DATE'
  | 'INVALID_RATE'
  | 'INVALID_RULE'
  | 'INVALID_TRANSACTION'
  | 'UNBALANCED_TRANSACTION'
  | 'INVALID_SPLIT'
  | 'INVALID_PAYERS'
  | 'OVERPAYMENT'
  | 'INVALID_INPUT';

/**
 * Every rule violation in the engine throws an EngineError with a stable code,
 * so the app can map it to a localized message without parsing text.
 */
export class EngineError extends Error {
  readonly code: EngineErrorCode;
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(code: EngineErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.details = details;
  }
}
