# Handover: organiser page new look, top half (job 1 of 2)

Ticket dt_c9bcafee706e. Branch `claude/organiser-page-look`. Brief: `docs/briefs/organiser-page-look.md` on `brief/organiser-page-look`. Drawing: `prototype/organiser-page/`.
The bot opens the PR from the push. This session could not edit a PR (no `gh api`, and `gh pr` is refused), so the PR text is below, ready to paste.

## Done
Top, stats, Contact card, team, claim line, report link, failure lines, computer two-column view. All in the six files of the brief plus tests.

## For job 2 (event sections)
- Titles already use `.org-title`. Put new styles in `src/pages/organiserPhoneLook.css` under `.org-page`.
- Still the old look on purpose: ticket cards, month dividers, past stubs, the line above Past events, "Couldn't load dates / past dates", the "No dates announced" box. Their side padding is still 14px (`SEC_PAD`).
- "Events hosted" is the length of the past list. Once a multi-day event is merged into one, the stat follows by itself. "Next night" reads the upcoming list the same way.
- `organiserStats.ts` still works out its own "Nights hosted" (5 and up). The page ignores it (`posterStats`). It was off-limits here.
- `fetchOrganiserFullProfile` and its key in `organiserPublicProfile.ts` are now used by tests only. Also off-limits here; safe to remove later.

## State
- tsc run on b3d40cd: 0 errors in branch files.
- Not verified: live production data, a real phone, the Vercel preview, saving from the owner's editors, an independent review.

## Next
1. Paste the PR text below into the PR, add the preview URL.
2. Independent review.
3. Job 2, brief `docs/briefs/organiser-page-events.md` on `brief/organiser-page-look`, on this same branch.

## PR text

## Summary
New look for the top half of `/organisers/:id`, from the drawing in `prototype/organiser-page/`: cream on dark brown, gold titles, DM Serif Display name, Oswald numbers. Job 2 does the event sections on this same branch.

- **Top:** logo tile (initials when there is none), name, city and type, Managed badge, two lines of About with More.
- **Stats:** Next night, Events hosted (from 1 up), Since.
- **Contact:** one card with WhatsApp, Call, Instagram, Website. No Copy buttons, no email.
- **Team:** centred faces. Claim line now sits under Past events.
- **Computer (1024px and up):** two columns, as drawn.
- **One layout** replaces the three old tops, so the look no longer depends on `organiserPhotoHeader`. The flag and its `org-look` class stay.

## Inventory
Top-half items covered: top, stats, contact, team, claim card, owner tools, page colours (7 of 9). Not covered, job 2: Next events, Past events.

## Differences from the drawing
- **Whole page failed:** the drawing hides Contact. Here Instagram and Website stay when they did load (FEATURE.md "the rest still works").
- **Owner's view:** the year, type and city chips with their pencils stay where the drawing shows the plain town line, so no edit control is lost. Complete your page, Contact and Your links keep today's design.
- **Long web address:** cut at three lines. The longest stored one is 244 characters; the link keeps all of it.
- **Initials** are two letters, as today (D7). The drawing shows three.
- **"Claim it" when signed in** opens the same claim or request panel as before, through the same card.

## Tests changed, and why
- `OrganiserHeroM.matrix`, `OrganiserHeroOneLine`: the old round top, separate computer top and scroll fade are gone, so those cases now check the one new top.
- `organiserPage.matrix`: new titles, Call row, no Copy, no email, Events hosted from 1 up, one line when the whole page fails.
- `OrganiserProfileEmpty`, `heroMetaLine`, `imgLoadingTop`: email is never shown; town comes before type; the logo moved file.
- The two claim walks tap the new line first.

## Build rules
1. Saves: n/a, nothing new is saved.
2. Merge, erase, copy: n/a.
3. Loading, error, offline: `OrganiserProfile.newLook` (whole page) and `organiserPage.matrix` (every failure combination, visitor and owner).
4. Data shapes: `organiserPage.matrix`, `posterStats`, `contact rows`, `OrganiserHeroM.matrix`.
5. Changed words: old titles and labels searched in code and tests. `organiserStats.ts` still holds "Nights hosted", which this page no longer shows.
6. Typed input: n/a for new fields. The claim card stays mounted, so its note is kept as before.
7. Guards: n/a.

## Checks
| Job | Result here |
|---|---|
| unit-tests | 50,823 passed, 18 failed, none in files of this PR: 12 need the live database (4 `*.contract` files, no network here), 5 in `integrityCouldNotRun` (the sandbox has TypeScript installed globally), 1 in `onboardingPosterPhotoBio` that passes on its own |
| typecheck (tsc) | 0 errors |
| knip, mojibake, dancer-area isolation, integrity, legacy tables, legacy RPCs | pass |
| build, chunk cycles | pass |
| lint:architecture, check:images, rpc-typing, wallclock-brand, bundle-budget, lazy-route-css | red here, only on files this PR does not touch |
| first-load-requests | could not measure: no prerendered index.html in this build |
| e2e-smoke | only the public-page claim walk in `walk-organiser-doors` was run: pass. The rest was not run |

## Tap table
| Button | Goes to | Prototype or OLD |
|---|---|---|
| More / Show less | opens and closes About | prototype |
| Next night | scrolls to Next events | prototype |
| Message on WhatsApp, Instagram, Website | opens outside | prototype |
| Call | phone dialler | prototype |
| Try again (page, Contact, team) | asks again in place | prototype |
| Team face | person's page | prototype |
| Claim it | sign-in, or the claim panel in place | prototype |
| Tell us | WhatsApp report | prototype |
| Pencils, Add | today's editors, as drawn | prototype |

## Verified on real data
- Shapes surveyed: 55 live organisers, counts only, 2027-01-02. 47 with a public phone, 25 managed, 2 without a logo, 46 without a year, 46 without About, 23 without a website, 2 without Instagram, team sizes 0 to 2, longest name 34, longest website 244.
- Checks run: table-driven tests over those shapes; the real page in a browser against a local stand-in server with the same shapes; sizes, fonts and colours measured against the drawing's spec for two cases, all matching except a wider tap area on More and the team initials' weight.
- NOT verified: the page with live production data (the sandbox's Supabase address does not resolve), a real phone, and saving from the owner's editors.

## Phone QA
- Sizes checked: 390x844, 320x844, 820x900, 1280x900. Nothing spills sideways at any of them.
- Walked: full page, no phone, claimed with About, whole page failed, contact failed, team and past failed, nothing added yet, long web address, wide and square logo, owner's view; Claim it signed out to sign-in; the repo's claim walk (ask to join, claim, email code) at 390x844 and 320x568.
- Not verified: a real iPhone or Android, and the Vercel preview.

Preview: see the Vercel check on this PR.
