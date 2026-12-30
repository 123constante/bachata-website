# Gift screens: the drawn file now ships (2026-12-30, dt_f84a84ba66b2)

**Done on 68c06ae** (PR 3918). The owner raised the limit to 14 changed lines. Count: **14 of 90 changed or gone, 13 added**.

- tsc run on 68c06ae (`-p tsconfig.app.json`): 0 errors in branch files.
- Checks and what was not verified: see `raffle-give-friend-pr-body.md` in this folder.
- **Left:** paste that file into the PR 3918 description (cloud sessions cannot edit a PR), then read CI and the preview URL there.

The note below is the earlier stop, kept for history.

---

# Gift screens: the drawn file cannot ship inside the 3-line limit (2026-12-30)

Brief: `docs/briefs/raffle-give-screens-same.md` on `brief/raffle-give-friend`, version 2. Ticket dt_d0d0590d212d. PR 3918.

**Result: stopped, as the brief says to. No app code changed.** The smallest version that kept every behaviour changes **14** drawn lines (limit 3) and adds **13** (limit 15).

## The count
Own script, using the brief's rule. It reproduces the brief's numbers for 033d832c: 90 drawn lines, 60 changed or gone (46 added).

| Version | Drawn lines changed or gone | Lines added |
|---|---|---|
| Head 033d832c | 60 | 46 |
| Leanest trial (states in a wrapper file) | 14 | 13 |
| Limit | 3 | 15 |

The trial was built in a scratch copy and not pushed. There, all 191 tests in `raffle-win/give`, `raffle-win/__tests__` and `RaffleGift.test.tsx` passed unchanged. No browser walk, lint or build was run on it.

## The 14 lines that block it
| Drawn line | Why it cannot stay |
|---|---|
| Gate: `Pick by Friday 8 January.` | A made-up date. The real one is not known before sign-in; the app says "Sealed. Sign in to open it." |
| Gate: `<Link to="#"` | The real button must go to sign-in and back to this link |
| Gate: the component's props line | Has no place for that sign-in address |
| Gate: `Can't go? A friend can have it.` | The app shows a curly apostrophe |
| You won: `Can't go? Give it to a friend` | Same; the tests look for the curly one |
| You won: `<DaysLeftPill ...>` | Always drawn. With no known date it would say "Last day: pick a night today" |
| `Go` button | Cannot be switched off while a tap is being sent |
| `Quiet` button | Same, and "Pick another event for me" must be hidden after one give-back |
| `Page`: `<main ...>` | On the dashboard "Alex has your free night" is a card, not a whole page |
| `Page`: title and lead line | The second line must be able to be absent |
| "has your free night" line | With no night picked there is no ticket to say has stopped working |
| Number: `useState('')` | The page must hold the typed number so it is not lost |
| Number: `<ProfileStep chrome=...>` | Back arrow has no action (also a type error), and Continue must switch off while sending |
| Number: `<input ...>` | Must be marked wrong for screen readers after a bad number |

