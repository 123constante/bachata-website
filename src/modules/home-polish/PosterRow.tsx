// The ONE filter row on home: All, Pick date, Near me, Festivals (a link to its page). One word at a time.
// Near me asks for location ONLY when tapped. Tap areas are 44px (min-height in px; the phone root font is
// ~13.5px). Styles: .hm-poster-* in homeMap.css.

import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { ChipGeo } from './HomeChipRow';
import { denialCopy, isIOSUserAgent, isStandaloneDisplay } from '@/lib/geo/denialCopy';
import { isRoughFix } from '@/lib/geo/nearMeFix';

export type PosterSel = 'all' | 'near' | 'date';

/** Home tap counter. Near me is counted by the list: the same word also cancels. */
const TAP_KIND = { all: 'word_all', date: 'word_date', near: undefined } as const;

/** The pure rule: tapping the selected word returns to All; any other word selects it alone. */
export function nextPosterSel(current: PosterSel, tapped: PosterSel): PosterSel {
  return tapped === 'all' || tapped === current ? 'all' : tapped;
}

export function PosterRow({
  geo,
  sel,
  onSelect,
  dayLabel,
}: {
  dayLabel?: string | null;
  geo: ChipGeo;
  sel: PosterSel;
  onSelect: (next: PosterSel) => void;
}) {
  const [fx, setFx] = useState(40);
  const [pop, setPop] = useState(0);
  const loading = sel === 'near' && geo.status === 'loading';
  const nearLabel = loading ? 'Finding…' : 'Near me';
  const note =
    sel !== 'near'
      ? null
      : geo.status === 'denied'
        ? denialCopy(geo.reason ?? null, isIOSUserAgent(), isStandaloneDisplay())
        : geo.status === 'granted' && isRoughFix(geo.accuracy)
          ? 'Rough location, so distances are approximate.'
          : loading
            ? 'Still looking for you. Tap Near me again to cancel.'
            : null;

  const words: { id: PosterSel; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'date', label: dayLabel ?? 'Pick date' },
    { id: 'near', label: nearLabel },
  ];
  return (
    <>
      <div role="group" aria-label="Filter and sort events" className="hm-poster-row">
        {words.map((w) => (
          <button
            key={w.id}
            type="button"
            data-home-tap={TAP_KIND[w.id]}
            aria-pressed={sel === w.id}
            onClick={() => {
              const next = w.id === 'date' ? 'date' : nextPosterSel(sel, w.id);
              const idx = (id: PosterSel) => words.findIndex((x) => x.id === id);
              setFx(idx(next) > idx(sel) ? -40 : 40);
              setPop((n) => n + 1);
              onSelect(next);
            }}
            style={{ '--fx': `${fx}px` } as CSSProperties}
            data-pop={sel === w.id ? pop % 2 : undefined}
            className="hm-poster-word"
          >
            {w.label}
          </button>
        ))}
        <Link to="/festivals" data-home-tap="word_festivals" className="hm-poster-word">Festivals</Link>
      </div>
      {note && (
        <p role="status" className="hm-poster-status px-1">
          {note}
        </p>
      )}
    </>
  );
}
