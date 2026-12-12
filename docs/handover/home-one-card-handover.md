# Handover: Home ticket as one card

Built (flag `VITE_ENABLE_HOME_ONE_CARD`, off unless exactly `'true'`; `HOME_ONE_CARD_ENABLED()` exported from `poster/PosterStubs.tsx`):
- PosterStubs: `OneStub` / `OneGhost`, new props `todayKey`, `youreBooked`; CSS in posterStubs.css (`.stub.one`, `.stubs.one .booked`).
- PosterHomePlain: ON + ticket = card only, no hero; loading = ghost inside the `role="status"` / `poster-plain-loading` wrapper.
- PosterHome: ON = no hero name/date; "You're booked." under card when any ticket valid; all finished keeps "Last night out" kick only.
- Test: `poster/__tests__/PosterStubsOneCard.test.tsx` (137 poster tests green, flag-unset tests untouched).

Not built / notes:
- The ghost change also shows on the after-pay pending view when ON (shared component).
- "Tonight" shows only on a valid ticket and only where `todayKey` is passed (plain Home); after-pay Home passes none, per brief.
- Spec `-loading.json` was not on the brief branch; ghost built from the mockup source.
- Pile red line wraps to two lines at 390px (uppercase mono); looks fine, flagging in case the owner wants it shorter.
- 5-file cap: code is 4 source + 1 test; docs are extra.
- tsc (npm run typecheck): 0 errors in poster files. Walk: static render at 390x844, no horizontal scroll; not a live-app walk.

Fix1 (review FAIL 3076): one-card ghost qph 110px solid, bar0 14px, .fan selector scoped, "You're booked." moved above Show-all. Tests: 138 poster tests green. tsc run on HEAD: 0 errors in branch files. Not verified: live 390x844 walk (flag off in prod; CSS only checked by selector).

Fix2 (match drawing): ghost = solid black frame, no bars, square #e3dac8; one-card stub radius 6px, shadow 4px, text padding 10px 12px (flag-on selectors only). Tests: 138 poster tests green. tsc (tsconfig.app.json) 0 errors in poster files. Not verified: live 390x844 walk; dead `.stubs.ghost.one .bar0` CSS rule left in place (brief: change nothing else).
