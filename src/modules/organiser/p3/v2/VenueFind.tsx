import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { VenueFix, VenueFlow } from '@/modules/organiser/shared/VenueFlow';
import { fetchOwnVenue, ownVenueKey, type OwnVenue } from '@/modules/organiser/shared/venueLookup';
import { useVenueOptions, type VenueOption } from '@/modules/organiser/shared/publicVenues';
import { isAbroad, useVenueCountry } from '@/modules/organiser/shared/towns';
import { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';
import { lookupErrorCopy, lookupLink, lookupPostcode, lookupSearch, venueAddEnabled, venueSaveInFlight, type MapResult } from '@/modules/organiser/shared/venueAdd';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import type { PickedCity, SheetMode } from '@/modules/organiser/p3/v2/WhereSheet';
import { flags } from '@/lib/featureFlags';
import { VENUE_LIST_COPY } from '@/modules/organiser/p3/screens/VenueList';
import '@/modules/organiser/p3/v2/venueFind.css';

type How = 'name' | 'postcode' | 'link';
const HOW: { id: How; label: string; hint: string }[] = [
  { id: 'name', label: 'Venue name', hint: 'Search by what it\u2019s called' },
  { id: 'postcode', label: 'Postcode', hint: 'Then type its name and street' },
  { id: 'link', label: 'Google Maps link', hint: 'Best for a new venue: fills in the address' },
];
/** Reading the clipboard needs a secure page and a browser that allows it; without it the box is typed or pasted into as before. */
const canPaste = () => typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function';
const FIND = {
  title: 'Find it by', close: 'Close', back: 'Back', go: 'Find it', typeFirst: 'Type it first.', which: 'Which one is it?',
  none: 'None of these', listed: 'already on Bachata Calendar', backToUsual: 'Back to usual venue',
  saveFailed: <>Couldn&rsquo;t save the venue. Try again.</>, notListed: 'That venue isn\u2019t listed. Try another name or postcode.', noResult: 'No result for that. Add it as a new venue.',
} as const;
const DOT = ' \u00b7 ';
const area = (v: VenueOption) => v.neighbourhood ?? v.city_name ?? '';
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

type Row = { key: string; name: string; sub: string; listed?: VenueOption; map?: MapResult };
const failedSave = (r: unknown): { error: string | null } | null =>
  r && typeof r === 'object' && (r as { ok?: unknown }).ok === false ? { error: (r as { error?: string | null }).error ?? null } : null;

/** Only the person who created the venue the event has now gets this button. */
function FixButton({ id, city, onOpen }: { id: string; city: string; onOpen: (v: OwnVenue) => void }) {
  const own = useQuery({ queryKey: [...ownVenueKey(id), city], queryFn: () => fetchOwnVenue(id, city), staleTime: 0, retry: 1 });
  return own.data ? <button type="button" className="vf-ghost" data-testid="vf-fix" onClick={() => { if (own.data) onOpen(own.data); }}>Fix venue details</button> : null;
}

/** SH-WHERE new look (ev-b3 v1): "Find it by" chooser, the typed input, "Which one is it?". New venues go to VenueAddSheet. */
export function VenueFind({ current, currentName, mode, dateWords, changed, extra, onSave, onBack, onClose }: {
  current: string | null; currentName?: string | null; mode: SheetMode; dateWords: string; changed?: boolean; extra?: React.ReactNode;
  onSave: (venueId: string, picked?: PickedCity & { name?: string }) => void | Promise<unknown>; onBack?: () => void | Promise<unknown>; onClose: () => void;
}) {
  const [fixing, setFixing] = useState<OwnVenue | null>(null);
  const venues = useVenueOptions();
  const abroad = isAbroad(useVenueCountry(current));
  const [how, setHow] = useState<How | null>(null);
  // One text per way, kept across Back and errors.
  const [texts, setTexts] = useState<Record<How, string>>({ name: '', postcode: '', link: '' });
  const [rows, setRows] = useState<Row[] | null>(null);
  const [typeFirst, setTypeFirst] = useState(false);
  const [error, setError] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const look = flags.organiserMatchEventPage;
  // Venue add off: only listed venues are searched, and nothing offers a new one.
  const addOn = venueAddEnabled();
  const openAdd = (text: string) => {
    // P239: the last new venue is still being saved, so a second add would save it twice
    if (venueSaveInFlight()) { setError('Saving your last venue\u2026 Try again in a moment.'); return; }
    setAdding(text);
  };
  const closeAdd = () => setAdding(null);
  const [saving, setSaving] = useState(false);
  const req = useRef(0);
  const box = useRef<HTMLInputElement>(null);
  const cur = (venues.data ?? []).find((v) => v.id === current);
  const now = currentName ? [currentName, cur ? area(cur) : ''].filter(Boolean).join(', ') : cur ? [cur.name, area(cur)].filter(Boolean).join(', ') : null;

  /** Returns true when the save failed (error already set). */
  const save = async (id: string, picked?: PickedCity & { name?: string }): Promise<boolean> => {
    if (saving) return false;
    if (id === current) { onClose(); return false; }
    setError(null); setSaving(true);
    try {
      const failed = failedSave(await (picked ? onSave(id, picked) : onSave(id)));
      if (failed) { setError(failed.error || FIND.saveFailed); return true; }
      return false;
    } finally { setSaving(false); }
  };

  if (fixing) return <VenueFix venue={fixing} onClose={() => setFixing(null)} />;

  if (adding !== null) {
    const pickNew = async (v: { id: string; name: string; city_name: string | null }) => {
      await save(v.id, { city_name: v.city_name, name: v.name });
      closeAdd(); setRows(null);
    };
    const pickListed = async (v: { id: string }) => {
      await save(v.id);
      closeAdd(); setRows(null);
    };
    return (
      <VenueAddSheet abroad={abroad} initialQuery={adding} onClose={closeAdd}
        onPickListed={(v) => { void pickListed(v); }} onPickNew={(v) => { void pickNew(v); }} onPickNearby={(v) => { void pickNew(v); }} />
    );
  }

  // The one-box finder and its card. "Venue name", "Postcode" and "Google Maps link" all open the same box.
  if (look && addOn && how) {
    const take = async (v: { id: string; name: string; city_name: string | null }) => { await save(v.id, { city_name: v.city_name, name: v.name }); setHow(null); };
    return <VenueFlow abroad={abroad} paste={how === 'link'} onPickListed={(v) => take(v)} onPickNew={(v) => { void take(v); }} onPickNearby={(v) => { void take(v); }} onRestart={() => setHow(null)} onClose={onClose} />;
  }

  const find = async (given?: string) => {
    if (!how) return;
    const text = (given ?? texts[how]).trim();
    if (!text) { setTypeFirst(true); return; }
    setTypeFirst(false); setError(null); setBusy(true);
    const mine = ++req.current;
    const needle = norm(text);
    const listed: Row[] = (venues.data ?? [])
      .filter((v) => (how === 'name' ? norm(v.name).includes(needle) : how === 'postcode' ? norm(v.postcode ?? '') === needle : false))
      .slice(0, 5).map((v) => ({ key: v.id, name: v.name, sub: `${area(v)}${DOT}${FIND.listed}`, listed: v }));
    const addr = (r: { street?: string; postcode: string }) => [r.street, r.postcode].filter(Boolean).join(', ');
    let found: Row[] = [];
    if (how === 'name') {
      const r = await lookupSearch(text);
      if (r.ok) found = r.value.slice(0, 3).map((m: MapResult, i) => ({ key: `m${i}`, name: m.name || m.street, sub: addr(m), map: m }));
      else if (!listed.length) { setBusy(false); if (req.current === mine) setError(lookupErrorCopy(r.reason)); return; }
    } else {
      const r = how === 'link' ? await lookupLink(text) : await lookupPostcode(text);
      if (r.ok) found = [{ key: 'p', name: r.value.name || r.value.postcode, sub: addr(r.value), map: r.value as MapResult }];
      else if (!listed.length) { setBusy(false); if (req.current === mine) setError(lookupErrorCopy(r.reason)); return; }
    }
    setBusy(false);
    if (req.current !== mine) return;
    if (!addOn) {
      // A map result cannot be added, so it only helps find a listed venue at the same postcode.
      const codes = new Set(found.map((f) => norm(f.map?.postcode ?? '')).filter(Boolean));
      listed.push(...(venues.data ?? []).filter((v) => codes.has(norm(v.postcode ?? '')) && !listed.some((l) => l.key === v.id))
        .map((v) => ({ key: v.id, name: v.name, sub: `${area(v)}${DOT}${FIND.listed}`, listed: v })));
      found = [];
    }
    if (!listed.length && !found.length) { if (!addOn) { setError(FIND.notListed); return; } openAdd(text); return; }
    setRows([...listed, ...found]);
  };
  // "Paste link": one tap reads the copied link and looks it up. If the browser says no, the cursor goes in the box.
  const pasteLink = async () => {
    let text = '';
    const mine = ++req.current;
    try { text = (await navigator.clipboard.readText()).trim(); } catch { /* not allowed: type or paste by hand */ }
    if (req.current !== mine) return; // went back or typed while the browser was asking
    if (!text) { box.current?.focus(); setTypeFirst(true); return; }
    setTexts((t) => ({ ...t, link: text }));
    void find(text);
  };
  const pasteFirst = how === 'link' && !texts.link.trim() && canPaste();

  const goUsual = async () => {
    if (!onBack) return;
    setError(null); setSaving(true);
    const failed = failedSave(await onBack());
    setSaving(false);
    if (failed) setError(failed.error || FIND.saveFailed); else onClose();
  };
  const usual = mode === 'night' && changed && onBack
    ? <button type="button" className="vf-link" data-testid="where-back" disabled={saving} onClick={() => { void goUsual(); }}>{FIND.backToUsual}</button> : null;
  const title = rows ? FIND.which : how ? HOW.find((h) => h.id === how)!.label : FIND.title;
  const back = () => { req.current++; setBusy(false); setError(null); setTypeFirst(false); if (rows) setRows(null); else setHow(null); };

  return (
    <V2Sheet open title={title} closeWord={FIND.close} onClose={onClose} className={look ? 'vf-sheet vf-look' : 'vf-sheet'}>
      <div data-testid="venue-find" data-mode={mode} data-date={dateWords}>
        {!how && (
          <>
            {now && <p className="vf-why" data-testid="vf-now">Now: {now}</p>}
            {now && look && addOn && current && !venues.isLoading && <FixButton id={current} city={cur?.city_name ?? ''} onOpen={setFixing} />}
            {mode === 'night' && <p className="vf-why">This changes {look ? dateWords.replace(/([A-Za-z]{3})[A-Za-z]*/g, '$1') : dateWords} only.</p>}
            <div className="vf-ways">
              {HOW.filter((h) => addOn || h.id !== 'link').map((h) => (
                <button key={h.id} type="button" data-testid={`vf-how-${h.id}`} onClick={() => setHow(h.id)}>
                  <span>{h.label}<small>{h.hint}</small></span><i aria-hidden="true">&rsaquo;</i>
                </button>
              ))}
            </div>
            {venues.isError && (
              <p className="vf-red" role="alert">{VENUE_LIST_COPY.fail} <button type="button" className="vf-link" data-testid="p3-venues-retry" onClick={() => void venues.refetch()}>{VENUE_LIST_COPY.retry}</button></p>
            )}
            {error && <p className="vf-red" role="alert" data-testid="vf-error">{error}</p>}
            {usual}
            {extra}
          </>
        )}
        {how && !rows && (
          <>
            {how === 'link' && <p className="vf-why" data-testid="vf-link-help">In Google Maps, open the venue, tap Share, then Copy link.</p>}
            <input ref={box} className={how === 'link' ? 'vf-in vf-in-link' : 'vf-in'} data-testid="vf-input" aria-label={title} placeholder={how === 'link' ? 'Paste the link here' : look && how !== 'postcode' ? title : undefined} autoComplete="off" value={texts[how]}
              onChange={(e) => { const v = e.target.value; setTexts((t) => ({ ...t, [how]: v })); setTypeFirst(false); req.current++; setBusy(false); }} />
            {typeFirst && <p className="vf-red" role="alert" data-testid="vf-type-first">{how === 'link' ? 'Paste the link in the box first.' : FIND.typeFirst}</p>}
            {venues.isLoading && <p className="vf-why" data-testid="vf-loading">Loading venues&hellip;</p>}
            {error && <p className="vf-red" role="alert" data-testid="vf-error">{error}</p>}
            <button type="button" className="vf-main" data-testid="vf-go" disabled={busy || venues.isLoading} onClick={() => { void (pasteFirst ? pasteLink() : find()); }}>{pasteFirst ? 'Paste link' : FIND.go}</button>
          </>
        )}
        {how && rows && (
          <>
            <div className="vf-sq" data-testid="vf-results">
              {rows.map((r) => (
                <button key={r.key} type="button" data-testid="vf-row" disabled={saving}
                  onClick={() => { if (r.listed) void save(r.listed.id); else openAdd(texts[how].trim()); }}>
                  {r.name}<span>{r.sub}</span>
                </button>
              ))}
            </div>
            {error && <p className="vf-red" role="alert" data-testid="vf-error">{error}</p>}
            {addOn && <button type="button" className="vf-ghost" data-testid="vf-none" onClick={() => openAdd(texts[how].trim())}>{FIND.none}</button>}
          </>
        )}
        {how && !(look && rows) && <button type="button" className="vf-link" data-testid="vf-back" onClick={back}>{FIND.back}</button>}
        {!how && <button type="button" className="vf-link" data-testid="vf-back" onClick={onClose}>{FIND.back}</button>}
      </div>
    </V2Sheet>
  );
}