Two of these (the gate's props line and the "has your free night" line) could move into the shared context below, giving about 12. Accepting straight apostrophes would save 2 more, but changes a test. Neither gets near 3.

Not used, because it would only hide the difference from the gate: importing look-alike `Link`, `Ticket` or `DaysLeftPill` that ignore what the drawn line says, or keeping drawn lines in branches that never run.

## Decision needed
1. **Raise the limit for this file to 14 changed lines** (recommended). The trial below then applies as is.
2. Or have the owner approve a corrected drawing with these 14 lines in it.

Either way a second limit is in the way: `npm run check:dancer-area-isolation` wants every new file on `scripts/dancer-area-isolation-allowlist.json`, and the brief bans `scripts/**`. That check is already red on 033d832c for `src/components/profile/oldPhotoSheetModel.ts` and `src/lib/joinAsk.ts`. The next brief must allow edits to that one file.

## Next steps once the limit is raised
1. Copy the drawing to `src/modules/raffle-win/screens/GiveScreens.tsx`; make the logo import `../../../../public/email-logo.png?inline`.
2. Make the 14 line changes above. Use `<Frame>` for Page's `<main>`, and add `<Note />` in Page (after the band), at the end of GiveWaiting's band, and after the number input.
3. Add the two files below. Point the five callers' imports at `GiveStates` (`RaffleGift`, `RaffleWin`, `GiveFlow`, `RaffleCantCome`, `homeRaffleWin`).
4. Check knip (the drawing exports `FriendDates`, `Message` and `Email`, which the app does not use), lint, build, and walk 390x844 and 320.

`src/modules/raffle-win/give/giveExtra.tsx`
```tsx
import { createContext, useContext, type ReactNode } from 'react';
type Extra = { note?: ReactNode; card?: boolean; phone?: string; setPhone?: (v: string) => void; badPhone?: boolean; busy?: boolean; onBack?: () => void };
export const GiveExtra = createContext<Extra>({});
export const Note = () => <>{useContext(GiveExtra).note}</>;
export const Frame = ({ children }: { children: ReactNode }) => (useContext(GiveExtra).card
  ? <section className="rtl-d rtl-pa" style={{ margin: '-12px -12px 16px' }}>{children}</section>
  : <main className="rtl-d rtl-cc">{children}</main>);
```

`src/modules/raffle-win/screens/GiveStates.tsx`
```tsx
import type { ReactNode } from 'react';
import * as D from './GiveScreens';
import { GiveExtra } from '../give/giveExtra';
import { winExpiryOn } from '../model';
export { GiveDead, type DeadKind } from './GiveScreens';
const RETRY = 'That did not work. Try again.';
const Band = (p: { children: ReactNode }) => <div role="alert" className="band" style={{ overflowWrap: 'anywhere' }}>{p.children}</div>;
const Off = (p: { busy?: boolean; children: ReactNode }) => <fieldset role="presentation" disabled={!!p.busy} style={{ display: 'contents' }}>{p.children}</fieldset>;
const Id = (p: { id: string; children: ReactNode }) => <div data-testid={p.id} style={{ display: 'contents' }}>{p.children}</div>;
type F = () => void;
export const GiveSend = ({ failed, byHand, busy, ...p }: { night?: string; failed?: boolean; byHand?: string | null; busy?: boolean; onWhatsApp: F; onCopy: F; onBack: F }) => (
  <GiveExtra.Provider value={{ note: failed ? (p.night ? null : <Band>We could not make the link. Try again.</Band>) : byHand && <Band>Copy this link: {byHand}</Band> }}>
    <D.GiveSend {...p} failed={failed && !!p.night} onWhatsApp={busy ? undefined : p.onWhatsApp} onCopy={busy ? undefined : p.onCopy} />
  </GiveExtra.Provider>);
export const CantComeWithFriend = ({ failed, busy, onBack, ...p }: { night: string; title: string; failed?: boolean | 'unsure'; busy?: boolean; onGive: F; onBack?: F; onKeep: F }) => (
  <GiveExtra.Provider value={{ note: failed && <Band>{failed === 'unsure' ? 'We could not check if that saved. Try again.' : 'That did not save. Your ticket still works. Try again.'}</Band> }}>
    <Off busy={busy}><D.CantComeWithFriend {...p} onBack={onBack ?? null} /></Off>
  </GiveExtra.Provider>);
export const GiveWaiting = ({ failed, busy, ...p }: { busy?: boolean; failed?: boolean; onAgain: F; onCancel: F }) => (
  <GiveExtra.Provider value={{ note: failed && <p role="alert" style={{ margin: '10px 0 0' }}>{RETRY}</p> }}>
    <Id id="give-waiting"><Off busy={busy}><D.GiveWaiting {...p} /></Off></Id>
  </GiveExtra.Provider>);
export const GiveGone = ({ card, ...p }: { friend: string; night: string; card?: boolean; onHome: F }) => <GiveExtra.Provider value={{ card }}><D.GiveGone {...p} /></GiveExtra.Provider>;
export const FriendOffer = ({ failed, busy, ...p }: { from: string; signedOut?: boolean; failed?: boolean; busy?: boolean; onAccept: F; onNo: F }) => (
  <GiveExtra.Provider value={{ note: failed && <Band>{RETRY}</Band> }}><D.FriendOffer {...p} onAccept={busy ? undefined : p.onAccept} /></GiveExtra.Provider>);
export const GateWithFriend = (p: { signInHref: string; onSignIn: F; onGive: F }) => <Id id="win-gate"><D.GateWithFriend {...p} /></Id>;
export const WonWithFriend = (p: { daysLeft: number | null; onChoose: F; onGive: F }) => <Id id="win-won"><D.WonWithFriend {...p} daysLeft={winExpiryOn() ? p.daysLeft : null} /></Id>;
export const PickGiveLink = (p: { onGive: F }) => (
  <button type="button" onClick={p.onGive} style={{ minHeight: 48, width: '100%', background: 'none', border: 0, color: '#f7ecd9', fontWeight: 700, textDecoration: 'underline' }}>Can&rsquo;t use it? Give it to a friend</button>);
export const FriendNumber = ({ phone, onPhone, problem, busy, onBack, onContinue }: { phone: string; onPhone: (v: string) => void; problem?: 'failed' | 'bad_phone' | null; busy?: boolean; onContinue: F; onBack: F }) => (
  <GiveExtra.Provider value={{ phone, setPhone: onPhone, badPhone: problem === 'bad_phone', busy, onBack, note: problem && <p role="alert" className="m-0 text-[15px] font-semibold text-[#ffc27a]">{problem === 'bad_phone' ? 'That number does not look right. Check it and try again.' : RETRY}</p> }}>
    <D.FriendNumber onContinue={onContinue} />
  </GiveExtra.Provider>);
export const KeepMeIn = ({ failed, ...p }: { kept?: boolean; failed?: boolean; onKeep: F; onHome: F }) => <GiveExtra.Provider value={{ note: !p.kept && failed && <Band>{RETRY}</Band> }}><D.KeepMeIn {...p} /></GiveExtra.Provider>;
```

## Checks on 033d832c
- tsc run on 033d832c: 0 errors in branch files.
- Unit tests: 48,276 of 48,293 pass. The 17 that fail also fail on clean `main` (3bdeee96eb) in the same cloud sandbox: 12 need the live database, 5 are `integrityCouldNotRun`.
- knip and mojibake: pass. Dancer-area isolation: **red**, 2 files (see "Decision needed").
- Not verified: browser walk, lint, build, CI status on the PR. The PR body was not updated with the two counts (`gh pr` is refused in cloud sessions and the task bans `gh api`).
