# Test layers: API and database

Read this before you write a test for `apps/api` or `packages/db`. The rules for every test are in [test-pyramid.md](../test-pyramid.md).

The tables list the layers that exist in this repository, the cheapest first. Where a layer is missing, a short entry says where such a check goes when your project adds it. When you add a layer, add its row here.

## API (`apps/api`)

| Layer         | Files                                                                                                                                                                                                                               | Owns                                                                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit          | `src/**/*.spec.ts` that call a function or a class with plain values or a fake dependency, such as `config/envValidation.spec.ts`, `security/origin-lock.middleware.spec.ts` and `health/health.service.spec.ts` (a fake db client) | Business rules and logic: the environment schema, the origin lock, what a service does with an answer or a failure of the database. Every branch of it.                                                        |
| Module wiring | `app.module.spec.ts`                                                                                                                                                                                                                | That Nest can build the real `AppModule`: every module is imported and every provider is found. Never a rule of one module.                                                                                    |
| Env files     | `config/app.config.module.spec.ts`                                                                                                                                                                                                  | That the values of an env file reach the app, in the right order, and that a bad one stops the start. The rules for each variable are in `envValidation.spec.ts`.                                              |
| Whole app     | `security/app-security.spec.ts`                                                                                                                                                                                                     | What needs the app as `main.ts` sets it up with `applyAppSecurity()`: the prefix, the headers, CORS, the origin lock and the docs in place, one representative each. The app starts once for each environment. |

- **Files in git.** `security/terraform-files.spec.ts` asks git itself, and only for one thing: that no Terraform file that can hold the origin secret is tracked or can be added by mistake.
- **Routes.** What exists only between the request and the service (DTO validation, the wiring of a route, guards, status codes, the shape of the answer) goes to a `*.controller.spec.ts` that starts one controller with a mocked service and sends it real requests.
- **Queries.** What a query selects, orders and counts goes to a suite on Postgres, or to a stand-in database if your project adds one. See [Which database a test runs on](#which-database-a-test-runs-on).

## Database (`packages/db`)

| Layer                | Files                                                                                                                      | Owns                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                 | `src/**/*.spec.ts`, such as `client.spec.ts`                                                                               | Every branch of a function, such as the TLS settings of the pool. The API uses these functions, so its specs do not prove the branches again. |
| Commands on Postgres | the steps "Schema and migrations agree" to "Seed" of the `checks` job in [ci.yml](../../.github/workflows/ci.yml), no spec | That the migrations agree with `schema.ts`, apply to an empty Postgres and can run again, and that the seed runs.                             |

- **Postgres suite.** A constraint, a trigger, a lock, or what a migration does to rows that exist goes to specs on a real Postgres. `yarn test` needs no database, so give them a file name that it does not pick up and a script of their own.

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
