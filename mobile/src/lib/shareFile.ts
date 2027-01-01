import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export class SharingUnavailableError extends Error {
  constructor() {
    super('sharing-unavailable');
    this.name = 'SharingUnavailableError';
  }
}

/**
 * Metni önbellek klasöründe geçici bir dosyaya yazar ve sistem paylaşım
 * sayfasını açar. Dosyanın nereye gideceğini kullanıcı seçer; sayfa kapanınca
 * dosya silinir (finansal veri cihazda gereksiz yere kalmaz).
 */
export async function shareTextFile(name: string, content: string, options: { mimeType: string; uti: string; title: string }): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailableError();
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  try {
    await file.write(content);
    await Sharing.shareAsync(file.uri, { mimeType: options.mimeType, UTI: options.uti, dialogTitle: options.title });
  } finally {
    if (file.exists) file.delete();
  }
}
