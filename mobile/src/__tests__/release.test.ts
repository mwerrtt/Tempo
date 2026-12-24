import { LEGAL_DOCUMENTS, LEGAL_VERSIONS } from '../legal/documents';
import { releaseProblems } from '../../release/requirements';

const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;
const ready = {
  TEMPO_APP_ID: 'com.yayinci.tempo',
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0123456789abcdef',
  EXPO_PUBLIC_PUBLISHER_NAME: 'Yayıncı A.Ş.',
  EXPO_PUBLIC_PUBLISHER_ADDRESS: 'Bir Mahalle, Bir Sokak No 1, Ankara',
  EXPO_PUBLIC_SUPPORT_EMAIL: 'destek@yayinci.com.tr',
  EXPO_PUBLIC_DATA_LOCATION: 'Almanya (Frankfurt)',
  TEMPO_LEGAL_URL: 'https://yayinci.com.tr/tempo',
  TEMPO_LEGAL_REVIEWED_VERSION: LEGAL_VERSIONS.privacy,
};

describe('mağaza derlemesi ön koşulları', () => {
  it('boş ortamda her ayar tek tek bildirilir; tamamsa sorun yok', () => {
    expect(releaseProblems({})).toHaveLength(Object.keys(ready).length);
    expect(releaseProblems(ready, LEGAL_VERSIONS.privacy)).toEqual([]);
  });
  it.each([
    ['TEMPO_APP_ID', 'dev.local.tempo'],
    ['EXPO_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321'],
    ['EXPO_PUBLIC_SUPABASE_URL', 'https://localhost'],
    ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_secret_0123456789abcdefghij'],
    ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', jwt('service_role')],
    ['EXPO_PUBLIC_SUPPORT_EMAIL', 'me@example.test'],
    ['TEMPO_LEGAL_URL', 'http://yayinci.com.tr'],
  ])('%s için uygunsuz değer reddedilir ve değer yazdırılmaz', (name, value) => {
    const problems = releaseProblems({ ...ready, [name]: value });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(name);
    expect(problems[0]).not.toContain(value);
  });
  it('metin değişip yeniden incelenmediyse durur', () => {
    expect(releaseProblems({ ...ready, TEMPO_LEGAL_REVIEWED_VERSION: '2026-01-01' }, LEGAL_VERSIONS.privacy)).toHaveLength(1);
  });
});

describe('yasal metinler', () => {
  it('KVKK m.10 unsurları ve uygulamanın sınırları metinde var', () => {
    const privacy = JSON.stringify(LEGAL_DOCUMENTS.privacy);
    for (const part of ['veri sorumlusu', 'm.5/2-c', 'm.5/2-f', 'm.9', 'm.11', 'elektronik ortamda', '30 gün', 'silebilirsin']) expect(privacy).toContain(part);
    const terms = JSON.stringify(LEGAL_DOCUMENTS.terms);
    for (const part of ['18 yaş', 'Banka, ödeme kuruluşu', 'Yatırım', 'tüketici hakem heyetine']) expect(terms).toContain(part);
  });
});
