# BRIEF: sign-in step 1 must fit the owner's real phone (PR3, follow-up to #2707)

Repo: Website. NEW branch claude/signin-fit from main, one PR, no new switch. Design: owner-approved prototype https://claude.ai/artifact/AB7LxKk4xq9guXLKBizC11 (dark only); colours are already right on live, do NOT change colours.
Size: 3 files, 120 lines max (src/pages/Auth.tsx, src/components/layout/FocusHeader.tsx only if needed, one test under tests/client/).

## Owner evidence (live /auth?mode=signup on the owner's Android phone, Chrome with address bar and nav bar)
The real visible page area is about 390 x 700 CSS px (not 844). Step 1 "What do you do?" shows header row "Not now", logo, "Join the community", subtitle, tabs, progress, card title, then role cards at about 71 CSS px each: only Dancer, Organiser, Teacher, DJ are visible and the card is cut off at DJ; the Continue button is below the fold. Owner rule: step 1 must fit WITHOUT scrolling, Continue button included.

## INVENTORY first (before building)
Write INVENTORY.md in the PR (not committed to app code paths): every role in SIGNUP_ROLE_OPTIONS, every element on step 1 (header, logo, title, subtitle, tabs, progress, card title, role cards, Continue), their current heights (file:line cited from Auth.tsx, FocusHeader.tsx, and the role card classes), and any GAP between the current Website and the prototype. End with a coverage count (elements listed / elements changed).

## Change
Make step 1 (role step, signup, data-testid signup-roles-step) fit in 390 x 640 CSS px including the Continue button, with room for every role in SIGNUP_ROLE_OPTIONS (read the list; do not assume 4).
- Roles become a compact list: one line per role (icon, title, check box), the long description line is removed from the card (keep the words as the button's aria-description/title). Card min-height 48px, gap 8px. If there are 5+ roles use a 2-column grid of 56px cards instead.
- Drop the "Three quick steps, then we email you a code." subtitle on step 1 only; shrink the logo on /auth to 40px; tighten vertical padding of the page and card (12px).
- Keep Continue sticky-free, directly under the roles, min-height 48px.
- Step 2/3 (email, code) layouts must not get worse: do not touch them beyond shared spacing classes.
- Add the arithmetic to the PR body: sum of heights top to bottom, must be <= 640.
Test (tests/client/): render step 1 and assert every role renders with its title, no description paragraph inside the card, Continue present; existing Auth*.test.tsx and authSigninPolish.test.tsx must pass (update only assertions that checked the removed description text).

## Rules
HTML entities in JSX. Files over 2 KB via scripts/safe-edit.py. Run npm run check:mojibake, tsc on touched files. PR body must have the labelled Verified/Phone QA lines from the dispatch text. Final commit subject ends with the worker-done marker. Do not merge.
