import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // `const { a: _, ...rest } = obj` is how we remove one key from an object
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // Our pages load data inside useEffect. Kept visible as a warning until
      // those pages are split up and given a shared data-loading hook.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])