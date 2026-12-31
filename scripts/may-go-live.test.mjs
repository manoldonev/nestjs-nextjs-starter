// Judges invented results of the jobs, without a network.
// The `test` script of the root package.json names this file, so `yarn test` runs it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProblems } from './may-go-live.mjs';

/**
 * The results are the four of
 * https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context
 */
const needsOf = ({ preflight = 'success', ships = {}, ...results }) => ({
  preflight: { result: preflight, outputs: ships },
  ...Object.fromEntries(
    ['image', 'migrate', 'api'].map((job) => [
      job,
      { result: results[job] ?? 'skipped', outputs: {} },
    ])
  ),
});

const NOTHING = { api: 'false' };
const API = { api: 'true' };
const DONE = { migrate: 'success' };
const API_DONE = { image: 'success', api: 'success', ...DONE };

/** @type {[string, Record<string, unknown>, boolean][]} */
const CASES = [
  ['no part of the API had to ship', { ships: NOTHING, ...DONE }, true],
  ['the API arrived', { ships: API, ...API_DONE }, true],
  ['the first job is red', { preflight: 'failure' }, false],
  ['the API is red', { ships: API, ...API_DONE, api: 'failure' }, false],
  [
    'the API was canceled',
    { ships: API, ...API_DONE, api: 'cancelled' },
    false,
  ],
  ['the API was skipped', { ships: API, ...API_DONE, api: 'skipped' }, false],
  // The live API can run the commit while the database misses its migration.
  [
    'the migration was skipped, also when no part of the API had to ship',
    { ships: NOTHING, ...DONE, migrate: 'skipped' },
    false,
  ],
  [
    'a job is red that did not have to run',
    { ships: NOTHING, ...DONE, image: 'failure' },
    false,
  ],
  ['the first job does not say what ships', DONE, false],
];
for (const [name, given, isGood] of CASES) {
  test(`${isGood ? 'goes live' : 'waits'} when ${name}`, () =>
    assert.equal(findProblems(needsOf(given)).length === 0, isGood));
}
