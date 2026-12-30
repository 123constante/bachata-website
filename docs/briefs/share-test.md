# Brief: chore(flyer-inbox): hidden Android share test page
Brief-version: 2
Branch: feat/share-test
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, 120 lines
Design: none (db/docs/ci)

## Goal
Throwaway test on the owner Android phone: do WhatsApp and Instagram Share deliver a real picture to an installed web app? Unlinked page, nothing sent to any server. Plain static files, no app code.

## What main lacks
- static share-target test page under public/share-test -- grep: share_target

## Files
- public/share-test/index.html (new)
- public/share-test/app.webmanifest (new)
- public/share-test/sw.js (new)

## What to build
1. public/share-test/app.webmanifest: id "/share-test/", name and short_name "Flyer test", start_url "/share-test/index.html", scope "/share-test/", display standalone, icons /android-chrome-192x192.png and 512, share_target action "/share-test/receive", method POST, enctype multipart/form-data, params title, text, url, files [{name "pictures", accept ["image/*"]}].
2. public/share-test/sw.js: skipWaiting + clients.claim; on POST /share-test/receive read formData, keep first picture and {text, files:[{type,size}]} in Cache Storage "share-test" (delete the old picture first), redirect 303 to /share-test/index.html. No other request is touched.
3. public/share-test/index.html: noindex, links the manifest, registers sw.js with scope /share-test/, heading "Flyer share test", one line of steps (Install, then share a flyer from WhatsApp or Instagram and pick "Flyer test"), Install button shown on beforeinstallprompt, hint for the Chrome menu "Add to Home screen", then after a share: "IT ARRIVED", picture count, type and KB of each, the text received, and the picture. Viewport meta, no sideways spill at 320.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because no account is used
- No signal: n/a because a throwaway test run with signal
- Reload or Back: the last shared result still shows from Cache Storage
- Second save: a second share replaces the first result
- Account type: n/a because no account is used
- Off or not loaded: without the service worker the page says "Nothing shared yet."

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
