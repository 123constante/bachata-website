# BRIEF organiser page phone look 1 of 2: header, brown page, section spacing and titles

Size: 5 files, 300 lines.
Brief-version: 2
Branch: `claude/organiser-page-look` (from current main). Do NOT open a PR: part 2 adds to the same branch.
Spec: `docs/design/organiser-look/spec.md` on branch `brief/organiser-page-look` (`git fetch origin brief/organiser-page-look && git show origin/brief/organiser-page-look:docs/design/organiser-look/spec.md`). It is the frozen mockup's own CSS. Its values win over this text.
HTML entities in JSX; explicit px. Files over 2 KB: edit via scripts/safe-edit.py.

## Rule for every change
Phones only (under 768px). At 768px and wider the page must be pixel-identical to today. The server renders the desktop layout first, so shared sections are restyled with a CSS media query `@media (max-width: 767px)`, NOT with a new JS width check. `OrganiserHeroM` is already phone-only, so change it directly. New look applies only when flag `organiserPhotoHeader` is on (it is on in production): hang the CSS off a class (`org-look`) on the page's `<article>`, set from the flag, not from `isMobile`.

## Inventory first
Scratchpad `INVENTORY.md` (not committed): each item below, spec line next to live file:line. End `coverage: covered N of 9, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: the phone photo header with the gold name and white city line -- src/pages/OrganiserHeroM.tsx
- extends: the public page's article, section spacing and section titles -- src/pages/OrganiserProfile.tsx
- no phone-only stylesheet exists for this page (styles are inline)

## Changes
1. `src/pages/OrganiserHeroM.tsx` + its caller: name in the gold gradient (no text shadow). Directly under the name one white line `City &middot; Category` (that order; one value if the other is missing; none if both). Today's gold eyebrow line and the "Managed by the organiser" badge are not drawn. The `FullProfileMark` stays where it is when true. The organiser's own view (`eip`) keeps its city/category chips and pencils and gets NO white line.
2. Bio: when `hero.fallback` (empty bio) draw no bio paragraph under the white line. A real bio and its More button stay, centred.
3. Hero text box fades from transparent to `#2a1611`; everything below is `#2a1611`: article, page ancestors, the area around "Something wrong on this page", and the loading skeleton. Header/photo stays `#0C0A0D` at the top. No black bands.
4. The two brand-tint `aria-hidden` layers under the header are not shown on phones.
5. No divider lines between sections (stats, contacts, team bottom borders; the `org-lower-rule`). Borders inside cards stay.
6. Sections (contacts, team, claim card, Next events, Past events): margin 0, 28px top and bottom; claim card margin 10px 14px.
7. One shared title style (class `org-title`): "Get in touch", "The team" (was "Team"; desktop keeps "Team"), "Next events", "Past events" / "Recently hosted", "Just getting started".
11. Browser bar: on phones, while this page is mounted, `meta[name="theme-color"]` is `#2a1611`; restore the old value on unmount.
12. Not-found and read-error screens: unchanged. Event cards, past list, claim logic, edit pencils, save behaviour: unchanged.
(Item 7: the contacts and team titles belong to part 2; do "Next events", "Past events" / "Recently hosted" and "Just getting started" here, and define the `org-title` and `org-look` rules in the new CSS file.)

## Files
`src/pages/OrganiserProfile.tsx`, `src/pages/OrganiserHeroM.tsx`, new `src/pages/organiserPhoneLook.css`, plus at most 2 test files. More than 5 files or 300 lines: STOP and say which.

## Tests
White line order and missing-value cases; no badge in the phone hero for visitors; own view keeps chips and has no white line. Start from `src/pages/__tests__/OrganiserHeroM.matrix.test.tsx`; run `ownership.matrix.test.tsx` and `PublicClaimCard.test.tsx` too.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/organiser` green; mojibake clean; push; handover lines in the last commit body. Last commit subject must end with the done marker from the ticket.
