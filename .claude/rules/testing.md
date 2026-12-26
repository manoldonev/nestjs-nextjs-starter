---
paths:
  - 'apps/**'
  - 'packages/**'
  - 'scripts/**'
---

# Tests

[docs/test-pyramid.md](../../docs/test-pyramid.md) is binding for every plan, build and review. Read it before you plan, write or ask for a test.

- Put every check on the cheapest layer that can prove it: a function, then a route with a mocked service or a page as HTML, then a browser, then the whole app, a run of a command, Postgres or a second build. Never repeat a check on a slower layer.
- Name the realistic one-line mistake that the test catches. If you cannot, or if a test on the same or a cheaper layer already fails on it, do not write the test.
- An acceptance criterion needs a proof on one layer, not a test on each layer and not a browser test.
- One representative for each rule. `it.each` only for distinct real rules.
- No inventories, no copy without logic, no behaviour of a library, no pure function proved again through a page, a route or a run.
- What the database itself decides (constraints, triggers, locks, a migration's SQL) is proved on Postgres, never on a fake client or another database.
- A test over about 1.5 s or a file over about 8 s needs a cheaper layer or a reason in the file. Do not raise a time limit to calm a flaky test.
- Bounds are literals. Pin only copy that our code chooses and somebody sees.
