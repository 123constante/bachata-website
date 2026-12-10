/**
 * Weekend poster: the dark fly-poster look for /bachata-this-weekend-london,
 * shown only when `flags.weekendPoster` is on (BachataWeekend.tsx decides).
 * Data comes in through props from the live page: same hook, same rows, same
 * grouping. Owner-approved mockup: docs/briefs/weekend-poster-mockup-ref.md on
 * branch brief/weekend-poster-pr2-poster. Shows only what the mockup shows:
 * day, time, name, venue, flyer. Never category, price or type labels.
 *
 * Value imports from BachataWeekend.tsx are a deliberate cycle: they are only
 * read at render time, never at module load, so the order cannot bite.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { eventHref } from '@/lib/seo/eventHref';
import { weekdayOfKey } from '@/lib/londonDate';
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';
import { OTHER_NIGHTS, dayHeading, fmtTime, type WeekendDay } from './BachataWeekend';
import { WEEKEND_FAQS, buildWeekendFaqJsonLd } from './weekendFaq';
import { WEEKEND_POSTER_CSS } from './weekendPosterCss';

const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MAX_FLYERS = 3;
const EXTRA = [
  { to: '/classes', label: 'Find a class' },
  { to: '/learn-bachata-london', label: 'New to bachata?' },
];

const dayNum = (key: string): number => Number(key.slice(8, 10));
const month = (key: string): string => MONTHS[Number(key.slice(5, 7)) - 1];
const shortDay = (key: string): string => `${SHORT[weekdayOfKey(key)]} ${dayNum(key)}`;
const anchor = (key: string): string => SHORT[weekdayOfKey(key)].toLowerCase();
const plural = (n: number): string => `${n} event${n === 1 ? '' : 's'}`;

/** "Fri 11 - Sun 13 Dec"; one day: "Sun 13 Dec"; across months: "Fri 30 Jan - Sun 1 Feb". */
function posterRange(keys: string[]): string {
  if (keys.length === 0) return '';
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (first === last) return `${shortDay(first)} ${month(first)}`;
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  return `${shortDay(first)}${sameMonth ? '' : ` ${month(first)}`} \u2013 ${shortDay(last)} ${month(last)}`;
}

/** Event ids (event|day) of the first three weekend rows, in day order, that have a flyer. */
function flyerRows(all: CalendarEventRow[]): Set<string> {
  const out = new Set<string>();
  for (const e of all) {
    if (out.size >= MAX_FLYERS) break;
    if (typeof e.cover_image_url === 'string' && e.cover_image_url.trim() !== '') out.add(rowId(e));
  }
  return out;
}
const rowId = (e: CalendarEventRow): string => `${e.event_id}|${e.instance_date ?? ''}|${String(e.occurrence_starts_at ?? '')}`;

const Row = ({ e, flip, flyer }: { e: CalendarEventRow; flip: boolean; flyer: boolean }) => {
  const time = fmtTime(e.occurrence_starts_at);
  const img = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState(false);
  // A server-rendered <img> that failed before hydration never fires React's
  // onError, so check it once on mount too. Initial state matches the server.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setBroken(true);
  }, []);
  const showImg = flyer && !broken;
  const cls = `ev${flip ? ' flip' : ''}${flyer ? ' hasfly' : ''}${flyer && broken ? ' noimg' : ''}`;
  return (
    <Link className={cls} to={eventHref(e)}>
      <div className="pin">
        <div className="tile">
          <span aria-hidden="true">{time}</span>
          {showImg ? (
            <img
              ref={img}
              src={e.cover_image_url as string}
              alt={e.name}
              width={114}
              height={142}
              loading="lazy"
              decoding="async"
              onError={() => setBroken(true)}
            />
          ) : null}
        </div>
      </div>
      <div>
        <div className="time">{time}</div>
        <h3>{e.name}</h3>
        {e.location ? <p className="venue">{e.location}</p> : null}
        <span className="go">See details &rarr;</span>
      </div>
    </Link>
  );
};

const BachataWeekendPoster = ({ days, all }: { days: WeekendDay[]; all: CalendarEventRow[] }) => {
  const flyers = flyerRows(all);
  const total = all.length;
  return (
    <div className="wkp">
      <style dangerouslySetInnerHTML={{ __html: WEEKEND_POSTER_CSS }} />
      <section className="hero">
        <p className="kick">
          {posterRange(days.map((d) => d.key))}
          {total > 0 ? <> <i>&bull;</i> {plural(total)}</> : null}
        </p>
        <h1>
          <span className="a">Bachata</span> <span className="b">this weekend</span>{' '}
          <span className="c">in London</span>
        </h1>
        <p className="intro">Pick a day. Tap an event for details.</p>
      </section>

      {total === 0 ? (
        <p className="allnone">
          <span>Nothing listed for this weekend yet.</span>
          <br />
          See <Link to="/tonight">Tonight</Link> or <Link to="/parties">all parties</Link>, or browse a weekday:{' '}
          {OTHER_NIGHTS.slice(1, 5).map((n, i) => (
            <span key={n.to}>
              {i > 0 && ', '}
              <Link to={n.to}>{n.label}</Link>
            </span>
          ))}
          .
        </p>
      ) : (
        <>
          <nav className="rail" aria-label="Jump to a day">
            <div className="days">
              {days.map((d) => (
                <a key={d.key} href={`#${anchor(d.key)}`}>
                  {SHORT[weekdayOfKey(d.key)]} <small>{dayNum(d.key)} &middot; {d.events.length}</small>
                </a>
              ))}
            </div>
          </nav>
          {days.map((d) => (
            <section key={d.key} className="day" id={anchor(d.key)}>
              <h2>
                <span className="n" aria-hidden="true">{dayNum(d.key)}</span>
                <span className="w">{dayHeading(d.key)}</span>
              </h2>
              <p className="cnt">{d.events.length > 0 ? plural(d.events.length) : 'Nothing listed yet'}</p>
              {d.events.length === 0 ? (
                <p className="none">
                  Nothing listed for {LONG[weekdayOfKey(d.key)]} yet. See <Link to="/tonight">Tonight</Link> or{' '}
                  <Link to="/parties">all parties</Link>.
                </p>
              ) : (
                d.events.map((e, i) => (
                  <Row key={`${e.event_id}-${d.key}`} e={e} flip={i % 2 === 1} flyer={flyers.has(rowId(e))} />
                ))
              )}
            </section>
          ))}
        </>
      )}

      <section className="faq" id="faq">
        <h2>
          Quick answers <em>before you go</em>
        </h2>
        {WEEKEND_FAQS.map((f, i) => (
          <details key={f.q} open={i === 0 ? true : undefined}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialiseJsonLd(buildWeekendFaqJsonLd()) }} />

      <nav className="more" aria-label="More bachata in London">
        <h2>Not this weekend?</h2>
        {[...OTHER_NIGHTS, ...EXTRA].map((n) => (
          <Link key={n.to} to={n.to}>
            <div>{n.label}</div>
            <span>&rarr;</span>
          </Link>
        ))}
      </nav>
      <footer>Bachata Calendar &middot; London</footer>
    </div>
  );
};

export default BachataWeekendPoster;
