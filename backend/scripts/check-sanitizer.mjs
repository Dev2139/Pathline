import { execFileSync } from 'node:child_process';

// Reproduce serverless loaders that reject require(ESM), even on newer Node.
const flags = process.allowedNodeEnvironmentFlags.has('--no-experimental-require-module')
  ? ['--no-experimental-require-module']
  : [];
execFileSync(
  process.execPath,
  [
    ...flags,
    '--input-type=module',
    '-e',
    `
  import assert from 'node:assert/strict';
  import { sanitizeCatalogHtml } from './dist/utils/catalogHelpers.js';
  assert.equal(sanitizeCatalogHtml('<p onclick="bad()">Safe</p><script>bad()</script>'), '<p>Safe</p>');
`,
  ],
  { stdio: 'inherit' },
);
