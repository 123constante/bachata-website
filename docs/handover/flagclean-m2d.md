# flagclean M2d handover

Done: deleted eventSubdomainLinksEnabled() and eventHostServable() from app/lib/eventSubdomain.ts (eventSubdomainTestLabels kept), plus their imports and test cases in eventSubdomain.test.ts and eventHostForward.test.ts. Grep for both names in app/src/tests: empty.
Left: nothing for M2. PR "flag cleanup M2: server event-subdomain switch removed" (website#3313 may exist).

## Verified
- vitest app/lib app/routes tests/festivalLoaderSubdomain301.test.ts: 39 files, 595 tests pass.
- tsc run on branch head before this commit: 0 errors.
## Not verified
- Full CI, preview, phone walk (no screen change).
