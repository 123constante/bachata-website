# Brief: teacher way in, part 1 of 2: entry and claim (website)

Repo 123constante/bachata-website, branch `claude/teacher-way-in-entry`, from fresh origin/main. One branch = one PR.

Model: opus

## Why (owner, 2026-12-27: "build this")
A teacher arrives, finds their own listed page, proves their email with a code and owns it at once. The approved drawing is FROZEN.

## Start
Bring branch `claude/teacher-way-in-draw` into yours first. It holds the drawing: `prototype/teacher-way-in/` (screens `views/Journey.tsx`, claim box in `views/TeacherPage.tsx`, order and states in `main.tsx`). Exact sizes and text: `docs/briefs/specs-teacher-way-in/*.json` on branch `brief/teacher-way-in-entry`.

## Screen files move, never rewritten
Copy `views/Journey.tsx` unchanged to `src/modules/teacher-way-in/views/Journey.tsx` (small additions allowed; do not restyle or reword). The claim box and "This is your page" box move from `TeacherPage.tsx` unchanged into the live teacher page. Data and state go in your own files. The inline CSS in `main.tsx` that targets `.dancer-app[data-look=poster] button.poster-signup-q` / `-o` belongs to the screens: keep it in a CSS file of the module.

## Database (live on prod; signatures and refusal codes: `docs/handover/teacher-claim-db-pr-body.md` on main of 123constante/bachata-admin)
`search_unclaimed_teachers_v1(p_query)` (call with POST, 2+ characters, debounce), `teacher_page_state_v1(p_profile_id)`, `claim_listed_profile_v1(p_profile_id, p_role='teaching')`, `report_teacher_page_taken_v1(p_profile_id)`. The role is a parameter of your code too: DJs reuse it next. Never touch `profile_claims`, the Instagram-handle claim or `claim_dancer_profile(uuid)`. No migrations in this repo. If the generated types lack a function, add the type the way the repo already does for new RPCs.

## Build
1. Flag `teacherWayIn` = `VITE_ENABLE_TEACHER_WAY_IN === 'true'` in `src/lib/featureFlags.ts`, default off, expiry 2027-01-24, registered wherever the repo registers flags. Off = nothing changes for a visitor: no popup, no box, no route, links as today.
2. Route `/teach`: find yourself, "is this you?", page taken (report), email code. Reuse the existing email-code sign-in (`useEmailCodeSignIn` and its parts) and the existing funnel counting pattern. A signed-in person skips the code step and claims after "Yes". Refusal codes: `already_hold_page` = the drawn "You already have a page" line; `taken` = the taken screen; the rest a plain line that offers "Message us" (the site's existing WhatsApp contact). Claim only after the code is verified; the existing auto-claim at sign-in may run first, so `already_mine` and `already_hold_page` must be handled.
3. Home popup: signed out only, after 5 seconds on the home page, once per browser (stored like `JoinAsk`, blocked storage safe). Close = home as today. "Join free" goes where JoinAsk's goes; "I teach: get my page" goes to `/teach`. Focus and Escape as the repo's other dialogs do. Do not remove JoinAsk.
4. Live teacher page: `free` shows the claim box (tap = `/teach` at "is this you?" for that profile); `mine` shows "This is your page"; `taken`, `unavailable`, error or loading show neither. "Edit my page" goes to the existing teacher editor.
5. Links open `/teach` when the flag is on: /teachers "You? Join free" card, "Add your styles" (both places) and the FAQ answer; the "Request a listing" form on /teachers is replaced by a link "I'm not listed" to `/teach`.

## Hand-off to part 2 (part 2 builds `/teach/questions`; do not build it)
Write `sessionStorage['teach.draft'] = {v:1, role:'teaching', listed:boolean, profileId:string|null, claimId:string|null, name:string, city:string}` through one small typed module (`src/modules/teacher-way-in/draft.ts`), then navigate to `/teach/questions`. Listed: after a successful claim (`claimId` set). Not listed: after the code is verified, `listed:false`, `profileId:null`, `name` = the typed search text. With no `/teach/questions` route yet this lands on not-found; that is expected while the flag is off.

## Tests
Flag off = nothing visible. Popup: signed in never, once only. Search not called under 2 characters. Claim not called before the email is verified. Each refusal code shows its line. Taken page = no claim call. Page box per state. Draft written exactly once per success. Typed search, email and words survive an error, reload and phone Back (Back goes one step, never off the site).

## Gates
Every CI job green, unit tests, `tsc`, no sideways spill at 320 wide, screens match the specs at 390x844. PR body from the template with Verified / Not verified. Leave the PR unmerged.

Brief-version: 2
Size: 12 files, 1200 lines

## Files
- src/modules/teacher-way-in/views/Journey.tsx
- src/modules/teacher-way-in/TeachPage.tsx
- src/modules/teacher-way-in/draft.ts
- src/modules/teacher-way-in/api.ts
- src/modules/teacher-way-in/HomeJoinPopup.tsx
- src/modules/teacher-way-in/PageClaimBox.tsx
- src/lib/featureFlags.ts
- src/components/AnimatedRoutes.tsx
- src/pages/Index.tsx
- src/pages/TeacherProfile.tsx
- src/pages/Teachers.tsx
- src/modules/teachers-directory/TeachersScreen.tsx

## Six situations
- Signed out: search, page state and popup work; claim and report only after the email code.
- No signal: stay on the step, plain message and Retry, nothing typed is lost.
- Reload or Back: same step with answers kept; Back goes one step.
- Second save: the same claim or report again is a success with no second message; the button is disabled while busy.
- Account type: new, dancer, organiser and already-linked each handled as above; admin is a normal member here.
- Off or not loaded: flag off = site unchanged; a failed page-state read shows no box.

## What main lacks
- Main has no `/teach` route, no teacher door on home, no "Is this you?" on a teacher page, and no `src/modules/teacher-way-in/`. -- grep: teacherWayIn
