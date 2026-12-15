import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { card } from './Card';
import type { PersonRole } from '../personRoles';
import { rt } from './tokens';

// The not-found and load-failed boxes (SPEC.md "not-found", "dancer-failed-to-load"). No raw error text or ID (S15).
const cta = {
  minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 22px', borderRadius: 10,
  background: rt.accent, color: rt.onAccent, fontFamily: rt.fonts.body, fontWeight: 800, fontSize: 14, lineHeight: '20.3px',
  textDecoration: 'none', border: 0, cursor: 'pointer',
} as const;

function StateBox({ title, line, children }: { title: string; line: string; children: ReactNode }) {
  return (
    <section role="status" style={{ ...card, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '20px 16px 24px' }}>
      <h2 style={{ margin: 0, color: rt.accentText, fontFamily: rt.fonts.heading, fontWeight: 700, fontSize: 16 }}>{title}</h2>
      <p style={{ margin: 0, fontSize: 14, lineHeight: '20.3px', color: rt.soft }}>{line}</p>
      {children}
    </section>
  );
}

const NOT_FOUND = {
  dancer: { title: 'We could not find this dancer', cta: 'See all dancers', to: '/dancers' },
  teacher: { title: 'We could not find this teacher', cta: 'See all teachers', to: '/teachers' },
  dj: { title: 'We could not find this DJ', cta: 'See all DJs', to: '/djs' },
} as const;

/** A dead, hidden or archived page (J8): one box and the way to the list. */
export function NotFoundBox({ role = 'dancer' }: { role?: PersonRole }) {
  const c = NOT_FOUND[role];
  return (
    <StateBox title={c.title} line="The page may have moved or been removed.">
      <Link to={c.to} style={cta}>{c.cta}</Link>
    </StateBox>
  );
}

/** Any other load error (S15): says so and offers another try. */
export function LoadFailedBox({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBox title="This page did not load" line="Check your connection and try again.">
      <button type="button" onClick={onRetry} style={cta}>Try again</button>
    </StateBox>
  );
}
