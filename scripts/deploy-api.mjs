/**
 * `node scripts/deploy-api.mjs`: calls the deploy hook of Render, when there is
 * one, and waits until the new version runs. Exit code 1 when it does not arrive.
 * A job of the Deploy workflow runs it.
 *
 * Render writes a deployment record in GitHub for each deploy. Its last status is
 * `success` once the new version has taken over from the old one. Render files the
 * record under the newest commit of the branch, which is not the commit of this
 * deploy when a second merge came in between.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { readGitHub } from './github-api.mjs';

/** `<branch> - <service>`. The service has its name from render.yaml. */
const ENVIRONMENT = 'main - starter-api';
/** A deploy that goes on. Nobody has seen how Render reports a failure, so every
 * other state but `success` is one. */
const GOING_ON = new Set(['pending', 'queued', 'in_progress']);
const PAUSE_MS = 5_000;
/** Below the time limit of the job, so that the log says why it gave up. */
const LIMIT_MS = 14 * 60_000;
/** How many of the newest records are searched for the id of the deploy. */
const NEWEST = 5;

const byAge = (a, b) => a.id - b.id;

/**
 * Starts a deploy of the commit `sha` and returns when it has arrived. It throws
 * when the deploy ends in another way, or not in time.
 *
 * `callHook` gives the text that Render answers, `read` an address of the GitHub
 * API. Without `callHook` Render starts the deploy by itself, maybe before this
 * job, so the newest record of the commit counts, whatever its age.
 */
export async function deployApi({
  sha,
  callHook,
  read,
  pause = sleep,
  now = Date.now,
}) {
  const readRecords = async (commit = `sha=${sha}&`) =>
    (
      await read(
        `deployments?${commit}environment=${encodeURIComponent(ENVIRONMENT)}&per_page=100`
      )
    ).sort(byAge);
  const readStatuses = async ({ id }) =>
    (await read(`deployments/${id}/statuses?per_page=100`)).sort(byAge);

  // The same commit can have records of older deploys.
  const older = new Set((await readRecords()).map(({ id }) => id));
  const deployId = callHook && readDeployId(await callHook());

  /** The statuses of the record of this deploy, the oldest first. */
  async function findStatuses() {
    if (deployId) {
      // The id names the deploy, so the commit of the record does not matter.
      for (const record of (await readRecords('')).slice(-NEWEST)) {
        const statuses = await readStatuses(record);
        if (statuses.some(({ log_url: url }) => url?.endsWith(deployId))) {
          return statuses;
        }
      }
      return [];
    }
    const records = await readRecords();
    if (!callHook) {
      const newest = records.at(-1);
      return newest ? readStatuses(newest) : [];
    }
    const first = records.find(({ id }) => !older.has(id));
    return first ? readStatuses(first) : [];
  }

  const end = now() + LIMIT_MS;
  let failedRead = '';
  while (now() < end) {
    let state;
    try {
      state = (await findStatuses()).at(-1)?.state;
      failedRead = '';
    } catch (error) {
      // Render goes on without GitHub, so one failed read does not end the wait.
      failedRead = `. The last read failed: ${error.message}`;
    }
    if (state === 'success') return;
    if (state && !GOING_ON.has(state)) {
      throw new Error(`Render reports "${state}" for the deploy of ${sha}`);
    }
    await pause(PAUSE_MS);
  }
  throw new Error(`Render reported no success for ${sha} in time${failedRead}`);
}

/**
 * The id in the answer of the hook. While another deploy runs, Render can answer
 * 202 without one: https://render.com/docs/deploy-hooks
 */
function readDeployId(answer) {
  try {
    return JSON.parse(answer).deploy?.id;
  } catch {
    return undefined;
  }
}

async function main() {
  const { RENDER_DEPLOY_HOOK_URL: hook, DEPLOY_SHA: sha } = process.env;
  if (!hook) {
    console.log(
      "::notice::RENDER_DEPLOY_HOOK_URL is not set; waiting for Render's own auto-deploy of this commit."
    );
  }
  const startDeploy = async () => {
    const response = await fetch(`${hook}&ref=${sha}`, { method: 'POST' });
    if (!response.ok) {
      throw new Error(`The deploy hook answered ${response.status}`);
    }
    return response.text();
  };
  try {
    await deployApi({
      sha,
      callHook: hook ? startDeploy : undefined,
      read: readGitHub,
    });
    console.log(`Render runs ${sha}`);
  } catch (error) {
    console.log(`::error::${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
