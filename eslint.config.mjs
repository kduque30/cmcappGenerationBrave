import fs from 'node:fs';
import path from 'node:path';
import eslint from '@eslint/js';
import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';

const ionicBarrelRestriction = {
  paths: [
    {
      name: '@ionic/angular',
      message:
        'Importa componentes Ionic por subpath (@ionic/angular/ion-*) para preservar el code-splitting.',
    },
  ],
};

const coreSharedRestrictions = {
  ...ionicBarrelRestriction,
  patterns: [
    {
      group: ['**/features/*', '**/features/*/**', '@features/*'],
      message: 'core/ y shared/ no pueden importar desde features/.',
    },
  ],
};

const featuresDir = path.resolve(import.meta.dirname, 'src/app/features');
const featureNames = fs.existsSync(featuresDir)
  ? fs
      .readdirSync(featuresDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  : [];

const crossFeatureConfigs = featureNames.map((feature) => {
  const otherFeatures = featureNames.filter((name) => name !== feature);
  const relativePatterns = otherFeatures.flatMap((other) => [
    `../${other}`,
    `../${other}/**`,
    `../../${other}`,
    `../../${other}/**`,
    `../../../${other}`,
    `../../../${other}/**`,
    `../../../../${other}`,
    `../../../../${other}/**`,
  ]);

  return {
    files: [`src/app/features/${feature}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...ionicBarrelRestriction,
          patterns: [
            {
              group: ['**/features/*/**', '@features/*', ...relativePatterns],
              message: 'No importes entre features; mueve lo común a shared/ o core/.',
            },
          ],
        },
      ],
    },
  };
});

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      '.angular/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '.agents/**',
      '.claude/**',
      '.github/**',
      '.specify/**',
    ],
  },
  {
    files: ['src/**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      'no-restricted-imports': ['error', ionicBarrelRestriction],
    },
  },
  {
    files: ['src/app/core/**/*.ts', 'src/app/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', coreSharedRestrictions],
    },
  },
  {
    files: ['src/app/features/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...ionicBarrelRestriction,
          patterns: [
            {
              group: ['**/features/*/**', '@features/*'],
              message: 'No importes entre features; mueve lo común a shared/ o core/.',
            },
          ],
        },
      ],
    },
  },
  ...crossFeatureConfigs,
  {
    files: ['src/**/*.html'],
    extends: [...angular.configs.templateRecommended],
  },
);
