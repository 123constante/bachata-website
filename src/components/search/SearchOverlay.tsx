import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, X, Loader2, CornerDownLeft, ArrowLeft, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NationalityFlag } from '@/components/people/NationalityFlag';
import { usePublicSearch } from '@/hooks/usePublicSearch';
import { useCity } from '@/contexts/CityContext';
import { buildCityPath } from '@/lib/cityPath';
import { useIsMobile } from '@/hooks/use-mobile';
import { KIND_ICON, KIND_LABEL, CIRCLE_KINDS, personAriaLabel, type SearchKind } from '@/lib/searchEntities';
import { highlight } from './highlight';
import { pushRecent, readRecents, removeRecent, clearRecents } from '@/lib/searchRecents';
import { recordSearchResultClick } from '@/lib/searchClickTelemetry';
import { DiscoveryPanel } from './DiscoveryPanel';
import type { SearchResult } from '@/lib/searchRpc';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { flags } from '@/lib/featureFlags';
import { useSearchDiscoveryRows } from '@/hooks/useSearchDiscoveryRows';
import { DiscoveryRows } from './DiscoveryRows';
import { ExplorePanel, type ExploreView } from './explore/ExplorePanel';
import { EnterResults } from './EnterResults';

const ELLIPSIS = '...';

// Grouped-by-type typeahead (approach A). Each group caps its rows so every
// type can surface -- a vendor or city is never buried under top-ranked events.
const GROUPS: { label: string; kinds: SearchKind[]; cap: number }[] = [
  { label: 'Events',     kinds: ['event'], cap: 4 },
  { label: 'Venues',     kinds: ['venue'], cap: 3 },
  { label: 'People',     kinds: ['teacher', 'dj', 'dancer', 'person'], cap: 5 },
  { label: 'Organisers', kinds: ['organiser'], cap: 3 },
  { label: 'Vendors',    kinds: ['vendor'], cap: 3 },
  { label: 'Places',     kinds: ['city'], cap: 3 },
];

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduce(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduce(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduce;
}

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const navigate = useNavigate();
  const { citySlug } = useCity();
  const isMobile = useIsMobile();
  const reduceMotion = usePrefersReducedMotion();
  const [q, setQ] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  // Explore (phone): the term whose results are showing inside the overlay, or null (typing rows / filters).
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const navV2 = flags.navV2;
  // Explore (flags.searchExplore): phones only. It needs the overlay's history entry
  // too, so the history code runs when either flag is on; both OFF = unchanged.
  const exploreOn = flags.searchExplore && isMobile;
  const ownHistory = navV2 || exploreOn;
  const skipFocus = ownHistory && isMobile;
  const [exploreView, setExploreViewState] = useState<ExploreView>('filters');
  const exploreViewRef = useRef<ExploreView>('filters');
  // The popstate handler reads the view through the ref, so both change together.
  const setExploreView = useCallback((v: ExploreView) => { exploreViewRef.current = v; setExploreViewState(v); }, []);
  const focusedRef = useRef(false);
  const qRef = useRef('');
  const exploreOnRef = useRef(false);
  focusedRef.current = focused; qRef.current = q; exploreOnRef.current = exploreOn;
  const ownEntry = useRef(false);
  const dismissing = useRef(false);
  const [hintIdx, setHintIdx] = useState(0);
  const rowsQuery = useSearchDiscoveryRows(citySlug);
  const hintNames = useMemo(
    () => (navV2 ? [...(rowsQuery.data?.people ?? []).map((p) => p.name), ...(rowsQuery.data?.events ?? []).map((e) => e.name)].filter(Boolean) : []),
    [navV2, rowsQuery.data],
  );

  const { results, isLoading, term, hasQuery } = usePublicSearch(q, citySlug);

  const grouped = useMemo(
    () =>
      GROUPS.map((g) => ({
        label: g.label,
        rows: results.filter((r) => g.kinds.includes(r.kind)).slice(0, g.cap),
      })).filter((g) => g.rows.length > 0),
    [results],
  );
  const flatRows = useMemo(() => grouped.flatMap((g) => g.rows), [grouped]);
  const rowCount = hasQuery ? flatRows.length + 1 : 0;

  const reset = useCallback(() => { setQ(''); setActiveIndex(0); setSubmitted(null); }, []);
  const close = useCallback(() => { ownEntry.current = false; dismissing.current = false; reset(); setExploreView('filters'); onClose(); }, [reset, onClose, setExploreView]);
  // X / Escape / backdrop: with our history entry on top, step back (popstate closes).
  const dismiss = useCallback(() => {
    if (ownHistory && ownEntry.current) {
      // One step back only: a second X / backdrop tap before popstate must not back out of the page.
      if (dismissing.current) return;
      dismissing.current = true;
      window.history.back();
    } else close();
  }, [ownHistory, close]);
  const go = useCallback((to: string) => {
    close();
    navigate(to, ownHistory ? { replace: true } : undefined);
  }, [close, navigate, ownHistory]);

  useEffect(() => {
    if (!ownHistory) return;
    if (!open) {
      // Closed by some other path while our entry is still on top: remove it, once.
      // Skip the back when X already stepped back (dismissing): popstate is on its way.
      if (ownEntry.current) {
        const needBack = !dismissing.current;
        ownEntry.current = false; dismissing.current = false;
        if (needBack) window.history.back();
      }
      return;
    }
    if (!ownEntry.current) {
      // Keep React Router's idx/key/usr so its popstate handling sees a known entry.
      window.history.pushState({ ...window.history.state, searchOverlay: true }, '');
      ownEntry.current = true;
      dismissing.current = false;
      exploreViewRef.current = 'filters';
    }
    const onPop = () => {
      // Explore results: phone Back returns to the filters page (picks kept) and
      // puts our one entry back, so the next Back closes the overlay.
      if (ownEntry.current && !dismissing.current && (exploreViewRef.current === 'results' || (exploreOnRef.current && (focusedRef.current || qRef.current)))) {
        window.history.pushState({ ...window.history.state, searchOverlay: true }, '');
        reset(); inputRef.current?.blur(); setExploreView('filters');
        return;
      }
      if (ownEntry.current) { ownEntry.current = false; dismissing.current = false; reset(); onClose(); }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [ownHistory, open, reset, onClose, setExploreView]);

  // Unmounted while open: remove the entry we pushed. Unmount-only (empty deps), so re-renders never back.
  useEffect(() => () => {
    if (ownEntry.current && !dismissing.current) { ownEntry.current = false; window.history.back(); }
  }, []);

  useEffect(() => {
    if (!open || !navV2 || q || reduceMotion || hintNames.length < 2) return;
    const t = setInterval(() => setHintIdx((i) => (i + 1) % hintNames.length), 3000);
    return () => clearInterval(t);
  }, [open, navV2, q, reduceMotion, hintNames.length]);

  const submitSearch = useCallback(() => {
    const t = q.trim();
    if (!t) return;
    if (exploreOn) {
      // Phone + Explore: results show inside the overlay (no navigation). 1 char does nothing.
      if (t.length < 2) return;
      pushRecent(t);
      inputRef.current?.blur();
      setSubmitted(t);
      return;
    }
    pushRecent(t);
    go(`${buildCityPath(citySlug, 'search')}?q=${encodeURIComponent(t)}`);
  }, [q, citySlug, go, exploreOn]);

  const goTo = useCallback(
    (r: SearchResult, position: number) => {
      const t = (q.trim() || term).trim();
      if (t) {
        pushRecent(t);
        recordSearchResultClick({ query: t, kind: r.telemetryKind ?? r.kind, id: r.id, position });
      }
      go(r.href);
    },
    [q, term, go],
  );

  useLayoutEffect(() => { if (open && !skipFocus) inputRef.current?.focus(); }, [open, skipFocus]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => { setActiveIndex(0); }, [term, hasQuery]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && rowCount > 0) {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % rowCount);
    } else if (e.key === 'ArrowUp' && rowCount > 0) {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + rowCount) % rowCount);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = activeIndex > 0 && activeIndex <= flatRows.length ? flatRows[activeIndex - 1] : null;
      if (picked) goTo(picked, activeIndex); else submitSearch();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (q) reset(); else dismiss();
    }
  };

  if (!open) {
    // Closed from outside: the next open starts on the filters page.
    // (The ref is re-synced when the overlay's history entry is pushed on open.)
    if (exploreView !== 'filters') setExploreViewState('filters');
    return null;
  }

  const panelAnim = reduceMotion ? '' : 'animate-in fade-in-0 slide-in-from-top-2';
  const fadeAnim = reduceMotion ? '' : 'animate-in fade-in-0';

  const inputBar = (
    <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
      <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={rowCount > 0}
        aria-controls="search-overlay-listbox"
        aria-autocomplete="list"
        aria-label="Search events, venues and people"
        placeholder={navV2 && !q && hintNames.length > 0 ? hintNames[(reduceMotion ? 0 : hintIdx) % hintNames.length] : `Search events, venues, people${ELLIPSIS}`}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
      {isLoading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" /> : null}
      <button type="button" onClick={dismiss} aria-label="Close search" className={cn('flex shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground', navV2 ? 'h-[44px] w-[44px]' : 'h-8 w-8')}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );

  const body = hasQuery ? (
    <div id="search-overlay-listbox" role="listbox" aria-label="Search suggestions">
      <button
        role="option"
        aria-selected={activeIndex === 0}
        type="button"
        onMouseEnter={() => setActiveIndex(0)}
        onClick={submitSearch}
        className={cn('flex w-full items-center gap-3 px-3 py-2.5 text-left', activeIndex === 0 && 'bg-primary/10')}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-hover text-muted-foreground"><Search className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1 truncate text-sm">Search all for <span className="font-semibold text-foreground">{q.trim()}</span></span>
        <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground"><CornerDownLeft className="h-3 w-3" aria-hidden="true" /> Enter</span>
      </button>

      {flatRows.length === 0 && !isLoading ? (
        navV2 ? (
          <div className="px-3 py-3 text-sm text-muted-foreground">
            <p className="text-foreground">Nothing found for &quot;{q.trim()}&quot;</p>
            <p>Check the spelling, or try a teacher, DJ or venue name.</p>
          </div>
        ) : (
          <p className="px-3 py-3 text-sm text-muted-foreground">No matches. Press Enter to search all.</p>
        )
      ) : (
        grouped.map((g) => (
          <div key={g.label}>
            <div className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{g.label}</div>
            {g.rows.map((r) => {
              const idx = flatRows.indexOf(r) + 1;
              const Icon = KIND_ICON[r.kind];
              const round = CIRCLE_KINDS.includes(r.kind) ? 'rounded-full' : 'rounded-lg';
              return (
                <button
                  key={`${r.kind}-${r.id}`}
                  role="option"
                  aria-label={r.kind === 'person' ? personAriaLabel(r.title, r.roles) : undefined}
                  aria-selected={activeIndex === idx}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => goTo(r, idx)}
                  className={cn('flex w-full items-center gap-3 px-3 py-2 text-left', activeIndex === idx && 'bg-primary/10')}
                >
                  {/* mr: room for the sticker that stands out past the photo's top-right. */}
                  <span className="relative mr-[5px] shrink-0">
                    <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden bg-surface-hover', round)}>
                      {r.imageUrl ? <img src={optimizedImageUrl(r.imageUrl, 96)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon className="h-4 w-4 text-muted-foreground" />}
                    </span>
                    <NationalityFlag code={r.nationalityCode} size={36} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{highlight(r.title, term)}</span>
                    {r.subtitle ? <span className="block truncate text-xs text-muted-foreground">{r.subtitle}</span> : null}
                  </span>
                  {/* A person's roles are their subtitle line, so no second badge. */}
                  {r.kind === 'person' ? null : <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{KIND_LABEL[r.kind]}</span>}
                </button>
              );
            })}
          </div>
        ))
      )}
    </div>
  ) : navV2 ? (
    <DiscoveryRows data={rowsQuery.data} isLoading={rowsQuery.isLoading} onNavigate={close} />
  ) : (
    <DiscoveryPanel citySlug={citySlug} onPickTerm={(t) => { setQ(t); inputRef.current?.focus(); }} onNavigate={close} />
  );

  if (isMobile && exploreOn) {
    // Back: results -> filters (picks kept) -> close.
    // Focused + empty box: the Recent list replaces the Explore page (kept mounted, hidden, so picks survive).
    const showRecent = focused && !q && !hasQuery;
    const runRecent = (t: string) => { if (t.trim().length < 2) return; setQ(t); inputRef.current?.blur(); pushRecent(t.trim()); setSubmitted(t.trim()); };
    const showEnter = submitted !== null && !focused && q.trim().length >= 2;
    const exploreBack = () => {
      if (focused || q) { reset(); inputRef.current?.blur(); setExploreView('filters'); return; }
      if (exploreView === 'results' && !hasQuery) setExploreView('filters'); else dismiss();
    };
    return createPortal(
      <div className={cn('fixed inset-0 z-[70] flex flex-col bg-[#1c2430]', fadeAnim)} role="dialog" aria-modal="true" aria-label="Search">
        <div className="flex h-[56px] flex-none items-center gap-[4px] border-b border-[#ffa80026] bg-[#0b0b0b] pl-[2px] pr-[10px]">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={exploreBack} aria-label={exploreView === 'results' && !hasQuery ? 'Back to filters' : 'Close search'} className="grid h-[44px] w-[44px] flex-none place-items-center text-[#f5f0fa]">
            <ArrowLeft className="h-[22px] w-[22px]" />
          </button>
          <div className="flex h-[40px] min-w-0 flex-1 items-center gap-[8px] rounded-full border border-transparent bg-[#2a323e] pl-[14px] pr-[8px] focus-within:border-[#ffa80099]">
            <Search className="h-[17px] w-[17px] shrink-0 text-[#b4bbc6]" aria-hidden="true" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setSubmitted(null); }}
              onFocus={() => { setRecents(readRecents()); setFocused(true); setSubmitted(null); }}
              onBlur={() => setFocused(false)}
              onKeyDown={onKeyDown}
              role="combobox"
              aria-expanded={rowCount > 0}
              aria-controls="search-overlay-listbox"
              aria-autocomplete="list"
              aria-label="Search events, venues and people"
              placeholder={`Search events, venues, people${ELLIPSIS}`}
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-[#f5f0fa] caret-[#ffa800] outline-none placeholder:text-[#b4bbc6]"
            />
            {isLoading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#ffa800]" aria-hidden="true" /> : null}
            {q ? (
              <button type="button" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={reset} aria-label="Clear search" className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full">
                <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-[#ffffff2a]"><X className="h-[11px] w-[11px]" /></span>
              </button>
            ) : null}
          </div>
        </div>
        <ExplorePanel
          citySlug={citySlug}
          view={exploreView}
          onShowResults={() => setExploreView('results')}
          onNavigate={(to, ev) => {
            if (ev) recordSearchResultClick({ query: ev.query, kind: 'event', id: ev.event.id, position: ev.position, source: 'explore' });
            go(to);
          }}
          className={hasQuery || showRecent || showEnter ? 'hidden' : 'min-h-0 flex-1'}
        />
        {showRecent ? (
          <div data-testid="recent-list" className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            {recents.length > 0 ? (
              <>
                <div className="flex items-center justify-between px-[14px] pb-[2px] pt-[12px] text-[16px] font-bold text-[#f5f0fa]">
                  <span>Recent</span>
                  <button type="button" onClick={() => { clearRecents(); setRecents([]); }} className="h-[44px] px-[4px] text-[13px] font-semibold text-[#ffa800]">Clear all</button>
                </div>
                {recents.map((t) => (
                  <div key={t} className="flex h-[52px] w-full items-center gap-[12px] pl-[14px] pr-[4px] text-left">
                    <button type="button" onClick={() => runRecent(t)} className="flex h-full min-w-0 flex-1 items-center gap-[12px] text-left active:opacity-75">
                      <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-full bg-[#2a323e] text-[#b4bbc6]"><Clock className="h-[17px] w-[17px]" aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1 truncate text-[15px] text-[#f5f0fa]">{t}</span>
                    </button>
                    <button type="button" onClick={() => { removeRecent(t); setRecents(readRecents()); }} aria-label={`Remove ${t}`} className="grid h-[44px] w-[44px] flex-none place-items-center text-[#b4bbc6]">
                      <X className="h-[16px] w-[16px]" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </>
            ) : (
              <div className="px-[20px] py-[28px] text-center text-[#b4bbc6]">
                <p className="mb-[4px] text-[16px] font-bold text-[#f5f0fa]">Your searches show up here</p>
                <p className="text-[13px]">Type a name, venue or night to start.</p>
              </div>
            )}
          </div>
        ) : null}
        {showEnter ? (
          <EnterResults key={submitted} term={submitted ?? ''} citySlug={citySlug} onNavigate={(r, pos) => goTo(r, pos)} onClear={reset} />
        ) : null}
        {hasQuery && !showEnter ? (
          <div data-testid="search-typing-rows" className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)] text-[#f5f0fa]" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            <div id="search-overlay-listbox" role="listbox" aria-label="Search suggestions">
              <button
                role="option"
                aria-selected={activeIndex === 0}
                type="button"
                onMouseEnter={() => setActiveIndex(0)}
                onClick={submitSearch}
                className={cn('flex min-h-[56px] w-full items-center gap-[12px] px-[12px] py-[6px] text-left active:opacity-75', activeIndex === 0 && 'bg-[#ffffff0f]')}
              >
                <span className="grid h-[44px] w-[44px] flex-none place-items-center rounded-full bg-[#2a323e] text-[#b4bbc6]"><Search className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 truncate text-[15px] leading-[1.25] text-[#b4bbc6]">Search all for <span className="font-bold text-[#f5f0fa]">{q.trim()}</span></span>
                <span className="flex flex-none items-center gap-[4px] text-[10px] font-bold uppercase tracking-wide text-[#b4bbc6]"><CornerDownLeft className="h-[12px] w-[12px]" aria-hidden="true" /> Enter</span>
              </button>
              {flatRows.length === 0 && !isLoading ? (
                <div className="px-[20px] py-[28px] text-center text-[#b4bbc6]">
                  <p className="mb-[4px] text-[16px] font-bold text-[#f5f0fa]">Nothing found for &ldquo;{q.trim()}&rdquo;</p>
                  <p className="text-[13px]">Check the spelling, try fewer letters, or press Enter to search all.</p>
                </div>
              ) : (
                grouped.map((g) => (
                  <div key={g.label}>
                    <div className="flex items-center gap-[8px] px-[12px] pb-[4px] pt-[12px] text-[16px] font-bold text-[#f5f0fa]">
                      {g.label} <small className="text-[13px] font-medium text-[#b4bbc6]">({g.rows.length})</small>
                    </div>
                    {g.rows.map((r) => {
                      const idx = flatRows.indexOf(r) + 1;
                      const Icon = KIND_ICON[r.kind];
                      const circle = CIRCLE_KINDS.includes(r.kind);
                      return (
                        <button
                          key={`${r.kind}-${r.id}`}
                          role="option"
                          aria-label={r.kind === 'person' ? personAriaLabel(r.title, r.roles) : undefined}
                          aria-selected={activeIndex === idx}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => goTo(r, idx)}
                          className={cn('flex min-h-[56px] w-full items-center gap-[12px] px-[12px] py-[6px] text-left active:opacity-75', activeIndex === idx && 'bg-[#ffffff0f]')}
                        >
                          <span className="relative mr-[5px] flex-none">
                            <span className={cn('flex h-[44px] w-[44px] flex-none items-center justify-center overflow-hidden bg-[#2a323e] text-[#b4bbc6]', circle ? 'rounded-full' : 'rounded-[8px]')}>
                              {r.imageUrl ? (
                                <img src={optimizedImageUrl(r.imageUrl, 96)} alt="" loading="lazy" className="h-full w-full object-cover" />
                              ) : circle ? (
                                <span className="text-[18px] font-extrabold text-white">{(r.title.trim().charAt(0) || '?').toUpperCase()}</span>
                              ) : (
                                <Icon className="h-[20px] w-[20px]" aria-hidden="true" />
                              )}
                            </span>
                            <NationalityFlag code={r.nationalityCode} size={44} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-bold leading-[1.25] text-[#f5f0fa] [&_mark]:bg-transparent [&_mark]:text-[#ffa800]">{highlight(r.title, term)}</span>
                            {r.subtitle ? <span className="block truncate text-[12px] text-[#b4bbc6]">{r.subtitle}</span> : null}
                          </span>
                          {r.kind === 'person' ? null : <span className="flex-none text-[10px] font-bold uppercase tracking-wide text-[#b4bbc6]">{KIND_LABEL[r.kind]}</span>}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>,
      document.body,
    );
  }

  if (isMobile) {
    return createPortal(
      <div className={cn('fixed inset-0 z-[70] flex flex-col bg-background', fadeAnim)} role="dialog" aria-modal="true" aria-label="Search">
        {inputBar}
        <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">{body}</div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className={cn('absolute inset-0 bg-black/60 backdrop-blur-[2px]', fadeAnim)} onMouseDown={dismiss} aria-hidden="true" />
      <div className="absolute inset-x-0 top-[10vh] px-3">
        <div className={cn('mx-auto max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl', panelAnim)} role="dialog" aria-modal="true" aria-label="Search">
          {inputBar}
          <div className="max-h-[min(70vh,32rem)] overflow-y-auto">{body}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
