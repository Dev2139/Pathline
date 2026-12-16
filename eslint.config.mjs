import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.vite/**',
      '**/coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettierConfig,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // Dependency boundary: frontend apps must not import sibling apps or backend
  {
    files: [
      'customer/src/**/*.{ts,tsx}',
      'admin/src/**/*.{ts,tsx}',
      'collection-agent/src/**/*.{ts,tsx}',
      'laboratory/src/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '**/customer/**',
            '**/admin/**',
            '**/collection-agent/**',
            '**/laboratory/**',
            '**/backend/**',
            '@pathline/backend',
            '@pathline/backend/**',
            '@pathline/customer',
            '@pathline/customer/**',
            '@pathline/admin',
            '@pathline/admin/**',
            '@pathline/collection-agent',
            '@pathline/collection-agent/**',
            '@pathline/laboratory',
            '@pathline/laboratory/**',
          ],
        },
      ],
    },
  },
);
