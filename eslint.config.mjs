import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      '.vite/',
      'out/',
      'coverage/',
      '02-DOCS/',
      '01-TOOLS/',
      '.claude/',
      '.rsc/',
      '.taste-skill/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Constitución 5: sin `any` sin comentario que lo justifique.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['*.mts', '*.mjs', 'scripts/**/*.mjs', 'e2e/**/*.{ts,mjs,cjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    // El detector de red del e2e es CommonJS: Electron lo carga con -r antes que la app.
    files: ['e2e/**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  prettier,
);
