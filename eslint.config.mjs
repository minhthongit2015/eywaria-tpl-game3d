import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    languageOptions: {
      parserOptions: {
        // Only this config file sits outside every package tsconfig `include`, so it is the
        // one file the type-aware rules need a fallback project for. `vite.config.ts` and
        // `vitest.config.ts` are already claimed by their package tsconfigs and must not be
        // listed here: `projectService` rejects a file claimed twice.
        projectService: {
          allowDefaultProject: ['*.mjs'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  { ignores: ['**/dist/**', '**/node_modules/**'] },
);
