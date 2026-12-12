# BRIEF organiser page phone look 2 of 2: contacts and team

Size: 5 files, 200 lines.
Brief-version: 2
Branch: `claude/organiser-page-look` (part 1 is already on it; fetch and continue there). PR #3067 is already open for this branch: update its body (from `.github/pull_request_template.md`) to cover both parts, do not open a second one; do not merge.
Spec: `docs/design/organiser-look/spec.md` on branch `brief/organiser-page-look` (`git fetch origin brief/organiser-page-look && git show origin/brief/organiser-page-look:docs/design/organiser-look/spec.md`). It is the frozen mockup's own CSS. Its values win over this text.
HTML entities in JSX; explicit px. Files over 2 KB: edit via scripts/safe-edit.py.

## Rule for every change
Phones only (under 768px). At 768px and wider the page must be pixel-identical to today. The server renders the desktop layout first, so shared sections are restyled with a CSS media query `@media (max-width: 767px)`, NOT with a new JS width check. `OrganiserHeroM` is already phone-only, so change it directly. New look applies only when flag `organiserPhotoHeader` is on (it is on in production): hang the CSS off a class (`org-look`) on the page's `<article>`, set from the flag, not from `isMobile`.

## Inventory first
Scratchpad `INVENTORY.md` (not committed): each item below, spec line next to live file:line. End `coverage: covered N of 4, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: the contact rows (copy button stays) -- src/modules/profile/OrganiserGetInTouch.tsx
- extends: the team grid and its title -- src/modules/profile/OrganiserTeamSection.tsx

## Changes
7. One shared title style (class `org-title`): "Get in touch", "The team" (was "Team"; desktop keeps "Team"), "Next events", "Past events" / "Recently hosted", "Just getting started".
8. Team list: centred wrapping row, 12px gap, each person 100px wide.
9. Contacts: one gold-edged card, rows split by a faint line, value 600 weight on one line with ellipsis, 16px gold up-right arrow after the value, no underline. Copy still copies the FULL value. Desktop keeps wrapping and no arrow.
10. Failed contacts line: centred. Failed team: title "The team" above the centred message.
(Item 7: only "Get in touch" and "The team" here; reuse the `org-title` class part 1 defined.)

## Files
`src/modules/profile/OrganiserGetInTouch.tsx`, `src/modules/profile/OrganiserTeamSection.tsx`, `src/pages/organiserPhoneLook.css`, plus at most 2 test files. More than 5 files or 200 lines: STOP and say which.

## Tests
Copy value unchanged when the handle is long; failed contacts and failed team still say what failed and keep Try again. Update expectations in `organiserPage.matrix.test.tsx` and `orgTeamSectionEmpty.test.tsx`.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile src/modules/organiser` green; lint links green; mojibake clean; push; update PR #3067; handover `docs/handover/organiser-page-look.md` with TAP TABLE (control | destination | prototype/OLD) and honest Verified / Not verified. Last commit subject must end with the done marker from the ticket.
