# Test pyramid: where a test goes

This page says which layer owns which check, what gets no test at all, and how long a test may take. It holds for every plan, build and review.

A test is not there because an acceptance criterion exists. It is there because it catches a plausible mistake in the code.

**Put every check on the cheapest layer that can prove it. Never repeat a check on a slower layer.** The copy adds run time and flakiness, not safety.

## The layers

The tables list the layers that exist in this repository, the cheapest first. Where a layer is missing, a short entry says where such a check goes when your project adds it. When you add a layer, add its row here.

### API (`apps/api`)

| Layer         | Files                                                                                                                                                                                                                               | Owns                                                                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit          | `src/**/*.spec.ts` that call a function or a class with plain values or a fake dependency, such as `config/envValidation.spec.ts`, `security/origin-lock.middleware.spec.ts` and `health/health.service.spec.ts` (a fake db client) | Business rules and logic: the environment schema, the origin lock, what a service does with an answer or a failure of the database. Every branch of it.                                                        |
| Module wiring | `app.module.spec.ts`                                                                                                                                                                                                                | That Nest can build the real `AppModule`: every module is imported and every provider is found. Never a rule of one module.                                                                                    |
| Env files     | `config/app.config.module.spec.ts`                                                                                                                                                                                                  | That the values of an env file reach the app, in the right order, and that a bad one stops the start. The rules for each variable are in `envValidation.spec.ts`.                                              |
| Whole app     | `security/app-security.spec.ts`                                                                                                                                                                                                     | What needs the app as `main.ts` sets it up with `applyAppSecurity()`: the prefix, the headers, CORS, the origin lock and the docs in place, one representative each. The app starts once for each environment. |

