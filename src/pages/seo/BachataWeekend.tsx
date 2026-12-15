/**
 * Bachata this weekend: /bachata-this-weekend-london
 *
 * Day blocks for the coming Fri / Sat / Sun (London days). Day-only rules, no
 * clock rules: a day shows ALL its events. Mon-Thu -> Fri,Sat,Sun; Fri -> same;
 * Sat -> Sat,Sun; Sun -> Sun. Shares the 7-day `guide` window with the loader.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { SITE_ORIGIN, type SeoInput } from '@/lib/seo';
import { absoluteEventHref, eventHref } from '@/lib/seo/eventHref';
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { type WallClock, formatWallClockLocalIntl, wallClockDateKey } from '@/lib/time/wallClock';
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { SEO_LANDING_WINDOWS, useSeoLandingEvents } from '@/lib/seoLandingEvents';
import { useLondonToday } from '@/hooks/useLondonToday';
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';
import { flags } from '@/lib/featureFlags';
import BachataWeekendPoster from './BachataWeekendPoster';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MAX_ROWS = 30;
export const OTHER_NIGHTS = [
  { to: '/tonight', label: 'Tonight' },
  { to: '/bachata-london-monday', label: 'Monday' },
  { to: '/bachata-london-tuesday', label: 'Tuesday' },
  { to: '/bachata-london-wednesday', label: 'Wednesday' },
  { to: '/bachata-london-thursday', label: 'Thursday' },
  { to: '/parties', label: 'All parties' },
];

export function weekendSeoInput(): SeoInput {
  return {
    title: 'Bachata this weekend in London | Classes & Socials',
    description:
      'Every bachata class, social and party in London from Friday to Sunday. Tap one to see the details.',
    canonical: `${SITE_ORIGIN}/bachata-this-weekend-london`,
    ogType: 'article',
  };
}

/** Day keys shown for a London today key (Sun=0 .. Sat=6). */
export function weekendDayKeys(todayKey: string): string[] {
  const dow = weekdayOfKey(todayKey);
  if (dow === 0) return [todayKey];
  if (dow === 6) return [todayKey, addDaysToKey(todayKey, 1)];
  const fri = addDaysToKey(todayKey, 5 - dow);
  return [fri, addDaysToKey(fri, 1), addDaysToKey(fri, 2)];
}

