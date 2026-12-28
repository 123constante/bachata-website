import { resolveTransportMode } from '@/lib/transportMode';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';
import type { EventPageModel } from '@/modules/event-page/types';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { VENUE_ADD_ENABLED, formatVenueAddress } from '@/lib/formatVenueAddress';

type VenueBlockProps = {
  location: EventPageModel['location'];
  // When true, a third line showing the city name is appended (name /
  // address / city). Used when PromoBlock occupies the top-right slot and
  // the standalone CityBlock is therefore hidden — keeping the city visible
  // somewhere on the page. Phase 8c.
  showCityLine?: boolean;
  // Source event id — appended to the venue page URL as `?from=event:<id>`
  // so the venue page can run its warm-entry flow (filter the source event
  // out of "events here", show a thin breadcrumb back to the event).
  eventId?: string | null;
  // Source occurrence id — appended as `&occ=<id>` when present, for
  // occurrence-level filtering (only suppress the specific occurrence the user
  // came from, not the entire recurring series).
  occurrenceId?: string | null;
  // Drawing only (docs/briefs/venue-lookup-draw.md): the proposed extra facts.
  // A blank one draws no row, so an unknown never reads as "No parking".
  facts?: { stationType?: string; parking?: string; wheelchair?: string };
};

export const VenueBlock = ({ location, showCityLine = false, eventId = null, occurrenceId = null, facts }: VenueBlockProps) => {
  const hasVenueIdentity = Boolean(location.venueName || location.address);
  if (!hasVenueIdentity) return null;

  // Walking-distance line: only the first station is shown, only when both
  // the station name and a numeric walk-minute value are present.
  const nearest = location.transportJson?.nearest_stations?.[0];
  const walkMinutes = nearest?.walking_distance_minutes;
  const hasWalkingLine =
    Boolean(nearest?.station) && typeof walkMinutes === 'number' && Number.isFinite(walkMinutes);
  const transportMeta = resolveTransportMode(nearest?.mode, nearest?.line_names);

  const venueAdd = VENUE_ADD_ENABLED();
  // The one-line address already carries the city when the flag is on.
  const showCity = showCityLine && Boolean(location.cityName) && !venueAdd;

  // Address line: street + postcode, comma-separated. The comma is dropped
  // when there is no postcode so the line never reads "10 Beak Street," with
  // a trailing comma.
  const addressLine = venueAdd
    ? (formatVenueAddress({ address: location.address, postcode: location.postcode, cityName: location.cityName }) ?? '')
    : [location.address, location.postcode]
        .filter((s): s is string => Boolean(s && s.trim()))
        .join(', ');

  // B99: no venue page = plain name and address. Absent = linkable.
  const href = location.venueId && location.venueLinkable !== false
    ? eventId
      ? `/venue-entity/${location.venueId}?from=event:${eventId}${occurrenceId ? '&occ=' + occurrenceId : ''}`
      : `/venue-entity/${location.venueId}`
    : undefined;

  const tile = (
    <BentoTile title={BLOCK_TITLES.venue} color={BLOCK_COLORS.venue} href={href}>
      <div className="flex min-h-0 flex-1 flex-col gap-[5px]">
        {location.venueName && (
          <div className="text-[17px] font-extrabold leading-[1.35]" style={{ color: '#eadfc4' }}>
            {location.venueName}
          </div>
        )}
        {addressLine && (
          <div
            className={`line-clamp-3 break-words text-[9px] font-bold uppercase leading-[1.35] tracking-[0.08em]${href ? ' underline' : ''}`}
            style={{ color: '#a59474' }}
            title={addressLine}
          >
            {addressLine}
          </div>
        )}
        {showCity && (
          <div
            className="truncate text-[10px] leading-[1.3]"
            style={{ color: '#a59474', opacity: 0.8 }}
          >
            {location.cityName}
          </div>
        )}
        {location.venueImageUrl && (
          <div className="relative min-h-[40px] w-full flex-1 overflow-hidden rounded-[10px]">
            <img
              src={optimizedImageUrl(location.venueImageUrl, 480)}
              alt={location.venueName ?? 'Venue'}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
        )}
        {facts && !location.venueImageUrl && (
          <div className="flex min-h-[40px] w-full flex-1 items-center justify-center rounded-[10px] border border-dashed text-[10px]" style={{ borderColor: '#a59474', color: '#a59474' }}>
            No photo yet
          </div>
        )}
        {facts?.stationType && hasWalkingLine && (
          <div className="text-[9px] font-bold uppercase tracking-[0.08em]" style={{ color: '#eadfc4' }}>{facts.stationType}</div>
        )}
        {hasWalkingLine && (
          <div
            className="mt-auto text-[9px] font-bold uppercase leading-[1.35] tracking-[0.08em]"
            style={{ color: '#a59474' }}
          >
            {/* No transport icon: the round 2 mockup's walk line is plain text. */}
            <span className="leading-[1.35]">
              {walkMinutes} min {transportMeta.isWalk ? 'walk from' : 'from'} {nearest?.station}
            </span>
          </div>
        )}
        {[['Parking', facts?.parking], ['Wheelchair', facts?.wheelchair]].map(([label, value]) => value && (
          <div key={label} className="break-words text-[11px] leading-[1.35]" style={{ color: '#a59474' }}>
            <b style={{ color: '#eadfc4' }}>{label}:</b> {value}
          </div>
        ))}
      </div>
    </BentoTile>
  );

  // The whole box opens the venue page. "Something wrong?" is not shown here
  // (the bottom-of-page link stays).
  return tile;
};
