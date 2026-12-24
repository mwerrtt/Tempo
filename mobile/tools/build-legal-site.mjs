#!/usr/bin/env node
/**
 * Mağazaların istediği herkese açık sayfaları üretir: gizlilik, koşullar ve
 * hesap silme (Google Play, uygulamayı yüklemeden erişilebilen bir bağlantı
 * ister). Çıktı `mobile/dist/legal/` (depoya girmez); kendi alan adında
 * yayımlamak kullanıcıya aittir.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LEGAL_DOCUMENTS, LEGAL_VERSIONS, publisher } from './legal.mjs';

const missing = Object.entries(publisher).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`Yayıncı bilgisi eksik (${missing.join(', ')}). Ortam değişkenleri: docs/RELEASE_PLAN.md`);
  process.exit(1);
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const page = (title, version, sections) => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tempo · ${esc(title)}</title>
<style>body{font:17px/1.6 system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:2rem 1.25rem;color-scheme:light dark}h1{line-height:1.2}h2{font-size:1.1rem;margin-top:2rem}nav a{margin-inline-end:1rem}</style>
</head><body><nav><a href="gizlilik.html">Aydınlatma Metni</a><a href="kosullar.html">Koşullar</a><a href="hesap-silme.html">Hesap silme</a></nav>
<main><h1>${esc(title)}</h1><p>Sürüm: ${esc(version)}</p>
${sections.map((s) => `<h2>${esc(s.heading)}</h2>\n${s.body.map((p) => `<p>${esc(p)}</p>`).join('\n')}`).join('\n')}
</main></body></html>
`;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'legal');
mkdirSync(out, { recursive: true });
const write = (name, html) => writeFileSync(join(out, name), html);
write('gizlilik.html', page('Aydınlatma Metni (KVKK)', LEGAL_VERSIONS.privacy, LEGAL_DOCUMENTS.privacy));
write('kosullar.html', page('Kullanım Koşulları', LEGAL_VERSIONS.terms, LEGAL_DOCUMENTS.terms));
write('hesap-silme.html', page('Tempo hesabını silme', LEGAL_VERSIONS.privacy, [
  { heading: 'Uygulamadan', body: ['Ayarlar > Verilerim > Hesabımı sil yolunu izle ve parolanla onayla. Hesabın ve kişisel kayıtların hemen silinir.'] },
  { heading: 'Uygulama yüklü değilse', body: [`Hesabında kayıtlı e-posta adresinden ${publisher.email} adresine “Tempo hesabımı silin” yaz. Kimliğini doğruladıktan sonra talebin en geç 30 gün içinde tamamlanır.`] },
  { heading: 'Silinenler ve kalanlar', body: ['Hesap bilgilerin, cüzdanların, gelir ve giderlerin, planların, hedeflerin, borçların ve notların silinir.', 'Ortak giderlerdeki payın, diğer üyelerin hesabı bozulmasın diye “Eski üye” adıyla kalır. Şifreli yedekler en geç 30 gün içinde silinir.'] },
]));
console.log(`Yazıldı: ${out}`);
