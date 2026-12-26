import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Copy as CopyIcon,
  ExternalLink as ExternalLinkIcon,
  X as XIcon,
  Navigation as NavIcon,
  MapPin as PinIcon,
  Train as TrainIcon,
  Car as CarIcon,
} from 'lucide-react';
import { venueGoldInvertTheme } from './venuePageTheme';
import { buildDirectionLinks } from './venueDirectionsLinks';

interface VenueDirectionsSheetProps {
  open: boolean;
  venueName: string;
  shortAddress: string;
  fullAddress: string;
  /** Saved Google Maps link for the venue; opens on the Google row when set. */
  googleMapsHref?: string | null;
  onClose: () => void;
  onCopy: () => void;
}

interface DirAppRow {
  key: string;
  name: string;
  sub: string;
  url: string;
  icon: React.ReactNode;
}

const APP_META: Record<string, Omit<DirAppRow, 'key' | 'url'>> = {
  google: {
    name: 'Google Maps',
    sub: 'Fastest driving & walking',
    icon: <NavIcon className="h-5 w-5" />,
  },
  apple: {
    name: 'Apple Maps',
    sub: 'iPhone default',
    icon: <PinIcon className="h-5 w-5" />,
  },
  citymapper: {
    name: 'Citymapper',
    sub: 'Best by tube, bus & overground',
    icon: <TrainIcon className="h-5 w-5" />,
  },
  uber: {
    name: 'Uber',
    sub: 'Door to door',
    icon: <CarIcon className="h-5 w-5" />,
  },
};

function buildApps(
  address: string,
  name: string,
  googleMapsHref?: string | null,
): DirAppRow[] {
  return buildDirectionLinks({ name, address, googleMapsHref }).map((l) => ({
    key: l.key,
    url: l.url,
    ...APP_META[l.key],
  }));
}

export default function VenueDirectionsSheet({
  open,
  venueName,
  shortAddress,
  fullAddress,
  googleMapsHref,
  onClose,
  onCopy,
}: VenueDirectionsSheetProps) {
  // Body portal → null on server / portal on first client render = hydration
  // mismatch (#418). Mount-gate so both agree (null) until hydrated. Same pattern
  // as VenueStickyBar / EventStickyActionBar.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  // `inert` isn't in this project's JSX.IntrinsicElements typings yet, so set
  // it as a DOM property rather than a prop.
  useEffect(() => {
    if (sheetRef.current) sheetRef.current.inert = !open;
  }, [open, mounted]);
  if (!mounted || typeof document === 'undefined') return null;
  const apps = buildApps(fullAddress, venueName, googleMapsHref);

  const node = (
    <div style={venueGoldInvertTheme as React.CSSProperties}>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[80] backdrop-blur-sm transition-opacity duration-200"
        style={{
          background: 'rgba(0,0,0,0.55)',
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'auto' : 'none',
        }}
        aria-hidden="true"
      />
      {/* Stays mounted (translated off-screen) for the close transition, so it
          must be explicitly hidden from focus/AT while closed -- otherwise its
          four links and Copy button sit in the tab order and the screen-reader
          tree at all times, "open" or not. */}
      <div
        ref={sheetRef}
        className="fixed inset-x-0 bottom-0 z-[81] px-4 pb-7 pt-2.5 transition-transform duration-300"
        style={{
          background: 'var(--va-surface)',
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          borderTop: '1px solid var(--va-line)',
          borderLeft: '1px solid var(--va-line)',
          borderRight: '1px solid var(--va-line)',
          transform: open ? 'translateY(0)' : 'translateY(102%)',
          boxShadow: '0 -20px 50px rgba(0,0,0,0.4)',
          fontFamily: 'var(--va-body)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Get directions"
        aria-hidden={!open}
      >
        <div
          className="mx-auto mb-3.5 h-[5px] w-[38px] rounded-full"
          style={{ background: 'var(--va-line)' }}
        />
        <div className="mb-1 flex items-center justify-between">
          <div>
            <div
              className="text-[19px] font-semibold"
              style={{ fontFamily: 'var(--va-display)', color: 'var(--va-text)' }}
            >
              Get directions
            </div>
            <div className="text-[12.5px]" style={{ color: 'var(--va-text2)' }}>
              to {venueName} &middot; {shortAddress}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border"
            style={{
              background: 'var(--va-surface2)',
              borderColor: 'var(--va-line)',
              color: 'var(--va-text2)',
            }}
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2.5 md:mx-auto md:max-w-md">
          {apps.map((app) => (
            <a
              key={app.key}
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="flex items-center gap-3 rounded-[15px] border px-3.5 py-3 no-underline"
              style={{
                background: 'var(--va-surface2)',
                borderColor: 'var(--va-line)',
              }}
            >
              <span
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[11px]"
                style={{
                  background:
                    'color-mix(in srgb, var(--va-accent) 16%, transparent)',
                  color: 'var(--va-accent)',
                }}
              >
                {app.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block text-[15px] font-bold"
                  style={{ color: 'var(--va-text)' }}
                >
                  {app.name}
                </span>
                <span
                  className="block text-[12.5px]"
                  style={{ color: 'var(--va-text3)' }}
                >
                  {app.sub}
                </span>
              </span>
              <ExternalLinkIcon
                className="h-[17px] w-[17px]"
                style={{ color: 'var(--va-text3)' }}
              />
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              onCopy();
              onClose();
            }}
            className="flex w-full cursor-pointer items-center gap-3 rounded-[15px] border border-dashed px-3.5 py-3 text-left"
            style={{ background: 'transparent', borderColor: 'var(--va-line)' }}
          >
            <span
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[11px]"
              style={{
                background: 'var(--va-surface2)',
                color: 'var(--va-text2)',
              }}
            >
              <CopyIcon className="h-5 w-5" />
            </span>
            {/* hunt_w3_b107_fixed: without min-w-0 a long address widens the row. */}
            <span className="min-w-0 flex-1">
              <span
                className="block text-[15px] font-bold"
                style={{ color: 'var(--va-text)' }}
              >
                Copy address
              </span>
              <span
                className="block truncate text-[12.5px]"
                style={{ color: 'var(--va-text3)' }}
              >
                {fullAddress}
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
