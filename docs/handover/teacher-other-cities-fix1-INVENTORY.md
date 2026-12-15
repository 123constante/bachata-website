# INVENTORY: Other cities block, fix1 (review of PR #3260 at 55790d5)

Sources: frozen mockup https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed section A (B-D are the teacher area and claim link, not this block);
Website code at 55790d5 (`src/pages/Teachers.tsx`, `src/modules/teachers-directory/otherCities.ts`); public page = same code (switch OFF in prod, so the public page shows none of these states today).

| # | State | Mockup (section A) | Code at 55790d5 | GAP |
|---|---|---|---|---|
| 1 | List (many) | LONDON heading, London cards, OTHER CITIES heading, other-city cards with city | Teachers.tsx:696-701 London heading only once the other read has rows; cards; otherSection | London heading pops in after the read lands (layout shift) -> fix 3 |
| 2 | Search, London no match | LONDON heading, soft tinted note `No teachers match "Carlos" in London.`, OTHER CITIES heading, matches | Teachers.tsx:683-686 plain grey centred `<p>`, no LONDON heading | yes -> fix 2 |
| 3 | Error (other read) | LONDON heading + cards, OTHER CITIES heading, red note box `Could not load teachers in other cities.` / `Try again` on its own underlined line | Teachers.tsx:345-356 grey inline text + inline button; London heading present | yes -> fix 1 |
| 4 | Pending (other read) | not drawn | London cards, no London heading, section absent | heading missing while pending -> fix 3 (heading shown while pending) |
| 5 | Empty (no other-city rows) | "When there are no other-city teachers the section is hidden" | section hidden, no London heading (otherCities test "no other-city rows") | none |
| 6 | Link to an off (inactive) city | soft note `Madrid is not switched on yet. Teachers there are listed below London's.` above LONDON | Teachers.tsx:183 offCityNote for inactive AND unknown | none for inactive |
| 7 | Unknown slug | not drawn | otherCities.ts:62 `That city is not switched on yet. Teachers there are listed below London's.` | says "listed below" about a city that does not exist -> fix 6 keeps the old note |
| 8 | Switch OFF | n/a (today's page) | byte-identical render, no RPC call | none |

Other review items (code only, no visible state): SSR reads sequential (`app/routes/list.teachers.tsx:22`) -> fix 4 `Promise.all`; switch read from `import.meta.env` directly (`otherCities.ts:8`) -> fix 8 `flags.teacherOtherCities` getter; types.ts new function out of alphabetical order (~16194) -> fix 9; test "a non-London active city never reads other cities" had only London active -> item 7, fake gains an active Paris.
Item 5 (city.teachers.tsx shows Other cities on an active non-London city): noted in handover, not changed.

Coverage: 6 states in the mockup (list, search no-match, error, empty/hidden, off city, + switch-off as today) / 6 matched after fix1 (3 were GAPs at 55790d5). Pending and unknown slug are not drawn; handled per brief items 3 and 6.
