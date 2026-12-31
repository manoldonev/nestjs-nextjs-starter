// Runs the wait for Render on invented records, without a network.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deployApi } from './deploy-api.mjs';

const SHA = 'a'.repeat(40);
// The two answers of the hook: https://render.com/docs/deploy-hooks
const WITH_ID = '{"deploy":{"id":"dep-new"}}';
const WITHOUT_ID = '';

/**
 * Deploys against records that change with each pause. `records` gives, for a
 * number of pauses after the hook, the states of each deploy with its oldest
 * first. Without an `answer` there is no hook. The fields are those of
 * https://docs.github.com/en/rest/deployments/deployments and `/statuses`. GitHub
 * states no order for either list, so both come with the newest first. Render
 * filed the deploys of `underNewer` under a newer commit of the branch.
 */
async function deploy(answer, records, underNewer = []) {
  const hasHook = answer !== undefined;
  let isCalled = !hasHook;
  let pauses = 0;
  const shown = () => Object.entries(isCalled ? records(pauses) : records(-1));
  const read = async (path) => {
    const id = Number(path.match(/^deployments\/(\d+)\/statuses\?/)?.[1]);
    if (!id) {
      const isOfCommit = path.startsWith(`deployments?sha=${SHA}&`);
      assert.ok(
        isOfCommit || path.startsWith('deployments?environment='),
        path
      );
      return shown()
        .map(([deployId], index) => ({
          id: index + 1,
          sha: underNewer.includes(deployId) ? 'b'.repeat(40) : SHA,
        }))
        .filter(({ sha }) => !isOfCommit || sha === SHA)
        .reverse();
    }
    const [deployId, states] = shown()[id - 1];
    return states
      .map((state, index) => ({
        id: index + 1,
        state,
        log_url: `https://dashboard.render.com/web/srv-1/deploys/${deployId}`,
      }))
      .reverse();
  };
  await deployApi({
    sha: SHA,
    callHook: hasHook
      ? async () => {
          isCalled = true;
          return answer;
        }
      : undefined,
    read,
    pause: async () => {
      pauses += 1;
    },
    // A pause takes five seconds.
    now: () => pauses * 5000,
  });
  return pauses;
}

const OLD = { 'dep-old': ['in_progress', 'success'] };

for (const [name, answer] of [
  ['the record with the id of the hook', WITH_ID],
  ['the first new record when the hook gives no id', WITHOUT_ID],
]) {
  test(`waits for ${name}`, async () => {
    const pauses = await deploy(answer, (count) => {
      if (count < 2) return OLD;
      return {
        ...OLD,
        'dep-new': count < 4 ? ['in_progress'] : ['in_progress', 'success'],
      };
    });
    assert.equal(pauses, 4);
  });
}

test('takes the record of its id, not another new one', async () => {
  const pauses = await deploy(WITH_ID, (count) =>
    count < 0
      ? {}
      : {
          'dep-other': ['success'],
          'dep-new': count < 3 ? ['queued'] : ['success'],
        }
  );
  assert.equal(pauses, 3);
});

// A second merge came in before the hook was called.
test('finds its record under a newer commit of the branch', async () => {
  const pauses = await deploy(
    WITH_ID,
    (count) => ({
      ...OLD,
      'dep-new': count < 2 ? ['in_progress'] : ['in_progress', 'success'],
    }),
    ['dep-new']
  );
  assert.equal(pauses, 2);
});

// Somebody can deploy the commit at Render again after a failure.
test('waits for the newest record when there is no hook', async () => {
  const pauses = await deploy(undefined, (count) => ({
    'dep-old': ['failure'],
    'dep-new': count < 3 ? ['in_progress'] : ['in_progress', 'success'],
  }));
  assert.equal(pauses, 3);
});

for (const state of ['failure', 'inactive']) {
  test(`fails when the deploy ends in ${state}`, () =>
    assert.rejects(
      deploy(WITH_ID, () => ({ 'dep-new': ['in_progress', state] })),
      new RegExp(state)
    ));
}

test('gives up before the 15 minutes of the job', async () => {
  let last = 0;
  await assert.rejects(
    deploy(WITH_ID, (count) => {
      last = count;
      return OLD;
    })
  );
  const minutes = (last * 5) / 60;
  assert.ok(minutes > 10 && minutes < 15, `${minutes}`);
});

// One read of GitHub without an answer says nothing about the deploy.
test('goes on after a read that fails', async () => {
  const pauses = await deploy(WITH_ID, (count) => {
    if (count === 1) throw new Error('GitHub answered 502');
    return { 'dep-new': count < 3 ? ['in_progress'] : ['success'] };
  });
  assert.equal(pauses, 3);
});

test('names the failed read when it gives up', () =>
  assert.rejects(
    deploy(WITH_ID, (count) => {
      if (count >= 0) throw new Error('GitHub answered 403');
      return OLD;
    }),
    /in time.*GitHub answered 403/
  ));
