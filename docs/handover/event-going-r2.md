# Handover: event page round 2 (claude/event-going-r2) -- PARTIAL

## Done (this run, finish2)
- `scripts/screen-check.event-r2.cases.mjs`: 25 cases staged. The event route loads on the SERVER, so the file is also a
  Node `--import` preload (env NODE_OPTIONS + SCREEN_CHECK_EVENT_SSR=1) answering the dev server's Supabase calls from `EVENTS`.
  Exceptions only for stand-in / flag / svg-not-collected / fake-data dates, each with its reason.
- Look fixes: top boxes colours (#d8ccb0 / #a59474), venue box 8px padding, walk line without icon, action boxes line height;
  section headings (Group chat, Who's going, Dance level) 16px/500, 11/9 padding; boxes 22px radius; I'm going / Close buttons
  fit-content 48px; flat label line height; everyone sheet names plain #e9dfc6 (no shimmer); pop-ups in px (`authPromptSizes.ts`,
  opt-in `pxSizes` on AuthPromptModal so other pop-ups keep their look).
- Browser walk 320/390/768/1280 with long title, venue name and address: wraps, share covers nothing.

## Left (exact next steps)
1. Stage sold-out, not-on-sale-yet, choose-a-night, checking-tickets: env VITE_ENABLE_PUBLIC_TICKETING + VITE_ENABLE_EVENT_SHEET_BAR,
   then find the in-site ticketing probe RPC (bento/InSiteTicketProbe.tsx) and answer it per case.
2. guest-tapped: the runner's /auth/v1/user always returns a normal user; needs an anonymous session the runner can serve (runner change = owner call).
3. Owner calls listed in event-going-r2-pr-body.md (font, full-bleed headings, optimistic count while saving, own face with no photo).
4. Full `npm run test:unit`, `npm run lint`, knip, pre-ship; update PR #3486 body from event-going-r2-pr-body.md (gh unavailable here).
