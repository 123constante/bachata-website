import { useRef, useState, type ComponentProps } from 'react';
import { useAboveKeyboard, VenueEditSheet } from '@/modules/organiser/shared/VenueEditSheet';
import { useVenueOptions, type VenueOption } from '@/modules/organiser/shared/publicVenues';
import { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';
import { clearDraft, lookupErrorCopy, lookupLink, lookupPostcode, lookupSearch, venueAddEnabled, venueSaveInFlight, type MapResult, type Place } from '@/modules/organiser/shared/venueAdd';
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
  nothing: 'Nothing found. Try the postcode or a Google Maps link.', none: 'None of these', listed: 'already on Bachata Calendar', backToUsual: 'Back to usual venue',
  saveFailed: <>Couldn&rsquo;t save the venue. Try again.</>, notListed: 'That venue isn\u2019t listed. Try another name or postcode.', noResult: 'No result for that. Add it as a new venue.',
} as const;
const DOT = ' \u00b7 ';
const area = (v: VenueOption) => v.neighbourhood ?? v.city_name ?? '';
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

type Row = { key: string; name: string; sub: string; listed?: VenueOption; map?: MapResult };
const failedSave = (r: unknown): { error: string | null } | null =>
  r && typeof r === 'object' && (r as { ok?: unknown }).ok === false ? { error: (r as { error?: string | null }).error ?? null } : null;

type Finder = {
  phase: 'idle' | 'loading' | 'slow' | 'error' | 'list'; text: string; wider?: boolean;
  rows?: { id: string; name: string; address: string; photo?: string; ours?: boolean }[];
};

const NO_PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><path fill="#f7f4f1" d="M0 0h44v44H0z"/><path fill="none" stroke="#b9ada2" stroke-width="2" d="M12 15h20v15H12zM12 27l6-5 5 4 4-3 5 4"/></svg>')}`;

function DrawnFinder({ finder, onClose }: { finder: Finder; onClose: () => void }) {
  const [text, setText] = useState(finder.text);
  const root = useAboveKeyboard();
  const busy = finder.phase === 'loading' || finder.phase === 'slow';
  // Typing again after a list or an error: the old answer no longer fits, so "Find it" comes back.
  const phase = text === finder.text || busy ? finder.phase : 'idle';
  return (
    <V2Sheet open title={phase === 'list' ? 'Which one?' : 'Find the venue'} closeWord={FIND.close} onClose={onClose} className="vf-sheet vf-look">
      <div ref={root} className="vf-kb" data-testid="venue-find">
        <input className="vf-in vf-in-link" aria-label="Venue name, postcode or Google Maps link" placeholder="Name, postcode or Google Maps link" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        {phase === 'error' && <p className="vf-red" role="alert">Could not check</p>}
        {phase !== 'list' && <button type="button" className="vf-main" disabled={busy}>{busy ? 'Looking\u2026' : phase === 'error' ? 'Try again' : FIND.go}</button>}
        {phase === 'idle' && <p className="vf-why">In Google Maps, tap Share, then Copy link, and paste it here.</p>}
        {phase === 'slow' && <p className="vf-why" role="status">This is taking longer than usual. Keep waiting, or type the venue in.</p>}
        {phase === 'slow' && <button type="button" className="vf-ghost">Type it in</button>}
        {phase === 'list' && (
          <>
            <div className="vf-ways" data-testid="vf-results">
              {(finder.rows ?? []).map((r) => (
                <button key={r.id} type="button">
                  <img src={r.photo ?? NO_PHOTO} alt="" width={44} height={44} style={{ flex: 'none', width: 44, height: 44, objectFit: 'cover', borderRadius: 10 }} loading="lazy" />
                  <span>{r.name}<small>{r.address}{r.ours && `${DOT}${FIND.listed}`}</small></span><i aria-hidden="true">&rsaquo;</i>
                </button>
              ))}
            </div>
            <button type="button" className="vf-ghost">{FIND.none}</button>
            {!finder.wider && <button type="button" className="vf-link">Search wider</button>}
          </>
        )}
      </div>
    </V2Sheet>
  );
}

