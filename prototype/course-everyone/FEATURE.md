# Course for everyone
Owner: "design the most production grade course feature. So that teachers and organizers and everybody can create their event." Route picked 2026-12-31: "Flyer first, gaps only". Drawing: https://claude.ai/artifact/5th6h8JJXWztSG7nBpWfbN . Data traced 2026-12-31 (website 822aee8e0 / admin 5117b3c7d; reader rules re-read on origin/main).
Flags prod 2026-12-31: open_organiser_signup ON, organiser_new_rules ON, organiser_onboarding_gate ON.
## Journeys (W = website, "now" = live today)
1. New visitor, no account: home fifth icon "Add event" > type card Course > questions > preview > Publish > email code > normal setup route > live > Share.
2. Signed in dancer, no page: same, no code step, then the normal setup route.
3. Organiser with one page: icon or My events Add > same, page already set. 4. Two or more pages: picks the page. 5. Manager: same, cannot delete drafts.
6. Flyer, signed out: QR read on the phone first (free), then email code, then the read. Today the read REFUSES anyone without a page. 6b. Link, signed out: same order, same refusal today. 6c. Typed: no sign-in until Publish.
6d. Found lines ticked, missing ones orange "Add"; only gaps asked, empty; Publish jumps to the first gap. Level + teacher asked after live. 6e. Read fails, refused, limit hit, not a course, blurry: typing opens, photo and anything found kept.
7. Leaves halfway signed out: answers kept on phone, carry on, "Start again". 8. Signed in: Finish later, "Not finished yet" list, throw away.
9. Phone Back / reload: back one screen, reload keeps screen (today Back leaves the whole journey).
10. Email link opens in a new tab: code typed into the same screen, so nothing is lost. 11. Session ends mid-way: sign in, same screen.
12. Ends with: live (See page, Share, My events, Edit) / draft / thrown away / blocked page or wrong account.
13. Admin: separate "for" path, unchanged; admin walk does not show what a new person sees. 14. Owner: told of each new publish, can hide it. Gets link-course list.
15. Dancer: finds course in list, search, shared link; Book all / link / guest list as today.
## Data sources (filter > what the screens must assume)
- organiser_home_v1: caller's owner+manager pages, no archived. Signed in only. Limit pre-check misses archived drafts (25 open / 20 a day).
- get_organiser_venue_options_v1: public + own drafts; signed out falls back to get_public_venues_list_v4 (no drafts). OK.
- venue add (organiser_create_venue_v1): needs a page, 10 a day. Signed out/no page REFUSED.
- organiser_search_people_v1: needs a page; limit 20; active, visible. REFUSED signed out. Only admins can add a new name. No invite exists in course flow.
- create_organiser_profile_v1: needs dancer profile (first name 3+ letters, city, dance role, photo), city, unique name, 3 a day; takes no photo. New rules: contact confirmed.
- organiser_save_course_v1: owner/manager, live page, drafts, 2-16 classes. Photo needs saved series first (save, upload, save). Signed out: phone only.
- Phone record key org-course:{user}:{id} and needs a page id: signed-out answers would be LOST at sign-in unless moved. Photo on phone can be too big to keep.
- event-flyer-read: signed in AND manages a page, else "not_organiser". 5 good reads / 15 tries a day; month cap GBP 47 shared by everyone.
- event-smart-import (link): same page rule; month cap USD 25 shared, USD 2 held per link read.
- QR: jsqr is used for door video frames; a photo needs a small adapter. Flyers carry the booking link as QR only.
- Flyer photo hand-off today is memory only (useFlyerRead.ts): LOST on reload or the email step.
- Per-weekday times: save RPC takes ONE program for all classes; own time per day = new database work (owner wants it, picked "A. Boxes").
Publish order for a new person: account > profile > page > venue > save > photo > save > publish; each step retried alone, never made twice.
## Owner answers 2026-12-31
- Journey (LATEST, replaces "finish-profile first"): FRONT DOOR. Course > Publish > email code > page name, town, photo (only if no page) > course live > Share. Teacher questions (also organiser), profile, card payments asked AFTER, never block.
- Teacher before sign-in: one tick "I teach it". No invite. Small defaults accepted.
## Never lost (verified critic 2026-12-31; each is a done sentence, walked on a real phone)
- The door gets a course mode (modules/organiser/doors): no second event, venue, flyer or price; exits to the course, not home.
- Course has one address, signed out and in. Phone draft has no owner, moves to the account once, right after the code.
- Has a page already: one page goes straight on, two or more pick; never dumped on organiser home.
- Page name run by someone else: course kept, "waiting for a yes" or another name.
- Photo uploaded right after sign-in (not lost on reload). Venue nearby: reuse the door "same place?" screen.
- Gap screens, finish-profile and /auth always return to the course (returnTo.ts takes only saved events today).
- Email code typed on the same page; in-app browser (Instagram, WhatsApp) does not lose answers.
- Home icon offers "Carry on with your course". Page + venue + course live together or nothing (new server call beside organiser_setup_v1); one key per draft.
- Teacher, DJ, vendor accounts get the same journey.
- Walk 7 people on real phones: new, signed-in dancer, half-finished profile, existing email, claim a page, two pages, Instagram browser.
- Shrunk flyer photo saved on the phone before the email step; reload or app switch keeps it.
## Grid (column cancelled: n/a for all rows, a course being made cannot be cancelled; errors/loading use one standard design)
| screen | empty | one | many 100+ | past | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|---|
| Home icon, type card | n/a: fixed | n/a: fixed | n/a: fixed | n/a: no dates | n/a: static | n/a: no call | n/a: open to all | mocked |
| Flyer / link start, QR | mocked | mocked | n/a: one flyer | mocked | mocked | mocked | mocked | mocked |
| Reading | mocked | mocked | n/a: one | mocked | mocked | mocked | mocked | mocked |
| Check page (ticked + "Add" lines) | mocked | mocked | n/a: max 16 | mocked | n/a: on phone | mocked | n/a: open | n/a: on phone |
| Name, photo | mocked | mocked | n/a: one each | n/a: no dates | mocked | mocked | n/a: open | mocked |
| Venue | mocked | mocked | mocked | n/a: venues | mocked | mocked | mocked | mocked |
| Dates, time | mocked | mocked | n/a: max 16 | mocked | n/a: on phone | mocked | n/a: open | n/a: on phone |
| Level, teacher | mocked | mocked | mocked | n/a: people | mocked | mocked | mocked | mocked |
| Price, booking, late, link, raffle | mocked | mocked | n/a: max 16 | n/a: future only | n/a: on phone | mocked | mocked | n/a: on phone |
| Preview, Publish | n/a: needs answers | mocked | n/a: one | mocked | mocked | mocked | mocked | mocked |
| Email code, setup route (existing screens) | mocked | n/a: single form | n/a: single form | n/a: code expiry is error | mocked | mocked | mocked | mocked |
| Live / Share | n/a: has course | mocked | n/a: one | n/a: new | mocked | mocked | n/a: own | mocked |
| Not finished yet | mocked | mocked | mocked | mocked | mocked | mocked | n/a: own phone | mocked |
## Silent decisions (my defaults)
- Page name taken at Publish: say so, ask to add a surname; all answers kept. - Back = one screen. | Venue missing: typed name + address kept, created at Publish. - Signed out saves to phone only; moved to the account at sign-in. | Publish retry never makes a second page, venue or course. - 25 open / 20 a day limit: plain words, draft kept.
- Raffle hidden for free or non-owner; joining late hidden for free or turn-up; description counter near limit. | Code sends limited per email and per connection. Typed link checked safe (https) before shown. Photo shrunk before kept.
- MONEY (owner click 2026-12-31 YES): new people get 2 reads a day, own small monthly pot, per-connection limit; page holders unchanged. All other defaults accepted.
- Flyer dates already past: shown as missing, never filled. Two times on a flyer: one box per time.
- No QR on the flyer: booking line stays an orange "Add", never guessed. Unsafe QR link: not filled.
## Done
1. A person with no account gets a course live, and every answer survives the sign-in.
2. Any error at any screen keeps all typed input.
3. Reload or Back never empties the journey.
4. Publishing twice (double tap, retry) makes one page, one venue, one course.
5. A taken name or missing venue never dead-ends.
6. Signed-out use creates nothing on the server.
7. Owner gets a message for each new person's publish and can hide it.
8. Every kept gap works: finish later, throw away, pick page, 2+ teachers, venue search/add, link, join-up-to class, one-class day/time change.
9. A brand-new account gets from flyer to live course; a refused or failed read opens typing with the photo kept.
10. Each weekday keeps its own time through sign-in, publish and the public page.
11. One person or connection cannot use up the flyer or link budget.
## Self-check 2026-12-31 | Not drawn yet: See page, Edit, My events, code again, read refused / limit hit, other event kinds.
- Grid "mocked" on the three new rows is the target for the real-parts mockup, not proof the drawing has every cell.