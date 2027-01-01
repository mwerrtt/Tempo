import type { PickerOption } from '../components/ui/PickerSheet';

/**
 * Türkçe duyarlı arama biçimi: küçük harf (tr-TR), ardından ı → i. Böylece
 * Türkçe klavyesi olmayan biri "Isv" yazınca da "İsviçre" bulunur; IANA
 * kimliklerindeki noktasız "I" (Europe/Istanbul) de eşleşir.
 */
export function foldForSearch(text: string): string {
  return text.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');
}

/** Seçenek etiketi, ayrıntısı ya da değeri aranan metni içeriyor mu; boş arama her şeyi eşler. */
export function matchesQuery(option: PickerOption, query: string): boolean {
  const q = foldForSearch(query.trim());
  if (!q) return true;
  return foldForSearch(`${option.label} ${option.detail ?? ''} ${option.value}`).includes(q);
}
