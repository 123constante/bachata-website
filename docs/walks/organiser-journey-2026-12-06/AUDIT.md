# Organiser journey audit (2026-12-06) — draft 2, report only

Scope: a brand-new organiser, from "Join as an organiser" to her first paid ticket. Walked live: sign-up, then (with an owner-approved allowlist row for the test account) create page, full onboarding, home, create-a-night to the review step, and the payout prompt. Stripe itself NOT tapped (would create a real account). Read from code: gate rules, door backend.

## What I found, by stage

### 1. Sign-up (walked)
- "Join as an organiser" on /organisers opens WhatsApp with a prefilled text. It is not a sign-up.
- Sign-up asks dancer questions first (Dancer pre-ticked, dance role required even for organisers, styles, years, partner, photo). 5 steps before she sees anything organiser.
- After the code she lands on the DANCER home. The word "organiser" never appears.
- /account asks "who's hitting the floor?" again, though she ticked Organiser already.
- /for-organisers shows "Sign in" while signed in. "Sign in to sell tickets" loops into the dancer photo step.
- Photo is hard-required; the photo detour wipes typed name and city. City is asked twice.

### 2. Create the page (walked, then refused)
- She types name and city, then taps Create. Only now: "Events are not open to you yet. New pages are approved by hand."
- Cause (code): `_organiser_create_allowed_v1` passes only for admin, a hand-added allowlist email, an owner/manager of a live page, or an open email-bound invite. Prod today: 15 `admin_invite` rows, 1 seed, 53 live organiser pages.
- A public door already exists in the database: `organiser_start_v1`, behind `front_door_switches` keys `door` and `door_open_to_all`. Both are OFF in prod. The backend is complete (verified email, throwaway-address block, one page per person, lookalike-name mark, hidden until first event). The Website has NO caller for it (types only). So "invite wall goes" = switch plus new Website UI, not a new backend.
- Claim route: search finds an existing page; claim is manual team approval; "no email on file" dead end for pages without an email.

### 3. Gate before events and tickets (read from code)
- `_onboarding_missing_v1` blocks ticket and event writes until: first name, city, dance role, photo, nationality, languages, Instagram (person), teach/DJ answers, plus page logo, a link, city, category, and contact confirmed. That is up to ~13 items before the first ticket can be on sale.
- Ticket saves as a draft with "can go on sale once your details are finished" (`gateCopy.ts`). Fine wording, but the list behind it is long and mostly not needed to take money.

### 4. Payouts (read from code)
- Stripe Connect card: "Sell tickets for this night / Set up payouts", three states (none, half, waiting), owner-only; managers see a "ask the owner" note.
- Matches the owner rule: ticket selling needs payout details first. The page itself should not wait for payouts.

## Dead ends and nonsense, ranked by tickets per week
1. Invite wall (most organisers never get past name and city). Highest.
2. Gate list (~13 items) between "page live" and "first ticket on sale".
3. Dancer questions in the organiser path; role asked twice; organiser word absent after sign-up.
4. Typed input lost on the photo detour (breaks the "never lose typed input" rule).
5. City asked twice; /for-organisers sign-in state wrong.
6. Join as an organiser = WhatsApp, not the product.

## ONE proposal (direction, not yet agreed)
Path: /organisers "Start your page" -> email + code -> name + city (city remembered, once) -> page LIVE at once -> big card "Sell tickets: set up payouts" -> first event -> tickets on sale after Stripe is connected.
- Organiser choice at sign-up skips dancer-only questions; photo optional until she wants one.
- Gate cut to what taking money needs: payout details + page name + contact. Rest becomes a nudge list, never a block.
- Turn the existing door on (`door`, `door_open_to_all`) after review; hidden-until-first-event rule from S5 (D3) stays so empty pages do not clutter the directory.
- Money/stored-data flags for owner: which items the gate keeps; whether pages are hidden until a published event.

## Walked past the wall (2026-12-06, test page, allowlist arm)
- Create = name + city, page LIVE at once. Then onboarding, one question per screen with a % bar: phone (skippable), kind of page, one link (required), logo (REQUIRED), first name, PHOTO (required), how you dance, NATIONALITY (required), languages, do you teach, about. Ends "3 things left" at 67%, then Home: "Add your first night".
- Dancer-card questions (dance role, nationality, photo) sit inside an organiser path: 12 steps before Home.
- Create a night, 4 steps: kind -> name/date/venue/flyer -> tickets -> "Ready to go live?" (needs venue, date, start+end, flyer, how dancers pay). Save as draft works.
- Paid tickets opens a Price sheet: "Sell tickets in the app ... Connect Stripe", plus other ways (pay at door, bank transfer, cash, free). This is the payout gate and it is clear.
- BUG: a date typed by keyboard showed "Not set" on the review step.
- BUG: choosing Paid tickets then Done left the summary at "Free, at the door or tickets".
- Re-entering onboarding restarts at "Let's go" / phone (answers kept).

## Not verified / needs owner
- Stripe Connect flow itself, real ticket sale: not walked (real account / money).
- Walk was in this PC's Chrome at a wide viewport, not 390x844 on Dell/Acer (owner override).
- Test page ZZ Walker Test and allowlist row dcd56229-... remain in prod until this PR is done; then deleted after a snapshot.
- Phone mockup of the proposal: ~/.claude/plans/organiser-walk/proposal-mockup.html (repo write blocked by build gate).

