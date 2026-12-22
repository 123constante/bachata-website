import { useRef, useState } from 'react';
import { useViewOnly } from '@/modules/dancer-app/gate/viewOnly';
import { toDancerError } from '@/modules/dancer-app/api/errors';
import { ROLE_CHOICES } from '@/modules/dancer-app/api/nextStep';
import { useMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import type { DanceRole } from '@/modules/dancer-app/api/types';
import { trackAuthStep } from '@/lib/trackAuthStep';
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
      trackAuthStep({ step: 'ticket_role', outcome: 'ok' });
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
