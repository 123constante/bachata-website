> Worker rule: FIRST write docs/handover/<slice>-INVENTORY.md (every field, state and option of the current Website screens and public page, file:line cited, GAPs listed), ending with a coverage count, BEFORE building.

> Owner: "We need one source of truth." / "I like option number 9 [years ago ladder], but it needs to have much more number of years."

Status 2026-12-16: design = YEARS-AGO LADDER (mockup v6, same link https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D). Owner picked "Smaller" after critique: no "Is this still right?" prompt. No code. No new column, no new stored flag, no migration. Waiting for "build this".

## What the code really does (read, not assumed)
- Stored: `dancing_role_details.dance_started_year` int (sidecar; read via `Dancers.tsx:66`). 1950..current year is enforced in `save_my_dancer_profile_v2` (admin migration 20261202004008:273), not proven as a column CHECK.
- Public years = `currentYear - dance_started_year` (`dancerPublicProfile.ts:230`). Today's bands store now-0/1/4/8 (`nextStep.ts:113-131`, `yearForBand`); V3 onboarding bands store 0/2/5/10/16 (`modelV3.ts`).
- Public printers (each has its own rule): `dancer-app/public-page/model.ts:363` (shows "0"), `person-page/facts/index.ts yearsDancingLine` (hides 0), `worlds/dancer/model.ts`, `DancerProfileGrid.tsx` (flag-split), `hub/model.ts:104`, `pages/Dancers.tsx:78`, `app/lib/peopleListRows.ts:21`.
- Editors: `EditScreen.tsx:459` (live Me tab), onboarding `OnboardingV3.tsx:334` + `optional.tsx:22` + `neon/NeonSteps.tsx:100`, organiser wizard `registry.tsx:136` (typed year, own validation). Partner years (`NeonPartner`) = a different fact. `DancerDashboard.tsx`/`EditProfile.tsx` no longer exist.
- Other readers of the value (only "is it set?"): `me/model.ts`, `homeOptionB.tsx` profileProgress, `goLiveKeys.ts:137`.

## The design
Question "How long have you been dancing?". Scrollable list of rows: "Less than a year", "1 year ago" ... "76 years ago"; each row shows the year it means. One tap picks, tap again clears. Stores `now - N`. Max N = now - 1950 (76 in 2026). Public wording, one shared formatter: Under 1 year / 1 year / N years; nothing stored = no line, never "0".

## Journeys
1. Dancer, Me tab: opens Edit, scrolls, taps a row, saves, sees public page. Leaves: save, Back with unsaved pick, cancel.
2. New dancer, onboarding: same list component, same wording.
3. Dancer with old stored 4/8/other: list opens on that row, scrolled into view; shows "4 years"/"8 years" publicly; nobody asked anything.
4. Organiser filling dancer profile in the wizard (registry.tsx:136): same list, same save.
5. Visitor: profile via link, search (/dancers), hub card, share, back button; reads one wording.
6. Dancer who never answered (null): no line, nothing preselected.
7. Admin: reads same column; admin repo untouched.

## Data sources
- Read: dancerPublicProfile.ts:230 (no filter, any number). Junk, future, pre-1950 or non-integer = treat as null (no line).
- Write: saveMyDancerProfile `dance_started_year` (RPC range 1950..now; server reject = show message, keep pick).
- Stored value 1950..now maps to a row N = now - year; a stored value NOT in range (junk) shows no row selected.

## Grid. Column "cancelled": n/a for all rows, no events. Column "many (over 100)": n/a, one value per dancer (list itself is 77 fixed rows).
| Screen | empty | one | past | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|
| Edit list (Me tab) | mocked (nothing picked) | mocked (row picked) | mocked (76 years, old 4/8) | mocked | mocked (save fails, pick kept) | n/a: own profile only | mocked (double tap, scroll jank) |
| Onboarding step | mocked | mocked | n/a: new dancer | mocked | mocked | n/a: signed-in only | mocked |
| Organiser wizard step | mocked | mocked | mocked | mocked | mocked | n/a: own profile | mocked |
| Public profile row (all printers) | mocked (no line) | mocked (Under 1 year / 1 year / N years) | mocked (30 years) | n/a: no own fetch | n/a: page-level error | n/a: public | n/a: text only |
| Hub card, /dancers card | mocked | mocked | mocked | n/a: no own fetch | n/a: page-level | n/a: public | n/a: text only |

## Silent decisions (owner accepted all defaults 2026-12-16; S3: NEW rule wins)
S1 Wording as above, no "since".
S2 Rolls over by itself each January (year fixed, number grows).
S3 "Less than a year" stores this year. CLASH: `docs/handover/w1-s2-rolepages.md:16` treats stored current year as unanswered; owner must pick which rule wins (default: new rule, fix old role-page code).
S4 Saving an untouched record sends no change.
S5 Pick N cap = now - 1950; a profile whose stored value is outside it shows no selection and keeps the stored value until changed.
S6 Partner years untouched.
S7 Behind a switch, off, expiry release+14 days (saves). One shared formatter + one list component; old YEAR_BANDS, YEAR_BANDS_V3 and onboarding bands retired.
S8 Guard check: fails if any file except the shared module formats the years for display.
S9 List scrolls inside a ~420px box (not the page); rows 48px tall; selected row scrolled into view on open.

## Done sentences
1. Live profile never shows "0" or a made-up number for a band pick.
2. A dancer who picks "Less than a year" sees "Under 1 year" on the public page.
3. Picking "12 years ago" saves exactly now-12 and the list reopens on that row.
4. Every public printer (7 above) prints the same text for the same stored year (one matrix test).
5. Typed/picked input is never lost on any error (save fail, offline, bad stored value).
6. A stored 4 or 8 shows "4 years"/"8 years", the list opens on that row, no question asked.
7. Partner-years screens are unchanged.
8. The guard check fails if a second formatter appears.
9. Live screens match the mockup at 390x844.

## Failure list (saves)
Save rejected; offline; double tap; Back with unsaved pick; stale tab saving an older value; stored junk on load; January rollover while editing (N shifts by one: keep the picked YEAR, not N).

## Self-check
- SEO/OG/share cards printing years: grep before build (not done).
- Tests pinning "N years dancing" strings: update in same PR.
- Column table (`dancing_role_details`) vs types.ts occurrences on other tables: confirm which RPC writes it before build.

## Critique #2 additions (2026-12-16, verified)
- More printers: `person-page/restore/DancerCards.tsx:117,125` (raw `experience.years`), `DancerProfileGrid.tsx:100` uses a second formula `calculateDuration` (ExperiencePicker.tsx:21). All move to the one formatter. peopleListRows/Dancers.tsx only map the value.
- The year is REQUIRED for profile completeness (goLiveKeys.ts:137, organiser wizard, home lock, strength RPC): clearing it drops a dancer to 'not complete'. Decision S10: NO tap-again-to-clear; change by picking another row. (Matches Smaller.)
- S11: list scrolls with the page, not in its own 420px box (thumb trap on 844px). Replaces S9 box.
- S12: list is a radiogroup, arrow keys move, one Tab stop. "now" = browser year, clamped to server year (UTC edge on 1 January).
- Admin writers have no range check: junk -> no line (already in plan).
