# Handover: ref-capture-website (S1)

Files: app/entry.client.tsx (flag-gated captureRefCode + import), src/lib/featureFlags.ts (refCapture, default OFF), .env.example, src/lib/refCode.ts (refQueryForRedirect, subdomainRedirectQuery; reuse the one regex), app/routes/event.tsx (D2a redirect keeps valid ref + occurrenceId), app/routes/organiser.tsx (subdomain redirect keeps valid ref), tests: src/lib/refCodeRedirect.test.ts, app/entryClientRefCapture.test.ts.
Other redirects: UUID->slug 301 and redirectToCanonicalSlug already carry url.search. The www-event host redirect (event.tsx ~115) carries only `night`; left alone (brief scope) -- not verified whether it can ever see a ref.
Checks: new tests green (17 with referrer test), typecheck 0 errors in touched files, check:mojibake clean.
Not verified: loader-level tests (unit-tested URL builder + source-text wiring instead); full lint chain and pre-ship; browser walk; PR not opened (no gh/GraphQL allowed in this run).
