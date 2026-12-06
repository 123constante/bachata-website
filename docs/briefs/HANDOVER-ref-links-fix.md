# HANDOVER: ref-links-fix

Done: `useP3RefLink.ts` now reads `q.data?.code` (was `share_code`, always undefined). `refLinks.test.tsx` mocks use the real `{ code, disabled }` shape; one new test feeds the raw RPC shape `{ share_code, disabled, organiser_id }` through the real `parseShareCode` into `useP3RefLink`. Against the unfixed hook the changed tests failed; with the fix, 16/16 pass.

Other `.share_code` readers in `src/modules/organiser/p3`: none. Only `parseShareCode` (analyticsV2.ts:143, the raw RPC parse) remains, which is correct.

Switch refLinks untouched (off). No screens, shareLinks.ts or analyticsV2.ts changes.

Not verified: no phone walk (orchestrator re-walks on the Dell after merge). `npm run lint` shows 4 failing links (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing); the same 4 fail on unmodified main (checked), so not caused by this change. tsc (tsconfig.app.json): 0 errors in touched files. check:mojibake clean.
