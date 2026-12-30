import { useMemo, useState } from 'react';
import { usePublicSearchFull } from '@/hooks/usePublicSearch';
import { highlight } from './highlight';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { roleLine } from '@/lib/searchEntities';
import type { SearchResult } from '@/lib/searchRpc';
import { festivalCancelledLabel } from './festivalCancelledLabel';

type Tab = 'all' | 'events' | 'orgs' | 'people';
const PEOPLE_KINDS = ['teacher', 'dj', 'dancer', 'person'];
const GRADS = ['#7a3e9d', '#2a6f97', '#b5532a', '#2d7a5f', '#a03a5c'];
const MARK = '[&_mark]:bg-transparent [&_mark]:font-bold [&_mark]:text-[#ffa800]';

const enterResultsImgW = 480;

const letter = (s: string) => (Array.from(s.trim())[0] ?? '?').toUpperCase();

function Header({ label, count, shown }: { label: string; count: number; shown: number }) {
  return (
    <>
      <div className="flex items-center gap-[8px] px-[12px] pb-[4px] pt-[12px] text-[16px] font-bold text-[#f5f0fa]">
        {label} <small className="text-[13px] font-medium text-[#b4bbc6]">({count})</small>
      </div>
      {count > shown ? <p className="m-0 px-[12px] pb-[4px] text-[12px] text-[#b4bbc6]">Showing {shown} of {count}. Type more to narrow it down.</p> : null}
    </>
  );
}

