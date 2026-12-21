# Home simple B: inventory (before the build)

Base: `claude/home-simple-a` at 4d68422 (job A: top bar, bell, `useR4Jobs`). Line numbers are that commit.

## Faces of `r4HomeV2Of` (`src/modules/organiser/p3/r4/r4HomeV2Model.ts`)

| Face | Line | When | Covered by spec |
|---|---|---|---|
| `none` (first / next) | 79-82 | no upcoming night and not (after + last) | 07 (first); past-only / cancelled-only get the "next event" variant |
| `saleoff` | 83-85 | sales off and role can set up payouts | 22 |
| `after` | 86-93 | clock after + a last night | 15 |
| `tonight` | 97-99 | clock night | 14 |
| `selling` | 100-102 | otherwise (next event) | 10, 21 (sold unknown) |
| draft-to-live (screen card, not a model face) | R4HomeMatch.tsx:112, 119-124 | focus night is a draft | 16, 17 |
| payouts (screen card: half / check / more / pay) | R4HomeMatch.tsx:105-118 | `r4StripeCardOf` or connected + payouts off | 18, 19, 20 |
| jobs hero (job A) | R4HomeMatch.tsx:171-177 | first `useR4Jobs` job, plain faces only | 08, 09 |
| error | R4HomeMatch.tsx:149-160 | read failed, no rows | 27 |
| loading | R4HomeMatch.tsx:161-162 | Stripe read pending | KitLoading |

## Buttons and links on `R4HomeMatch` today

| Control | Line | Goes to |
|---|---|---|
| Try again (error) | 156, 184 | `c.retry` |
| Stripe card button | 118 | `getPaid(orgId)` |
| Put it live / Add a cover photo | 123 | event page / event details |
| Open door scanner + "See who is in" ghost | 129-130 | event door |
| Share your next event / Add your next event (after) | 136 | share / create |
| Turn on ticket sales (saleoff) | 139 | `getPaid(orgId)` |
| Add an event (none) | 141 | create |
| Share this event (selling) | 145 | share |
| Hero main (job A: job / Welcome / next event) | 190 | job path / resend / create / share |
| "N more jobs under the bell" | 192 | opens bell (`R4_BELL_OPEN`) |
| All events | 193 | Events tab |
| Draft row (open) | 215 | event page |
| Delete draft | 219 | `DeleteDraftSheet` confirm |
| See all drafts (N) | 224 | Events tab, drafts filter |
| Next 3 events row (open) | 237 | event page |
| Share (row) | 241 | share |
| Profile tile "N answers left" | 249 | profile wizard |
| + New event | 255 | create |

Coverage after the build: see `docs/handover/home-simple-b.md`.
