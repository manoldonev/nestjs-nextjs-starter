/**
 * `node scripts/should-deploy.mjs`: writes `ready=true` or `ready=false` to
 * `GITHUB_OUTPUT`. The first job of the Deploy workflow runs it, in a clone with
 * the whole history.
 *
 * A start by hand always deploys. A start by the clock deploys when CI passed for
 * a push of the commit, and a file that production uses changed since the last
 * deploy. When nobody can say whether CI passed, nothing deploys. When nobody can
 * say what changed, everything does.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The first job of .github/workflows/deploy.yml that runs only for a real deploy. */
export const FIRST_JOB = 'Build the API image';

// Production uses none of these files. A file that it starts to use may not live
// in one of these folders, nor have one of these endings.
// Terraform describes Cloudflare's settings. Only `terraform apply` changes them.
const UNUSED_FOLDERS = ['docs/', '.claude/', '.github/', 'infra/', 'scripts/'];
const UNUSED_ENDINGS = ['.md', '.spec.ts', '.spec.tsx', '.test.mjs'];

/** Whether a change of this file must reach production. */
export function isShipped(file) {
  // It says how to deploy, so a change of it deploys.
  if (file === '.github/workflows/deploy.yml') return true;
  return (
    !UNUSED_FOLDERS.some((folder) => file.startsWith(folder)) &&
    !UNUSED_ENDINGS.some((ending) => file.endsWith(ending))
  );
}

/** Whether CI passed for a push of exactly this commit. */
async function hasPassed(sha, read) {
  try {
    const { total_count: passed } = await read(
      `actions/workflows/ci.yml/runs?branch=main&event=push&status=success&head_sha=${sha}`
    );
    if (passed > 0) return true;
    console.log(`::notice::Deploy skipped. CI has not passed on ${sha}.`);
  } catch (error) {
    console.log(`::warning::Deploy skipped. ${error.message}`);
  }
  return false;
}

/**
 * The commit of the last deploy, or undefined when there is none, or when it did
 * not end well: a red deploy can be live in part, so the next one tries again.
 * Runs that deployed nothing do not count. It reads the last 100 runs; when none
 * of them deployed, one deploy too many does no harm.
 */
async function findDeployed(read) {
  const { workflow_runs: runs } = await read(
    'actions/workflows/deploy.yml/runs?status=completed&per_page=100'
  );
  // By the start, not by the age: somebody can run an old deploy again.
  runs.sort((a, b) => b.run_started_at.localeCompare(a.run_started_at));
  for (const { id, conclusion, display_title: title } of runs) {
    const { jobs } = await read(`actions/runs/${id}/jobs?per_page=100`);
    const first = jobs.find(({ name }) => name === FIRST_JOB);
    if (first && first.conclusion !== 'skipped') {
      // The title is the `run-name` of the workflow.
      return conclusion === 'success'
        ? title.match(/\b[0-9a-f]{40}$/)?.[0]
        : undefined;
    }
  }
  return undefined;
}

/**
 * Whether to deploy the commit `sha`. `read` gives an address of the GitHub API,
 * and `changedFiles` the files that differ between two commits.
 */
export async function shouldDeploy({ event, sha, read, changedFiles }) {
  if (event === 'workflow_dispatch') return true;
  // The clock starts on the newest commit of main, whatever its CI says. This
  // stands outside the `try` below: an error here must deploy nothing.
  if (!(await hasPassed(sha, read))) return false;
  try {
    const from = await findDeployed(read);
    if (!from || changedFiles(from, sha).some(isShipped)) return true;
    console.log(
      `::notice::Deploy skipped. Nothing that production uses changed since ${from}.`
    );
    return false;
  } catch (error) {
    console.log(`::warning::Deploying to be safe. ${error.message}`);
    return true;
  }
}

/** Reads one address of the GitHub API for this repository. */
async function readGitHub(path) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
  const response = await fetch(
    `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    }
  );
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for ${path}`);
  }
  return response.json();
}

/** A renamed file counts with both names. */
function readChangedFiles(from, to) {
  return execFileSync(
    'git',
    ['diff', '--name-only', '--no-renames', '-z', from, to],
    { encoding: 'utf8' }
  )
    .split('\0')
    .filter((path) => path !== '');
}

async function main() {
  const { GITHUB_EVENT_NAME: event, GITHUB_SHA: sha } = process.env;
  const ready = await shouldDeploy({
    event,
    sha,
    read: readGitHub,
    changedFiles: readChangedFiles,
  });
  appendFileSync(process.env.GITHUB_OUTPUT, `ready=${ready}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
