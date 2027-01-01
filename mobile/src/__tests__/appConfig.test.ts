import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import appConfig from '../../app.config';

const config = appConfig({ config: {} } as Parameters<typeof appConfig>[0]);

describe('uygulama yapılandırması: yerelleştirme', () => {
  it('iOS sistem yüzeyleri cihaz dilini izler (klavyedeki "Done" İngilizce kalıyordu)', () => {
    expect(config.ios?.infoPlist?.CFBundleAllowMixedLocalizations).toBe(true);
  });

  it('Türkçe yerelleştirme dosyası bildirilir ve uygulama adını taşır', () => {
    expect(config.locales).toEqual({ tr: './locales/tr.json' });
    const tr = JSON.parse(readFileSync(join(__dirname, '..', '..', 'locales', 'tr.json'), 'utf8')) as {
      ios: Record<string, string>;
      android: Record<string, string>;
    };
    expect(tr.ios.CFBundleDisplayName).toBe('Tempo');
    expect(tr.android.app_name).toBe('Tempo');
  });

  it('yerel geliştirme kimliği ve güvenli ağ ayarı korunur', () => {
    expect(config.ios?.bundleIdentifier).toBe('dev.local.tempo');
    expect(config.ios?.infoPlist?.NSAppTransportSecurity).toEqual({ NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true });
  });
});
