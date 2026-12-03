Branch: claude/mockup-dancers-v2
Size: 1 files, ~400 lines
Brief-version: 2
Model: fable

# Mockup V2 (name on photo) for the Meet Dancers page, round 2 (mockup only, no app code)

Round 1 (five mockups A-E) was rejected. The owner's round-2 words: "I like the 2 cta buttons (mockup A) ... I like the filter any role, any city (mockup E) ... I want the same design I have in my current site but adding these things and fixing up stuff." Build ONE self-contained HTML file. No change to any file under src/. Do not merge. The owner looks at it on a phone.

## What main lacks
- No mockup of the live Meet Dancers look plus the two buttons, the Any role / Any city dropdowns and restyled round-photo cards exists to judge. -- grep: dancers-v2.html
- Live cards use 48px avatars (src/pages/Dancers.tsx:229) and look plain. -- grep: w-12 h-12 rounded-full

## Style direction
SAME DESIGN AS THE LIVE SITE: site header (Bachata Calendar logo, search, menu), big "Meet Dancers" title (white + orange word) with the dancer emoji, dark navy-to-black background with faint gold doodles (stars, music notes). Read src/pages/Dancers.tsx and the live look; do not invent a new look. Owner choice: **4 columns of profiles on the 390px phone** (about 85px per column, tight). Do not change that to 3.
ADD, taken from round 1: (1) two buttons side by side under the title, like mockup A: "Create a Profile" gold filled, "Book a Photoshoot" outlined with camera icon (see docs/design/mockups/dancers-a.html on branch claude/mockup-dancers-a). (2) Two dropdown selects "Any role" and "Any city" in one row, like mockup E (branch claude/mockup-dancers-e): working JS filter, plus "Showing X of 15" and a Clear filters link when a filter is on. A person with no role or no city still shows under Any. Do NOT add role chips or a list/grid toggle.
CARDS (this is the variant): round photos, as big as 4 columns allow (about 64-72px circle), no square crops. A person with no working photo gets a coloured circle with the initial. VARIANT V2 = NAME ON PHOTO: no card box. Round photo with a dark gradient shade over its bottom third and the name written on that shade, the flag as a small badge on the photo edge; role as a tiny gold dot or tag. Name must stay readable at about 11px, so test the longest names.
Cards stay compact (design-density: p-2/p-3, text 11-12px). Long names clamp to 2 lines with ellipsis; test the longest real name.

## Files
- `docs/design/mockups/dancers-v2.html` (new)

## Hard rules for the file
1. One HTML file, inline CSS and JS only, no build step, no external scripts. System fonts or one Google Font link is fine.
2. Phone first: drawn in a 390px wide, 844px tall frame centred on a neutral page background. No horizontal page scroll.
3. Use ONLY the real dancers in the "Real dancers" block at the bottom (15 real people). Embed them as a JS array. Photos load from the media.bachatacalendar.co.uk URLs; give each image the coloured initial fallback if it fails. Where nationality, role, city or styles is missing, omit it, never invent it.
4. Keep from the live page (KEEP-LIST): site header with logo, search and menu icons; the title Meet Dancers; the two actions Create a Profile and Book a Photoshoot; each person's photo, name and country flag (emoji from the nationality code).
5. Working Any role / Any city filters (JS) and a visible empty state that says what the person can do.
6. Every card is tappable (href="#", data-goes="person page").
7. Text on photos stays readable, contrast AA. Use px sizes (the live site shrinks rem on phones).

## Prototype checklist
- [ ] Opens at 390px, no sideways scroll, 4 columns
- [ ] All 15 real dancers show with real names and photos, round
- [ ] First dancer row visible without scrolling at 844px tall
- [ ] Any role and Any city filters work, Clear filters works, empty state exists
- [ ] Create a Profile and Book a Photoshoot side by side under the title
- [ ] Card style matches this variant and differs clearly from the other variant

Tap table rule: (button | destination | prototype/OLD) for every tap. Any OLD row = not done.

Mockup docs: this is a mockup, so no INVENTORY.md change; coverage = the KEEP-LIST in rule 4.

Finish: push the branch and open ONE PR titled "Mockup V2 (name on photo): Meet Dancers round 2". Never merge.

## Real dancers (read-only prod snapshot 2026-12-03)
```json
[{"name":"Idaira","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779417518791-cy4kk3plnce.png","nationality":"ES","role":null,"city":"Madrid","styles":[],"since":null},{"name":"Enoch","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779417566808-8h1ocp9v0j9.png","nationality":"ES","role":null,"city":"Madrid","styles":[],"since":null},{"name":"Malva Marina","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779417704698-6hku35udtor.png","nationality":"AR","role":null,"city":"Madrid","styles":[],"since":null},{"name":"Gatica","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779311907512-fgonlt54xu.webp","nationality":null,"role":"Follower","city":"Madrid","styles":["Bachata","Bachata Influence"],"since":null},{"name":"Thayna","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779312085297-0thxkqo3bqnk.png","nationality":null,"role":"Follower","city":"Madrid","styles":["Zouk","Brazilian Zouk"],"since":null},{"name":"Lucas","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779312163443-5r1zqokdrxd.png","nationality":null,"role":"Leader","city":"Madrid","styles":["Zouk","Brazilian Zouk"],"since":null},{"name":"Ricky","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/04/1777539458735-6lnbv0s9um8.webp","nationality":"EC","role":"Lead and Follow","city":"London","styles":["Bachata Moderna","Bachata Tradicional","Salsa On1","Kizomba","Bachata Sensual"],"since":2019},{"name":"Aurora","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/09/f063ffaa-124b-42b6-a053-3900050122f3.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Pierre","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/11/18e6fd59-f6fa-49e7-b4cd-200ca8e593eb.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Perreira","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/09/dbc6bcfd-ebdc-4ad0-ace6-aaa46ad7d934.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Carlos","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/07/a75da6c6-9fb1-40a5-af2d-43a3a3c1de08.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Daniel","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/05/d65f6b2a-0b5a-4174-9d8d-c88b5c2c0cf0.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Yenny","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1778752152451-10jzagc2rw2k.png","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Ronald & Alba","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/06/01af44d2-6ada-4d11-bf70-ee991032a05b.webp","nationality":null,"role":null,"city":"Madrid","styles":[],"since":null},{"name":"Masa & Polina","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/06/ae10596b-fa5c-4fe5-8a54-6d36ec20a159.webp","nationality":null,"role":null,"city":"Madrid","styles":[],"since":null}]
```
