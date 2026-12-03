#!/usr/bin/env node
// Checks that Google Fonts families contain the Turkish letters and the lira sign.
//
// Google Fonts returns a subset holding only the requested characters the family
// really has, so a code point missing from the subset means the family lacks it.
// Without a browser User-Agent the API serves TrueType, whose cmap is read here.
//
// Usage: node design/tools/check-font-glyphs.mjs "Schibsted Grotesk" "Archivo" "Nunito"
// Exit code 1 when any family misses a required glyph.

const REQUIRED = [...'₺ğşıİçöüĞŞÇÖÜ'];

function readCmap(buf) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const numTables = view.getUint16(4);
  let cmapOffset = -1;
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    const tag = String.fromCharCode(...buf.subarray(rec, rec + 4));
    if (tag === 'cmap') cmapOffset = view.getUint32(rec + 8);
  }
  if (cmapOffset < 0) throw new Error('cmap tablosu yok');
  const has = new Set();
  const subtables = view.getUint16(cmapOffset + 2);
  for (let i = 0; i < subtables; i++) {
    const sub = cmapOffset + view.getUint32(cmapOffset + 4 + i * 8 + 4);
    const format = view.getUint16(sub);
    if (format === 4) {
      const segX2 = view.getUint16(sub + 6);
      const ends = sub + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let s = 0; s < segX2; s += 2) {
        const end = view.getUint16(ends + s);
        const start = view.getUint16(starts + s);
        const delta = view.getInt16(deltas + s);
        const rangeOffset = view.getUint16(ranges + s);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let gid;
          if (rangeOffset === 0) gid = (c + delta) & 0xffff;
          else {
            const raw = view.getUint16(ranges + s + rangeOffset + 2 * (c - start));
            gid = raw === 0 ? 0 : (raw + delta) & 0xffff;
          }
          if (gid !== 0) has.add(c);
        }
      }
    } else if (format === 12) {
      const groups = view.getUint32(sub + 12);
      for (let g = 0; g < groups; g++) {
        const rec = sub + 16 + g * 12;
        for (let c = view.getUint32(rec); c <= view.getUint32(rec + 4); c++) has.add(c);
      }
    }
  }
  return has;
}

async function missingGlyphs(family) {
  const query = new URLSearchParams({ family, text: REQUIRED.join('') });
  const css = await (await fetch(`https://fonts.googleapis.com/css2?${query}`)).text();
  const url = css.match(/url\(([^)]+)\)/)?.[1];
  if (!url) return REQUIRED;
  const font = new Uint8Array(await (await fetch(url)).arrayBuffer());
  const cmap = readCmap(font);
  return REQUIRED.filter((ch) => !cmap.has(ch.codePointAt(0)));
}

const families = process.argv.slice(2);
if (families.length === 0) {
  console.log('Kullanım: node design/tools/check-font-glyphs.mjs "Aile Adı" ...');
  process.exit(2);
}
let failed = false;
for (const family of families) {
  const missing = await missingGlyphs(family);
  if (missing.length) failed = true;
  console.log(`${family}: ${missing.length ? 'EKSİK ' + missing.join(' ') : 'OK'}`);
}
process.exit(failed ? 1 : 0);
