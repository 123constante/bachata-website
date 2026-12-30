// Which screen shows which made-up rows. The views only show things.
import { useRef, type ReactNode } from 'react';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import ListingIntro from '@/components/listing/ListingIntro';
import { Star, Sparkles } from 'lucide-react';
import '@/modules/home-map/homeMap.css';
import 'leaflet/dist/leaflet.css';
import { venueGoldInvertTheme } from '@/components/venue/venuePageTheme';
import VenueSectionTitle from '@/components/venue/VenueSectionTitle';
import ClassesTwoDoors from './views/ClassesTwoDoors';
import StartingSoon from './views/StartingSoon';
import LiveEventsSection from './views/LiveEventsSection';
import Tonight from './views/Tonight';
import { EventRow, TonightCard } from './views/cards';
import PinCards from './views/PinCard';
import { popupHtml } from './views/popupHtml';
import VenueWhatsOnList from './views/VenueWhatsOnList';
import NightsCard from './views/NightsCard';
import { TeacherWorld } from './views/TeacherWorld';
import { DjWorld } from './views/DjWorld';
import { MoreEventsSection } from './views/MoreEventsSection';
import { renderWidgetHtml } from './views/embedTemplate';
import SharePicture from './views/SharePicture';
import { EVENTS, SOON, byIds, mapEvent, startOf, type Ev } from './shared/data';
import { rowLabel } from './shared/labels';

