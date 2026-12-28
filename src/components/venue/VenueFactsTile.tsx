// DRAWING: the app does not render this yet. The event page's tile for the saved venue facts its small venue box has no room for.
import type { ReactNode } from 'react';
import { VideoFrame } from '@/components/VideoFrame';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { parseVenueVideoUrl, type VenueVideo } from '@/lib/parseVenueVideoUrl';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BENTO_SURFACE } from '@/modules/event-page/bento/BentoGrid';
import { accessText, extractHoursRows, extractParkingNote, extractPhotos, type VenueWithAccess } from '@/pages/VenueEntity';
import { facilityLabels, floorLabel } from './VenueFacilitiesCard';
import { formatTime } from './VenueGoodToKnow';
import { stationLine, transportNotes, venueStations } from './venueStations';
import { useFacilityLookup } from '@/hooks/useFacilityOptions';

const yesNo = (v: boolean | null | undefined, yes = 'Yes', no = 'No') => (v == null ? null : v ? yes : no);

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <div className="text-[9px] font-bold uppercase leading-[1.35] tracking-[0.08em]" style={{ color: '#a59474' }}>{label}</div>
    <div className="mt-[2px] break-words text-[13px] leading-[1.5]" style={{ color: 'hsl(var(--bento-fg))' }}>{children}</div>
  </div>
);

const Chips = ({ items }: { items: string[] }) => (
  <div className="mt-[4px] flex flex-wrap gap-[6px]">
    {items.map((t) => (
      <span key={t} className="min-w-0 max-w-full break-words rounded-[14px] border border-white/15 bg-white/[0.04] px-3 py-[6px] text-[12px] font-medium leading-[1.3] text-white/80">{t}</span>
    ))}
  </div>
);

export function VenueFactsTile({ venue }: { venue: VenueWithAccess }) {
  const { lookup } = useFacilityLookup({ dancerFacingOnly: false });
  // The box above already shows the nearest station and the first photo.
  const moreStations = venueStations(venue.transport_json).slice(1);
  const morePhotos = extractPhotos(venue).slice(1);
  const hours = extractHoursRows(venue);
  const rules = (venue.rules ?? []).filter((r) => r?.trim());
  const features = facilityLabels(venue.facilities_new, lookup).map((f) => f.label);
  const videos = (venue.video_urls ?? []).map((u) => parseVenueVideoUrl(u)).filter((v): v is VenueVideo => v !== null);

  const short = [
    ['Bar', yesNo(venue.bar_available)],
    ['Cloakroom', yesNo(venue.cloakroom_available)],
    ['ID', yesNo(venue.id_required, 'Required', 'Not needed')],
    ['Last entry', venue.last_entry_time ? formatTime(venue.last_entry_time) : null],
    ['Floor', venue.floor_type ? floorLabel(venue.floor_type).replace(/ floor$/, '') : null],
    ['Capacity', venue.capacity ? `~${venue.capacity}` : null],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  const long = [
    ['Getting here', transportNotes(venue.transport_json)],
    ['Parking', extractParkingNote(venue)],
    ['Wheelchair', accessText(venue)],
    ['Water & refills', venue.water_situation?.trim()],
    ['Food nearby', venue.food_situation?.trim()],
    ['Getting home', venue.late_night_notes?.trim()],
  ].filter((f): f is [string, string] => Boolean(f[1]));

  if (![short, long, moreStations, morePhotos, hours, rules, features, videos].some((l) => l.length > 0)) return null;

  return (
    <div className="mb-[12px] mt-[12px]" data-testid="venue-facts-tile">
      <BentoTile title="The venue" color={BENTO_SURFACE} mode="container">
        <div className="flex flex-col gap-[12px]">
          {short.length > 0 && (
            <div className="grid grid-cols-3 gap-[6px]">
              {short.map(([label, value]) => (
                <div
                  key={label}
                  className="flex min-w-0 flex-col items-center justify-center rounded-[12px] px-[6px] py-[8px] text-center"
                  style={{ background: 'hsl(var(--bento-surface))', border: '1px solid var(--bento-hairline)' }}
                >
                  <Row label={label}>{value}</Row>
                </div>
              ))}
            </div>
          )}
          {moreStations.length > 0 && (
            <Row label="Also near">{moreStations.map((s) => <div key={s.station}>{stationLine(s)}</div>)}</Row>
          )}
          {long.map(([label, value]) => <Row key={label} label={label}>{value}</Row>)}
          {hours.length > 0 && (
            <Row label="Opening hours">
              {hours.map((h) => (
                <div key={h.day} className={`flex justify-between gap-3${h.isToday ? ' font-bold' : ''}`}><span>{h.day}</span><span>{h.display}</span></div>
              ))}
            </Row>
          )}
          {features.length > 0 && <Row label="Features"><Chips items={features} /></Row>}
          {rules.length > 0 && <Row label="House rules"><Chips items={rules} /></Row>}
          {morePhotos.length > 0 && (
            <div className="grid grid-cols-3 gap-[6px]">
              {morePhotos.map((src, i) => (
                <img key={src} src={optimizedImageUrl(src, 480)} alt={`${venue.name}, picture ${i + 2}`} loading="lazy" className="aspect-square w-full rounded-[10px] object-cover" />
              ))}
            </div>
          )}
          {videos.map((v, i) => (
            <VideoFrame key={i} video={v} title={`${venue.name}, video ${i + 1}`} boxClassName="overflow-hidden rounded-[14px]" hugClassName="overflow-hidden rounded-[14px]" />
          ))}
        </div>
      </BentoTile>
    </div>
  );
}
