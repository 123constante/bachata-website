# Brief: Raffle: old claim link shows one-tap Keep me in
Brief-version: 2
Branch: claude/raffle-keep-me-in
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, 180 lines
Design: owner-approved drawing on branch feat/raffle-give-friend, prototype/raffle-friend/screens/GiveScreens.tsx (spec copied below, exact)

## Goal
A dancer whose win ended with no night picked is paused from the draw. Their old claim link /raffle/win/:token shows one tap "Keep me in". The free email already links there.

## What main lacks
- A winner paused after an unclaimed night has no way back into the draw on the site -- grep: raffle_win_keep_in

## Files
- src/pages/RaffleWin.tsx
- scripts/dancer-area-isolation-allowlist.json
- src/modules/raffle-win/screens/GiveScreens.tsx (new)
- src/pages/__tests__/RaffleWin.keepin.test.tsx (new)

## What to build
1. New src/modules/raffle-win/screens/GiveScreens.tsx, copied from the drawing: the file header imports it needs, `Page`, `Go`, `KeepMeIn`. Nothing else from the drawing (a later job adds the friend screens to this same file). Same markup, classes and words:
```tsx
const Page = ({ title, lead, band, children }: { title: string; lead: string; band?: string; children?: ReactNode }) => {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="rtl-d rtl-cc">
      <div className="in"><h1>{title}</h1><p className="lead">{lead}</p></div>
      {band && <div role="alert" className="band">{band}</div>}
      {children}
    </main>
  );
};
const Go = (p: { onClick: () => void; children: ReactNode }) => <button type="button" className="go arr" onClick={p.onClick}>{p.children}</button>;

export const KeepMeIn = (p: { kept?: boolean; onKeep: () => void; onHome: () => void }) => (p.kept
  ? <Page title="You are back in the draw" lead="We will message you if you win again."><Go onClick={p.onHome}>Go to the home page</Go></Page>
  : <Page title="This free night has gone to someone else" lead="No night was picked in 14 days, so we have paused you from the draw. Want to stay in?"><Go onClick={p.onKeep}>Keep me in</Go></Page>);
```
   Imports: loadGigPosterFonts from @/modules/dancer-app/shell/gigPosterFlag, @/components/raffles/raffleTimeline.css, @/modules/dancer-app/screens/home/raffleNightCards.css. If check-dancer-area-isolation refuses the CSS or font import, add the allowlist entry with a one-line reason; add nothing else there.
   One addition the drawing allows: an optional `failed` prop passing band="That did not work. Try again." to the Page (same band the drawing uses on its other screens).
2. src/pages/RaffleWin.tsx: on load, before the signed-in check and before claim, call rpcLoose("raffle_win_keep_in_state_v1", { p_link_token: token }). Live on prod. Returns {ok:true, ended, paused} or {ok:false, reason}. Only when ok && ended && paused, show KeepMeIn (signed in or out) and do NOT call raffle_win_claim_link_v1. Anything else, including an error, falls through to the page as it is today. Show the existing loading screen while the check runs.
3. Tap: rpcLoose("raffle_win_keep_in_v1", { p_link_token: token }). {ok:true, already_in} (either value) shows the kept state. Any error or {ok:false} (incl. reason "try_again") keeps the button and shows the band. One request at a time (ignore a second tap while busy). onHome goes to "/".
4. Keep the noindex meta. No types.ts change (rpcLoose).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/** (except the allowlist file listed), .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: KeepMeIn shows and works by link token alone; no sign-in gate first.
- No signal: state check fails, page behaves as today; tap fails, band shows, button stays, tap again works.
- Reload or Back: state read from the server; after Keep me in, a reload shows the normal ended/claim flow, never the button again.
- Second save: second tap ignored while busy; server answers already_in and shows kept.
- Account type: any holder of the link; signed-in and signed-out see the same screen.
- Off or not loaded: no switch (undo is revert); loading screen until the check answers; a link never paused is unchanged.

## Tests
Signed out paused; signed in paused (claim not called); not paused; unknown token; state error; tap ok; tap refused then ok. Screen check at 390x844 and nothing sideways at 320.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
