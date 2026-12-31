# Brief: Flyer inbox: share a flyer from the phone
Brief-version: 2
Branch: feat/flyer-inbox-w2
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Base: main after PR #3943 is merged (if src/modules/organiser/flyer-inbox/ is missing on main, stop and report).
Size: 10 files, 800 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/ShareLanding.tsx (owner said "build this")

## Goal
An admin on Android shares a flyer (pictures, words, or both) from WhatsApp to "Flyer inbox". It is kept on the phone, uploaded, read, and shows in the inbox. Nothing on the calendar changes.

## What main lacks
- No share target or upload -- grep: flyer_inbox_add_v1(

## Files
- public/flyer-inbox.webmanifest (new)
- public/share-sw.js (new)
- src/modules/organiser/flyer-inbox/shareStore.ts (new)
- src/modules/organiser/flyer-inbox/useShareUpload.ts (new)
- src/modules/organiser/flyer-inbox/ShareLanding.tsx (new)
- src/modules/organiser/flyer-inbox/InboxPage.tsx
- src/modules/organiser/flyer-inbox/__tests__/shareUpload.test.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/shareSw.test.ts (new)
- app/root.tsx (manifest link only)
- app/catchallGate.test.ts (list the two new public files)

## What to build
1. Manifest of its own: id, scope and start_url inside /account/flyer-inbox, name "Flyer inbox", icons /android-chrome-192x192.png and 512, share_target POST multipart (title, text, url, files "pictures" image/*), action inside the scope. app/root.tsx hard-codes /site.webmanifest: pick the manifest by path so only /account/flyer-inbox pages link the new one. Every other page stays as today.
2. public/share-sw.js: handles ONLY that POST. Keeps files and words on the phone (IndexedDB), then 303 to the inbox page. No caching, no other fetch touched. Registered only from the inbox page for a confirmed admin, with scope /account/flyer-inbox. Working pattern, tested on the owner's phone: git show 6f8787b97:public/share-test/{sw.js,app.webmanifest,index.html}. A second share must not overwrite one still waiting.
3. ShareLanding.tsx: copy the drawn file as it is (same classes, sizes, words). Change only imports and real data. "Got it" for pictures or words; the Instagram screen when the share is only a link to Instagram with no picture (no card is made).
4. Upload: re-encode each picture to about 1 MB (see how p3/new/useFlyerRead.ts does it; import, do not edit p3). Put it in private bucket flyer-inbox at <auth uid>/<client_key>/<n>.jpg; "already exists" counts as success. sha256 of the bytes that are uploaded. Then flyer_inbox_add_v1(p_client_key, p_image_paths, p_image_sha256, p_words): client_key is made once when the share is stored and never changes, so a retry gives the same card. Then call function flyer-inbox-read with {card_id, today}; its failure leaves the card (the inbox shows it). The stored share is deleted from the phone only after flyer_inbox_add_v1 answers ok.
5. Read the server shapes, do not guess: admin repo supabase/migrations/20270328100933_flyer_inbox_cards_v1.sql (add: reasons bad_client_key, too_many_pictures over 10, bad_pictures, words_too_long over 4000, nothing_to_add; 5 MB per file) and supabase/functions/flyer-inbox-read/index.ts. Each refusal shows a plain sentence and keeps the share unless it can never succeed; then offer Remove.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/organiser/p3/** (import only), supabase/**, workflows, scripts/**, .env*, public/site.webmanifest, the Inbox.tsx row layout, any file not listed under Files.

## What can go wrong (test each one)
Signed out at share time; sign-in that leaves the site and comes back; no signal; app closed mid upload; same share sent twice; two shares before the first uploads; 11 pictures; a non-picture file; storage full or IndexedDB refused (say so, do not show "Got it"); words longer than 4000; a link that is not Instagram (kept as words); the worker registered over the wrong scope; a non-admin holding a share.

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: share held on the phone, sign-in prompt, uploads after.
- No signal: held, says it will send later, sends on reconnect or next open.
- Reload or Back: no second card; a waiting share still sends.
- Second save: same client_key returns the same card.
- Account type: admin only; anyone else sees "No access" and nothing uploads.
- Off or not loaded: reader off or failing still makes the card.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.

## Prototype checklist
- [ ] "Got it" screen with picture, "Reading it now", Open the inbox
- [ ] Instagram link screen with three steps, "Nothing was added to your inbox."
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
