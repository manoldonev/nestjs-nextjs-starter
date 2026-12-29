import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { FIRST_JOB, isShipped, shouldDeploy } from './should-deploy.mjs';

const NOW = 'f'.repeat(40);
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

/** A completed run. `first` is the conclusion of its first real job. */
const run = (day, sha, { first = 'success', conclusion = 'success' } = {}) => ({
  run_started_at: `2026-01-0${day}T06:23:00Z`,
  display_title: `Deploy ${sha}`,
  conclusion,
  first,
});
const NOTHING = { first: 'skipped' };

/**
 * `changes` has the files that differ between a commit and the one of now, and
 * `passed` counts the green CI runs of a push of the commit of now.
 */
const decide = (runs, changes, { event = 'schedule', passed = 1 } = {}) =>
  shouldDeploy({
    event,
    sha: NOW,
    read: async (path) => {
      if (path.startsWith('actions/workflows/ci.yml/runs?')) {
        assert.match(path, new RegExp(`event=push.*head_sha=${NOW}$`));
        if (passed instanceof Error) throw passed;
        return { total_count: passed };
      }
      if (path.startsWith('actions/workflows/deploy.yml/runs?')) {
        if (runs instanceof Error) throw runs;
        return { workflow_runs: runs.map((item, id) => ({ ...item, id })) };
      }
      const id = path.match(/^actions\/runs\/(\d+)\/jobs\?/)[1];
      return { jobs: [{ name: FIRST_JOB, conclusion: runs[id].first }] };
    },
    changedFiles: (from, to) => {
      assert.equal(to, NOW);
      if (!changes[from]) throw new Error(`no commit ${from}`);
      return changes[from];
    },
  });

describe('the files that production uses', () => {
  for (const [file, expected] of [
    ['README.md', false],
    ['docs/adr/0001-tech-stack.md', false],
    ['.claude/settings.json', false],
    ['infra/cloudflare/rules.tf', false],
    ['.github/workflows/ci.yml', false],
    ['scripts/docker.sh', false],
    ['scripts/should-deploy.test.mjs', false],
    ['apps/api/src/app.module.spec.ts', false],
    ['.github/workflows/deploy.yml', true],
    ['apps/web/src/app/page.tsx', true],
    ['apps/api/src/main.ts', true],
    ['packages/db/migrations/0000_init.sql', true],
    ['yarn.lock', true],
    ['no-such-file', true],
  ]) {
    test(`${file}: ${expected}`, () => assert.equal(isShipped(file), expected));
  }
});

describe('a start by the clock', () => {
  for (const [name, passed] of [
    ['CI has not passed', 0],
    ['GitHub does not say whether CI passed', new Error('GitHub answered 502')],
  ]) {
    test(`deploys nothing when ${name}`, async () =>
      assert.equal(await decide([], {}, { passed }), false));
  }

  for (const { name, runs, changes, expected } of [
    { name: 'the first deploy', runs: [], changes: {}, expected: true },
    {
      name: 'a changed app',
      runs: [run(1, A)],
      changes: { [A]: ['apps/api/src/main.ts'] },
      expected: true,
    },
    {
      name: 'only documents',
      runs: [run(1, A)],
      changes: { [A]: ['README.md'] },
      expected: false,
    },
    {
      name: 'no change',
      runs: [run(1, A)],
      changes: { [A]: [] },
      expected: false,
    },
    {
      name: 'a change that an earlier run did not deploy',
      runs: [run(2, B, NOTHING), run(1, A)],
      changes: { [A]: ['yarn.lock'], [B]: [] },
      expected: true,
    },
    {
      name: 'no change after a red deploy',
      runs: [run(2, B, { conclusion: 'failure' }), run(1, A)],
      changes: { [A]: [], [B]: [] },
      expected: true,
    },
    {
      name: 'an old deploy that somebody ran again',
      runs: [run(2, B), run(3, A)],
      changes: { [A]: ['yarn.lock'], [B]: [] },
      expected: true,
    },
    {
      name: 'a last commit that is not in the history',
      runs: [run(1, A)],
      changes: {},
      expected: true,
    },
    {
      name: 'no answer about the runs',
      runs: new Error('GitHub answered 502'),
      changes: {},
      expected: true,
    },
  ]) {
    test(`${name}: ${expected ? 'deploys' : 'nothing'}`, async () =>
      assert.equal(await decide(runs, changes), expected));
  }
});

test('a start by hand deploys, without a change or a green CI', async () =>
  assert.equal(
    await decide(
      [run(1, A)],
      { [A]: [] },
      { event: 'workflow_dispatch', passed: 0 }
    ),
    true
  ));

test('the workflow has the names that the script looks for', () => {
  const workflow = readFileSync(
    new URL('../.github/workflows/deploy.yml', import.meta.url),
    'utf8'
  );
  assert.ok(workflow.includes(`name: ${FIRST_JOB}\n`));
  assert.match(workflow, /^run-name: Deploy \$\{\{ github\.sha \}\}$/m);
});
