# Inventory: photo ask at sign-in (cream release 2)

It belongs in `docs/design/cream2-signin/INVENTORY.md`. The dancer-area isolation check does not accept that folder, so it is here.

Source: `origin/claude/dancers-cream-draw:prototype/dancers-cream/spec/journey/`. Measured in Chromium at 390x844 against each case's `.json`: position and size (within 0.5px), font size, weight, line height, letter spacing, colours, radius, padding, margin, alignment, display, gap, opacity.

| # | Case | Element | Words | Built | Matches |
|---|---|---|---|---|---|
| 1 | no-photo-required-at-next-sign-in | page `.dc` | | `CreamPage` | yes |
| 2 | | `h1` | Add your photo | `Message` | yes |
| 3 | | `p.sub` | Every dancer has a photo. Add yours to carry on. Your tickets are still under Tickets. | `Message` | yes |
| 4 | | `.foot` | | `Message` | yes |
| 5 | | `button.btn.red` | Upload photo | `Message` | yes |
| 6 | | `button.link.quiet` | My tickets | `Message` | yes |
| 7 | no-tries-left-can-carry-on | page `.dc` | | `CreamPage` | yes |
| 8 | | `h1` | Add your photo tomorrow | `Message` | yes |
| 9 | | `p.sub` | You have used all of today's photo tries. You can carry on for now. We will ask again next time you sign in. | `Message` | yes |
| 10 | | `.foot` | | `Message` | yes |
| 11 | | `button.btn.red` | Carry on | `Message` | yes |
| 12 | | `button.link.quiet` | My tickets | `Message` | yes |
| 13 | old-photo-ask-has-not-now | page `.dc` | | `CreamPage` | yes |
| 14 | | `h1` | Take a new photo | `Message` | yes |
| 15 | | `p.sub` | Your photo still has a background. We now remove the background on every profile. | `Message` | yes |
| 16 | | `.foot` | | `Message` | yes |
| 17 | | `button.btn.red` | Upload photo | `Message` | yes |
| 18 | | `button.link.quiet` | Not now | `Message` | yes |

**Coverage: 18 of 18.**

Known differences, not counted as matches above:
- Letter shapes are narrower: "Add your photo tomorrow" is 308px wide, about 333px in the drawing. The page uses the live site's font file with `font-optical-sizing: none`, as the release 1 cream pages do. Boxes and line breaks are the same.
- The font family is named "Bricolage Poster" on the site, and the unused (0px) top border reports a different style and colour.