## Walk part 2 (2026-12-06, this PC's Chrome at 390x844, owner override; test page ZZ Walker Test)
Owner click: no real Stripe account (Connect, buy, orders, payouts stay read-from-code only, NOT walked).
- Weekly kind: name -> first date -> place (real venue list, search box) -> flyer -> times -> tickets -> "Ready to go live?". Works, but:
  - Times sit under "Doors / Party, no times yet / Change", opening a sheet called "Sessions" (title, type, starts, ends). Name does not say "times". Picking a type (Party) shrinks the sheet, so the layout jumps under the finger.
  - Date box: tapping the middle of the box and typing 8 digits gave year 12027 (no warning). The "Friday 8 January 2027" line under it is what saves you.
  - Repeats sheet is clear ("Every Friday, keeps going"). Pick-a-day error shown in red before any tap.
- BUG (dead end): with every field filled, "Go live" is greyed ("Go live needs how dancers pay") although the Price line already reads "Free, at the door or tickets". A default that looks chosen does not count.
- BUG (dead end, contradicts "Save draft works now"): Save as draft opens "A few details first: Languages, Your Instagram, Do you DJ? (3 things left)" with Continue / Not now. Not now returns to the review with typed input kept, but nothing is saved. Dancer-card questions block an organiser from saving a draft night. Shot: img/weekly-draft-blocked.jpg.
- Not walked: Festival kind, claim route, sign-up at 390x844, go live (would publish a public event), Stripe Connect, dancer buy, orders, payouts.

### Festival kind (walked 2026-12-06)
- Same form as One date: one Date box only (no end date for a multi-day festival) and a "Party, no times yet" label on a workshop/festival.

### Stripe, buy, orders, payouts (read from code by helper agent, NOT walked; server-side checkout refusal not verified in this repo)
- Return from Stripe goes to `you/get-paid?stripe=return|refresh` (`p3/tickets/paths.ts:7-11`). States: none, started, waiting, connected (`ticketModel.ts:140`).
- DEAD END: no "restricted" state. `requirements`, `disabled_reason`, `payouts_enabled` are never used, so a restricted or disabled account shows "Stripe is checking" forever.
- Copy clash: hub says "about 5 minutes" (`model.ts:180`), elsewhere "About 10 minutes" (`ticketModel.ts:147`). "No commission from us" sits beside booking fees (`r4MoneyModel.ts:6`).
- Polling after return runs 30s then "Still checking" + "Check again"; a `refresh` arrival does not poll.
- Paid ticket cannot go on sale until Stripe is connected (`ticketModel.ts:333-338`). Matches the owner rule.
- Dancer: if the server says `organiser_not_onboarded`, buy is disabled with "The organiser cannot take payments yet. Contact the organiser for tickets." (`ticketCheckoutModel.ts:368`): dead end for the dancer.
- Orders ("Who bought") and money live per night inside Tickets (`R4Tickets.tsx:185-191`). No standalone payouts view; money sheet ends "Payout date and amount: coming soon." (`R4Tickets.tsx:130-138`): organisers cannot see when they get paid. Managers get no explanation why the money row is missing.

## Walk part 4: Go live, claim route (2026-12-06, this PC's Chrome at 390 wide, owner override of the Dell rule, test page ZZ Walker Test, no Stripe, no Ask-to-join tapped)
Claim route (read only): search "Bachata", tap a result. Sheet says "X already has a team / You can ask to join" or "Is X yours? We have no email for this page. Ask to join and we will check." Both end only in "Ask to join". No claim-with-proof path. "Not this one" dismisses.

Go live, One date, Free with a list, fully filled (name, date, venue, flyer, times):
- DEAD END (worst): "Go live" opens "A few details first" (Languages, Your Instagram, Do you DJ?). Continue walks the dancer-profile questions (re-asks answered ones such as Do you teach, About). After the last answer: "All done" -> "Go to Home" -> Home says "Add your first night". The night is NOT saved and NOT live (checked with prod-sql.mjs --read on event_series_p5 by name: no row). The organiser must rebuild all 4 steps from step 1. The draft lives only in the page; leaving loses it. The same loss follows "Not now" then leaving, and the earlier draft-save block.
- Languages was called optional in onboarding yet blocks Go live.
- "Your Instagram" jumps to the full dancer editor (/app/me/edit?focus=instagram): different look, long form, error on a first empty save, no way back to the night.
- Places box is disabled ("set by the team for now") for Free with a list: the organiser cannot size the list.
- Times typed with the keyboard into the Sessions sheet did not stick ("Party, no times yet" stayed); Go live then says "needs a start and end on every session". Setting the time fields as whole values worked. Same family as the date-typing bug above.
- Free with a list: summary shows only "Free".
- Typing a new URL on the review step shows a browser "Leave site?" prompt (draft is unsaved); the in-app Back link does not warn.

Proposed fix order (tickets per week): (1) Go live saves the night first, then asks profile questions as a nudge after it is live; (2) drop dancer-card questions from the Go live gate; (3) autosave the night as a draft at each step; (4) keyboard time/date entry.
