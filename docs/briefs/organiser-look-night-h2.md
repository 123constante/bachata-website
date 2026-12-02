Branch: claude/organiser-look-night-h2
Size: 3 files, ~30 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Night look door headings invisible (global h2 colour), flag VITE_ENABLE_ORGANISER_LOOK_NIGHT stays off

Walk of the preview on the test organiser (390x844): on the door screen the "No tickets sold yet" heading renders blank. `src/index.css` line ~790 sets `h2 { color: hsl(var(--foreground)) }` (light on the white V2 page), and the V2 `h2` inline styles set no colour. The same applies to the scan result headline, "You were signed out", camera and search-empty headings.

Design: owner mockup https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q (headings dark `#1d0a03` on white) and contract `docs/design/organiser-look-arc.md`.

## What main lacks
- Nothing is missing: the V2 files are all on main (#2699, #2700, #2702, #2704). Only the heading colour is wrong. -- #2700

## Files
1. `src/modules/organiser/p3/door/DoorLookV2.tsx`: add `color: INK` to the `HEAD` const (line ~19). Every door `h2` spreads HEAD, so one change covers them.
2. `src/modules/organiser/p3/r4/R4GuestListV2.tsx` line ~43: the `h2` inline style gets `color: '#1d0a03'`.
3. `src/modules/organiser/p3/door/__tests__/doorLookV2.matrix.test.tsx`: add a test that every `h2` rendered in the empty, result and signed-out faces has computed or inline `color` equal to `#1d0a03` (inline style is enough); plus one for the guest-list `h2`. Run it red first.

## Do not touch
`src/index.css`, any non-V2 file, flags, supabase/**, workflows, scripts/**.

## Done when
`npx vitest run src/modules/organiser/p3` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): Night look door headings visible [worker-done <ticket>]`. PR body from template with "Verified on real data" and an honest "Not verified".
