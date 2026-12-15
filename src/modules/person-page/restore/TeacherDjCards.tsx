import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { PersonTemplateModel, RoleCard } from '../template/model';
import type { ClassesState } from '../template/TeacherCard';
import { Card, Row } from './Card';
import { cleanHref, styleFamilies } from './DancerCards';
import { rt } from './tokens';

// The teacher and DJ boxes of the restored person pages (SPEC.md teacher-* / dj-*). Facts come from
// template/model.ts (personTemplateModel): restyled here, not re-derived.
type Teacher = Extract<RoleCard, { kind: 'teacher' }>;
type Dj = Extract<RoleCard, { kind: 'dj' }>;
type Next = Teacher['next'];
type About = PersonTemplateModel['about'];

const ROW_RULE = '1px solid rgba(255, 255, 255, 0.07)';

/** SPEC p.empty: one centred grey line (empty, nothing filled in, or a failed list). */
const Empty = ({ text, status = false }: { text: string; status?: boolean }) => (
  <p role={status ? 'status' : undefined} data-testid="restore-empty" style={{ margin: 0, padding: '6px 0 14px', textAlign: 'center', color: rt.mute, fontSize: 14, lineHeight: '20.3px' }}>{text}</p>
);

/** SPEC a.r.cls: date tile (month + day), name, "19:00 &middot; venue", chevron. Opens the event. */
function NextList({ next, state, failed, none }: { next: Next; state: ClassesState; failed: string; none: string }) {
  if (state === 'loading') return <div aria-busy="true" data-testid="restore-list-loading" className="animate-pulse" style={{ height: 64, margin: '0 0 8px', borderRadius: 10, background: 'rgba(255,255,255,0.08)' }} />;
  if (state === 'error') return <Empty text={failed} status />;
  if (!next.length) return <Empty text={none} />;
  return (
    <div data-testid="restore-next">
      {next.map((c, i) => (
        <Link key={`${c.eventId}-${i}`} to={`/event/${c.eventId}`} style={{ display: 'grid', gridTemplateColumns: '44px 1fr 30px', columnGap: 10, alignItems: 'center', minHeight: 64, padding: '8px 0', borderTop: i ? ROW_RULE : 0, color: rt.ink, textDecoration: 'none' }}>
          <span aria-hidden style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 16, lineHeight: '17.6px', fontWeight: 700 }}>
            {c.month ? <small style={{ fontSize: 10, lineHeight: '11px', fontWeight: 700, color: rt.accentText }}>{c.month}</small> : null}
            {c.day}
          </span>
          <span style={{ minWidth: 0, fontSize: 15, lineHeight: '21.75px', fontWeight: 600, overflowWrap: 'anywhere' }}>
            {c.name}
            {c.time || c.venue ? (
              <small style={{ display: 'block', fontSize: 12, lineHeight: '17.4px', fontWeight: 400, color: rt.mute }}>
                {[c.time, c.venue].filter(Boolean).map((part, k) => <span key={k}>{k ? <> &middot; </> : null}{part}</span>)}
              </small>
            ) : null}
          </span>
          <span aria-hidden style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid rgba(255,255,255,0.18)', color: '#C3CCE0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ChevronRight style={{ width: 16, height: 16 }} />
          </span>
        </Link>
      ))}
    </div>
  );
}

/** About me (the dancer's own words) then Details. Instagram / Website only: never email, phone or WhatsApp. */
function AboutBox({ about }: { about: About }) {
  return (
    <Card title="About me">
      {about.bio ? <p style={{ margin: 0, padding: '2px 0 12px', fontSize: 15, lineHeight: '24px', color: '#E3E8F2', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{about.bio}</p> : null}
    </Card>
  );
}

function DetailsBox({ about }: { about: About }) {
  return (
    <Card title="Details">
      <Row label="Roots" value={about.from} />
      <Row label="Languages" value={about.languages} />
      <Row label="Instagram" value={about.instagram?.label ?? null} href={cleanHref(about.instagram?.href)} />
      <Row label="Website" value={about.website ? <span style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{about.website.label}</span> : null} href={cleanHref(about.website?.href)} />
    </Card>
  );
}

/** "3 years teaching" / "5 gigs coming up" (the model's own rule) -> "3" / "5". */
const leadNumber = (headline: string | null): string | null => (headline ? /^\d+/.exec(headline)?.[0] ?? null : null);

/** Mockup order: Teacher, Styles, About me, Next classes, Details (S14). Nothing filled in: the one Teacher box line. */
export function TeacherCards({ card, about, state }: { card: Teacher; about: About; state: ClassesState }) {
  const families = styleFamilies(card.styles);
  const empty = !!card.emptyNote && state === 'loaded';
  let body: ReactNode;
  if (empty) body = <Card title="Teacher"><Empty text={card.emptyNote as string} /></Card>;
  else body = (
    <>
      <Card title="Teacher"><Row label="Years teaching" value={leadNumber(card.headline)} /></Card>
      <Card title="Styles">
        {families.length ? (
          <div style={{ padding: '0 0 10px' }}>
            {families.map((f) => (
              <div key={f.family} style={{ display: 'grid', gridTemplateColumns: '92px 1fr', columnGap: 10, padding: '5px 0 0', fontSize: 15, lineHeight: '21.75px', fontWeight: 600 }}>
                <em style={{ fontStyle: 'normal', color: rt.accentText }}>{f.family}</em>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{f.names.join(', ')}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Card>
    </>
  );
  return (
    <>
      {body}
      <AboutBox about={about} />
      {empty ? null : <Card title="Next classes"><NextList next={card.next} state={state} failed="Classes could not load." none={card.noClassesNote} /></Card>}
      <DetailsBox about={about} />
    </>
  );
}

/**
 * Mockup order: DJ (Genres, Events coming up), About me, Next events, Details (S14). Never "gigs", no "DJ name" row
 * (the heading shows it), so a DJ name alone is not a DJ detail.
 */
export function DjCards({ card, about, state }: { card: Dj; about: About; state: ClassesState }) {
  const empty = !card.genres.length && !card.next.length && state === 'loaded';
  // countLabel shows a count only from 2; below that the shown list IS every upcoming event (max 3 shown).
  const count = state === 'loaded' ? leadNumber(card.headline) ?? String(card.next.length) : null;
  return (
    <>
      {empty ? <Card title="DJ"><Empty text="No DJ details or events added yet." /></Card> : (
        <Card title="DJ">
          <Row label="Genres" value={card.genres.join(', ')} />
          <Row label="Events coming up" value={count} />
        </Card>
      )}
      <AboutBox about={about} />
      {empty ? null : <Card title="Next events"><NextList next={card.next} state={state} failed="Events could not load." none="No events coming up" /></Card>}
      <DetailsBox about={about} />
    </>
  );
}
