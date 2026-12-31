/**
 * `node scripts/refuse-old-run.mjs`: exit code 1 when production already runs a
 * commit that follows the one of this run. Somebody can start an old run again, and
 * GitHub then repeats only its red jobs. So each job that changes production runs
 * this first, and so does the last job, in a clone with the whole history.
 *
 * The commit in production is the one that the live API names. A merge without a
 * file of the API leaves it alone, so such a merge does not count here.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** As in scripts/deploy-check.sh: Render sleeps, and waking takes about a minute. */
const LIMIT_MS = 90_000;

/**
 * The commit that the live API runs, or undefined when it does not say. It names
 * the commit also with status 503, when its database is down
 * (apps/api/src/health/health.controller.ts).
 */
export async function readLiveCommit(apiUrl) {
  let reason = 'it names no commit';
  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, '')}/health`, {
      signal: AbortSignal.timeout(LIMIT_MS),
    });
    const { commit } = await response.json();
    if (/^[0-9a-f]{40}$/.test(commit)) return commit;
  } catch (error) {
    reason = error.message;
  }
  console.log(`::warning::The live API gave no commit: ${reason}`);
  return undefined;
}

/** Why the commit `sha` may not ship while `live` is in production, or null. */
export function findRefusal(sha, live) {
  if (!live || live === sha) return null;
  const { status } = spawnSync(
    'git',
    ['merge-base', '--is-ancestor', sha, live],
    { stdio: 'ignore' }
  );
  // 1 is "no", and 128 is a commit that git does not know.
  return status === 0
    ? `This run is for ${sha}, and production already runs the newer commit ${live}. Nothing ships.`
    : null;
}

async function main() {
  const { DEPLOY_SHA: sha, NEXT_PUBLIC_API_URL: apiUrl } = process.env;
  const refusal = findRefusal(sha, await readLiveCommit(apiUrl));
  if (refusal) {
    console.log(`::error::${refusal}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
