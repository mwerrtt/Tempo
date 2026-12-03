const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(2); };
const pairs = [
  ['Pusula', 'mürekkep / kâğıt', '#202D25', '#F6F3EC'],
  ['Pusula', 'ikincil metin / kâğıt', '#5B6A60', '#F6F3EC'],
  ['Pusula', 'uyarı metni / kâğıt', '#A4523D', '#F6F3EC'],
  ['Pusula', 'limon / koyu bant', '#D7F7AD', '#202D25'],
  ['Pusula', 'yosun / kâğıt', '#354E40', '#F6F3EC'],
  ['Metronom', 'kâğıt / mürekkep', '#F3F2EC', '#111210'],
  ['Metronom', 'kül / mürekkep', '#A09F97', '#111210'],
  ['Metronom', 'kül / yüzey', '#A09F97', '#1B1C19'],
  ['Metronom', 'sinyal / mürekkep', '#FF5B3A', '#111210'],
  ['Metronom', 'mürekkep / sinyal (düğme)', '#111210', '#FF5B3A'],
  ['Metronom', 'buz / mürekkep', '#8FB8FF', '#111210'],
  ['Metronom', 'hayalet çizgi #77766F / mürekkep', '#77766F', '#111210'],
  ['Gelgit', 'metin / kum', '#143533', '#F2E8D8'],
  ['Gelgit', 'ikincil metin / kum', '#56645F', '#F2E8D8'],
  ['Gelgit', 'köpük / derin alan', '#FBF7F0', '#0E4F4C'],
  ['Gelgit', 'açık metin #CFE3DE / derin alan', '#CFE3DE', '#0E4F4C'],
  ['Gelgit', 'kayısı metin #F5A97F / derin alan', '#F5A97F', '#0E4F4C'],
  ['Gelgit', 'köpük / grup alanı #24705F', '#FBF7F0', '#24705F'],
  ['Gelgit', 'kil uyarı / köpük', '#A44A24', '#FBF7F0'],
  ['Gelgit', 'derin / kayısı (+ düğmesi)', '#0E4F4C', '#F29B6B'],
  ['Gelgit', 'kahve #7A3418 / öneri zemini #F9D9C6', '#7A3418', '#F9D9C6'],
  ['Gelgit', 'lagün #2E8577 / kum (grafik)', '#2E8577', '#F2E8D8'],
  ['Gelgit', 'kil grafik #C2602F / kum', '#C2602F', '#F2E8D8'],
];
for (const [d, name, a, b] of pairs) console.log(`| ${d} | ${name} | ${a} / ${b} | ${ratio(a, b)} |`);
