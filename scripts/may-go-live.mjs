/**
 * `node scripts/may-go-live.mjs`: exit code 1 unless each part that had to ship has
 * arrived. The last job of the Deploy workflow runs it, and Vercel gives a version
 * of the website the domain only when that job is green (infra/vercel).
 *
 * `NEEDS` is `toJSON(needs)`, with the result and the outputs of each job before
 * it: https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context
 */
import { fileURLToPath } from 'node:url';

/** What is wrong with the jobs before the last one, one text for each problem. */
export function findProblems(needs) {
  const { result, outputs } = needs.preflight;
  // Nobody knows what had to ship.
  if (result !== 'success') return [`preflight ended with "${result}"`];
  // An output that is missing says nothing, so only a clear "false" counts.
  const isShippingApi = outputs.api !== 'false';
  const hasToRun = {
    image: isShippingApi,
    migrate: true,
    api: isShippingApi,
  };
  return Object.entries(needs)
    .filter(([job]) => job !== 'preflight')
    .filter(
      ([job, { result: end }]) =>
        end !== 'success' && (end !== 'skipped' || hasToRun[job])
    )
    .map(([job, { result: end }]) => `${job} ended with "${end}"`);
}

function main() {
  const problems = findProblems(JSON.parse(process.env.NEEDS));
  for (const problem of problems) {
    console.log(`::error::The website waits: ${problem}`);
  }
  if (problems.length > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
