import { randomUUID } from 'expo-crypto';

/**
 * İstemci tarafından üretilen kimlik (işlem, ters kayıt, cüzdan, açılış bakiyesi).
 * Kriptografik rastgele UUID v4; aynı form tekrar gönderildiğinde aynı kimlik
 * kullanılır ve sunucu çift kayıt oluşturmaz (idempotency, ADR-040).
 */
export const newId = (): string => randomUUID();