export function dayHeading(key: string): string {
  return `${DAY_NAMES[weekdayOfKey(key)]} ${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
}

export interface WeekendDay { key: string; events: CalendarEventRow[] }

const rowKey = (e: CalendarEventRow): string | null => {
  const k = e.instance_date ?? wallClockDateKey(e.occurrence_starts_at);
  return k ? k.slice(0, 10) : null;
};

/** Group by day, sort by start, dedupe event_id+day, cap total rows. */
export function groupWeekend(events: CalendarEventRow[], todayKey: string): WeekendDay[] {
  const days = weekendDayKeys(todayKey).map((key) => ({ key, events: [] as CalendarEventRow[] }));
  const byKey = new Map(days.map((d) => [d.key, d]));
  const seen = new Set<string>();
  for (const e of events) {
    if (e.is_cancelled) continue;
    const k = rowKey(e);
    const day = k ? byKey.get(k) : undefined;
    if (!k || !day || seen.has(`${e.event_id}|${k}`)) continue;
    seen.add(`${e.event_id}|${k}`);
    day.events.push(e);
  }
  let left = MAX_ROWS;
  for (const d of days) {
    d.events.sort((a, b) =>
      String(a.occurrence_starts_at ?? '').localeCompare(String(b.occurrence_starts_at ?? '')),
    );
    d.events = d.events.slice(0, left);
    left -= d.events.length;
  }
  return days;
}

export const fmtTime = (wc: WallClock | null | undefined): string =>
  formatWallClockLocalIntl(wc, { hour: '2-digit', minute: '2-digit' }) ?? '';

const ItemListJsonLd = ({ events }: { events: CalendarEventRow[] }) => {
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    url: `${SITE_ORIGIN}/bachata-this-weekend-london`,
    itemListElement: events.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteEventHref(SITE_ORIGIN, e),
      name: e.name,
    })),
  };
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialiseJsonLd(payload) }} />
  );
};

const CELL = 'block rounded-md border border-[#333] p-2 text-center font-semibold text-white no-underline';

const BachataWeekend = ({ serverTodayKey }: { serverTodayKey?: string }) => {
  const todayKey = useLondonToday(serverTodayKey);
  const { data: events = [] } = useSeoLandingEvents(todayKey, SEO_LANDING_WINDOWS.guide, true);
  const days = useMemo(() => groupWeekend(events as CalendarEventRow[], todayKey), [events, todayKey]);
  const all = days.flatMap((d) => d.events);

  if (flags.weekendPoster) {
    return (
      <GlobalLayout showSubheader={false}>
        {all.length > 0 && <ItemListJsonLd events={all} />}
        <BachataWeekendPoster days={days} all={all} />
      </GlobalLayout>
    );
  }

  return (
    <GlobalLayout showSubheader={false}>
      {all.length > 0 && <ItemListJsonLd events={all} />}
      <article className="mx-auto max-w-3xl px-4 py-4" style={{ color: '#fff' }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, letterSpacing: '-.02em', lineHeight: 1.15, margin: 0 }}>
          Bachata this weekend in London
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: 14, color: '#aaa', lineHeight: 1.35 }}>
          Every bachata class, social and party in London from Friday to Sunday. Tap one to see the details.
        </p>

        {all.length === 0 && (
          <p style={{ marginTop: 18, fontSize: 14, color: '#aaa' }}>
            Nothing listed for this weekend yet. See{' '}
            <Link to="/tonight" className="underline">Tonight</Link> or{' '}
            <Link to="/parties" className="underline">all parties</Link>, or browse a weekday:{' '}
            {OTHER_NIGHTS.slice(1, 5).map((n, i) => (
              <span key={n.to}>
                {i > 0 && ', '}
                <Link to={n.to} className="underline">{n.label}</Link>
              </span>
            ))}
            .
          </p>
        )}

        {days.map((d) => {
          const name = DAY_NAMES[weekdayOfKey(d.key)];
          return (
            <section key={d.key}>
              <h2 style={{ margin: '18px 0 8px', fontSize: 17, fontWeight: 700 }}>
                {dayHeading(d.key)}{' '}
                <small style={{ fontWeight: 400, color: '#aaa', fontSize: 13 }}>
                  ({d.events.length} event{d.events.length === 1 ? '' : 's'})
                </small>
              </h2>
              {d.events.length === 0 ? (
                <p style={{ fontSize: 14, color: '#aaa' }}>
                  Nothing listed for {name} yet. See{' '}
                  <Link to="/tonight" className="underline">Tonight</Link> or{' '}
                  <Link to="/parties" className="underline">all parties</Link>.
                </p>
              ) : (
                d.events.map((e) => {
                  const time = fmtTime(e.occurrence_starts_at);
                  return (
                    <Link
                      key={`${e.event_id}-${d.key}`}
                      to={eventHref(e)}
                      style={{
                        display: 'block', border: '1px solid #333', borderRadius: 6,
                        padding: '10px 12px', marginTop: 8, background: '#121212',
                        color: '#fff', textDecoration: 'none',
                      }}
                    >
                      <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{e.name}</span>
                      <span style={{ display: 'block', fontSize: 12, color: '#aaa', marginTop: 3 }}>
                        {e.location ? <>{e.location}{time ? <> &middot; </> : null}</> : null}
                        {time ? <em style={{ color: '#ffa500', fontWeight: 700, fontStyle: 'normal' }}>{time}</em> : null}
                      </span>
                    </Link>
                  );
                })
              )}
            </section>
          );
        })}

        <footer style={{ marginTop: 18, borderTop: '1px solid #333', paddingTop: 12, fontSize: 13, color: '#aaa' }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, margin: 0 }}>Other nights</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>
            {OTHER_NIGHTS.map((n) => (
              <Link key={n.to} to={n.to} className={CELL} style={{ fontSize: 13, minHeight: 44 }}>
                {n.label}
              </Link>
            ))}
          </div>
          <p style={{ marginTop: 12 }}>
            More: <Link to="/classes" className="underline">Find a class</Link> &middot;{' '}
            <Link to="/learn-bachata-london" className="underline">New to bachata?</Link>
          </p>
        </footer>
      </article>
    </GlobalLayout>
  );
};

export default BachataWeekend;
