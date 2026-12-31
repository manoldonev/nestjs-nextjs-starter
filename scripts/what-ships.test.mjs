// Runs the first step of a deploy in a small repository of its own, against a
// stand-in for the live API on this machine. So nothing leaves the machine.
// The `test` script of the root package.json names this file, so `yarn test` runs it.

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { partsOf } from './what-ships.mjs';

describe('the parts of a file', () => {
  /** @type {[string, string[]][]} */
  const FILES = [
    ['README.md', []],
    ['apps/web/README.md', []],
    ['docs/diagram.svg', []],
    ['.claude/settings.json', []],
    ['infra/cloudflare/rules.tf', []],
    ['.github/workflows/ci.yml', []],
    ['scripts/deploy-api.mjs', []],
    ['apps/api/src/app.module.spec.ts', []],
    ['apps/web/src/lib/format.test.mjs', []],
    ['.github/workflows/deploy.yml', ['api', 'web']],
    ['apps/web/src/app/page.tsx', ['web']],
    ['apps/api/src/main.ts', ['api', 'web']],
    ['packages/db/src/schema.ts', ['api', 'web']],
    ['yarn.lock', ['api', 'web']],
    ['no-such-file', ['api', 'web']],
  ];
  for (const [file, parts] of FILES) {
    test(`${file}: ${parts.join(', ') || 'nothing'}`, () =>
      assert.deepEqual(partsOf(file), parts));
  }
});

describe('a run', () => {
  let dir;
  let api;
  /** What the API says next. */
  let answer = { status: 200, body: '' };
  let asked = 0;
  /** The commits of the repository, each one after the other. */
  const commits = {};

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'what-ships-'));
    const git = (...args) =>
      execFileSync(
        'git',
        ['-c', 'user.name=test', '-c', 'user.email=test@localhost', ...args],
        { cwd: dir, encoding: 'utf8' }
      ).trim();
    git('init', '--quiet');
    for (const [name, file] of [
      ['first', 'apps/api/src/main.ts'],
      ['database', 'packages/db/src/schema.ts'],
      ['api', 'apps/api/src/app.ts'],
      ['website', 'apps/web/src/a.ts'],
    ]) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), name);
      git('add', '.');
      git('-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', name);
      commits[name] = git('rev-parse', 'HEAD');
    }
    api = createServer((request, response) => {
      asked += 1;
      response.writeHead(request.url === '/api/health' ? answer.status : 404);
      response.end(answer.body);
    }).listen(0, '127.0.0.1');
    await once(api, 'listening');
  });

  after(() => {
    api?.close();
    if (dir) rmSync(dir, { recursive: true });
  });

  /**
   * Runs a script for the commit `sha`. The API runs the commit `live`, in the
   * form of apps/api/src/health/health.service.ts.
   */
  async function run(script, sha, live, { status = 200, env = {} } = {}) {
    answer = { status, body: JSON.stringify({ status: 'ok', commit: live }) };
    const output = join(dir, 'output');
    writeFileSync(output, '');
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL(script, import.meta.url))],
      {
        cwd: dir,
        env: {
          PATH: process.env.PATH,
          GITHUB_OUTPUT: output,
          DEPLOY_SHA: sha,
          NEXT_PUBLIC_API_URL: `http://127.0.0.1:${api.address().port}/api`,
          DATABASE_URL_MIGRATIONS: 'set',
          WEB_DOMAIN: 'example.com',
          ...env,
        },
      }
    );
    let log = '';
    child.stdout.on('data', (chunk) => {
      log += chunk;
    });
    const [code] = await once(child, 'close');
    return { code, log, ships: readFileSync(output, 'utf8') };
  }

  const NOTHING = 'api=false\n';
  const API = 'api=true\n';

  /** @type {[string, string | null, string, { status: number }?][]} */
  const RUNS = [
    ['the API runs this commit', 'website', NOTHING],
    ['only the website changed', 'api', NOTHING],
    ['the API changed', 'database', API],
    // The API answers 503 with its commit while its database is down.
    ['the live database is down', 'database', API, { status: 503 }],
    // `commit` is null where Render did not build the API.
    ['the API names no commit', null, API],
    ['git does not know the commit', 'f'.repeat(40), API],
  ];
  for (const [name, live, ships, options] of RUNS) {
    test(`what ships when ${name}`, async () => {
      const result = await run(
        './what-ships.mjs',
        commits.website,
        commits[live] ?? live,
        options
      );
      assert.deepEqual([result.code, result.ships], [0, ships], result.log);
    });
  }

  test('the API ships when it does not answer', async () => {
    // Nothing listens on the port 1.
    const env = { NEXT_PUBLIC_API_URL: 'http://127.0.0.1:1/api' };
    const result = await run('./what-ships.mjs', commits.website, null, {
      env,
    });
    assert.deepEqual([result.code, result.ships], [0, API], result.log);
  });

  // The first job, and the step of the jobs that GitHub repeats alone.
  for (const script of ['./what-ships.mjs', './refuse-old-run.mjs']) {
    test(`${script} refuses a commit older than the live one`, async () => {
      const { code, log, ships } = await run(
        script,
        commits.database,
        commits.api
      );
      assert.deepEqual([code, ships], [1, '']);
      assert.match(log, new RegExp(`^::error::.*${commits.database}`, 'm'));
      assert.match(log, new RegExp(`^::error::.*${commits.api}`, 'm'));
    });
  }

  test('the repeated step lets a newer commit go on', async () =>
    assert.equal(
      (await run('./refuse-old-run.mjs', commits.website, commits.api)).code,
      0
    ));

  for (const name of ['DATABASE_URL_MIGRATIONS', 'WEB_DOMAIN']) {
    test(`ends red without ${name}, and asks nobody`, async () => {
      asked = 0;
      const { code, log, ships } = await run(
        './what-ships.mjs',
        commits.website,
        commits.first,
        { env: { [name]: '' } }
      );
      assert.deepEqual([code, ships, asked], [1, '', 0]);
      assert.match(log, new RegExp(`Not set yet: ${name}\\.`));
    });
  }
});
