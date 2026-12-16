module.exports = {
  root: true,
  extends: ['expo', 'prettier'],
  ignorePatterns: ['dist/*', 'node_modules/*', 'packages/api/src/generated/*', 'apps/*/dist/*'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['**/generated/schema', '@manhwa/api/generated/schema'],
            message:
              'Import API types from "@manhwa/api/generated" (the facade) instead of the raw generated schema.',
          },
        ],
      },
    ],
    'no-restricted-syntax': [
      'warn',
      {
        selector: 'Literal[value=/^#(?:[0-9a-fA-F]{3}){1,2}$/]',
        message: 'No raw hex colors in components — use semantic tokens.',
      },
    ],
  },
  overrides: [
    {
      files: ['packages/ui/src/theme/tokens.ts', 'packages/ui/src/theme/vars.ts', 'apps/*/app.config.ts'],
      rules: {
        'no-restricted-syntax': 'off',
      },
    },
  ],
};