- **Files in git.** `security/terraform-files.spec.ts` asks git itself, and only for one thing: that no Terraform file that can hold the origin secret is tracked or can be added by mistake.
- **Routes.** What exists only between the request and the service (DTO validation, the wiring of a route, guards, status codes, the shape of the answer) goes to a `*.controller.spec.ts` that starts one controller with a mocked service and sends it real requests.
- **Queries.** What a query selects, orders and counts goes to a suite on Postgres, or to a stand-in database if your project adds one. See [Which database a test runs on](#which-database-a-test-runs-on).

### Database (`packages/db`)

| Layer                | Files                                                                                                                   | Owns                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                 | `src/**/*.spec.ts`, such as `client.spec.ts`                                                                            | Every branch of a function, such as the TLS settings of the pool. The API uses these functions, so its specs do not prove the branches again. |
| Commands on Postgres | the steps "Schema and migrations agree" to "Seed" of the `checks` job in [ci.yml](../.github/workflows/ci.yml), no spec | That the migrations agree with `schema.ts`, apply to an empty Postgres and can run again, and that the seed runs.                             |

- **Postgres suite.** A constraint, a trigger, a lock, or what a migration does to rows that exist goes to specs on a real Postgres. `yarn test` needs no database, so give them a file name that it does not pick up and a script of their own.

### Web (`apps/web`)

There are no web specs yet. `yarn type-check` and `yarn build` prove that the app compiles and builds, and no test repeats that. When your project adds specs, they go to the first of these layers that can prove the check:

- **Pure function.** Every branch of a helper, such as a date, a label or a choice, goes to a spec that imports the function and starts nothing. Keep such a rule in a file of its own, apart from the component.
- **Page as HTML.** What a page says and links to for an answer of the API (texts, order, `href`, roles, labels, the status, the headers) goes to a spec that requests the page from a server and opens no browser.
- **Browser.** Only what a browser alone shows goes to a browser spec: layout and overflow at a width, computed styles, focus and keyboard, clicks and the history, print, the requests after a click.

### Scripts

A script that decides something has a `*.test.mjs` beside it, for `node --test`. `yarn test` runs them. `what-ships.test.mjs` owns which parts a file ships, `may-go-live.test.mjs` when the website may follow, `deploy-api.test.mjs` the wait for Render, and `compare-commits.test.mjs` and `deploy-check.test.mjs` the check of a live deployment. `deploy-chain.test.mjs` holds the names and conditions of the workflow files together.

### The live site

| Layer     | Files                                                                  | Owns                                                                    |
| --------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Live site | `scripts/deploy-check.sh`, run by hand or by the Deploy check workflow | That a deployment is up, reachable and locked. Never a rule of the app. |

Between the two apps there is no test with both. When web specs use a stub of the API, one API spec compares the stub's answers with the real ones; then a web spec does not prove the API, and an API spec does not prove a screen.

## Which database a test runs on

The standard practice is "tests on the database that runs". It means: **nothing that the database itself decides is proved on another database.** It does not mean that every spec needs Postgres.

Postgres owns, and only Postgres proves:

- constraints: foreign keys, unique constraints and checks, such as `notes_title_length` in `schema.ts`;
- triggers;
- locks, the isolation of transactions and two writers at once;
- that a migration's own SQL applies, and what it does to rows that exist;
- SQL that another database cannot run or answers differently: `jsonb` operators, date functions, the order of text and of nulls, upper and lower case in a comparison.

A fake client, as in `health.service.spec.ts`, proves what our code does with an answer or a failure. It never proves what a query returns.

This repository has no stand-in database, such as SQLite in memory. If your project adds one, it proves only your code: what a query selects, orders and counts from given rows, what a service writes, and that a failed write takes the others back. Build its tables from the migrations or the schema, never by hand in a spec. Then four rules keep the two apart:

- A spec on the stand-in never asserts what the database decides. "A second insert is refused" on SQLite proves nothing about production; it is a false proof, and it does not go in.
- In doubt whether the code or the database decides, the check goes to Postgres.
- A fault that passed on the stand-in and failed on Postgres moves its check to Postgres. It is not kept on both, and its kind joins the list above.
- A check moves only when its Postgres spec exists.

A Postgres suite stays small: it holds what the list above names, and nothing that a cheaper layer can prove. Once it exists, a change in `apps/api` or `packages/db` passes it before the merge.

## 1. Name the mutant, or do not write the test

Before you add a case, name a concrete one-line change of the production code that makes it fail: flip a boolean, drop a guard, shift an index by one, swap a field name, remove an `await`, return early, drop a dependency of a hook, drop an argument at a call site, remove a decorator.

- **If you cannot name one, the test does not go in.**
- **If a test on the same or a cheaper layer already fails on it, the test does not go in either.** Put the new fixture into the existing case if it is worth having.

The mutant must be **realistic**: a mistake that a competent developer can make in an ordinary change (a copied constant, a dropped decorator or prop, a forgotten field, a wrong conditional, routes in another order), or a state that a real user or a real caller can reach. A mutant that needs sabotage or an unusual rewrite is contrived, and contrived mutants get no test.

### Banned tests

No realistic change of the shipped code makes these fail, or another test fails first:

- **Inventories of what is there.** A list of fields, tabs or columns that must be visible. A field with logic is proved by the case that drives the logic. A field without logic is not worth a test.
- **Inventories of what is not there.** A test that a removed route, table or button is absent guards against a future addition. That is the job of review. A refusal that the code makes, such as a 404 for an unknown id, is not such an inventory.
- **Copy without logic.** A fixed heading is not a behavior. Assert only copy that a branch chooses, such as the text of an empty list.
- **The behavior of a library.** Next.js, React, Nest, class-validator, zod and Drizzle have tests of their own. Assert what our code hands them, not what they do with it. A pass-through without logic gets no test either.
- **A pure function proved again through a page, a route or a run.** `origin-lock.middleware.spec.ts` proves which requests the lock refuses. A spec of the whole app proves only that the lock is in place: one case, not one for each branch.
- **One row for each caller of one shared code path.** One failure view on ten pages is one view. One row, or none when another case already reaches it.
- **A smoke assertion before a real one.** `not.toThrow()` in front of assertions on the same result proves nothing that they do not. This is no license to delete every such check: where the crash is the symptom of the mutant, it is the behavior under test. Look which kind you have before you cut.
- **A case that proves only that a query found something.** When every other case of a file finds an element by the same role and name, a case for the role and the name is dead weight.
- **A guard with one more argument than the code reads.** A disabled origin lock returns before it reads the header, so a second case with a wrong header is the first one again. Look at the code first. Where somebody could reorder it, the case is real, and a comment says so.

Two more are about volume, and they cost the most as a project grows:

- **Several cases that open the same page, boot the same app or run the same flow to read different parts of it.** The start is the cost, not the assertions. When two cases share the start and the steps, they are one case.
- **Rows of a table as tests of their own.** A case that differs from its neighbor only in an input and an output belongs in the `it.each` or the loop beside it.

### One representative for each rule

Use `it.each`, or a loop over tests, only when each row is a distinct real rule, as the three required variables of `envValidation.spec.ts` are. A second row for the same rule is arbitrary, not thorough. Several ways to one handler are one rule: a tap on a link, a click on it and Enter need one row. The same holds for widths: test on both sides of a breakpoint, not at each width of a list.

## 2. Start the narrowest thing that kills the mutant

Go down this list and stop at the first line that works:

1. a function or a class with plain values;
2. a route with a mocked service, the wiring of the modules, a service on a stand-in database, or a page as HTML;
3. a page in a browser;
4. the whole app, a run of a command, Postgres, or a second build.

A browser page, a new server, a new build and a long setup earn their place only for what exists nowhere else. "The other tests of this screen are browser tests" is no reason.

Use the cheapest step that the code reads:

- Set the rows that a case needs. Do not run a flow to reach them.
- Call the service. Do not send a request when the route adds nothing to the check.
- Open the address. Do not click to it, unless the click is the subject.
- In a browser, fill a field in one step. Type key by key only where the code reacts to each key.
- Resize an open page. Do not open another one for another width.

## 3. Time budget

The limits hold on a developer's machine. They are starting values, not measured in this repository: replace them when your own times say so.

- **A test over about 1.5 seconds** is a candidate for a rewrite. Almost always it starts more than it needs.
- **A spec file over about 8 seconds** has its reason in a comment in the file, or its cases move to a cheaper layer, or it is split. If each file starts a server of its own, a split starts one more, so there look at the layer first.
- **A longer time limit is a smell, not a fix.** Do not raise `jest.setTimeout` or a `timeout` because a run was flaky. First check whether the test needs what it starts. If it does, set the limit from the slowest measured case, with room for a slower CI machine, and say so in a comment.

Measure before you argue:

```bash
yarn packages:build
yarn workspace @starter/api jest --verbose --reporters=default --runTestsByPath src/<file>.spec.ts
yarn workspace @starter/db jest --verbose --reporters=default --runTestsByPath src/<file>.spec.ts
```

Each prints the time of its tests.

## 4. What an assertion pins

- **Bounds are literals.** The largest page of notes is 100, so a spec sends `limit=101` and expects a refusal. A spec that imports the constant passes with a wrong constant. This holds for each business limit: a length, an amount, a time, a number of requests.
- **Pin a text only when our code chooses it and somebody sees it**: a text on a screen, or a line of a command that a person reads. For a refusal of the API pin the status, and the error code where the answer has one.
- **Never pin a default text of a library**, such as `must be a UUID` of class-validator. Use it to find an element when nothing else reaches it, never as the assertion.

## In a review

Ask these questions of each new or changed test, and report what fails them:

1. Which realistic one-line change makes it fail?
2. Do tests on the same or a cheaper layer already catch every realistic mistake that it catches? Then this one goes. One shared mistake is not enough, and a slower test never pushes out a cheaper one: the slower one goes.
3. Can a cheaper layer prove it? Then it moves there.
4. Does it start more than it needs, or take longer than the budget?

A missing test is a finding only with its mutant and the cheapest layer that catches it. "There is no browser test" is not a finding.
