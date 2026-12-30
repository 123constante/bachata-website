# Event page top drawing: what is in it

Drawing only, made-up data. Harness: `main.tsx` (real event page, site header and footer), cases in `data.ts`, shots by `walk.mjs`.
Plan: `~/.claude/plans/FEATURE-event-page-top.md`.

## Changed views (move these into the app after "build this")
| view | app file it replaces |
|---|---|
| views/NavV3Bar.tsx | src/components/NavV3Bar.tsx |
| views/EventTopBoxes.tsx | src/modules/event-page/bento/EventTopBoxes.tsx |
| views/DescriptionBlock.tsx | src/modules/event-page/bento/blocks/DescriptionBlock.tsx |
| views/ScheduleBlock.tsx | src/modules/event-page/bento/blocks/ScheduleBlock.tsx |
| views/RaffleBlock.tsx + .css | src/modules/event-page/bento/blocks/RaffleBlock.tsx + .css |

## Cases
normal, big, empty, facts, cancelled, past, paused, promo, no-address, no-walk, long-venue, long-about, short-about,
raffle-joined, raffle-past, raffle-winners, raffle-down. Each at 390x844 and 320x640.
Extra shots: first screen of every case; nav hidden and back, handle pull and entry dialog (normal); About opened (long-about).

## Not drawn
- Loading and error states: unchanged from live, except the flyer space is held.
- Sticky-bar offsets and StatusScreen's fixed 106px (checklist SD10): build work.
