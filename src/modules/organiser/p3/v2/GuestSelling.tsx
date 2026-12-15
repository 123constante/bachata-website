import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GL_KEY } from '../guestlist/GuestListSheet';
import { addName, readPrices, removeName, setNight, setPrices, type PriceKey } from '../guestlist/guestListApi';
import { READ_ONLY_WORDS, reasonWords } from '../guestlist/guestListModel';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { useGuestRead, type GuestProps } from './GuestSheet';
import './nightHub.css';
import './tickets-sheet.css';

type Page = 'names' | 'places' | 'prices' | null;

const PRICE_FIELDS: ReadonlyArray<{ key: PriceKey; label: string }> = [
  { key: 'regular_party_price', label: 'Party, usual (£)' },
  { key: 'guest_list_party_price', label: 'Party, guest list (£)' },
  { key: 'regular_class_party_price', label: 'Class + party, usual (£)' },
  { key: 'guest_list_class_party_price', label: 'Class + party, guest list (£)' },
];
const PRICE_OK = /^\d{1,4}(\.\d{1,2})?$/;
const NOTE_MAX = 500;
const OWNER_ONLY = 'Only the owner of this event can change prices.';
const hhmm = (t: string | null): string => (t ?? '').slice(0, 5);

/** The flag-on guest list pop-up: switch, Names / Places / Prices tiles, three sub-pages. Drafts live here so a typed value survives an error. */
export function GuestSelling({ occurrenceId, seriesId, weekly, toast, open, onClose }: GuestProps & { open: boolean; onClose: () => void }) {
  const q = useGuestRead(occurrenceId);
  const qc = useQueryClient();
  const v = q.data && q.data.ok ? q.data : null;
  const owner = v?.role === 'owner';
  const pq = useQuery({ queryKey: ['organiser-guest-prices', seriesId], enabled: open && !!seriesId && owner, queryFn: () => readPrices(seriesId as string) });
  const [page, setPage] = useState<Page>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [every, setEvery] = useState(false);
  const [max, setMax] = useState<string | null>(null);
  const [shut, setShut] = useState<string | null>(null);
  const [price, setPrice] = useState<Partial<Record<PriceKey, string>>>({});
  const [note, setNote] = useState<string | null>(null);
  const [priceErr, setPriceErr] = useState('');
  const on = v?.night.enabled === true;
  const canEdit = !!v && v.canEdit && !busy;
  const prices = pq.data;
  const initPrice = (k: PriceKey): string => { const n = prices?.[k]; return typeof n === 'number' ? String(n) : ''; };
  const initMax = v?.night.capacityMax != null ? String(v.night.capacityMax) : '';
  const initShut = hhmm(v?.night.cutoffTime ?? null);
  const refresh = () => qc.invalidateQueries({ queryKey: [GL_KEY] });

  const run = async (f: () => Promise<{ ok: boolean; reason?: string }>): Promise<boolean> => {
    setBusy(true);
    try {
      const r = await f();
      if (!r.ok) { toast(reasonWords(r.reason ?? '')); return false; }
      return true;
    } catch {
      toast(reasonWords(''));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const flip = async () => {
    if (!v || !canEdit) return;
    if (await run(() => setNight(occurrenceId, !on, v.night.capacityMax, v.night.cutoffTime))) { await refresh(); toast(on ? V2.guestToastOff : V2.guestToastOn); }
  };
  const add = async () => {
    const n = name.trim();
    if (!n || !canEdit) return;
    if (await run(() => addName(occurrenceId, n, every && weekly))) { setName(''); setEvery(false); await refresh(); }
  };
  const remove = async (id: string) => {
    if (canEdit && await run(() => removeName(id, occurrenceId))) await refresh();
  };
  /** Places: sends setNight only when a value changed. */
  const savePlaces = async (): Promise<boolean> => {
    if (!v || (max === null && shut === null)) return true;
    const m = (max ?? initMax).trim();
    const s = shut ?? initShut;
    if (m === initMax && s === initShut) return true;
    if (m && !/^\d{1,5}$/.test(m)) { toast('Max places must be a whole number.'); return false; }
    if (!(await run(() => setNight(occurrenceId, on, m ? Number(m) : null, s || null)))) return false;
    setMax(null); setShut(null);
    await refresh();
    return true;
  };
  /** Prices: sends ONLY the changed keys; nothing when nothing changed. */
  const savePrices = async (): Promise<boolean> => {
    if (!seriesId || !owner || !prices) return true;
    const patch: Record<string, number | string | null> = {};
    for (const f of PRICE_FIELDS) {
      const d = price[f.key];
      if (d === undefined || d.trim() === initPrice(f.key)) continue;
      const t = d.trim();
      if (t === '') patch[f.key] = null;
      else if (PRICE_OK.test(t) && Number(t) <= 1000) patch[f.key] = Number(t);
      else { setPriceErr(`${f.label}: use 0 to 1000, up to 2 decimals.`); return false; }
    }
    if (note !== null && note !== prices.description) patch.description = note.slice(0, NOTE_MAX);
    setPriceErr('');
    if (Object.keys(patch).length === 0) return true;
    if (!(await run(() => setPrices(seriesId, patch)))) return false;
    setPrice({}); setNote(null);
    await pq.refetch();
    return true;
  };
  const finish = async () => {
    if ((await savePlaces()) && (await savePrices())) { setPage(null); onClose(); }
  };
  const back = () => setPage(null);
  const doneSub = async (save: () => Promise<boolean>) => { if (await save()) setPage(null); };

  const readOnlyWhy = v?.readOnly ? READ_ONLY_WORDS[v.readOnly] : null;
  const closeAll = () => { setPage(null); onClose(); };

  if (page && v) {
    const title = page === 'names' ? 'Names' : page === 'places' ? 'Places' : 'Prices';
    return (
      <V2Sheet open={open} title={title} onClose={back} closeWord="Back">
        {readOnlyWhy && page !== 'prices' && <p className="txt" data-testid="guest-readonly">{readOnlyWhy}</p>}
        {page === 'names' && (
          <>
            <div className="two">
              <input data-testid="gs-name" placeholder="Add a name" aria-label="Add a name" maxLength={80} value={name} disabled={!canEdit} onChange={(e) => setName(e.target.value)} />
              <button type="button" className="btn sec" data-testid="gs-add" disabled={!canEdit || !name.trim()} onClick={() => { void add(); }}>Add</button>
            </div>
            {weekly && <label className="check"><input type="checkbox" data-testid="gs-every" checked={every} disabled={!canEdit} onChange={(e) => setEvery(e.target.checked)} />Every week</label>}
            {v.entries.length === 0 ? <p className="txt" data-testid="guest-none">{V2.guestNone}</p> : (
              <div className="card" data-testid="guest-names">
                {v.entries.map((e) => (
                  <div className="row" key={e.id}>
                    <span><b>{e.firstName}</b>{e.plusOnes > 0 && <span className="v">+{e.plusOnes}</span>}{e.everyWeek && <small> Every week</small>}</span>
                    <button type="button" className="link" data-testid="gs-remove" disabled={!canEdit} onClick={() => { void remove(e.id); }}>Remove</button>
                  </div>
                ))}
              </div>
            )}
            {v.total > v.entries.length && <p className="txt" data-testid="guest-cap">{V2.guestShowing(v.entries.length, v.total)}</p>}
            <button type="button" className="btn pri" data-testid="gs-done" onClick={back}>Done</button>
          </>
        )}
        {page === 'places' && (
          <>
            <label className="ev2-label">Max places
              <input data-testid="gs-max" inputMode="numeric" placeholder="No limit" value={max ?? initMax} disabled={!canEdit} onChange={(e) => setMax(e.target.value)} />
            </label>
            <label className="ev2-label">List closes at
              <input data-testid="gs-shut" type="time" value={shut ?? initShut} disabled={!canEdit} onChange={(e) => setShut(e.target.value)} />
            </label>
            <button type="button" className="btn pri" data-testid="gs-done" disabled={busy} onClick={() => { void doneSub(savePlaces); }}>Done</button>
          </>
        )}
        {page === 'prices' && (
          <>
            <p className="txt">Same every week.</p>
            {!owner && <p className="txt" data-testid="gs-owner-only">{OWNER_ONLY}</p>}
            {owner && pq.isPending && <p className="txt">{V2.guestLoading}</p>}
            {owner && pq.isError && <p className="txt" role="alert" data-testid="gs-price-err">We could not load the prices. Go back and try again.</p>}
            {PRICE_FIELDS.map((f) => (
              <label className="ev2-label" key={f.key}>{f.label}
                <input data-testid={`gs-${f.key}`} inputMode="decimal" value={price[f.key] ?? initPrice(f.key)} disabled={!owner || !prices || busy} onChange={(e) => setPrice((p) => ({ ...p, [f.key]: e.target.value }))} />
              </label>
            ))}
            <label className="ev2-label">Notes for guests
              <textarea data-testid="gs-note" placeholder="Say my name at the door" maxLength={NOTE_MAX} value={note ?? prices?.description ?? ''} disabled={!owner || !prices || busy} onChange={(e) => setNote(e.target.value)} />
            </label>
            {priceErr && <p className="txt" role="alert" data-testid="gs-price-bad">{priceErr}</p>}
            <button type="button" className="btn pri" data-testid="gs-done" disabled={busy} onClick={() => { void doneSub(savePrices); }}>Done</button>
          </>
        )}
      </V2Sheet>
    );
  }

  return (
    <V2Sheet open={open} title={V2.guestList} onClose={closeAll} closeWord="Close" className="pm-sheet tk-sheet gs-sheet">
      {q.isPending && <p className="txt">{V2.guestLoading}</p>}
      {(q.isError || (q.data && !q.data.ok)) && <p className="txt" role="alert" data-testid="guest-err">{q.data && !q.data.ok ? reasonWords((q.data as { reason: string }).reason) : V2.guestLoadFailed}</p>}
      {v && (
        <>
          <button type="button" className="swrow" role="switch" aria-checked={on} disabled={!canEdit} data-testid="guest-switch" onClick={() => { void flip(); }}>
            <span>Guest list: {on ? 'On' : 'Off'}</span><span className={on ? 'sw on' : 'sw'} />
          </button>
          {readOnlyWhy && <p className="txt" data-testid="guest-readonly">{readOnlyWhy}</p>}
          {on ? (
            <div className="nh-tiles" data-cols="3" data-testid="gs-tiles">
              <button type="button" className="nh-tile" data-testid="gs-tile-names" onClick={() => setPage('names')}><span className="nh-num">{v.counts.names}</span><span className="nh-lab">Names</span></button>
              <button type="button" className="nh-tile" data-testid="gs-tile-places" onClick={() => setPage('places')}><span className="nh-num">{(max ?? initMax) || 'Any'}</span><span className="nh-lab">Places</span></button>
              <button type="button" className="nh-tile" data-testid="gs-tile-prices" onClick={() => setPage('prices')}><span className="nh-num">&pound;</span><span className="nh-lab">Prices</span></button>
            </div>
          ) : <p className="txt" data-testid="guest-off">{V2.guestOffText}</p>}
          <button type="button" className="btn pri" data-testid="gs-main-done" disabled={busy} onClick={() => { void finish(); }}>Done</button>
        </>
      )}
    </V2Sheet>
  );
}
