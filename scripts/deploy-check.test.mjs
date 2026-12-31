// Runs scripts/deploy-check.sh with stand-ins for `curl` and `gh` first in PATH, so
// nothing leaves the machine. Only a run proves the rules of a shell script.
// The `test` script of the root package.json names this file, so `yarn test` runs it.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./deploy-check.sh', import.meta.url));
// No repository has these commits.
const [A, B] = ['a', 'b'].map((letter) => letter.repeat(40));

/** Notes its arguments and answers by the address, which is always the last one. */
const CURL = `#!/usr/bin/env bash
echo "$*" >> "$STAND_IN/calls"
case "\${!#}" in
  https://example.com/version.txt) cat "$STAND_IN/version" ;;
  https://api.example.com/api/health) cat "$STAND_IN/health" ;;
  https://api.example.com/api/docs) printf 404 ;;
  https://origin.example.com/api/health/live) printf 200 ;;
  https://origin.example.com/api/health) printf 403 ;;
  *) exit 6 ;;
esac
`;

/** An answer as `curl --include` writes it. */
const answer = (status, headers, body) =>
  [`HTTP/2 ${status} `, ...headers, '', body].join('\r\n');

const headersOf = (server) => [
  "content-security-policy: default-src 'self'",
  `server: ${server}`,
];
const HEADERS = headersOf('Vercel');
const versionFile = (sha, server = 'Vercel') =>
  answer(200, headersOf(server), `${sha}\n`);

/** The fields that the script reads from apps/api/src/health/health.service.ts. */
const health = (sha) =>
  answer(200, HEADERS, JSON.stringify({ database: 'up', commit: sha }));

/** As without a login. */
const NO_LOGIN = '#!/bin/sh\nexit 1\n';
/** Logged in, on a repository with these secrets. */
const withSecrets = (...names) => `#!/bin/sh
case "$1 $2" in
  'auth status') exit 0 ;;
  'secret list') printf '%s\\n' ${names.join(' ')} ;;
  *) exit 1 ;;
esac
`;

/** Runs the check on a site whose API is at the commit A. */
function check(version, gh = NO_LOGIN) {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-check-'));
  try {
    writeFileSync(join(dir, 'curl'), CURL, { mode: 0o755 });
    writeFileSync(join(dir, 'gh'), gh, { mode: 0o755 });
    writeFileSync(join(dir, 'version'), version);
    writeFileSync(join(dir, 'calls'), '');
    writeFileSync(join(dir, 'health'), health(A));
    const { status, stdout } = spawnSync('bash', [SCRIPT], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}${delimiter}${process.env.PATH}`,
        STAND_IN: dir,
        WEB_DOMAIN: 'example.com',
        NEXT_PUBLIC_API_URL: 'https://api.example.com/api',
        RENDER_ORIGIN_URL: 'https://origin.example.com',
      },
    });
    const calls = readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n');
    return { status, stdout, calls };
  } finally {
    rmSync(dir, { recursive: true });
  }
}

test('passes on a healthy site, without a page and with one database query', () => {
  const { status, stdout, calls } = check(versionFile(A));
  assert.equal(status, 0, stdout);
  assert.match(stdout, new RegExp(`PASS .*${A}`));
  const to = (url) => calls.filter((call) => call.endsWith(` ${url}`));
  assert.deepEqual(to('https://example.com/'), []);
  const asked = to('https://api.example.com/api/health');
  assert.equal(asked.length, 1);
  // Each try of curl is one more query.
  assert.doesNotMatch(asked[0], /--retry/);
});

test('asks GitHub for the secret of the migrations, and for no other', () => {
  const { status, stdout } = check(
    versionFile(A),
    withSecrets('DATABASE_URL_MIGRATIONS')
  );
  assert.equal(status, 0, stdout);
  assert.equal(check(versionFile(A), withSecrets('OTHER')).status, 1);
});

// The status and the header of a challenge, as a user of Vercel recorded them:
// https://community.vercel.com/t/production-api-and-vercel-dev-blocked-by-x-vercel-mitigated-challenge-403-false-cors/41873
test('fails on a challenge and names the firewall', () => {
  const { status, stdout } = check(
    answer(403, ['X-Vercel-Mitigated: challenge'], '<!DOCTYPE html>')
  );
  assert.equal(status, 1);
  assert.match(stdout, /FAIL .*stopped by the firewall of Vercel/);
});

// The commit is right, so only the server is wrong: the domain leads elsewhere.
test('fails when another server than Vercel answers', () =>
  assert.equal(check(versionFile(A, 'cloudflare')).status, 1));

test('fails on a page in place of the version file', () => {
  const { status, stdout } = check(answer(200, HEADERS, '<!DOCTYPE html>'));
  assert.equal(status, 1);
  // The comparison would fail later all the same, so the status is not enough.
  assert.doesNotMatch(stdout, /PASS +Website/);
});

test('fails on two commits that cannot be compared', () =>
  assert.equal(check(versionFile(B)).status, 1));
