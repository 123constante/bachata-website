# Handover: organiser photo header (dt_3c03813abd5c)

Branch `claude/organiser-photo-header`. Brief: `brief/organiser-photo-header:docs/briefs/BRIEF-organiser-photo-header.md`.
Switch `organiserPhotoHeader` (`VITE_ENABLE_ORGANISER_PHOTO_HEADER`), OFF at merge.

## Done
- `src/lib/featureFlags.ts`: flag line next to `organiserDraftV2`.
- `src/pages/OrganiserHeroM.tsx`: new mobile hero (square picture: cover for ratio 0.85-1.2, whole logo over a blurred copy otherwise, gold initials for no logo or a failed image; parallax at half speed, faded by 420px, computed from the current scroll on mount and on every scroll via rAF; static under reduced motion; no `position: fixed`).
- `src/pages/OrganiserProfile.tsx`: hook-up. ON + mobile: the new hero replaces the mobile block; the HERO_BG layer and EQ bars are not rendered; header background plain #0C0A0D. Desktop, not-found, error and everything below the hero untouched.
- `src/pages/__tests__/OrganiserHeroM.matrix.test.tsx`: 32 cases (list in the PR body).

## Left / next steps
- **PR not opened by the worker**: the routine forbids `gh api` and the GitHub MCP was unreachable. Open it from this branch with the body below.
- Owner/checker: compare against the reference pictures; walk a real phone with the flag on in a preview env.
- Font: spec says `Fraunces, Georgia, serif` for name and initials; used as specified (spec wins over the site's Cormorant).
- "more": kept the EXISTING behaviour (150-char cut, inline More / Show less) as the brief says, not the mockup's CSS 3-line clamp with a separate centred button.

## PR body

```
## Summary
Mobile photo header (Linktree style) on the public organiser page, behind `organiserPhotoHeader` (`VITE_ENABLE_ORGANISER_PHOTO_HEADER`), OFF at merge. 4 code files + this handover (5 files, under 400 lines).
Spec vs brief: name and initials use the spec font `Fraunces, Georgia, serif`; bio uses the spec style (14px/1.4, #C9BFB2) with the existing More behaviour kept, per the brief.

## Inventory
| Current mobile hero element | Flag ON | Spec case(s) |
|---|---|---|
| AvatarCircle 104px | full-width square picture: cover / contain over blurred copy / gold initials | square-logo, strength-flow, salsateca, la-fabrica, sensual-uk, bachazouk-uk, no-logo |
| eip slot photo | box at right 12 / bottom 12 of the picture top, sibling of the moving layer, z 3 | manager-pencils, no-logo-manager |
| eip slot meta (+ metaLine) | first item of the chips row | all |
| eip slot name | beside the h1 | manager-pencils, manager-long-name-plus-badges |
| eip slot about / about-empty | under the bio, same condition | manager-pencils, no-logo-manager |
| FullProfileMark | same condition and words, chips row | manager-long-name-plus-badges |
| ManagedBadge | same condition and words, chips row | manager-long-name-plus-badges |
| heroShown / heroMore | kept as is; paragraph restyled to spec | manager-long-name-plus-badges, square-logo |
| nameRef | on the new h1 | manager-pencils |
| EQ bars (organiserHeroEq) | not rendered | all |
| wave svg | not rendered | all |
| useAverageColor / HERO_BG layer | layer not rendered; hook still feeds the fade below the hero (out of scope) | all |
| scroll parallax + fade | new | scrolled |

coverage: covered 13 of 13, GAP 0

## Verified
- Switch OFF: rendered page HTML byte-identical to main for mobile visitor, desktop visitor, undefined-width visitor and mobile owner (local render diff of main vs branch).
- Matrix test `OrganiserHeroM.matrix.test.tsx` (32 green): photo mode for 1409x1409, 278x247, 1566x305, 131x73, 498x303, 350x124, tall-ish 300x400, no size; whole-logo until loaded with the same box; no logo; broken image URL; parallax mapping; scroll restored to 600 on mount = faded, no jump; reduced motion = no transform and full opacity; scroll event updates; switch OFF old hero; desktop branch unchanged; switch ON no EQ/wave/Share; very long name 34px wraps; normal name 40px; long bio More; no bio; marks none / Managed only / Full profile only / both; visitor no pencils; owner pencils at scroll 0 and 210 outside the picture layer, 44px.
- Related suites: src/pages/__tests__, src/modules/profile, src/modules/organiser/edit-in-place: 82 files, 2372 tests green.
- tsc -p tsconfig.app.json --noEmit: 0 errors. check:mojibake clean.

## Not verified
- Full `npm run pre-ship`, `npm run lint` chain, e2e smoke and perf budget were not run locally (context budget).
- Real page with the flag ON in a browser: the local dev server's SSR Supabase fetch fails in this sandbox, and the logo host is blocked, so the walk used a harness of the real component with stand-in logos at the real prod sizes.

## Verified on real data
- Shapes surveyed: read-only counts on prod organiser_profiles: 54 organisers, 51 with a logo (49 on media.bachatacalendar.co.uk, 2 on Supabase storage, 0 SVG), 44 with no bio, 2 bios over 150 chars, longest name 34 chars (0 at 70+), 6 names of 25+ chars; logo sizes per brief 1409 square, 1566x305, 131x73, 498x303, 278x247, 350x124.
- Checks run: matrix vitest (32), related suites (2372), switch-OFF byte diff vs main, tsc app config 0 errors, check:mojibake, browser walk at 390x844 of the component with real organiser names and bios.
- NOT verified: real logo pixels (host blocked in the sandbox), full page with the flag on, pre-ship/lint/e2e/perf locally.

## Phone QA
- Sizes checked: 390x844 (Chromium mobile emulation, harness of the real component)
- Walked: 8 real organisers' names and bios at each real logo size, no logo, broken image, very long name with Full profile + Managed + owner pencils, owner pencils tapped at scroll 0 and 260, scroll restore at 600, reduced motion; name top at y=310 as in the spec; no horizontal scroll.
- Not verified: a real phone; the full page with the flag on; real logo pixels; comparison with the reference pictures (owner side).
```
