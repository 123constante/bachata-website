New event page part A review fixes (PR #3055). Flag `organiserMatchCreate` stays off.

## INVENTORY
Page fields, state and options (admin app / current Website / public event page), file:line where read:
- Date (nn-date): NewNightPage.tsx date button; chosenDates in model.ts; admin + CreateStepsV2 date step; public BentoPage date. Covered (sheet id only, part B).
- Name (nn-name, Name row): CreateDraft.name; early save useCreateSave.ts. Covered.
- Session add (+ Add a class or party): CreateStepsV2 sessions sheet. Covered as sheet id only.
- Venue / Tickets / Flyer / Video / Description chips: CreateStepsV2 steps 2-3. Sheet ids only (parts B to E).
- Music, Organisers rows: Organisers shows organiser.name; Music shows None yet.
- Guests / In the raffle tiles: static 0 (public page and admin show live counts, later part).
- Saved tag, Draft tag, early-save refusal and no-signal banner: useCreateSave early state. Covered.
- Go live: opens gaps sheet id, sends nothing.
- GAP: the flyer handoff (`flyerHandoffFor`, CreateStepsV2.tsx:62) is not read by the new page.
- GAP: sheets themselves, tiles counts, Music row value, real Go live publish (later parts).
Coverage: 12 items inspected, 10 covered by the shell, 2 GAPs listed.

## Verified on real data
- Shapes surveyed: none new; page reads the same draft and early-save state as CreateStepsV2 (blank, named, created with server row, refused, no signal, created without early record).
- Checks run: vitest newNightPage.test.tsx 8/8 (7 pass before the fix except boot.open case); tsc --noEmit 0 errors in p3/new; check:mojibake clean; eslint on touched files clean.
- NOT verified: no prod Supabase SELECT survey this run; full CI jobs not run locally; Vercel preview URL not checked.
## Phone QA
- Sizes checked: 390x844 not walked (no browser walk in this run; heights set from spec: .nn-dt 31px, back link 40px, 44px ::after touch area)
- Walked: no browser walk was done in this run (jsdom render tests only)
- Not verified: pixel heights of .nn-dt and back link in a real browser; touch area on a phone
