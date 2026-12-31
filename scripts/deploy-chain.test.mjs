// Compares the two workflows and Terraform where nothing else sees a mistake: a
// wrong name or condition shows only in production. It reads the files as text.
// The `test` script of the root package.json names this file, so `yarn test` runs it.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const CI = read('.github/workflows/ci.yml');
const DEPLOY = read('.github/workflows/deploy.yml');

/** The text of one job. Prettier keeps the indent. */
function jobOf(workflow, id) {
  const [, rest] = workflow.split(`\n  ${id}:\n`);
  assert.ok(rest, id);
  return rest.split(/\n {2}[\w-]+:\n/)[0];
}
/** The condition of a job that stands on several lines, as one line. */
const conditionOf = (job) =>
  job
    .match(/^ {4}if: >-\n((?: {6}.+\n)+)/m)[1]
    .replace(/\s+/g, ' ')
    .trim();
const nameOf = (job) => job.match(/^ {4}name: (.+)$/m)[1];

test('the last job always starts, and sees each job before it', () => {
  const last = jobOf(DEPLOY, 'go-live');
  assert.match(last, /^ {4}if: always\(\)$/m);
  const jobs = [
    ...DEPLOY.split('\njobs:\n')[1].matchAll(/^ {2}([\w-]+):$/gm),
  ].map(([, id]) => id);
  assert.deepEqual(
    last.match(/^ {4}needs: \[(.+)\]$/m)[1].split(', '),
    jobs.filter((id) => id !== 'go-live')
  );
});

test('only a pull request cancels its older run', () =>
  assert.match(
    CI,
    /^ {2}cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}$/m
  ));

// The outcomes of `if` are GitHub's. A plain `needs: checks` would skip the deploy
// of each merge whose files passed before.
test('the deploy needs the switch, and a green CI or a run with the same files', () => {
  assert.equal(
    conditionOf(jobOf(CI, 'deploy')),
    "!cancelled() && github.event_name == 'push' && vars.DEPLOY_ENABLED == 'true' && " +
      "(needs.checks.result == 'success' || needs.tested.outputs.run != '')"
  );
});

// Nothing tells a run which migrations the database has. So only a red first job, a
// broken image or a cancel stops the migration.
test('the migration runs in each deploy', () =>
  assert.equal(
    conditionOf(jobOf(DEPLOY, 'migrate')),
    "!cancelled() && needs.preflight.result == 'success' && " +
      "(needs.image.result == 'success' || needs.preflight.outputs.api != 'true')"
  ));

test('each job that GitHub can repeat alone refuses an old run first', () => {
  for (const id of ['migrate', 'api', 'go-live']) {
    const job = jobOf(DEPLOY, id);
    const refusal = job.indexOf('run: node scripts/refuse-old-run.mjs');
    assert.ok(refusal > 0, id);
    // Without the newer commits git cannot tell that this one is old.
    assert.match(job.slice(0, refusal), /fetch-depth: 0/, id);
    for (const change of ['yarn db:migrate', 'scripts/deploy-api.mjs']) {
      const at = job.indexOf(change);
      assert.ok(at === -1 || at > refusal, `${id}: ${change}`);
    }
  }
});

test('Vercel holds production back for the check that GitHub reports', () => {
  const check = read('infra/vercel/checks.tf');
  // GitHub names the check of a called job `<call> / <job>`.
  const name = `${nameOf(jobOf(CI, 'deploy'))} / ${nameOf(jobOf(DEPLOY, 'go-live'))}`;
  assert.equal(check.match(/external_check_name += "(.+)"/)[1], name);
  assert.match(check, /blocks += "deployment-alias"/);
  assert.match(check, /targets += \["production"\]/);
});

test('only the two files go past the bot protection', () => {
  const firewall = read('infra/vercel/firewall.tf');
  const bypasses = firewall
    .split(/\n {4}rule \{\n/)
    .slice(1)
    .filter((rule) => /action = "bypass"/.test(rule));
  assert.equal(bypasses.length, 1);
  const conditions = [
    ...bypasses[0].matchAll(
      /type += "(\w+)"\s+op += "(\w+)"\s+value += "(.+)"/g
    ),
  ].map(([, ...condition]) => condition);
  assert.deepEqual(conditions, [
    ['path', 'eq', '/version.txt'],
    ['path', 'eq', '/robots.txt'],
  ]);
});
