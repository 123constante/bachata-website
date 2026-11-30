import { Link } from 'react-router-dom';
import { hrefFor } from '@/lib/searchEntities';
import { optimizedImageUrl } from '@/lib/imageCdn';
import type { DiscoveryRowsData } from '@/hooks/useSearchDiscoveryRows';

const dayFmt = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London',
});

function dayLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : dayFmt.format(d);
}

const rowCls = 'flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

interface Props {
  data: DiscoveryRowsData | undefined;
  isLoading: boolean;
  onNavigate: () => void;
}

export function DiscoveryRows({ data, isLoading, onNavigate }: Props) {
  if (isLoading && !data) {
    return (
      <div data-testid="discovery-rows-loading" className="space-y-4 py-3" aria-hidden="true">
        {[0, 1].map((r) => (
          <div key={r}>
            <div className="mx-3 mb-2 h-3 w-40 rounded bg-surface-hover" />
            <div className={rowCls}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`shrink-0 bg-surface-hover ${r === 0 ? 'h-[84px] w-[72px] rounded-full' : 'h-[150px] w-[140px] rounded-lg'}`} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  const people = data?.people ?? [];
  const events = data?.events ?? [];
  if (people.length === 0 && events.length === 0) return <div data-testid="discovery-rows-empty" className="min-h-[120px]" />;

  return (
    <div className="space-y-4 py-3">
      {people.length > 0 ? (
        <section aria-label="Teachers and DJs this week">
          <h3 className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Teachers &amp; DJs this week</h3>
          <div className={rowCls}>
            {people.slice(0, 8).map((p) => (
              <Link
                key={p.id}
                to={hrefFor('person', p.id)}
                replace
                onClick={onNavigate}
                className="flex min-h-[44px] w-[72px] shrink-0 snap-start flex-col items-center gap-1"
              >
                <span className="h-[64px] w-[64px] overflow-hidden rounded-full bg-surface-hover">
                  {p.avatar_url ? <img src={optimizedImageUrl(p.avatar_url, 160)} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
                </span>
                <span className="w-full truncate text-center text-[12px] text-foreground">{p.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {events.length > 0 ? (
        <section aria-label="Tickets on sale">
          <h3 className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Tickets on sale</h3>
          <div className={rowCls}>
            {events.slice(0, 8).map((e) => (
              <Link
                key={e.public_event_id}
                to={hrefFor('event', e.public_event_id)}
                replace
                onClick={onNavigate}
                className="flex min-h-[44px] w-[140px] shrink-0 snap-start flex-col gap-1"
              >
                <span className="block h-[88px] w-full overflow-hidden rounded-lg bg-surface-hover">
                  {e.cover_url ? <img src={optimizedImageUrl(e.cover_url, 320)} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
                </span>
                <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-foreground">{e.name}</span>
                <span className="truncate text-[12px] text-muted-foreground">{[dayLabel(e.next_start_utc), e.city_name].filter(Boolean).join(' \u00b7 ')}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
