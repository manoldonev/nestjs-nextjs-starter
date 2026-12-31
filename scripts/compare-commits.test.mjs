// Judges invented commits and files, without git. Which file ships which part is
// proved in what-ships.test.mjs.
// The `test` script of the root package.json names this file, so `yarn test` runs it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findMismatch } from './compare-commits.mjs';

for (const [name, isWebsiteAhead, file, problem] of [
  ['ahead by a file of the web app', true, 'apps/web/src/a.ts', null],
  ['ahead by a file of the API', true, 'apps/api/src/a.ts', /API is behind/],
  [
    'behind by a file of the web app',
    false,
    'apps/web/src/a.ts',
    /website is behind/,
  ],
  ['behind by a document', false, 'README.md', null],
]) {
  test(`the website is ${name}: ${problem ? 'refused' : 'good'}`, () => {
    const text = findMismatch({
      website: 'a'.repeat(40),
      api: 'b'.repeat(40),
      isWebsiteAhead,
      files: [file],
    });
    if (problem) assert.match(text, problem);
    else assert.equal(text, null);
  });
}
