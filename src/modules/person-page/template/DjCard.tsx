// DJ role card (ARC "The template", ROLE CARD). Renders model.roleCard for `dj` only: head (role + gigs headline),
// DJ name, genre chips (wrap, no "+N"), next gigs (max 3, from the model). Same layout as TeacherCard.
import { tokens as t } from './tokens';
import type { RoleCard } from './model';
import { CardHead, NextEvents, type ClassesState } from './TeacherCard';
import { cardStyle, labelStyle } from './PersonTemplate';

type Dj = Extract<RoleCard, { kind: 'dj' }>;

export function DjCard({ card, eventsState = 'loaded' }: { card: Dj; eventsState?: ClassesState }) {
  return (
    <section aria-labelledby="pt-role-h" data-testid="pt-dj-card" className="flex flex-col overflow-hidden" style={cardStyle}>
      <CardHead title={card.title} headline={card.headline} />
      <div className="flex flex-col px-3 pb-1">
        {card.emptyNote && eventsState === 'loading' ? (
          <div data-testid="pt-classes-loading" aria-busy="true" className="m-0 py-3">
            <div className="animate-pulse" style={{ width: 200, height: 19, borderRadius: 4, background: t.rowLine }} />
          </div>
        ) : card.emptyNote && eventsState === 'loaded' ? (
          <p data-testid="pt-empty-note" className="m-0 py-3" style={{ color: t.muted }}>{card.emptyNote}</p>
        ) : (
          <>
            {card.djName ? (
              <div className="flex flex-col gap-1 py-2">
                <span style={labelStyle}>DJ name</span>
                <span data-testid="pt-dj-name" style={{ fontWeight: 600 }}>{card.djName}</span>
              </div>
            ) : null}
            {card.genres.length ? (
              <div className="flex flex-col gap-1 py-2" style={{ borderTop: card.djName ? `1px solid ${t.rowLine}` : undefined }}>
                <span style={labelStyle}>Genres</span>
                <ul data-testid="pt-genres" className="m-0 flex list-none flex-wrap gap-1 p-0">
                  {card.genres.map((g) => (
                    <li key={g} style={{ background: t.chip.bg, color: t.chip.ink, borderRadius: t.chip.radius, fontSize: t.chip.size, fontWeight: t.chip.weight, padding: '2px 10px' }}>{g}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <NextEvents
              label="Next gigs" errorText="Gigs could not load." emptyText={card.noEventsNote} emptyTestId="pt-no-events"
              state={eventsState} next={card.next} divider={Boolean(card.djName) || card.genres.length > 0}
            />
          </>
        )}
      </div>
    </section>
  );
}
