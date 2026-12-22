# BRIEF: one-tap lead/follow card on the buyer's ticket screen (Website)
Brief-version: 2

Size: 6 files, 260 lines
Lane: careful (save path). Branch: claude/ticket-role-card. Owner "Build this: Pro" 2026-12-22. No switch. Approved mockup: https://claude.ai/artifact/9yZSQ2dKJSae9x4SiHsKwq (FROZEN: the two files below ship as written; no visual change).

## What main lacks
- Role card -- src/modules/dancer-app/screens/tickets/TicketRoleCard.tsx
- Count step -- src/lib/trackAuthStep.ts ~ ticket_role

## Files
- src/modules/dancer-app/screens/tickets/TicketRoleCard.tsx (new)
- src/modules/dancer-app/screens/tickets/ticketRole.css (new)
- src/modules/dancer-app/screens/tickets/TicketsScreen.tsx
- src/lib/trackAuthStep.ts
- tests/fixtures/auth-funnel-contract.sql
- src/modules/dancer-app/screens/tickets/__tests__/TicketRoleCard.test.tsx (new)

## Per file
- src/modules/dancer-app/screens/tickets/TicketRoleCard.tsx (new): copy the block below exactly, then add ONE line: `trackAuthStep({ step: 'ticket_role', outcome: 'ok' });` straight after `setSaved(role);` (import from '@/lib/trackAuthStep'). Relative './ticketRole.css' import stays.
- src/modules/dancer-app/screens/tickets/ticketRole.css (new): copy exactly.
- src/modules/dancer-app/screens/tickets/TicketsScreen.tsx: ONLY inside the `flags.dancerSignupPoster && sheet.incomplete` branch, between the PosterTickets `</Suspense>` and `<ProfileBox />`, render `{(view.kind === 'tickets' || view.kind === 'none') && <TicketRoleCard />}`. No other layout gets it.
- src/lib/trackAuthStep.ts: add 'ticket_role' to AUTH_FUNNEL_STEPS.
- tests/fixtures/auth-funnel-contract.sql: add 'ticket_role' exactly as the admin migration does (same list order: last).
- one new test file for the card and placement.

## What to build
STEP 0, inventory first: before building, write INVENTORY.md in the PR body (not a repo file): every field, state and option the card touches (dance_role values, ticket view kinds, view-only, profile read states) as seen in the admin RPCs and the current Website ticket screen, file:line cited, GAPs listed. End with a coverage count (handled / listed). Then build.

## Do not touch
OnboardingV3 or anything under screens/onboarding (another window owns it). No mockup/prototype folder in this PR.

## Tests (each must be in the PR)
One tap sends one save with only dance_role; two quick taps send one; failed save and offline show the message, keep the buttons and count nothing; success counts exactly once; no card for view-only, an existing role, or ticket view loading/pending/paid_email/error; card present for 'tickets' and 'none'; Start's lead step arrives with the saved role (or state why an existing test already proves it); saving changes no other field.

## Card
```tsx
import { useRef, useState } from 'react';
import { useViewOnly } from '@/modules/dancer-app/gate/viewOnly';
import { toDancerError } from '@/modules/dancer-app/api/errors';
import { ROLE_CHOICES } from '@/modules/dancer-app/api/nextStep';
import { useMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import type { DanceRole } from '@/modules/dancer-app/api/types';
import './ticketRole.css';

export const ROLE_CARD_COPY = {
  title: 'Do you lead or follow?',
  line: 'Saved to your dancer profile.',
  saving: 'Saving\u2026',
  saved: 'Saved',
  offline: 'You are offline. Try again when you\u2019re back.',
} as const;

/** One question on the buyer's ticket screen: one tap saves dance_role and nothing else. */
export function TicketRoleCard() {
  const viewOnly = useViewOnly();
  const { data, save } = useMyDancerEdit();
  const [busy, setBusy] = useState<DanceRole | null>(null);
  const [saved, setSaved] = useState<DanceRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  if (viewOnly || !data || (data.dance_role && !saved)) return null;

  const pick = async (role: DanceRole) => {
    if (lock.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError(ROLE_CARD_COPY.offline);
      return;
    }
    lock.current = true;
    setBusy(role);
    setError(null);
    try {
      await save({ dance_role: role }, data);
      setSaved(role);
    } catch (err) {
      setError(toDancerError(err).message);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  if (saved) {
    return (
      <section className="dt-role" data-testid="tickets-role-card" data-state="saved" role="status">
        <b className="dt-role-title">{`${ROLE_CARD_COPY.saved}: ${ROLE_CHOICES.find((r) => r.value === saved)?.label}`}</b>
        <small>{ROLE_CARD_COPY.line}</small>
      </section>
    );
  }
  return (
    <section className="dt-role" data-testid="tickets-role-card" data-state={busy ? 'saving' : error ? 'error' : 'ask'} aria-busy={Boolean(busy)}>
      <h2 className="dt-role-title">{ROLE_CARD_COPY.title}</h2>
      <small>{ROLE_CARD_COPY.line}</small>
      <div className="dt-role-row">
        {ROLE_CHOICES.map((r) => (
          <button key={r.value} type="button" className="dt-role-btn" data-role={r.value} disabled={Boolean(busy)} aria-pressed={busy === r.value} onClick={() => void pick(r.value)}>
            {busy === r.value ? ROLE_CARD_COPY.saving : r.label}
          </button>
        ))}
      </div>
      {error && <p className="dt-role-error" role="alert">{error}</p>}
    </section>
  );
}
```

## CSS
```css
[data-profile="dancer"] .dt-role { margin: 0 0 14px; padding: 12px 14px; border: 2px solid #151311; border-radius: 20px; background: #fff; color: #151311; box-shadow: 3px 3px 0 #151311; }
[data-profile="dancer"] .dt-role-title { display: block; margin: 0; font-size: 20px; line-height: 24px; font-weight: 800; color: #151311; }
[data-profile="dancer"] .dt-role small { display: block; font-size: 13px; line-height: 18px; color: #6b645b; }
[data-profile="dancer"] .dt-role-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
[data-profile="dancer"] .dt-role-btn { min-height: 48px; padding: 0 4px; border: 2px solid #151311; border-radius: 999px; background: #fffaf0; color: #151311; font-size: 15px; font-weight: 800; }
[data-profile="dancer"] .dt-role-btn[aria-pressed="true"] { background: #151311; color: #fff; }
[data-profile="dancer"] .dt-role-btn:disabled:not([aria-pressed="true"]) { opacity: 0.45; }
[data-profile="dancer"] .dt-role-error { margin: 8px 0 0; font-size: 13px; line-height: 18px; font-weight: 600; color: #b3261e; }
```
