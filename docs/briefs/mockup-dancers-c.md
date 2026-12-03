Branch: claude/mockup-dancers-c
Size: 1 files, ~400 lines
Brief-version: 2
Model: fable

# Mockup C (most-optimal) for the Meet Dancers page (mockup only, no app code)

Owner asked 2026-12-03 for five different mockups of the Meet Dancers page (bachatacalendar.co.uk, Dancers tab) to judge. This one: **most-optimal**. Build ONE self-contained HTML file. No change to any file under src/. Do not merge. The owner looks at it on a phone.

## What main lacks
- No mockup of the Meet Dancers page in the most-optimal direction exists to judge. -- grep: dancers-c.html
- The page has two filter rows that contradict each other and a hero that hides the dancers. -- grep: mockup-dancers-data

## Style direction
The most OPTIMAL page you can design for the goal: a visitor finds a dancer they like and taps through to the profile (or taps Create a Profile) within seconds. Think conversion and speed on a phone. One filter row only (sticky), a result count, richer cards (name, city, role, styles when present), a clear primary action for new dancers. Explain your 3 biggest decisions in a short note panel outside the phone frame.

## Files
- `docs/design/mockups/dancers-c.html` (new)

## Hard rules for the file
1. One HTML file, inline CSS and JS only, no build step, no external scripts. System fonts or one Google Font link is fine.
2. Phone first: the page is drawn in a 390px wide, 844px tall frame centred on a neutral page background. Test mentally at 390x844. No horizontal page scroll.
3. Use ONLY the real dancers in the "Real dancers" block at the bottom of this brief (15 real people: name, photo URL, nationality code, role, city, styles). Embed them as a JS array in the file. Photos load from the media.bachatacalendar.co.uk URLs in that file; give each image a coloured fallback with the initial in case it fails. Where nationality, role, city or styles is missing, simply omit it; never invent values. Show all 15.
4. Keep these things from the live page (the KEEP-LIST): the site header with the Bachata Calendar logo, search and menu icons; the title Meet Dancers; role filters All / Dancers / DJs / Teachers / Organisers (Venues too if you want); the two actions Create a Profile and Book a Photoshoot; each person's photo, name and country flag (flag as emoji from the nationality code).
5. Working filter chips (JS) that filter the 15 cards by role where a role exists, and a visible empty state when nothing matches.
6. Every card is tappable (use href="#" and mark with data-goes="person page").
7. Text on photos must stay readable. Contrast AA.

## Prototype checklist
- [ ] Opens in a phone browser at 390px with no sideways scroll
- [ ] All 15 real dancers show, with real names and photos
- [ ] First dancer row is visible without scrolling at 844px tall
- [ ] Filter chips work and an empty state exists
- [ ] Create a Profile and Book a Photoshoot are present
- [ ] Style matches the direction above and is clearly different from the other four mockups

Tap table rule: (button | destination | prototype/OLD) for every tap in the file. Any OLD row = not done. Mockup taps are all prototype.

Mockup docs: this is a mockup, so no INVENTORY.md change; coverage = the KEEP-LIST in rule 4 above.

Finish: push the branch and open ONE PR titled "Mockup C: Meet Dancers (most-optimal)". Never merge.

## Real dancers (read-only prod snapshot 2026-12-03)
```json
[{"name":"Idaira","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779417518791-cy4kk3plnce.png","nationality":"ES","role":null,"city":"Madrid","styles":[],"since":null},{"name":"Enoch","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779417566808-8h1ocp9v0j9.png","nationality":"ES","role":null,"city":"Madrid","styles":[],"since":null},{"name":"Malva Marina","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779417704698-6hku35udtor.png","nationality":"AR","role":null,"city":"Madrid","styles":[],"since":null},{"name":"Gatica","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779311907512-fgonlt54xu.webp","nationality":null,"role":"Follower","city":"Madrid","styles":["Bachata","Bachata Influence"],"since":null},{"name":"Thayna","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779312085297-0thxkqo3bqnk.png","nationality":null,"role":"Follower","city":"Madrid","styles":["Zouk","Brazilian Zouk"],"since":null},{"name":"Lucas","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1779312163443-5r1zqokdrxd.png","nationality":null,"role":"Leader","city":"Madrid","styles":["Zouk","Brazilian Zouk"],"since":null},{"name":"Ricky","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/04/1777539458735-6lnbv0s9um8.webp","nationality":"EC","role":"Lead and Follow","city":"London","styles":["Bachata Moderna","Bachata Tradicional","Salsa On1","Kizomba","Bachata Sensual"],"since":2019},{"name":"Aurora","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/09/f063ffaa-124b-42b6-a053-3900050122f3.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Pierre","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/11/18e6fd59-f6fa-49e7-b4cd-200ca8e593eb.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Perreira","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/09/dbc6bcfd-ebdc-4ad0-ace6-aaa46ad7d934.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Carlos","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/07/a75da6c6-9fb1-40a5-af2d-43a3a3c1de08.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Daniel","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/05/d65f6b2a-0b5a-4174-9d8d-c88b5c2c0cf0.webp","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Yenny","photo":"https://media.bachatacalendar.co.uk/images/persons/2026/05/1778752152451-10jzagc2rw2k.png","nationality":null,"role":null,"city":"London","styles":[],"since":null},{"name":"Ronald & Alba","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/06/01af44d2-6ada-4d11-bf70-ee991032a05b.webp","nationality":null,"role":null,"city":"Madrid","styles":[],"since":null},{"name":"Masa & Polina","photo":"https://media.bachatacalendar.co.uk/images/people/avatars/2026/06/ae10596b-fa5c-4fe5-8a54-6d36ec20a159.webp","nationality":null,"role":null,"city":"Madrid","styles":[],"since":null}]
```
