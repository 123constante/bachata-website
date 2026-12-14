# Handover: extra date S4c fix 1

## Done
- B1: `BentoPage.tsx` derives `state` once: `removed.pending ? 'loading' : pageModel.page.state`, so every `state === 'ready'` gate waits (title, banners, night cards, going box, how-to-pay, ticket sheet). The sticky action bar was not state-gated, so it is now also hidden while `removed.pending` (flag off: pending is always false, no change). `isLoading` is back to `state === 'loading'`.
- N1: `bento/__tests__/removedExtraDatePage.test.tsx` (BentoPage render: other night ready, rpc pending: no sticky bar or title; flag off: renders as before, no call; removed date answered: screen replaces page). Run against the unfixed code (e2136feec BentoPage): the pending test FAILED ("expected sticky bar to be null"); with the fix 3/3 pass.
- N2: h1 `letterSpacing: 'normal'`.
- N3: removed-date screen passes no `hero`; fixed `inset-0 -z-20` backdrop `rgb(23, 17, 14)` (as the error state), no `minHeight: 100dvh`. Frame paddings/sizes unchanged.
- Also: `primaryKindNight.test.tsx` was failing on e2136feec (BentoPage now calls useQuery; no QueryClientProvider). Wrapped it in a provider. 
- `npx vitest run src/modules/event-page`: 55 files, 506 tests pass. tsc run on this branch before the final commit: 0 errors. check:mojibake clean.

## Not verified
- No 390x844 browser walk and no prod shape survey in this run (no flag env/prod access); N3 layout (banner right under the pinned breadcrumb, no scroll) is by construction only.
- Hero-less GlobalLayout: breadcrumb row is `sticky` in that mode; not seen on a phone.
- N4 left as briefed.
