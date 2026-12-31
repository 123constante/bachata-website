// The city name and "Change city" are one button, on the home map card and the map page.
import { Suspense, useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCity } from '@/contexts/CityContext';
import { cityDisplayFromSlug } from '@/lib/cityDisplayName';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { flag, useCityList } from './cityList';

// Lazy: leaflet must not land in the home page's first load.
const CityZoom = lazyWithRetry(() => import('./CityZoom').then((m) => ({ default: m.CityZoom })));

/** `name` and `code`: for a town that is not in the picker's list (a guessed one has no slug either). */
export function CityButton({ slug, onMap, name: givenName, code: givenCode }: { slug: string; onMap?: boolean; name?: string; code?: string }) {
  const { setCitySlug } = useCity();
  const { state, cities, retry } = useCityList();
  const location = useLocation();
  const navigate = useNavigate();
  const city = cities.find((c) => c.slug === slug);
  const name = givenName ?? city?.name ?? cityDisplayFromSlug(slug) ?? '';
  const code = givenCode || city?.code || /-([a-z]{2})$/.exec(slug)?.[1] || '';

  // Open is a history entry, so the phone's Back closes the picker and not the page.
  const open = !!(location.state as { cityPicker?: boolean } | null)?.cityPicker;
  const closing = useRef(false);
  const nav = useRef(navigate);
  useEffect(() => {
    nav.current = navigate;
    if (!open) closing.current = false;
  });
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    nav.current(-1);
  }, []);
  const openIt = () =>
    navigate(location.pathname + location.search + location.hash, {
      state: { ...(location.state as object | null), cityPicker: true },
      preventScrollReset: true,
    });
  const pick = (to: string) => {
    setCitySlug(to);
    if (to === slug) return close();
    navigate(onMap ? `/city/${to}/map` : `/city/${to}`, { replace: true });
  };

  return (
    <>
      <button type="button" data-testid="city-chip" aria-haspopup="dialog" aria-label={`Events in ${name}. Change city`} onClick={openIt}
        style={{ position: 'absolute', left: 8, top: 8, zIndex: 700, maxWidth: 'calc(100% - 60px)', minHeight: 44, padding: '0 6px 0 12px', display: 'flex', alignItems: 'center', gap: 10, borderRadius: 22, background: 'rgba(10,10,11,.92)', border: '1px solid rgba(255,255,255,.18)', color: '#fff' }}>
        <b style={{ fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{code && `${flag(code)} `}{name}</b>
        <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 700, padding: '6px 10px', borderRadius: 16, background: 'rgba(255,255,255,.12)' }}>Change city &#9662;</span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <CityZoom open onClose={close} cities={cities} current={slug} state={state} onRetry={retry} onPick={pick} />
        </Suspense>
      )}
    </>
  );
}
