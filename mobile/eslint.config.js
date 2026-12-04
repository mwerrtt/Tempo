// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** Tasarım sistemi kuralları (DESIGN_SYSTEM §2 ve §11). */
const designRules = {
  'no-restricted-syntax': [
    'error',
    {
      selector: 'Literal[value=/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
      message: 'Ham hex renk yasak: useTheme() ile rol adını kullanın (ör. color.bg.surface).',
    },
    {
      selector: 'Literal[value=/^(?:rgb|rgba|hsl|hsla)\\(/]',
      message: 'Ham renk yasak: useTheme() ile rol adını kullanın.',
    },
    {
      selector:
        'Property[key.name=/^(?:left|right|marginLeft|marginRight|paddingLeft|paddingRight|borderLeftWidth|borderRightWidth|borderLeftColor|borderRightColor)$/]',
      message: 'Yön bağımlı stil yasak: start/end, marginStart/marginEnd, paddingStart/paddingEnd kullanın (RTL).',
    },
  ],
};

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*', 'expo-env.d.ts'] },
  { files: ['src/**/*.{ts,tsx}'], ignores: ['src/theme/tokens.generated.ts', 'src/**/__tests__/**'], rules: designRules },
]);
