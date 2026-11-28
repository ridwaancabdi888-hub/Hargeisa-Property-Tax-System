# GitHub Improvement History

## 2026-11-28 — Literal search matching and inclusive activity-log date filter

- **Repository:** `ridwaancabdi888-hub/Hargeisa-Property-Tax-System`
- **Branch:** `main`
- **Commit:** [`b993e3764f606eb3b9c3d29d717774afa80a4fbb`](https://github.com/ridwaancabdi888-hub/Hargeisa-Property-Tax-System/commit/b993e3764f606eb3b9c3d29d717774afa80a4fbb)
- **Commit message:** `fix: match search terms literally and make activity-log date_to inclusive`

### Changes

1. Added `server/src/utils/sqlFilters.js` to centralize safe LIKE filtering and date upper-bound handling.
2. Escaped user-supplied `%`, `_`, and `!` in LIKE search patterns with `ESCAPE '!'`, avoiding dependence on backslash behavior and SQL mode.
3. Normalized search query values: trims strings, uses the first value for repeated query parameters, and ignores non-string values.
4. Updated property, client, user, and activity-log search filters to use the shared helper.
5. Made a date-only activity-log `date_to` inclusive for the full selected day by using an exclusive next-day upper bound.
6. Added unit and integration coverage for wildcard escaping, repeated search parameters, and inclusive date filtering.

### Files changed

- `server/src/utils/sqlFilters.js` (new)
- `server/src/models/ActivityLogModel.js`
- `server/src/models/UserModel.js`
- `server/src/services/clientService.js`
- `server/src/services/propertyService.js`
- `server/tests/unit/sqlFilters.test.js` (new)
- `server/tests/integration/activityLogs.test.js`
- `server/tests/integration/properties.test.js`

### Test and build evidence

The following results are recorded from the execution report supplied for this change; they have **not** been rerun in this documentation update:

- Backend `npm test` against local MariaDB 10.11: 17 suites, 78/78 tests passed.
- Backend `npm run test:unit` (CI): 26/26 tests passed.
- Frontend `npm run lint`: exit code 0, with previously existing warnings only.
- Frontend `npm test`: 42/42 tests passed.
- Frontend `npm run build`: passed.
- Playwright E2E and manual browser verification: not run.

The execution report also states that three new or expanded integration tests failed against the pre-fix implementation.

### Git and verification notes

- The GitHub `main` ref was independently checked and points to commit `b993e3764f606eb3b9c3d29d717774afa80a4fbb`.
- The commit's GitHub metadata and diff were independently inspected.
- The supplied execution report states that a fresh clone was compared with the tested tree, including all eight changed files and the complete Git tree.
- A fresh clone, byte-for-byte comparison against the original tested working tree, and test rerun were **not independently performed in this documentation session**; the original tested-tree artifact/hash and a runnable local checkout were not available here.
- The report states that a direct `git push` was blocked by the Git proxy, and that the commit was published using the GitHub MCP `push_files` operation.

---
