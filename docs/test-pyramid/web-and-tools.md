# Test layers: web, scripts and the live site

Read this before you write a test for `apps/web`, a script, a workflow or the live site. The rules for every test are in [test-pyramid.md](../test-pyramid.md).

The tables list the layers that exist in this repository, the cheapest first. Where a layer is missing, a short entry says where such a check goes when your project adds it. When you add a layer, add its row here.

## Web (`apps/web`)

There are no web specs yet. `yarn type-check` and `yarn build` prove that the app compiles and builds, and no test repeats that. When your project adds specs, they go to the first of these layers that can prove the check:

- **Pure function.** Every branch of a helper, such as a date, a label or a choice, goes to a spec that imports the function and starts nothing. Keep such a rule in a file of its own, apart from the component.
- **Page as HTML.** What a page says and links to for an answer of the API (texts, order, `href`, roles, labels, the status, the headers) goes to a spec that requests the page from a server and opens no browser.
- **Browser.** Only what a browser alone shows goes to a browser spec: layout and overflow at a width, computed styles, focus and keyboard, clicks and the history, print, the requests after a click.

## Scripts

A script that decides something has a `*.test.mjs` beside it, for `node --test`. `yarn test` runs them. `what-ships.test.mjs` owns which parts a file ships, `may-go-live.test.mjs` when the website may follow, `deploy-api.test.mjs` the wait for Render, and `compare-commits.test.mjs` and `deploy-check.test.mjs` the check of a live deployment. `deploy-chain.test.mjs` holds the names and conditions of the workflow files together.

## The live site

| Layer     | Files                                                                  | Owns                                                                    |
| --------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Live site | `scripts/deploy-check.sh`, run by hand or by the Deploy check workflow | That a deployment is up, reachable and locked. Never a rule of the app. |

Between the two apps there is no test with both. When web specs use a stub of the API, one API spec compares the stub's answers with the real ones; then a web spec does not prove the API, and an API spec does not prove a screen.
