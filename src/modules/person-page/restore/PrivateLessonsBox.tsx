import { Card, Row } from './Card';
import { rt } from './tokens';

// The Private lessons box of the restored teacher page, with the "Ask about lessons" button. Shows things only.
export type PrivateLessons = {
  kinds: readonly string[];
  /** As the teacher ticked them: My studio, Your home, Online. */
  places: readonly string[];
  area: string | null;
  /** Only with "Your home". */
  miles: number | null;
  /** Whole pounds an hour. null = "Ask for price". */
  fromPounds: number | null;
  /** One-tap facts the teacher chose; each row shows only when chosen. */
  facts?: readonly string[];
  /** Free, Discounted or Normal price. */
  firstLesson?: string | null;
  /** Lead, Follow or Both. */
  teaches?: string | null;
  /** The teacher's own short line on what happens in a first lesson; shown only when filled. */
  firstPlan?: string | null;
  /** The teacher's chosen public contact, already checked. null = no button. */
  ask: { href: string; opens: string } | null;
};

/** The teacher ticked "My studio"; a student reads "At the teacher's studio". */
const placeText = (place: string, miles: number | null): string => {
  if (place === 'My studio') return 'At the teacher\u2019s studio';
  if (place === 'Your home') return miles ? `Comes to you, within ${miles} miles` : 'Comes to you';
  return place;
};

export function PrivateLessonsBox({ lessons }: { lessons: PrivateLessons | null }) {
  if (!lessons) return null;
  const { ask } = lessons;
  return (
    <Card title="Private lessons">
      <Row label="For" value={lessons.kinds.join(', ')} />
      <Row label="Where" value={lessons.places.length ? <>{lessons.places.map((p) => <span key={p} style={{ display: 'block' }}>{placeText(p, lessons.miles)}</span>)}</> : null} />
      <Row label="Area" value={lessons.area} />
      <Row label="Price" value={lessons.fromPounds ? `From \u00A3${lessons.fromPounds} an hour` : 'Ask for price'} />
      <Row label="First lesson" value={lessons.firstLesson ?? null} />
      <Row label="Teaches" value={lessons.teaches === 'Both' ? 'Lead and follow' : lessons.teaches ?? null} />
      <Row label="Good to know" value={lessons.facts?.length ? <>{lessons.facts.map((x) => <span key={x} style={{ display: 'block' }}>{x}</span>)}</> : null} />
      {lessons.firstPlan?.trim() ? (
        <div data-testid="first-lesson-plan" style={{ padding: '10px 0 12px', borderTop: '1px solid rgba(255, 255, 255, 0.07)' }}>
          <p style={{ margin: '0 0 2px', fontSize: 12, lineHeight: '17.4px', color: rt.mute }}>In your first lesson</p>
          <p style={{ margin: 0, fontSize: 15, lineHeight: '22px', color: rt.ink, overflowWrap: 'anywhere' }}>{lessons.firstPlan.trim()}</p>
        </div>
      ) : null}
      {ask ? (
        <div style={{ padding: '8px 0 12px' }}>
          <a
            data-testid="ask-lessons"
            href={ask.href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 12, background: rt.accent, color: rt.onAccent, fontFamily: rt.fonts.body, fontSize: 16, fontWeight: 700, textDecoration: 'none' }}
          >
            Ask about lessons
          </a>
          <p style={{ margin: '6px 0 0', textAlign: 'center', fontSize: 12, lineHeight: '17.4px', color: rt.mute }}>{ask.opens}</p>
        </div>
      ) : null}
    </Card>
  );
}
