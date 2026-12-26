// People & places chip row (site structure S4a). One shared row across the directory lists so they read
// as one directory. Heights are px (phone root font ~13.5px).

import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { flags } from '@/lib/featureFlags';
import { focusRing } from '@/modules/home-map/cards/controls';

const chipBase =
  "relative inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-bold transition-colors before:absolute before:inset-x-0 before:-inset-y-[6px] before:content-['']";

export interface PeopleChipRow {
  id: string;
  label: string;
  href: string;
  selected: boolean;
}

export function peopleChipRows(
  pathname: string,
  open: { organisers: boolean },
): PeopleChipRow[] {
  const cityTeachers = /^\/city\/[^/]+\/teachers\/?$/.test(pathname);
  const cityVenues = /^\/city\/[^/]+\/venues\/?$/.test(pathname);
  const defs: Array<{ id: string; label: string; href: string; show: boolean; alt?: boolean }> = [
    { id: 'dancers', label: 'Dancers', href: '/dancers', show: true },
    { id: 'djs', label: 'DJs', href: '/djs', show: true },
    { id: 'teachers', label: 'Teachers', href: '/teachers', show: true, alt: cityTeachers },
    { id: 'organisers', label: 'Organisers', href: '/organisers', show: open.organisers },
    { id: 'venues', label: 'Venues', href: '/venues', show: true, alt: cityVenues },
    { id: 'vendors', label: 'Vendors', href: '/vendors', show: true },
    { id: 'video', label: 'Video', href: '/videographers', show: true },
  ];
  return defs
    .filter((d) => d.show)
    .map((d) => ({
      id: d.id,
      label: d.label,
      href: d.href,
      selected: pathname === d.href || d.alt === true,
    }));
}

export function PeopleChips() {
  const { pathname } = useLocation();
  const rows = peopleChipRows(pathname, {
    organisers: flags.organisersDirectory,
  });
  // hunt_w3_b104_fixed: bring the selected chip into the row's view. scrollLeft, not
  // scrollIntoView, so the page itself never moves.
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector('[aria-current="page"]');
    if (!row || !chip) return;
    const r = row.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    row.scrollLeft += c.left - r.left - (r.width - c.width) / 2;
  }, [pathname]);
  return (
    <nav aria-label="People and places">
      <div ref={rowRef} className="flex gap-2 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {rows.map((r) => (
          <Link
            key={r.id}
            to={r.href}
            aria-current={r.selected ? 'page' : undefined}
            className={cn(
              chipBase,
              focusRing,
              r.selected
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-foreground',
            )}
          >
            {r.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
