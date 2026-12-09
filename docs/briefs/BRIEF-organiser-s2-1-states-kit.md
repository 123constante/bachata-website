# BRIEF S2.1 (Website): one standard look for loading, slow, no signal, error, not yours

Branch: claude/organiser-s2-1-states-kit. Model: sonnet. Kind: ui (new shared components, nothing mounted yet).

Size: 5 files, 330 lines

## Why
The new organiser screens (S2 to S5) all need the same five states. Owner-approved mockup: `states-kit.html` (values pasted below, they are the spec). This PR only adds the shared pieces and tests. No screen uses them yet, so no switch and no behaviour change for anyone. Later slices import them.

## Read first
`src/modules/organiser/ui/States.tsx` (existing dark-theme EmptyState/ErrorState: leave them untouched, they serve the old screens), `src/modules/organiser/ui/Skeleton.tsx`, `src/modules/organiser/ui/index.ts`, `.claude/rules/dashboard-look.md` (light-only, one big button per screen; it WINS over density here), CLAUDE.md trap: the site sets html font-size ~13.5px on phones, so use explicit px, never rem.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (NOT committed, so the 5-file cap holds; paste its table into the PR body under `## Inventory`). List every loading, slow, offline, error and not-yours state that exists today, each with file:line: (a) the current Website organiser screens (`src/modules/organiser/**`: Home, My events, event page, new event, tickets, sold), (b) the admin app equivalents (read only, `C:/dev/bachata-admin-11april`, grep `Loading`, `isError`, `offline`, `not_found`, `not_allowed`), (c) the public event page where it shares the same fetch. Mark each row KIT (the new component covers it), KEEP (old screen stays on States.tsx), or GAP (no component yet; say why). End with a coverage count: `covered N of M, GAP K`. Any GAP that a later S2 slice needs goes in the PR body as one line; do not build it here.

## Files (exactly these 5)
1. `src/modules/organiser/ui/stateKit.css` (new): the CSS below, scoped under `.org-state-kit`, imported by StateKit.tsx.
2. `src/modules/organiser/ui/StateKit.tsx` (new): components below + the `useSlowAfter` hook.
3. `src/modules/organiser/ui/__tests__/StateKit.test.tsx` (new).
4. `src/modules/organiser/ui/index.ts`: export the new names.
5. `src/modules/organiser/ui/README.md`: add 6 lines: when to use each state.

## CSS to paste (exact values; every selector gets the `.org-state-kit ` prefix; tokens live on `.org-state-kit` itself so the kit is light-only whatever theme the page has)
```
.org-state-kit{--ink:#1d0a03;--mute:#6b5f57;--line:#e8e2dc;--soft:#f7f4f1;--pri:#b9481a;--amber:#8a5a00;--amberbg:#fff3d6;--card:#fff;color:var(--ink);background:var(--card);font-family:Inter,system-ui,sans-serif;font-size:15px;line-height:1.35}
.sk{background:var(--soft);border-radius:12px;animation:org-sk-pulse 1.4s ease-in-out infinite}
.sk.t{height:28px;width:55%;margin:6px auto 10px}
.sk.s{height:14px;width:35%;margin:0 auto 18px}
.sk.r{height:56px;margin-bottom:10px}
.sk.b{height:64px;border-radius:16px;margin-bottom:8px}
.sk.h{height:120px;border-radius:18px;margin-bottom:12px}
.sk.k{height:76px;border-radius:18px}
@keyframes org-sk-pulse{50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){.sk{animation:none}}
.state{text-align:center;padding:90px 8px 0}
.state b{display:block;font-size:21px;line-height:1.2}
.state p{color:var(--mute);margin:8px 0 22px}
.banner{background:var(--amberbg);color:var(--amber);border-radius:12px;padding:10px 12px;font-weight:700;margin-bottom:12px}
.slow{text-align:center;color:var(--mute);font-size:13px;font-weight:600;margin-top:6px}
.main{display:block;width:100%;min-height:52px;border-radius:16px;background:var(--pri);color:#fff;font-weight:700;text-align:center;padding:0 16px;border:0;cursor:pointer;font:inherit}
.ghost{display:block;width:100%;min-height:48px;border:2px solid var(--line);border-radius:16px;font-weight:700;text-align:center;margin-top:8px;background:none;color:inherit;cursor:pointer;font:inherit}
.main:focus-visible,.ghost:focus-visible{outline:3px solid #1b5fd0;outline-offset:2px}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
```
Rename the class names with an `org-` prefix in the real file if they collide (grep first); keep every VALUE exactly. `.main`/`.ghost` here are the kit's own buttons: do not import the dark-theme Buttons.

## Components (props are small; all take `testId?: string`)
- `LoadingShapes({ layout })`: grey shapes, a visually hidden `<span role="status">Loading</span>` first. `layout` is one of: `'list'` (sk t, sk s, 3x sk r), `'event'` (sk t, sk s, 2x sk b, 1x sk r), `'form'` (sk t, sk s, 2x sk r), `'hero'` (sk t, sk s, sk h), `'tiles'` (sk t, sk s, a 3-column grid with gap 8px margin-bottom 10px holding 3x sk k, then 2x sk r). Shapes are `aria-hidden`.
- `SlowSignal({ onRetry })`: renders the `.slow` line exactly `Still loading. Your signal is slow.` (role="status") and a `.ghost` button `Try again`. Shown by the screen under its LoadingShapes.
- `useSlowAfter(active: boolean, ms = 6000): boolean`: true once `active` has stayed true for `ms`; resets to false when `active` goes false. Cleans up its timer.
- `NoSignalBanner()`: `.banner` role="alert", text exactly `No signal. Your text is kept.` The screen keeps showing what the person typed; its own save button becomes `Try again` (the screen does that, not this component).
- `StateBlock({ kind, onRetry, onGoToEvents })`: `kind='error'`: title `We could not load this`, line `Nothing was lost.`, `.main` button `Try again` (calls onRetry). `kind='not-yours'`: title `You cannot open this event`, line `It is not on your organiser pages.`, `.main` button `My events` (calls onGoToEvents). Title is a `<b>` inside `.state`; wrap in a div role="status" for error.

## Rules
- Wrap every component's root in `<div className="org-state-kit">` (or a fragment child that has the class) so the tokens apply. No hex outside stateKit.css.
- Copy exactly as quoted above; JSX text with plain ASCII only (no raw Unicode punctuation; use `&mdash;` style entities if ever needed).
- No new dependency. No change to States.tsx, Skeleton.tsx, Buttons.tsx, theme.css or ember.css.
- Not switch-gated: nothing imports the kit yet except the test and index.ts.

## Tests (vitest + testing-library, in StateKit.test.tsx)
Each layout renders the exact shape counts above and a `role=status` "Loading"; SlowSignal text exact and Try again calls onRetry once; `useSlowAfter` with fake timers: false at 5999 ms, true at 6000 ms, resets when inactive, no timer left after unmount; NoSignalBanner text exact and role alert; StateBlock error and not-yours: exact title, line, button label, callbacks fire; reduced-motion rule present in the css file (read the file, assert the `prefers-reduced-motion` block); the css file contains each pasted value for `.sk.t`, `.state`, `.banner` (guards against drift from the mockup).

## Do not
- Do not mount the kit in any screen. Do not add a flag. Do not touch more than 5 files.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; new tests pass; `npm run test:unit -- src/modules/organiser/ui` green; PR body has `## Verified` and `## Not verified` (say: no screen walk at 390x844 possible, nothing uses the kit yet; contrast of #8a5a00 on #fff3d6 and #6b5f57 on #fff measured or not).
