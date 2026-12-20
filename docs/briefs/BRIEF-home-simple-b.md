# BRIEF: Organiser Home job B: one hero card per state, More row (Design 2)

Brief-version: 2
Design: https://claude.ai/artifact/JMCTuiPTPHWs5xcVH1vs1G (mockup v15, FROZEN, look = Design 2; page source docs/design/home-simple/mockup.html.md; exact CSS, sizes and text per state: docs/design/home-simple/spec-*.md). This job builds specs 07-10, 14-25 (hero card, More row; top bar and bell are job A, on branch claude/home-simple-a / PR 3506, NOT yet in main). Build from the spec files, never from a description. Today and Design 1 faces are the OLD look: do not build them.
Size: 8 files, about 800 lines
Repo: 123constante/bachata-website. Base: the existing branch claude/home-simple-a (PR 3506, job A already on it; check: grep useR4Jobs). Add commits on top of it, no new branch, no new PR (owner decision 2026-12-20: Home must not go live half-built because the flags are on in prod). Push and report. Never merge or approve.
Plan source: plans/FEATURE-home-simple.md (SD1-SD9 accepted, done sentences, critic gaps). Owner 2026-12-20: "build this". NO new switch; flag organiserMatchHome stays. No database change.

## What main lacks
- One hero card with one button for every Home state; a "More: drafts, events, your profile" row (Drafts+Delete, Coming up+Share, Your profile+Finish, + New event). -- grep: R4HomeMore

## What to build
0. Write INVENTORY.md first (docs/handover/home-simple-b-inventory.md): every face of r4HomeV2Of (night / before / after / empty, payouts, draft-to-live, saleoff), every button and link on R4HomeMatch today, each with file:line. Build only after it exists; report coverage at the end.
1. Hero source is r4HomeV2Of (src/modules/organiser/p3/r4/r4HomeV2Model.ts), NOT r4HomeOf. Keep every face. Order (SD3): payouts > go-live > tonight door > jobs > next event share. Tonight + payouts at once: payouts wins, door hidden. A draft can be the hero and also in Drafts. Jobs come from useR4Jobs (job A); the hero shows the first job, never a second list. Two events on the same date: sort by date, then name (stable). Past-only and cancelled-only organisers get the "after"/empty face, not a blank page.
2. Faces per spec: no events, live no dates, 3 jobs, events coming up (list only, Share per row, '›' after date, name/date taps to the event page), tonight, after, draft, draft no photo, payouts (checking / more / not paying), sold unknown (SD7: no "0 tickets sold" when sold count unknown or ticketing off), sales off, error. Wording uses "event" (TASTE 2026-12-08). Waiting row titles wrap to 2 lines, no truncation.
3. More row (spec 23/24/25): closed and open; Drafts + Delete, Coming up + Share, Your profile + Finish ("answers left" wording, this organiser only), "+ New event" quiet outlined, shown only when the hero is not "Add an event". Delete keeps its existing confirm. Copy only in the existing copy file for this module.
4. Viewer (SD6): no Add button, no Delete, no jobs that fail; sees next event only. Loading: existing KitLoading. Error (spec 27): "Could not load" + Try again, nothing blank, no false 0.
5. Tests: one test per face (hero text + button target), priority order (payouts+tonight, draft+jobs), same-date sort, sold unknown hides the line, viewer hides Add/Delete, More row open/closed, error face.

FAILURE LIST (tested): no events; draft only; live no dates; past only; cancelled only; two events same date; tonight + payouts; Stripe return to Home; offline; read error; viewer; Delete confirm cancelled keeps the draft.

Screen check from the first build job: 390x844 against the spec files for every face listed above. Handover docs/handover/home-simple-b.md with Verified / Not verified.

## Files
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/r4HomeV2Model.ts
- src/modules/organiser/p3/r4/r4HomeMatch.css
- src/modules/organiser/p3/r4/R4HomeMore.tsx (new)
- src/modules/organiser/p3/r4/__tests__/ (new tests)
- docs/handover/home-simple-b-inventory.md (new)
- docs/handover/home-simple-b.md (new)
