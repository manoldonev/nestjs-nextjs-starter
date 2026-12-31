/**
 * `node scripts/what-ships.mjs`: writes to `GITHUB_OUTPUT` whether this deploy ships
 * the API, as `api=true` or `api=false`. The first job of the Deploy workflow runs
 * it, in a clone with the whole history. The database migration and the website do
 * not ask: they go with each deploy.
 *
 * It compares the commit of the run with the one that the live API runs. Without
 * that commit the API ships. It ends with exit code 1, and nothing ships, when a
 * setting is missing or when production has a newer commit.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findRefusal, readLiveCommit } from './refuse-old-run.mjs';

// Production runs none of these files. A file that it starts to use may not live
// in one of these folders, nor have one of these endings.
const UNUSED_FOLDERS = ['scripts/'];
const TEST_ENDINGS = ['.spec.ts', '.test.mjs'];

/** The parts that a file can change. scripts/compare-commits.mjs asks for `web`. */
export function partsOf(file) {
  if (
    file.endsWith('.md') ||
    file.startsWith('docs/') ||
    file.startsWith('.claude/') ||
    // Terraform describes settings. Only `terraform apply` changes them.
    file.startsWith('infra/') ||
    file === '.github/workflows/ci.yml' ||
    UNUSED_FOLDERS.some((folder) => file.startsWith(folder)) ||
    TEST_ENDINGS.some((ending) => file.endsWith(ending))
  ) {
    return [];
  }
  if (file.startsWith('apps/web/')) return ['web'];
  // apps/api/, packages/db/ and every file that no rule above names. A page that is
  // built with an answer of the API needs a new version of the website too.
  return ['api', 'web'];
}

/** A renamed file counts with both names. */
export function changedFiles(from, to) {
  return execFileSync(
    'git',
    ['diff', '--name-only', '--no-renames', '-z', from, to],
    { encoding: 'utf8' }
  )
    .split('\0')
    .filter((path) => path !== '');
}

/** Whether the commit `sha` ships the API while the live one runs the commit `live`. */
function shipsApi(sha, live) {
  if (!live) return true;
  try {
    return changedFiles(live, sha).some((file) =>
      partsOf(file).includes('api')
    );
  } catch {
    console.log(`::warning::git does not know the live commit ${live}`);
    return true;
  }
}

/** The settings that a deploy needs and that nobody has set. */
const findMissing = (env) =>
  ['DATABASE_URL_MIGRATIONS', 'NEXT_PUBLIC_API_URL', 'WEB_DOMAIN'].filter(
    (name) => !env[name]
  );

function refuse(reason) {
  console.log(`::error::${reason}`);
  process.exitCode = 1;
}

async function main() {
  const { DEPLOY_SHA: sha, NEXT_PUBLIC_API_URL: apiUrl } = process.env;
  const missing = findMissing(process.env);
  if (missing.length > 0) {
    refuse(`Nothing ships. Not set yet: ${missing.join(', ')}. See DEPLOY.md.`);
    return;
  }
  const live = await readLiveCommit(apiUrl);
  const refusal = findRefusal(sha, live);
  if (refusal) {
    refuse(refusal);
    return;
  }
  const isShipping = shipsApi(sha, live);
  console.log(`::notice::The API ${isShipping ? 'ships' : 'did not change'}`);
  appendFileSync(process.env.GITHUB_OUTPUT, `api=${isShipping}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
