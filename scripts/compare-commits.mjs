/**
 * `node scripts/compare-commits.mjs <website> <API>`: exit code 1, with one line on
 * stdout, when the commits of the live website and of the live API do not belong
 * together. scripts/deploy-check.sh runs it, in a clone with the whole history.
 *
 * They can differ on a healthy site, because the web app also ships alone. So the
 * files between them decide. It cannot see that both parts are old.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { changedFiles, partsOf } from './what-ships.mjs';

/**
 * What is wrong with the two commits, or null. `files` are those that differ
 * between them. A website that is not ahead is behind, also when neither commit
 * follows the other.
 */
export function findMismatch({ website, api, isWebsiteAhead, files }) {
  const part = isWebsiteAhead ? 'api' : 'web';
  const file = files.find((path) => partsOf(path).includes(part));
  if (!file) return null;
  const name = isWebsiteAhead ? 'API' : 'website';
  return `The ${name} is behind: ${file} has not shipped to it. The website is at ${website}, the API at ${api}. Look at the newest CI run of main (DEPLOY.md step 10)`;
}

const git = (...args) => spawnSync('git', args, { stdio: 'ignore' }).status;

function main() {
  const [website, api] = process.argv.slice(2);
  if (website === api) return;
  const unknown = [website, api].find(
    (sha) => git('cat-file', '-e', `${sha}^{commit}`) !== 0
  );
  const problem = unknown
    ? `git does not know the commit ${unknown}. Run git fetch, then run the check again`
    : findMismatch({
        website,
        api,
        isWebsiteAhead: git('merge-base', '--is-ancestor', api, website) === 0,
        files: changedFiles(website, api),
      });
  if (problem) {
    console.log(problem);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