function PersonRow({ r, i, round, term, onPick }: { r: SearchResult; i: number; round: boolean; term: string; onPick: (r: SearchResult) => void }) {
  const [broken, setBroken] = useState(false);
  const sub = r.kind === 'person' ? roleLine(r.roles) : r.subtitle;
  return (
    <button type="button" onClick={() => onPick(r)} className="flex min-h-[56px] w-full items-center gap-[12px] px-[12px] py-[6px] text-left active:opacity-75">
      <span
        className={`grid h-[44px] w-[44px] flex-none place-items-center overflow-hidden text-[18px] font-extrabold text-white ${round ? 'rounded-full' : 'rounded-[12px]'}`}
        style={{ background: GRADS[(i + 2) % 5] }}
      >
        {r.imageUrl && !broken ? <img src={optimizedImageUrl(r.imageUrl, 96)} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" /> : letter(r.title)}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-bold text-[#f5f0fa] ${MARK}`}>{highlight(r.title, term)}</span>
        {sub ? <span className="block truncate text-[12px] text-[#b4bbc6]">{sub}</span> : null}
      </span>
    </button>
  );
}

function EventCard({ r, i, term, onPick }: { r: SearchResult; i: number; term: string; onPick: (r: SearchResult) => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <button type="button" onClick={() => onPick(r)} className="block w-full overflow-hidden rounded-[12px] border border-[#ffa80040] bg-[#2a323e] text-left active:opacity-75">
      <div className="grid aspect-[4/3] w-full place-items-center overflow-hidden text-[28px] font-extrabold text-white" style={{ background: GRADS[(r.title.length + i) % 5] }}>
        {r.imageUrl && !broken ? <img src={optimizedImageUrl(r.imageUrl, enterResultsImgW)} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" /> : <span data-testid="letter-tile">{letter(r.title)}</span>}
      </div>
      <p className={`m-0 px-[9px] pb-[9px] pt-[7px] text-[14px] font-bold leading-[1.25] text-[#f5f0fa] ${MARK}`}>
        {highlight(r.title, term)}
        {r.subtitle ? <small className="mt-[2px] block text-[12px] font-medium text-[#b4bbc6]">{r.subtitle}</small> : null}
        {festivalCancelledLabel(r.cancelled)}
      </p>
    </button>
  );
}

interface Props {
  term: string;
  citySlug?: string | null;
  onNavigate: (r: SearchResult, position: number) => void;
  onClear: () => void;
}

export function EnterResults({ term, citySlug, onNavigate, onClear }: Props) {
  const { results, counts, isLoading, isError, refetch } = usePublicSearchFull(term, citySlug);
  const [tab, setTab] = useState<Tab>('all');

  const { events, orgs, people } = useMemo(() => ({
    events: results.filter((r) => r.kind === 'event'),
    orgs: results.filter((r) => r.kind === 'organiser'),
    people: results.filter((r) => PEOPLE_KINDS.includes(r.kind)),
  }), [results]);
  const total = events.length + orgs.length + people.length;
  // How many match (the server's total, else the rows): one number for chip and header.
  const eventsN = counts?.events ?? events.length;
  const orgsN = counts?.organisers ?? orgs.length;
  const peopleN = counts?.people ?? people.length;
  const pick = (r: SearchResult) => onNavigate(r, results.indexOf(r) + 1);

  const heading = (
    <h2 className="m-0 px-[12px] pb-[4px] pt-[12px] text-[16px] font-bold text-[#f5f0fa]">
      Results for &ldquo;<em className="not-italic text-[#ffa800]">{term}</em>&rdquo;
    </h2>
  );
  const msg = (title: string, sub: string, label: string, onClick: () => void) => (
    <div className="px-[20px] py-[28px] text-center text-[#b4bbc6]">
      <p className="mb-[4px] text-[16px] font-bold text-[#f5f0fa]">{title}</p>
      <p className="mb-[12px] text-[13px]">{sub}</p>
      <button type="button" onClick={onClick} className="h-[44px] rounded-full border border-[#ffa80055] px-[18px] text-[14px] font-bold text-[#ffa800]">{label}</button>
    </div>
  );

  let content;
  if (isLoading) {
    content = (
      <div data-testid="enter-results-loading" className="grid grid-cols-2 gap-x-[8px] gap-y-[10px] px-[12px] pt-[12px]" aria-busy="true">
        {[0, 1, 2, 3].map((n) => <div key={n} className="aspect-[4/3] animate-pulse rounded-[12px] bg-[#2a323e]" />)}
      </div>
    );
  } else if (isError) {
    content = msg('Couldn\u2019t search just now.', 'Your search is kept. Check your connection and try again.', 'Retry', () => { void refetch(); });
  } else if (total === 0) {
    content = msg(`Nothing for \u201C${term}\u201D`, 'Check the spelling, try fewer letters.', 'Clear search', onClear);
  } else {
    const chips: { id: Tab; label: string; n: number }[] = [
      { id: 'all', label: 'All', n: eventsN + orgsN + peopleN },
      { id: 'events', label: 'Events', n: eventsN },
      { id: 'orgs', label: 'Organisers', n: orgsN },
      { id: 'people', label: 'People', n: peopleN },
    ];
    content = (
      <>
        <div role="tablist" className="flex gap-[8px] overflow-x-auto px-[12px] py-[6px]">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={tab === c.id}
              onClick={() => setTab(c.id)}
              className={`inline-flex h-[34px] flex-none items-center gap-[6px] whitespace-nowrap rounded-full border px-[13px] text-[13px] ${tab === c.id ? 'border-[#ffa800] bg-[#ffa800] font-bold text-[#1a1200]' : 'border-[#ffa80055] text-[#f5f0fa]'}`}
            >
              {c.label} <i className={`font-semibold not-italic ${tab === c.id ? 'text-[#1a1200cc]' : 'text-[#b4bbc6]'}`}>{c.n}</i>
            </button>
          ))}
        </div>
        {tab !== 'all' && chips.find((c) => c.id === tab)!.n === 0 ? (
          <div data-testid="enter-results-tab-empty" className="px-[12px] py-[24px] text-[#b4bbc6]">
            <p className="m-0 mb-[4px] text-[15px] font-bold text-[#f5f0fa]">No {tab === 'orgs' ? 'organisers' : tab} for &ldquo;{term}&rdquo;</p>
            <p className="m-0 mb-[12px] text-[13px]">Try the All tab.</p>
            <button type="button" onClick={() => setTab('all')} className="h-[44px] rounded-full border border-[#ffa80055] px-[18px] text-[14px] font-bold text-[#ffa800]">Show all</button>
          </div>
        ) : null}
        {(tab === 'all' || tab === 'orgs') && orgs.length > 0 ? (
          <section><Header label="Organisers" count={orgsN} shown={orgs.length} />{orgs.map((r, i) => <PersonRow key={`${r.kind}-${r.id}`} r={r} i={i} round={false} term={term} onPick={pick} />)}</section>
        ) : null}
        {(tab === 'all' || tab === 'events') && events.length > 0 ? (
          <section>
            <Header label="Events" count={eventsN} shown={events.length} />
            <div className="grid grid-cols-2 gap-x-[8px] gap-y-[10px] px-[12px] pb-[8px]">
              {events.map((r, i) => <EventCard key={`${r.kind}-${r.id}`} r={r} i={i} term={term} onPick={pick} />)}
            </div>
          </section>
        ) : null}
        {(tab === 'all' || tab === 'people') && people.length > 0 ? (
          <section><Header label="People" count={peopleN} shown={people.length} />{people.map((r, i) => <PersonRow key={`${r.kind}-${r.id}`} r={r} i={i} round term={term} onPick={pick} />)}</section>
        ) : null}
      </>
    );
  }

  return (
    <div data-testid="search-enter-results" className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)] text-[#f5f0fa]">
      {heading}
      {content}
    </div>
  );
}
