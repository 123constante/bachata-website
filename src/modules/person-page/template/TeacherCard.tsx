// Teacher role card (ARC "The template", ROLE CARD). Renders model.roleCard for `teacher` only: navy
// header (role + years headline), styles chips (wrap, no "+N"), next classes (max 3, from the model).
import { Link } from 'react-router-dom';
import { tokens as t } from './tokens';
import type { RoleCard } from './model';
import { LINK_UNDERLINE, PT_FOCUS, cardStyle, labelStyle } from './PersonTemplate';

type Teacher = Extract<RoleCard, { kind: 'teacher' }>;

type NextItem = Teacher['next'][number];

export type ClassesState = 'loaded' | 'loading' | 'error';

// Pure: error only when there is no data to show (a failed refetch keeps the loaded list).
export function classesStateOf(a: { mounted: boolean; isLoading: boolean; isError: boolean; data: unknown }): ClassesState {
  if (!a.mounted || a.isLoading) return 'loading';
  if (a.isError && !a.data) return 'error';
  return 'loaded';
}

export function CardHead({ title, headline }: { title: string; headline: string | null }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2" style={{ background: t.cardHead.bg, color: t.cardHead.ink, borderBottom: `1px solid ${t.cardHead.line}` }}>
      <h2 id="pt-role-h" className="m-0" style={{ fontFamily: t.fonts.heading, fontWeight: 600, fontSize: 15 }}>{title}</h2>
      {headline ? <span data-testid="pt-headline" style={{ fontSize: 12, fontWeight: 600, color: t.cardHead.small }}>{headline}</span> : null}
    </div>
  );
}

export function NextEvents({ label, errorText, emptyText, emptyTestId, state, next, divider }: {
  label: string; errorText: string; emptyText: string; emptyTestId: string; state: ClassesState; next: NextItem[]; divider: boolean;
}) {
  return (
    <div className="flex flex-col py-2" style={{ borderTop: divider ? `1px solid ${t.rowLine}` : undefined }}>
      <span style={labelStyle}>{label}</span>
      {state === 'loading' ? (
        <div data-testid="pt-classes-loading" aria-busy="true" className="flex items-center gap-3 py-2" style={{ minHeight: t.tap }}>
          <div className="animate-pulse" style={{ width: 40, height: 40, borderRadius: 8, background: t.rowLine }} />
          <div className="flex flex-col gap-1">
            <div className="animate-pulse" style={{ width: 140, height: 14, borderRadius: 4, background: t.rowLine }} />
            <div className="animate-pulse" style={{ width: 100, height: 12, borderRadius: 4, background: t.rowLine }} />
          </div>
        </div>
      ) : state === 'error' ? (
        <p data-testid="pt-classes-error" role="status" className="m-0 py-2" style={{ color: t.muted }}>{errorText}</p>
      ) : next.length ? (
        <ul data-testid="pt-classes" className="m-0 flex list-none flex-col p-0">
          {next.map((c, i) => (
            <li key={`${c.eventId}-${i}`} style={{ borderTop: i ? `1px solid ${t.rowLine}` : undefined }}>
              <Link to={`/event/${c.eventId}`} className={`flex items-center gap-3 py-2 ${PT_FOCUS}`} style={{ minHeight: t.tap, color: t.ink }}>
                <span aria-hidden className="flex shrink-0 flex-col items-center justify-center" style={{ width: 40, height: 40, borderRadius: 8, background: t.chip.bg, color: t.chip.ink, fontWeight: 700, fontSize: 16 }}>{c.day}</span>
                <span className="flex min-w-0 flex-col">
                  <span data-testid="pt-class-name" className="truncate" style={{ fontWeight: 600, ...LINK_UNDERLINE }}>{c.name}</span>
                  <span className="truncate" style={{ fontSize: 12, color: t.muted }}>
                    {[c.date, c.time, c.venue].filter(Boolean).map((part, k) => (
                      <span key={k}>{k ? <> &middot; </> : null}{part}</span>
                    ))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p data-testid={emptyTestId} className="m-0 py-2" style={{ color: t.muted }}>{emptyText}</p>
      )}
    </div>
  );
}

export function TeacherCard({ card, classesState = 'loaded' }: { card: Teacher; classesState?: ClassesState }) {
  const settled = classesState === 'loaded';
  return (
    <section aria-labelledby="pt-role-h" data-testid="pt-role-card" className="flex flex-col overflow-hidden" style={cardStyle}>
      <CardHead title={card.title} headline={card.headline} />
      <div className="flex flex-col px-3 pb-1">
        {card.emptyNote && classesState === 'loading' ? (
          // Julian shape (no styles/details): the loaded card ends as one empty-note line, so load as one line too.
          <div data-testid="pt-classes-loading" aria-busy="true" className="m-0 py-3">
            <div className="animate-pulse" style={{ width: 200, height: 19, borderRadius: 4, background: t.rowLine }} />
          </div>
        ) : card.emptyNote && settled ? (
          <p data-testid="pt-empty-note" className="m-0 py-3" style={{ color: t.muted }}>{card.emptyNote}</p>
        ) : (
          <>
            {card.styles.length ? (
              <div className="flex flex-col gap-1 py-2">
                <span style={labelStyle}>Styles</span>
                <ul data-testid="pt-styles" className="m-0 flex list-none flex-wrap gap-1 p-0">
                  {card.styles.map((s) => (
                    <li key={s} style={{ background: t.chip.bg, color: t.chip.ink, borderRadius: t.chip.radius, fontSize: t.chip.size, fontWeight: t.chip.weight, padding: '2px 10px' }}>{s}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <NextEvents
              label="Next classes" errorText="Classes could not load." emptyText={card.noClassesNote} emptyTestId="pt-no-classes"
              state={classesState} next={card.next} divider={card.styles.length > 0}
            />
          </>
        )}
      </div>
    </section>
  );
}
