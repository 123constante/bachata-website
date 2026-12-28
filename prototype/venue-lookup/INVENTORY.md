# Venue lookup drawing, round 2: inventory

Written before editing. "KB" = has a text input, so it also gets a `-kb` picture (390x500, input focused).

## Round 1 cases (24)

| Case | What changes in round 2 | KB |
|---|---|---|
| s1-empty | Moves above the keyboard | yes |
| s1-loading | Moves above the keyboard | yes |
| s1-slow | Moves above the keyboard | yes |
| s1-error | Moves above the keyboard | yes |
| s1-list | Results use the live finder rows (`.vf-ways`), photo in the row; moves above the keyboard | yes |
| s1-wider | Same as s1-list | yes |
| s2-found | Long form replaced by the live card's rows | no |
| s2-blanks | Same; blanks say `Add` | no |
| s2-failed | Same; "Could not check" with "Try again" on the card | no |
| s3-empty | Same card, every row `Add`, name needed | no |
| s3-failed | Same card, typed values kept | no |
| s4-one | The live nearby block | no |
| s4-several | The live nearby block | no |
| s5-button | None (already the live finder) | no |
| s5-not-creator | None | no |
| s5-blanks | Same card with `Save` | no |
| s5-filled | Same card with `Save` | no |
| s5-shared | Locked rows: no arrow, no pill, one line saying why | no |
| s5-saving | Same card, `Save` off while saving | no |
| s5-changed | Same card, reload line | no |
| s6-facts | New facts use the block's own small line style | no |
| s6-none | "No photo yet" box removed: a missing fact is hidden | no |
| s7-facts | None (the real page) | no |
| s7-none | None | no |

## New in round 2 (14)

| Case | What it is | KB |
|---|---|---|
| live-isit | The unchanged live "Is this it?" card, for comparison | no |
| box-name | Small box: name | yes |
| box-name-empty | Small box: name left blank, error line | yes |
| box-street | Small box: street | yes |
| box-city | Small box: city | yes |
| box-postcode | Small box: postcode, pick chips under the input | yes |
| box-station | Small box: name, type, walk minutes | yes |
| box-walk | Same box, typing the walk minutes | yes |
| box-parking | Small box: parking | yes |
| box-website | Small box: website and phone | yes |
| box-website-bad | Same box, website error | yes |
| box-phone | Same box, typing the phone | yes |
| box-wheelchair | Small box: three choices, nothing to type | no |
| box-photo | Small box: photo, nothing to type | no |

## Public pages, "show everything" (14)

Seven made-up venues, each on the event page (`public-event-<name>`) and the venue page (`public-venue-<name>`), inside the real site header and footer. Pictures: `<case>.jpg` (top), `-more` (at the venue facts), `-page` (the whole page), `-320`.

| Name | What it is |
|---|---|
| full | Everything filled |
| none | Nothing filled: only name and address, and "No photos yet" on the venue page |
| stations | 3 stations saved out of order, long transport notes |
| videos | 3 videos, one upright |
| tags | Long custom tags, one with no spaces |
| no-photos | No photos |
| one-photo | One photo |