/** SH-WHERE new look (ev-b3 v1): "Find it by" chooser, the typed input, "Which one is it?". New venues go to VenueAddSheet. */
export function VenueFind({ current, currentName, mode, dateWords, changed, extra, onSave, onBack, onClose, fix, finder }: {
  current: string | null; currentName?: string | null; mode: SheetMode; dateWords: string; changed?: boolean; extra?: React.ReactNode;
  onSave: (venueId: string, picked?: PickedCity & { name?: string }) => void | Promise<unknown>; onBack?: () => void | Promise<unknown>; onClose: () => void;
  /** Passed only for the person who created the picked venue; absent: no "Fix venue details" button. */
  fix?: Pick<ComponentProps<typeof VenueEditSheet>, 'facts' | 'shared' | 'onSave' | 'onReload'>;
  /** Drawing only (docs/briefs/venue-lookup-draw.md): the proposed one-box finder from made-up data. The app never passes it. */
  finder?: Finder;
}) {
  const [fixing, setFixing] = useState(false);
  const venues = useVenueOptions();
  const [how, setHow] = useState<How | null>(null);
  // One text per way, kept across Back and errors.
  const [texts, setTexts] = useState<Record<How, string>>({ name: '', postcode: '', link: '' });
  const [rows, setRows] = useState<Row[] | null>(null);
  const [typeFirst, setTypeFirst] = useState(false);
  const [error, setError] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  // Look on: the picked map result (or an empty place when nothing was found) the add sheet opens on, straight at "Is this it?".
  const [addPlace, setAddPlace] = useState<Place | null>(null);
  const look = flags.organiserMatchEventPage;
  // Venue add off: only listed venues are searched, and nothing offers a new one.
  const addOn = venueAddEnabled();
  const openAdd = (text: string, m?: MapResult) => {
    // P239: the last new venue is still being saved, so a second add would save it twice
    if (venueSaveInFlight()) { setError('Saving your last venue\u2026 Try again in a moment.'); return; }
    setAdding(text);
    if (look) setAddPlace(m ? { name: m.name, street: m.street, city: m.city, postcode: m.postcode, lat: m.lat, lng: m.lng, ...(m.osm ? { osm: m.osm } : {}) }
      : { name: how === 'name' ? text : '', street: '', city: '', postcode: '', lat: null, lng: null });
  };
  const closeAdd = () => { setAdding(null); setAddPlace(null); };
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

  if (finder) return <DrawnFinder finder={finder} onClose={onClose} />;

  if (fix && fixing) return <VenueEditSheet {...fix} onClose={() => setFixing(false)} />;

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
      <VenueAddSheet initialQuery={adding} look={look ? 'match' : undefined} initialPlace={look && addPlace ? addPlace : undefined}
        onRestart={look ? () => { clearDraft(); closeAdd(); setRows(null); setHow(null); } : undefined} onClose={closeAdd}
        onPickListed={(v) => { void pickListed(v); }} onPickNew={(v) => { void pickNew(v); }} onPickNearby={(v) => { void pickNew(v); }} />
    );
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
    if (!listed.length && !found.length) { if (!addOn) { setError(FIND.notListed); return; } if (look) { setError(FIND.nothing); return; } openAdd(text); return; }
    // A link gives one place, so there is nothing to choose between: straight to "Is this it?".
    if (look && how === 'link' && !listed.length && found.length === 1 && found[0].map) { openAdd(text, found[0].map); return; }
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
            {now && fix && <button type="button" className="vf-ghost" data-testid="vf-fix" onClick={() => setFixing(true)}>Fix venue details</button>}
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
                  onClick={() => { if (r.listed) void save(r.listed.id); else openAdd(texts[how].trim(), r.map); }}>
                  {r.name}<span>{r.sub}</span>
                </button>
              ))}
            </div>
            {error && <p className="vf-red" role="alert" data-testid="vf-error">{error}</p>}
            {addOn && <button type="button" className="vf-ghost" data-testid="vf-none" onClick={() => { if (look) { setRows(null); setHow(null); } else openAdd(texts[how].trim()); }}>{FIND.none}</button>}
          </>
        )}
        {how && !(look && rows) && <button type="button" className="vf-link" data-testid="vf-back" onClick={back}>{FIND.back}</button>}
        {!how && <button type="button" className="vf-link" data-testid="vf-back" onClick={onClose}>{FIND.back}</button>}
      </div>
    </V2Sheet>
  );
}
