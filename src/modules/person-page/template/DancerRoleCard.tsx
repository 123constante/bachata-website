// Dancer role card (ARC "The template", ROLE CARD). View only: renders model.roleCard for `dancer`.
// Order: head, rows, styles, songs, achievements, partner block. Dividers only between shown sections.
import type { ReactNode } from 'react';
import { tokens as t } from './tokens';
import type { RoleCard } from './model';
import { CardHead } from './TeacherCard';
import { cardStyle, labelStyle } from './PersonTemplate';

type Dancer = Extract<RoleCard, { kind: 'dancer' }>;

function Section({ label, divider, children }: { label: string; divider: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2" style={{ borderTop: divider ? `1px solid ${t.rowLine}` : undefined }}>
      <span style={labelStyle}>{label}</span>
      {children}
    </div>
  );
}

function PlainList({ testId, items }: { testId: string; items: string[] }) {
  return (
    <ul data-testid={testId} className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((s, i) => (
        <li key={`${i}-${s}`} className="min-w-0" style={{ overflowWrap: 'anywhere' }}>{s}</li>
      ))}
    </ul>
  );
}

export function DancerRoleCard({ card }: { card: Dancer }) {
  const p = card.partner;
  const shown = [card.rows.length > 0, card.styles.length > 0, card.songs.length > 0, card.achievements.length > 0, Boolean(p)];
  // divider before section i only when some earlier section is shown
  const div = (i: number) => shown.slice(0, i).some(Boolean);
  // years-only dancer: no section and no empty note, so no body wrapper (an empty 4px strip otherwise)
  const hasBody = Boolean(card.emptyNote) || shown.some(Boolean);
  return (
    <section aria-labelledby="pt-role-h" data-testid="pt-dancer-card" className="flex flex-col overflow-hidden" style={cardStyle}>
      <CardHead title={card.title} headline={card.headline} />
      {hasBody ? (
      <div className="flex flex-col px-3 pb-1">
        {card.emptyNote ? (
          <p data-testid="pt-empty-note" className="m-0 py-3" style={{ color: t.muted }}>{card.emptyNote}</p>
        ) : (
          <>
            {card.rows.length ? (
              <div data-testid="pt-dancer-rows" className="flex flex-col gap-2 py-2">
                {card.rows.map((r) => (
                  <div key={r.label} className="flex flex-col gap-1">
                    <span style={labelStyle}>{r.label}</span>
                    <span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{r.value}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {card.styles.length ? (
              <Section label="Styles" divider={div(1)}>
                <ul data-testid="pt-styles" className="m-0 flex list-none flex-wrap gap-1 p-0">
                  {card.styles.map((s) => (
                    <li key={s} style={{ background: t.chip.bg, color: t.chip.ink, borderRadius: t.chip.radius, fontSize: t.chip.size, fontWeight: t.chip.weight, padding: '2px 10px' }}>{s}</li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {card.songs.length ? (
              <Section label="Favourite songs" divider={div(2)}>
                <PlainList testId="pt-songs" items={card.songs} />
              </Section>
            ) : null}
            {card.achievements.length ? (
              <Section label="Achievements" divider={div(3)}>
                <PlainList testId="pt-achievements" items={card.achievements} />
              </Section>
            ) : null}
            {p ? (
              <div data-testid="pt-partner" className="flex flex-col gap-2 py-2" style={{ borderTop: div(4) ? `1px solid ${t.rowLine}` : undefined }}>
                <h3 className="m-0" style={{ fontSize: 13, fontWeight: 700, color: t.ink }}>{p.title}</h3>
                {p.lines.map((l) => (
                  <div key={l.label} className="flex flex-col gap-1">
                    <span style={labelStyle}>{l.label}</span>
                    <span style={{ overflowWrap: 'anywhere' }}>{l.value}</span>
                  </div>
                ))}
                {p.note ? <p className="m-0" style={{ overflowWrap: 'anywhere' }}>{p.note}</p> : null}
              </div>
            ) : null}
          </>
        )}
      </div>
      ) : null}
    </section>
  );
}
