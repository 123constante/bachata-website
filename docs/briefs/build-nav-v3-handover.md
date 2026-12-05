# build-nav-v3 handover

**Header-height assumptions NOT moved to `--app-header-h` (scope cap: max 2 extra files).**
These still say 60px and, with navV3 on, would pin UNDER the 114px phone header when scrolled:
- `src/modules/event-page/bento/BentoPage.tsx:764,779` (`sticky top-[60px]`, event cancelled/notice bars)
- `src/components/BottomNav.tsx:56` (`sticky top-[60px]`; only rendered when homePolish is OFF)
- `src/components/profile/ProfileEntryRouter.tsx:135` (`sticky top-[60px]`)
- `src/components/seo/classes/ClassesTwoDoors.tsx:172` (`sticky top-[60px]`, `scroll-mt-[60px]`)
- `src/components/search/HeaderSearch.tsx:293,297` (old omnibox; not reachable on phone with navV3 + searchV5)
- `src/components/layout/GlobalLayout.tsx:272` (decorative fixed background `top-[101px]`, cosmetic only)
- `src/components/layout/FocusHeader.tsx` (own 60px header; spacer var stays 60px there since NavV3Bar is not mounted)
Next step: one more slice pointing each at `var(--app-header-h,60px)`.

## PR body (open with: title "feat(nav): two-row phone header, flag navV3 OFF")

## Summary
- New flag `navV3` (`VITE_ENABLE_NAV_V3`, default OFF). When on, phones get the two-row header from `docs/design/nav-v3-mockup.html.md` (brief/build-nav-v3): row 1 logo (48px), row 2 Search, Tickets, Map, Dancers, Profile, Menu (66px). Header 114px on phone.
- navV3 sits on top of navV2 (no fork): `v2 = navV2 || navV3`; computer layout = navV2 computer bar; `menuV2On` also accepts navV3.
- One CSS variable `--app-header-h` (unset = 60px fallback; NavV3Bar's style block sets 114px below md). Read by: `#app-header` height (flag on only), AppChrome spacer, GlobalLayout breadcrumb bar and sticky subheader.
- Flag OFF: header class strings byte-identical; spacer/breadcrumb values resolve to 60px / 101px as today.

Files: `src/lib/featureFlags.ts`, `src/components/NavV3Bar.tsx` (new), `src/components/GlobalHeader.tsx`, `src/components/AppChrome.tsx` (1 line), `src/components/layout/GlobalLayout.tsx` (2 lines), `src/components/__tests__/navV3Bar.test.tsx` (new).

Known follow-ups: sticky offsets listed at the top of `docs/briefs/build-nav-v3-handover.md`; on `/event/:id` the phone row 1 shows the logo (mockup), so the navV2 "All events" back link is not on phone with navV3; Search needs searchV5 on (same as the navV2 phone search; `openSearch` is inert otherwise).

## Verified on real data
- Shapes surveyed: read-only counts on prod cities (320 cities, longest slug 29 chars, 0 empty slugs) for the Map href; dev server against prod data (anon key) walked home, /dancers, /parties, /account, an /event page.
- Checks run: vitest navV3Bar (14 cases: flag off, order, 5 auth states incl. signinHint subdomain and resolving/unavailable, 4 slug shapes incl. null/empty/long, search + menu taps, CSS values, height consumers) + GlobalHeader navV2/SignIn + menuSheetV2 + layout tests: 99 pass; tsc 0 errors; check:mojibake clean; npm run lint: 4 links red, all pre-existing on main and in files this PR does not touch (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing).
- NOT verified: pre-ship timed out at 10 min in the sandbox (unit suite; only failures seen were live-DB contract tests and integrityCouldNotRun, which need secrets the sandbox lacks); signed-in walk (organiserSelfServe was off in the walk env, so Profile went to /account); real-device test; Vercel preview URL (api.vercel.com blocked by the sandbox proxy); sticky bars listed above.

## Phone QA
- Sizes checked: 390x844 (flag on), 1280x800 (computer, navV2 bar unchanged at 60px)
- Walked: home, /dancers, /parties (breadcrumb clears header), /account, /event/daytimebachatasocial; Menu tap opens sheet; Search tap opens overlay; no horizontal scroll (scrollWidth 390); six buttons 54x58 at x=10..326.
- Not verified: 360px width, signed-in Profile, sticky event bars when scrolled, reduced-motion on a real phone (asserted in CSS only).

## Tap table
| button | destination | mockup/OLD |
|---|---|---|
| Logo | city home (`buildCityPath(citySlug)`) | mockup |
| Search | search overlay (`useSearch().openSearch`, needs searchV5) | mockup |
| Tickets | `/account/my-tickets` | mockup |
| Map | `/city/<slug or london-gb>/map` | mockup |
| Dancers | `/dancers` | mockup |
| Profile | signed in `/account`; signinHint subdomain `https://www.bachatacalendar.co.uk/account`; signed out `/auth?mode=signin&returnTo=...`; resolving/unavailable `/account` | mockup |
| Menu | MenuSheet (V2 when menuV2) | mockup |

## Status
- tsc run on the final commit: 0 errors in branch files.
- PR: NOT opened by the worker (dispatch forbids `gh api`, gh porcelain is refused). Orchestrator: open it with the body above.
