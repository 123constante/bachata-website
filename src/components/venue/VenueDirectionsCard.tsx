import { Copy as CopyIcon, Footprints as WalkIcon, Navigation as NavIcon } from 'lucide-react';
import { TubeLineChip } from './TubeLineChip';
import { resolveTransportMode } from '@/lib/transportMode';
import type { VenueStation } from './venueStations';

interface VenueDirectionsCardProps {
  addressLine: string | null;
  nearestStation: string | null;
  nearestLines: string[];
  walkMinutes: number | null;
  /** How you arrive (metro/airport/taxi/…); absent → metro (TfL roundel kept). */
  mode?: string | null;
  googleMapsHref?: string | null;
  /** Every saved station, nearest first. Absent = only the first one, as above. */
  stations?: VenueStation[];
  transportNotes?: string | null;
  onDirections: () => void;
  onCopy: () => void;
}

function Roundel({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-label="Underground">
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="#E32017" strokeWidth="6" />
      <rect x="2" y="16.5" width="36" height="7" fill="#10069F" />
    </svg>
  );
}

export default function VenueDirectionsCard({
  addressLine,
  nearestStation,
  nearestLines,
  walkMinutes,
  mode,
  googleMapsHref,
  stations,
  transportNotes,
  onDirections,
  onCopy,
}: VenueDirectionsCardProps) {
  const rows: VenueStation[] =
    stations ?? (nearestStation ? [{ station: nearestStation, lines: nearestLines, walkMinutes, mode: mode ?? null, type: '' }] : []);
  return (
    <div
      className="overflow-hidden rounded-[18px] border"
      style={{
        background: 'var(--va-surface)',
        borderColor: 'var(--va-accent-line)',
        boxShadow:
          '0 0 0 1px color-mix(in srgb, var(--va-halo) 10%, transparent), 0 18px 44px -22px color-mix(in srgb, var(--va-halo) 32%, transparent)',
      }}
    >
      <div className="p-4">
        {addressLine ? (
          <div
            className="flex items-center gap-3 rounded-2xl border px-3 py-2.5"
            style={{
              background: 'var(--va-surface2)',
              borderColor: 'var(--va-line)',
            }}
          >
            <span
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg"
              style={{ background: 'var(--va-accent-soft)', color: 'var(--va-text)' }}
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 22s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12Z" />
                <circle cx="12" cy="10" r="2.6" fill="var(--va-ink-gold)" />
              </svg>
            </span>
            <a
              href={googleMapsHref ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addressLine)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 flex-1 no-underline"
            >
              <div
                className="text-[9.5px] font-bold uppercase tracking-[0.1em]"
                style={{ color: 'var(--va-text3)' }}
              >
                Address
              </div>
              <div
                className="text-[14.5px] font-bold leading-tight underline underline-offset-2"
                style={{
                  fontFamily: 'var(--va-display)',
                  color: 'var(--va-text)',
                  letterSpacing: '-0.005em',
                }}
              >
                {addressLine}
              </div>
            </a>
            <button
              type="button"
              onClick={onCopy}
              aria-label="Copy address"
              className="flex flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12.5px] font-bold"
              style={{
                background: 'var(--va-btn-bg)',
                borderColor: 'var(--va-btn-border)',
                color: 'var(--va-ink-gold)',
                boxShadow: '0 6px 14px -8px rgba(0,0,0,0.5)',
              }}
            >
              <CopyIcon className="h-[15px] w-[15px]" />
              Copy
            </button>
          </div>
        ) : null}
        {addressLine ? (
          <p className="m-0 mt-1.5 text-[12px]" style={{ color: 'var(--va-text3)' }}>
            Some details &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
          </p>
        ) : null}

        {rows.map((row, i) => {
          // metro (and the legacy default) keeps the TfL roundel; other modes get a
          // mode-appropriate icon + label so non-London venues read correctly.
          const meta = resolveTransportMode(row.mode, row.lines);
          const roundel = meta.mode === 'metro' && (!stations || !row.type || row.type === 'Underground');
          return (
          <div
            key={`${row.station}-${i}`}
            className="mt-3 flex items-center gap-3 rounded-2xl border px-3.5 py-3"
            style={{
              background: 'var(--va-surface2)',
              borderColor: 'var(--va-line)',
            }}
          >
            {roundel ? (
              <Roundel size={34} />
            ) : (
              <meta.Icon
                className="h-[30px] w-[30px] flex-shrink-0"
                style={{ color: 'var(--va-accent)' }}
                aria-label={meta.label}
              />
            )}
            <div className="min-w-0 flex-1">
              <div
                className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.1em]"
                style={{ color: 'var(--va-text3)' }}
              >
                {row.type || meta.label}
              </div>
              <div
                className="text-[15.5px] font-bold leading-tight"
                style={{ color: 'var(--va-text)' }}
              >
                {row.station}
              </div>
              {row.lines.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {row.lines.map((l) => (
                    <TubeLineChip key={l} name={l} variant="full" />
                  ))}
                </div>
              ) : null}
            </div>
            {row.walkMinutes != null ? (
              <div
                className="flex min-w-[70px] flex-col items-center justify-center gap-0.5 rounded-[11px] border px-2.5 py-2"
                style={{
                  background: 'var(--va-accent-soft)',
                  borderColor: 'var(--va-accent-line)',
                }}
              >
                {meta.isWalk ? (
                  <WalkIcon className="h-5 w-5" style={{ color: 'var(--va-accent)' }} />
                ) : (
                  <meta.Icon className="h-5 w-5" style={{ color: 'var(--va-accent)' }} />
                )}
                {stations ? (
                  <span className="text-[8.5px] font-bold uppercase leading-tight tracking-[0.1em]" style={{ color: 'var(--va-text2)' }}>
                    About
                  </span>
                ) : null}
                <span
                  className="text-[26px] font-extrabold leading-none"
                  style={{
                    fontFamily: 'var(--va-display)',
                    color: 'var(--va-text)',
                  }}
                >
                  {row.walkMinutes}
                </span>
                <span
                  className="text-center text-[8.5px] font-bold uppercase leading-tight tracking-[0.1em]"
                  style={{ color: 'var(--va-text2)' }}
                >
                  {!meta.isWalk ? 'min away' : stations ? 'min walk' : 'min to venue'}
                </span>
              </div>
            ) : null}
          </div>
        );
        })}

        {transportNotes ? (
          <div
            className="mt-3 rounded-2xl border px-3.5 py-3"
            style={{ background: 'var(--va-surface2)', borderColor: 'var(--va-line)' }}
          >
            <div className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: 'var(--va-text3)' }}>
              Getting here
            </div>
            <div className="break-words text-[12.5px] leading-[1.45]" style={{ color: 'var(--va-text2)' }}>
              {transportNotes}
            </div>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onDirections}
          className="mt-4 flex h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[15px] border text-[16.5px] font-bold"
          style={{
            background: 'var(--va-btn-bg)',
            color: 'var(--va-btn-text)',
            borderColor: 'var(--va-btn-border)',
            fontFamily: 'var(--va-body)',
            boxShadow: '0 12px 26px -10px var(--va-btn-glow)',
          }}
        >
          <NavIcon className="h-5 w-5" />
          Get directions
        </button>
      </div>
    </div>
  );
}
