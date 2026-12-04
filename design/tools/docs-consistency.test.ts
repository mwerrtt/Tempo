/**
 * Depo düzeyi tutarlılık denetimi (Faz 2 inceleme bulgusu): belgelerdeki Node
 * alt sınırı package.json'daki engines alanıyla çelişmemeli. Önceki durumda
 * README "20.19+" ve "22.12+" diyordu; Expo SDK 58 ve React Native 0.88 ise
 * 22.13+ (22.x), 24.3+ ya da 26+ istiyor. Tasarım test takımı bu küçük
 * denetimi de çalıştırır; ayrı bir takım kurmaya değmez.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const SUPPORTED = '^22.13.0 || ^24.3.0 || >=26.0.0';

describe('Node sürüm şartı her yerde aynı', () => {
  it('package.json engines alanı Expo, React Native ve Vitest aralıklarının kesişimi', () => {
    expect(JSON.parse(read('package.json')).engines.node).toBe(SUPPORTED);
    const engines = (pkg: string) => JSON.parse(read(`node_modules/${pkg}/package.json`)).engines?.node as string;
    // Kesişimin dayandığı aralıklar değişirse bu test hatırlatır.
    expect(engines('expo')).toMatch(/\^22\.13\.0 \|\| \^24\.3\.0/);
    expect(engines('react-native')).toMatch(/\^22\.13\.0 \|\| \^24\.3\.0/);
    expect(engines('vitest')).toMatch(/\^22\.12\.0 \|\| \^24\.0\.0/);
  });

  it('.nvmrc desteklenen bir ana sürümü gösterir', () => {
    expect(['22', '24', '26']).toContain(read('.nvmrc').trim());
  });

  it.each(['README.md', 'PROJECT_STATUS.md', 'docs/MCP_SETUP.md', 'CLAUDE.md'])('%s eski alt sınırları anmaz', (file) => {
    const text = read(file);
    expect(text).not.toMatch(/Node(?:\.js)? 20\.19|Node(?:\.js)? 22\.12|≥ 20\.19|20\.19\+/);
  });

  it('README desteklenen aralığı yazar', () => {
    expect(read('README.md')).toMatch(/Node\.js 22\.13\+/);
  });
});
