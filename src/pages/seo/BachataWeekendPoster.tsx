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
import { buildWeekendFaqJsonLd, weekendFaqs } from './weekendFaq';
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

/** The first three weekend rows, in day order, that have a flyer (by row identity). */
function flyerRows(all: CalendarEventRow[]): Set<CalendarEventRow> {
  const out = new Set<CalendarEventRow>();
  for (const e of all) {
    if (out.size >= MAX_FLYERS) break;
    if (typeof e.cover_image_url === 'string' && e.cover_image_url.trim() !== '') out.add(e);
  }
  return out;
}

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
          <span aria-hidden={showImg ? 'true' : undefined}>{time}</span>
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
  const faqs = weekendFaqs(total > 0);
  // Which day tab is lit. null on the server and the first client render, so
  // the markup matches; CSS alone lights the first tab until a tap or a scroll.
  const [on, setOn] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const dayKeys = total > 0 ? days.map((d) => d.key).join(',') : '';
  // A day that has dropped off the list (date rollover) must not hold the light.
  const lit = on !== null && days.some((d) => anchor(d.key) === on) ? on : null;
  useEffect(() => {
    const el = wrap.current;
    if (!el || dayKeys === '' || !('IntersectionObserver' in window)) return;
    const head =
      parseInt(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h'), 10) || 60;
    const bar = el.querySelector<HTMLElement>('nav.rail')?.offsetHeight ?? 0;
    const ids = Array.from(el.querySelectorAll('section.day'), (s) => s.id);
    // Two days can share the band. Light the later one, and when it scrolls
    // back out fall back to the day still in view (it fires no event itself).
    const inView = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target.id);
          else inView.delete(entry.target.id);
        }
        const last = ids.filter((id) => inView.has(id)).pop();
        if (last) setOn(last);
        else {
          // No day in the band. Above the day list (Back, scrollTo(0,0)): clear the
          // light so the first tab shows again. Below it (FAQ, links): keep it.
          const first = el.querySelector('section.day');
          if (first && first.getBoundingClientRect().top > head + bar + 8) setOn(null);
        }
      },
      { rootMargin: `-${head + bar + 8}px 0px -60% 0px` },
    );
    el.querySelectorAll('section.day').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [dayKeys]);
  return (
    <div className="wkp" ref={wrap}>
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
        {total > 0 ? <p className="intro">Pick a day. Tap an event for details.</p> : null}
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
            <div className={lit ? 'days moved' : 'days'}>
              {days.map((d) => {
                const id = anchor(d.key);
                return (
                  <a key={d.key} className={lit === id ? 'on' : undefined} href={`#${id}`} onClick={() => setOn(id)}>
                    {SHORT[weekdayOfKey(d.key)]} <small>{dayNum(d.key)} &middot; {d.events.length}</small>
                  </a>
                );
              })}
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
                  <Row key={`${e.event_id}-${d.key}`} e={e} flip={i % 2 === 1} flyer={flyers.has(e)} />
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
        {faqs.map((f, i) => (
          <details key={f.q} open={i === 0 ? true : undefined}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialiseJsonLd(buildWeekendFaqJsonLd(faqs)) }} />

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
