## Summary
The flyer inbox card now saves the guest a flyer names, on one date or on many, through `flyer_inbox_apply_v1` (`p_programmes`). It sends no price and no email.

- **One date:** a "People and guest" row, now beside the flyer. It is ticked only when the date has no guest of its own.
- **Many dates:** a card with guests to add, guests that would be replaced, and "Nothing to do".
- **Who the name is:** one exact match is used. With several or none, the admin picks a person or adds a new one by name. Nobody is created before Save, and saving again makes no second person.
- **Two small fixes:** the message for an event that is not weekly says "every date", and a card with a date note never says "Nothing differs".

Please read before merging:
- **A new time and a guest in one save:** the programme is read before the save, so sending it as read would put the old times back. The card moves the times by the same rule as the live `occurrence.set_time`.
- **Not in the drawing:** "Leave <name> out" (one unknown name would otherwise block the other guests), DJ or Teacher buttons when the flyer does not say, and a line naming people who are not saved here.
- **Guest names per date carry no role,** so somebody who is both a DJ and a teacher is asked about.
- **Accents:** the live search does not ignore accents. The card also searches by each word. If every word has an accent on one side only, it says it did not find the name; the server's check on Save then finds the person.
- **Size:** about 1,080 added lines in 10 files, about 440 of them tests.
- **Four older tests changed.** Two expected "not everything compared" for a flyer with a guest, which is now a row of its own. One failed at random, because a random key could contain the "47" it looks for. "Which event" and saving tests are unchanged; the stand-in server now answers the new reads.

## Verified on real data
- Shapes surveyed: read-only on production, 31 December 2026: the live source of `flyer_inbox_apply_v1` and its open step, `organiser_set_occurrence_programme_v1`, `occurrence.set_time`, `organiser_search_people_v1` and `admin_add_named_person_v1`. Admins can select a date's own people in both places they are kept. Own people today: 17 teachers and 12 DJs on changed sessions; 9 teachers, 2 DJs and 1 performer on added ones. Series programmes behind the coming dates: 1,279 class and party, 554 class only, 421 party only, 38 with no session, 23 other. The inbox holds 1 card, and it names no guest.
- Checks run: 346 tests in the flyer-inbox folder; the table below; the phone walk below; one independent review, whose 8 points are fixed.
- NOT verified: a real save on production (access was read-only); a real flyer with guests (there is none yet); the public event page after a save; the Vercel preview; CI.

| CI job | Step | Result here |
|---|---|---|
| unit-tests | `test:unit` | 48,914 pass, 17 fail in 5 files this PR does not touch; the same 17 fail on `main` (4502ad54b, run today). It began before the review fixes, so the flyer-inbox folder was run again after them: 346 pass |
| unit-tests | hook lint, dancer isolation | pass |
| typecheck | `tsc --noEmit -p .` on 7e99280 | 0 errors |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | red, also red on `main`; no finding in these files |
| knip-guard | `check-knip.mjs` | pass |
| architecture-guard | integrity, legacy tables, legacy RPCs, image widths, plan hygiene, artifact policy, P3 specs, mojibake, going RPCs | pass |
| architecture-guard | `check:onboarding-write-doors` | red on `main` with 5 findings; **this branch adds a 6th**: `inboxApi.ts` calls `admin_add_named_person_v1`, which `p3/v2/addPerson.ts` is already flagged for. The list is in `scripts/`, outside this brief |
| architecture-guard | `lint:architecture`, `check:images` | red, also red on `main`; no finding in these files |
| architecture-guard | `check:p3-refusal-reasons` | cannot run here, the same on `main` |
| architecture-guard | `prove:entry-point` | not run |
| perf-budget, e2e-smoke, seo-check | all | not run |

Build rules:
1. Saves: one lock, versions as read. "no guest yet: ticked, two taps save once", "the date changed since", "a guest added by somebody else since the tick is not taken off by it", "saved on another phone meanwhile".
2. Replacing a guest: only that date's own guest of the same role goes. "takes off only the guest of the same role", "its guest is also on it every week", "sends every session as it was read".
3. Loading, error, offline: "the search fails", "the programme cannot be read", "no signal keeps it".
4. Shapes: the tables in `guestPlan.test.ts`; 31 dates; over 100 rows; past midnight; passed, cancelled and missing dates.
5. Changed words: "every week" checked in the card, hints and message. `guestDates` had one reader, updated.
6. Typed input: "the name typed is kept", "the pick survives a reload", "nobody: made only on Save".
7. n/a: no guard changed.

## Phone QA
- Sizes checked: 390x844 and 320x640, dev build in Chromium with a stand-in server
- Walked: name search failing and tried again, two people with one name, pick kept after a reload, save with no signal, save with a new time, many dates, ticking a replacement, a new person typed in, DJ or Teacher, saved message, saved card reopened. Nothing spills sideways and every button is at least 44px high.
- Not verified: a real phone, real flyer pictures, the preview, sign-in and return (covered by a test only)

Prototype checklist:
- [x] Guest row on the changed card
- [x] Many dates card
- [x] Same-name picker

| Button | Destination | Prototype/OLD |
|---|---|---|
| People and guest | stays, ticks | prototype |
| A date on the many-dates card | stays, ticks | prototype |
| A person with this name | stays, picked | prototype |
| Add a new person, Their name | stays, typed | prototype |
| Save the guest on N dates, Save changes | saves, then the next card or the list | prototype |
| DJ, Teacher | stays, picked | prototype style |
| Leave out, Put back | stays | prototype style |
| Look again | stays, searches again | site standard |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEK3rE1LTC67EuvMPs
