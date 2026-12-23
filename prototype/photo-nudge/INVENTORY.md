# Add your photo (prototype)

Made-up data, nothing is sent. Never reaches the live site. Plan and grid: `FEATURE-photo-nudge.md` (owner plans folder).

Build (from the repo root, on the Dell or Acer):

    node node_modules/vite/bin/vite.js build -c prototype/photo-nudge/vite.config.ts
    node prototype/photo-nudge/inline.mjs

Result: `prototype/photo-nudge/page.html`, one self-contained page. `page.checks.json` is the tap list for prove.cjs.

## Drawn (part 1)
- Home, only the photo missing: the card first, today's thin line hidden. "Not now" hides the card and the thin line returns.
- Home still waiting: no card until Home knows.
- Home will not load: today's "We could not load your Home." screen and its "Try again", no card. The card has no fetch of its own (it reads the profile Home already has), so this is the only failure. The markup in `main.tsx` is a hand copy of `HomeErrorPoster` in `HomeScreen.tsx` (not exported there); the build changes nothing on that screen.
- Home on a slow phone: waiting first, then the card.

## Drawn (part 2: the event page)
The bar's "Screen" row picks Home or the event page. On the event page only the "Who's going" box and the card are real; two dashed notes stand in for the rest of the page. The dancer is signed in and lacks only the photo.
- Only the photo missing: today's box ("1st / will it be you?", "I'm going"), then the card under it, as wide as the box.
- "I'm going": today's pop-up with new words, "Add your photo, then you're on the list." and the button "Add my photo" (to the photo screen, with the way back to this event). "Continue browsing" and the X close it; nothing is saved.
- "Not now" on the card: the card goes on every screen (Home too), "I'm going" stays.
- Still waiting: the box's own grey shapes, no card. Slow phone: the same first, then the box and the card together.
- No safe way back (a way back to this event's address cannot be made safely): today's pop-up ("Add your photo to say you're going.", "Finish your profile") and no card.
- Signed out: today's sign-in pop-up, no card.
- Not drawn: coming back to the event after the photo (part 4). When the page cannot tell who is looking (the check failed) nothing changes from today and there is no card. The who's-going list is not opened (nobody is going in this mockup).

### Build notes (part 2)
- The pop-up's "Add my photo" must remember the tap, so the dancer is put on the list when they come back with a photo: `writeGoingIntent` before leaving. `GoingProfilePrompt` has no hook for that today: it needs a new prop (as `AuthPromptModal` has `onBeforeNavigate`). Journey J2.
- The way back: here `photoDoorHref` takes the path only (as `RsvpBlock.tsx` does today for sign-in). The build makes it with `eventReturnBridgeHref`, so an event on its own address comes back to the full address; when that gives nothing, the door keeps today's link and shows no card.
- `RsvpBlockPlaceholder` and `rsvpBlock.test.tsx` mirror the box: both follow the new `photoTo` fact and the card under the box.
- The card's font (Bricolage Grotesque) must load on the live event page. This mockup loads `fonts.css` everywhere; where event pages get their fonts was NOT checked.
- `PhotoNudgeCard` has a `flush` switch: no side margin where the column already has its own (the event page). Home keeps the 16px margin.
- `RsvpBlock.tsx` here = today's file plus 6 small edits (the two imports, `photoTo` in the facts, the pop-up words, the card under the box).
- `fake.ts` stands in for `useGoingViewer` and `useNightGoing`; the build does not touch the real ones.

## Drawn (part 3: Tickets, the locked-tab sheet, padlocks)
Built and proved 2026-12-23: 29 of 29 checks. Three changes after reading the shots:
- Padlock drawn small beside the big poster tab words (DancerAppShell.tsx span pn-lock): at full size four tabs ran together.
- Tickets while the profile is loading or will not load: the state box was dark with dark text; now cream (photoNudgeCard.css). Ships with the build. Seen in the mockup only, not checked on the live site.
- Mockup only (look.css): the load-error screen is shorter by the height of the Screen/Case bar, so Try again is not under the tabs.
The bar's "Screen" row now picks Home, Tickets or the event page. Home and Tickets sit inside the real app frame (header and tab strip), with a made-up signed-in dancer who lacks only the photo.
- Tickets, only the photo missing: the same card in place of today's "Now make your dancer profile" box, with no "Not now". "Add my photo" opens the photo screen; after the save they land on Home.
- A locked tab, on Home or on Tickets: today's sheet frame holding the same card. "Add my photo" opens the photo screen and, after the save, the tab they tapped. "Not now", a tap outside and Escape close the sheet; nothing is saved.
- Padlocks: a locked tab shows the same padlock after its word on every screen of the app (today only on Tickets).
- Tickets still waiting: nothing locked and no card until the app knows the profile. Slow phone: the same first, then the card and the padlocks together.
- Tickets, the profile will not load: today's Tickets screen, nothing locked, no card (what the app does today when that read fails).
- Not drawn: a dancer with a ticket, on Tickets or on Home (the mockup has no made-up ticket); a view-only person or a dancer missing more than the photo (they keep today's "What are you?" sheet and today's box); the old My tickets page outside the app.

### Build notes (part 3)
- `profileSheet.tsx`, `DancerAppShell.tsx` and `TicketsScreen.tsx` here = today's files plus small edits. The sheet's shared value gains `photoOnly` and `openTab(path)`; `open()` stays and lands on Home after the save. Tests that build that value by hand need the two new keys.
- The old My tickets page (/account/my-tickets) draws the same "Now make your dancer profile" box (`ProfileBox`, exported from `TicketsScreen.tsx`): the build gives it the same card. Not drawn here.
- `PhotoNudgeCard`: "Not now" is now optional (Tickets has none) and `onGo` runs when "Add my photo" is tapped (the sheet closes itself).
- `photoScreenHref(after)` in `photoNudge.ts` makes the photo screen's address for a door inside the app. Part 4 draws that screen; until then the note stands in, outside the app frame.
- The padlock on a locked tab is the same sign the Tickets tab words already use. A locked tab's spoken label is unchanged.
- The mockup turns on three more of the live switches (tickets, the sign-up poster, the tab layout): they are what locks the tabs today. Five other switches whose live value was not looked up stay off here (teaser, post-pay tab, buyer sign-up, several emails, bell).
- `fake.ts` gives the app frame's copy alone a signed-in person and their profile; `vite.config.ts` hands every import of the sheet this folder's copy, so all screens share one sheet.
- Not known until the first build: the card's gaps in the sheet and on Tickets (two guessed lines at the end of `photoNudgeCard.css`), what else today's Tickets screen draws for a dancer with no ticket, and whether the Home pictures from part 1 moved (Home now has the real header and tab strip around it).

## Not drawn yet
- The "Meet dancers tonight" row on Home (not checked whether the made-up sign-in of part 3 brings it in).
- A dancer with a ticket: Home (the card sits under the ticket; the door QR stays first) and Tickets (the card sits above the ticket). The mockup has no made-up ticket yet.
- The photo screen "Add my photo" opens (part 4). Here a note stands in for it.

## Files
- Ship with the build: `PhotoNudgeCard.tsx`, `photoNudgeCard.css`, `PosterHomePlain.tsx` (today's file plus the card), `RsvpBlock.tsx` (today's file plus the card and the pop-up words), `TicketsScreen.tsx`, `DancerAppShell.tsx` and `profileSheet.tsx` (today's files plus the part 3 edits), `photoNudge.ts` (the rule; the build moves it into `src/lib/authRouting.ts` and keeps "Not now" in a cookie).
- Prototype only: `main.tsx`, `fake.ts`, `look.css`, `fonts.mjs`, `fonts.css`, `fonts/`, `vite.config.ts`, `index.html`, `inline.mjs`, `page.checks.json`.

## Part 4: the photo screen from a door (built and proved 2026-12-23, 43 of 43)
- PhotoScreen.tsx = today's screen, script-copied, with door changes: a failed save with no known reason says the "uploaded but could not save" words (decision 8); session ended = plain words + "Sign in again" (decision 9).
- It sits inside the app frame (not a setup screen: lib/focusMode.ts:38-54). Back and the save go to the door's screen; Home loses the card; an event pop-up door comes back going, a card door does not.
- Made up in the mockup: the photo (a drawn figure), upload, save, face check, offline. "Area closed" and "Sign in" show a note, not those pages.
- Build notes: signed-out test = code not_signed_in or the upload's 401 words; the zoom step gets its own "Sign in again" button (not drawn); the way back through sign-in needs a test.

## Part 5: the email, the stop page, your daily email line
- part5.tsx (prototype only). Email words and look = the picture you picked (MLcpGCTjrAou2NYX1EC1J1), in the style of the ticket reminder email.
- Stop page: same shape as today's /erase page. Opening it stops nothing; one tap stops. Cases: waiting, bad or old link, tap fails, slow.
- Your daily email: one new line under SIGN-UPS (two after the photo email is sent). The other numbers are made up.
- Not real here: the site's top bar on the stop page (a note stands in).

## Part 6: four gaps fixed (2026-12-23, session 21)
- A locked tab's sheet: Back on the photo screen returns to the screen the sheet opened on; the save still opens the tapped tab (new `back` link on PhotoScreen.tsx, checked like `return`).
- Home "Finish" and "Finish profile" open the photo screen when the photo is next, not Me.
- Your daily email line shows yesterday and the last 7 days.
- Home "Share my page" asks only for the photo when only the photo is missing. Build note: the Page and Options screens say the longer "not public yet" or "incomplete" words; not changed here.

## Not drawn (told to the owner before "build this")
- The privacy page wording and the "Not now" cookie entry.
- The other J6 doors: site Profile link, /finish-profile link, old account home, festival tiles, rating card, Switch sheet, three rating links.
- P580: removing "Photo uploaded!" from the older picker.
- A dancer who holds a ticket (Home and Tickets).
- Padlocked tabs on the other /app screens (plan decision 7).
