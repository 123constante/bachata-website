# Handover: flag cleanup M2a (server event-subdomain switch always on)

## Done
- `app/lib/eventSubdomain.ts`: `eventSubdomainLinksEnabled()` and `eventHostServable()` always return true (signatures kept); doc comments updated. `eventSubdomainTestLabels()` untouched; `organiserSubdomain.ts` untouched.
- `app/lib/eventSubdomain.test.ts`: removed OFF cases (flag unset/"1", flag-off loader and host-route cases, test-labels-while-OFF, flag-off D2a row 4, and the two www-host cases that only held with the switch off); dropped the env set/delete lines. Added one "always on" case.
- `app/lib/eventHostForward.test.ts`: gate describe reduced to `eventHostServable("anything", {})` is true.

## Other tests that now fail (expected, M2b/M2c)
- `app/lib/eventRootForward.test.ts`: "flag off -> null" and "flag off -> resolver never called" (2 tests). Run over `app/lib` + `app/routes`.
- `festivalLoaderSubdomain301.test` and `index.homeOnRoot.test`: not failing in the `app/lib`+`app/routes` run; not run elsewhere.

## Next
- M2b: fix/delete those two eventRootForward cases. M2c: remove call sites, then delete the two functions.

tsc run: 0 errors in branch files (grep of eventSubdomain|eventHostForward in tsc output was empty).