const day = (e: Ev, o: Intl.DateTimeFormatOptions) => new Date(`${e.date}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
const short = (e: Ev) => day(e, { weekday: 'short', day: 'numeric', month: 'short' });
const noop = () => {};

const Page = ({ crumb, title, orange, children }: { crumb: 'classes' | 'parties'; title: string; orange: string; children: ReactNode }) => (
  <GlobalLayout breadcrumbs={buildBreadcrumbs(crumb)} hero={{ emoji: '\uD83C\uDF93', titleWhite: title, titleOrange: orange, floatingIcons: [Star, Sparkles] }}>{children}</GlobalLayout>
);
const Plain = ({ children }: { children: ReactNode }) => <GlobalLayout showSubheader={false}>{children}</GlobalLayout>;

function HomeRows() {
  const ref = useRef(noop);
  const rows = byIds('c0', 'c2', 'w1', 'u2', 'p2', 'cp2', 'c4', 'p1', 'c3', 'c1').map((e) => mapEvent(e) as never);
  return (
    <Plain>
      <div className="home-map hm-polish hm-look" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, height: 'auto', overflow: 'visible' }}>
        {rows.map((ev: never, i) => <EventRow key={i} event={ev} selected={false} onSelect={ref.current} onHover={ref.current} today="2026-12-29" />)}
      </div>
    </Plain>
  );
}

function TonightCards() {
  return (
    <Plain>
      <div className="home-map hm-polish hm-look" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, height: 'auto', overflow: 'visible' }}>
        {byIds('c2', 'w1', 'p2').map((e) => <TonightCard key={e.id} event={mapEvent(e) as never} user={null as never} selected={false} onSelect={noop} onHover={noop} today="2026-12-29" />)}
      </div>
    </Plain>
  );
}

const embed = (layout: 'list' | 'cards') => renderWidgetHtml({
  events: byIds('c2', 'w1', 'p1', 'c3', 'cp1', 'c1').map((e) => ({
    event_id: e.id, occurrence_id: `${e.id}-o`, name: e.name, type: e.kind === 'course' ? 'course' : 'standard', occurrence_date: e.date,
    starts_at: `${e.date}T${startOf(e)}:00+00:00`, ends_at: null, city_slug: 'london-gb', city_name: 'London', city_timezone: 'Europe/London',
    venue_id: null, venue_name: e.venue, venue_address: null, organiser_id: null, organiser_name: 'Sample Dance Co', cover_image_url: null, is_recurring: e.kind === 'weekly',
    line: rowLabel(e.id)?.one,
  })) as never,
  city_slug: 'london-gb', organiser_name: null, title: 'Bachata in London', theme: 'dark', layout, public_origin: 'https://mockup.invalid',
});

export type Case = { id: string; label: string; entry: string; render: () => ReactNode };

export const CASES: Case[] = [
  { id: 'classes', label: 'Classes page', entry: '/classes', render: () => (
    <Page crumb="classes" title="Bachata classes" orange="in London">
      <ListingIntro>Every bachata class in London this week, for beginners to advanced dancers.</ListingIntro>
      <ClassesTwoDoors serverTodayKey="2026-12-29" calendar={<p className="px-4 text-xs text-muted-foreground">The calendar stays as it is.</p>} />
    </Page>) },
  { id: 'soon', label: 'Courses starting soon', entry: '/classes', render: () => (
    <Page crumb="classes" title="Bachata classes" orange="in London"><StartingSoon list={SOON} /></Page>) },
  { id: 'parties', label: 'Parties page', entry: '/parties', render: () => (
    <Page crumb="parties" title="Bachata parties" orange="in London"><div className="px-4 mb-6">
      <LiveEventsSection id="this-week" heading="Bachata parties in London this week" partiesOnly groupByDay limit={Infinity} serverTodayKey="2026-12-29" />
    </div></Page>) },
  { id: 'guide', label: 'London guide list', entry: '/bachata-london', render: () => (
    <Plain><div className="px-4 py-4"><LiveEventsSection id="week" heading="Bachata in London this week" limit={Infinity} groupByDay serverTodayKey="2026-12-29" /></div></Plain>) },
  { id: 'tonight', label: 'Tonight', entry: '/tonight', render: () => <Tonight serverTodayKey="2026-12-29" /> },
  { id: 'home', label: 'Home and city home rows', entry: '/', render: () => <HomeRows /> },
  { id: 'home-tonight', label: 'Home tonight cards', entry: '/', render: () => <TonightCards /> },
  { id: 'pin', label: 'Map pin card', entry: '/', render: () => (
    <Plain><PinCards html={byIds('c2', 'w1', 'cp1').map((e) => popupHtml(mapEvent(e) as never, rowLabel(e.id)?.one ?? null))} /></Plain>) },
  { id: 'venue', label: 'Venue page list', entry: '/venues/x', render: () => (
    <Plain><div className="px-3 py-4" style={venueGoldInvertTheme as never}>
      <VenueSectionTitle>What&rsquo;s on here</VenueSectionTitle>
      <VenueWhatsOnList venueName="The Made-Up Hall" events={byIds('c2', 'p2', 'c3', 'cp1', 'w1', 'u2').map((e) => ({ event_id: e.id, occurrence_id: `${e.id}-o`, slug: null, instance_start: `${e.date}T${startOf(e)}:00+00:00`, name: e.name, poster_url: null, type: 'standard' })) as never} />
    </div></Plain>) },
  { id: 'organiser', label: 'Organiser next nights', entry: '/organisers/x', render: () => (
    <Plain><div className="px-4 py-4 flex flex-col gap-3">
      <h2 className="text-xl font-bold text-center">Next nights</h2>
      {byIds('c2', 'w1', 'p1', 'c3', 'cp1', 'c1').map((e) => (
        <NightsCard key={e.id} rowId={e.id} href="#" name={e.name} posterUrl={null} weekday={day(e, { weekday: 'long' })} time={startOf(e)} day={day(e, { day: 'numeric' })} month={day(e, { month: 'short' })}
          chipText={e.date === '2026-12-29' ? 'Tonight' : null} chipSoon={e.date === '2026-12-29'} metaLine={e.venue} actionLabel="View" initials="SD" />
      ))}
    </div></Plain>) },
  { id: 'teacher', label: 'Teacher page list', entry: '/teachers/x', render: () => (
    <Plain><div className="px-3 py-4"><TeacherWorld photo={null} classes="ready" onRetry={noop} view={{ big: 'Sample Teacher', flag: null, lines: ['London'], heading: 'Next classes',
      upcoming: byIds('c2', 'w1', 'c3', 'c1').map((e) => ({ eventId: e.id, time: startOf(e), date: short(e), name: e.name, venue: e.venue })), emptyAction: null, details: [], contact: null, invite: null }} /></div></Plain>) },
  { id: 'dj', label: 'DJ page list', entry: '/djs/x', render: () => (
    <Plain><div className="px-3 py-4"><DjWorld photo={null} bio={null} dates="ready" onRetry={noop} view={{ big: 'DJ Sample', small: null, kicker: 'DJ', flag: null, count: null,
      upcoming: byIds('p2', 'cp2', 'p1', 'cp1').map((e, i) => ({ eventId: e.id, day: day(e, { day: 'numeric' }), when: `${short(e)} \u00b7 ${startOf(e)}`, name: e.name, venue: e.venue, next: i === 0 })), played: [], emptyAction: null, book: null, invite: null }} /></div></Plain>) },
  { id: 'dont-miss', label: 'Event page: Don\u2019t miss this week', entry: '/event/x', render: () => (
    <Plain><div style={{ ['--bento-surface' as never]: '161 30% 9%', ['--bento-surface-raised' as never]: '161 27% 14%', ['--bento-accent' as never]: '38 39% 50%', ['--bento-fg' as never]: '41 38% 76%', ['--bento-fg-muted' as never]: '41 17% 56%', background: 'hsl(161 30% 9%)', padding: 12 }}>
      <MoreEventsSection currentEventId="x" organiserId="o" organiserName="Sample Dance Co" citySlug="london-gb" cityName="London" />
    </div></Plain>) },
  { id: 'embed', label: 'Embed on another site (list)', entry: '/', render: () => <iframe title="embed" srcDoc={embed('list')} style={{ width: '100%', height: 844, border: 0 }} /> },
  { id: 'embed-cards', label: 'Embed on another site (cards)', entry: '/', render: () => <iframe title="embed" srcDoc={embed('cards')} style={{ width: '100%', height: 844, border: 0 }} /> },
  { id: 'share', label: 'Share picture (approximation)', entry: '/', render: () => (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {byIds('c2', 'w1', 'cp1').map((e) => <SharePicture key={e.id} pill={e.kind === 'course' ? 'COURSE' : e.cls ? 'CLASS' : 'PARTY'} title={e.name} meta={`${short(e)} - ${e.venue}`} line={rowLabel(e.id)?.one ?? null} />)}
    </div>) },
];
export const ALL_EVENTS = EVENTS;
