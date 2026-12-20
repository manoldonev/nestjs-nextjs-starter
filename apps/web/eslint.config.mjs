import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import { configs, plugins } from 'eslint-config-airbnb-extended';
import prettier from 'eslint-config-prettier';

export default defineConfig([
  { name: 'js/config', ...js.configs.recommended },
  plugins.stylistic,
  plugins.importX,
  ...configs.base.recommended,
  plugins.react,
  plugins.reactHooks,
  plugins.reactA11y,
  plugins.next,
  ...configs.next.recommended,
  plugins.typescriptEslint,
  ...configs.base.typescript,
  ...configs.next.typescript,
  prettier,
  {
    rules: {
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
    },
  },
  {
    ignores: [
      '.next',
      'out',
      'dist',
      'build',
      'node_modules',
      '*.config.js',
      '*.config.mjs',
      '*.config.ts',
      'public',
    ],
  },
]);
