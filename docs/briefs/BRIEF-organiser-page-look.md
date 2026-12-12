# BRIEF organiser page: new look on phones

Size: 5 source files plus their tests, 400 lines.
Brief-version: 1
Branch: `claude/organiser-page-look` (from current main; open ONE PR; do not merge). No switch: look-only.
Spec: `docs/design/organiser-look/spec.md` on branch `brief/organiser-page-look` (`git fetch origin brief/organiser-page-look && git show origin/brief/organiser-page-look:docs/design/organiser-look/spec.md`). It is the frozen mockup's own CSS. Its values win over this text.
HTML entities in JSX; explicit px. Files over 2 KB: edit via scripts/safe-edit.py.

## Rule for every change
Phones only (under 768px). At 768px and wider the page must be pixel-identical to today. The server renders the desktop layout first, so shared sections are restyled with a CSS media query `@media (max-width: 767px)`, NOT with a new JS width check. `OrganiserHeroM` is already phone-only, so change it directly. New look applies only when flag `organiserPhotoHeader` is on (it is on in production): hang the CSS off a class (`org-look`) on the page's `<article>`, set from the flag, not from `isMobile`.

## Inventory first
Scratchpad `INVENTORY.md` (not committed): each item below, spec line next to live file:line. End `coverage: covered N of 12, GAP K`. A GAP you cannot close: STOP and say so.

## Changes
1. `src/pages/OrganiserHeroM.tsx` + its caller: name in the gold gradient (no text shadow). Directly under the name one white line `City &middot; Category` (that order; one value if the other is missing; none if both). Today's gold eyebrow line and the "Managed by the organiser" badge are not drawn. The `FullProfileMark` stays where it is when true. The organiser's own view (`eip`) keeps its city/category chips and pencils and gets NO white line.
2. Bio: when `hero.fallback` (empty bio) draw no bio paragraph under the white line. A real bio and its More button stay, centred.
3. Hero text box fades from transparent to `#2a1611`; everything below is `#2a1611`: article, page ancestors, the area around "Something wrong on this page", and the loading skeleton. Header/photo stays `#0C0A0D` at the top. No black bands.
4. The two brand-tint `aria-hidden` layers under the header are not shown on phones.
5. No divider lines between sections (stats, contacts, team bottom borders; the `org-lower-rule`). Borders inside cards stay.
6. Sections (contacts, team, claim card, Next events, Past events): margin 0, 28px top and bottom; claim card margin 10px 14px.
7. One shared title style (class `org-title`): "Get in touch", "The team" (was "Team"; desktop keeps "Team"), "Next events", "Past events" / "Recently hosted", "Just getting started".
8. Team list: centred wrapping row, 12px gap, each person 100px wide.
9. Contacts: one gold-edged card, rows split by a faint line, value 600 weight on one line with ellipsis, 16px gold up-right arrow after the value, no underline. Copy still copies the FULL value. Desktop keeps wrapping and no arrow.
10. Failed contacts line: centred. Failed team: title "The team" above the centred message.
11. Browser bar: on phones, while this page is mounted, `meta[name="theme-color"]` is `#2a1611`; restore the old value on unmount.
12. Not-found and read-error screens: unchanged. Event cards, past list, claim logic, edit pencils, save behaviour: unchanged.

## Files
`src/pages/OrganiserProfile.tsx`, `src/pages/OrganiserHeroM.tsx`, `src/modules/profile/OrganiserGetInTouch.tsx`, `src/modules/profile/OrganiserTeamSection.tsx`, new `src/pages/organiserPhoneLook.css`, plus tests. More than that or over 400 lines: STOP.

## Tests
Cover: white line order and missing-value cases; no badge in `OrganiserHeroM` for visitors; own view keeps chips and has no white line; contact copy value unchanged when long. Update old expectations in `src/pages/__tests__/OrganiserHeroM.matrix.test.tsx`, `PublicClaimCard.test.tsx`, `ownership.matrix.test.tsx`, `organiserPage.matrix.test.tsx`, `orgTeamSectionEmpty.test.tsx`, `OrganiserProfile*.matrix.test.tsx`, and check `tests/e2e/organiser-public-claim.real-supabase.spec.ts` for a phone-width badge expectation.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile src/modules/organiser` green; `npm run lint` links green; mojibake clean; push; open the PR with body from `.github/pull_request_template.md`; handover `docs/handover/organiser-page-look.md` with TAP TABLE (control | destination | prototype/OLD) and honest Verified / Not verified. Last commit subject must end with the done marker from the ticket.
