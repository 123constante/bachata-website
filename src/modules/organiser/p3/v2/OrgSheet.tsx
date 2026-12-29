import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { V2Sheet } from './V2Sheet';
import { PeopleGroup } from './PeopleGroup';
import { V2 } from './copy';
import { applyEdits, editList, type ListEdits } from './editorModel';
import { ORG } from './copyOrg';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import './orgSheet.css';
import {
  ADD_NONE_LEFT, LAST_ORGANISER_REASON, addablePages, organisersCommand, organisersOff, removeOff, type MyPage,
} from '../../events/organisersModel';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { canManage } from '../../tickets/ticketModel';
import { effectiveRole } from '../../shared/effectiveRole';
import { useSeriesRole } from '../../events/programmeSeriesApi';
import { changeBlocksKey, fetchChangeBlocks, fetchDeactivatedPageIds } from '../../shared/selfServeApi';
import { adminPickerKey, fetchPickerRows, whoPages } from '../new/adminPicker';
import { AdminOrgSheet } from './AdminOrgSheet';
import type { OwnerCommand } from '../../shared/seriesCommands';
import type { SaveAnswer } from './RepeatSheetV2';

const E = V2.every;
const NONE = new Set<string>();

/** Organiser guards B (P383): the one own page the database will not let go. */
const OWN_PAGE = {
  caption: 'Your organiser page',
  title: 'Your organiser page stays on',
  text: 'It is how you run this event. To hand the event over, ask the team.',
  ask: 'Ask the team',
  shareText: (eventName: string) => `Can you take over ${eventName}?`,
} as const;

/** Same share-or-copy path as TeamSheet's defaultShare; 'manual' = neither works, so the text is shown to copy by hand. */
async function shareAsk(text: string): Promise<'shared' | 'copied' | 'manual'> {
  if (typeof navigator === 'undefined') return 'manual';
  if (typeof navigator.share === 'function') {
    await navigator.share({ text });
    return 'shared';
  }
  if (typeof navigator.clipboard?.writeText !== 'function') return 'manual';
  try { await navigator.clipboard.writeText(text); } catch { return 'manual'; }
  return 'copied';
}

interface OrgSheetProps {
  stored: string[]; names: Record<string, string>; seriesId: string; lifecycle: string;
  /** `ownLine`: the sheet shows a failed save itself. */
  onSave: (command: OwnerCommand, ids: string[], ownLine?: boolean) => void | Promise<unknown>; onClose: () => void;
}

/** An admin picks from every live page; an organiser from their own. */
export function OrgSheet(p: OrgSheetProps) {
  const { isAdmin } = useIsAdmin();
  return isAdmin ? <AnyOrgSheet {...p} /> : <OwnOrgSheet {...p} />;
}

/** The admin's sheet with its data: every live page, and whether tickets on sale hold the organiser where it is. */
function AnyOrgSheet({ stored, names, seriesId, lifecycle, onSave, onClose }: OrgSheetProps) {
  const rows = useQuery({ queryKey: adminPickerKey, queryFn: fetchPickerRows, staleTime: 5 * 60 * 1000 });
  const blocks = useQuery({ queryKey: changeBlocksKey(seriesId), queryFn: () => fetchChangeBlocks(seriesId), staleTime: 0, gcTime: 0, retry: 1 });
  const going = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<boolean | string>(false);
  const every = useMemo(() => whoPages(rows.data ?? [], []), [rows.data]);
  const pages = useMemo(() => every.filter((r) => r.live), [every]);
  const current = stored.map((id) => {
    const page = every.find((r) => r.id === id);
    return { id, name: page?.name ?? names[id] ?? E.orgFallback, town: page?.town ?? null };
  });
  // a name that did not load is left out, never guessed
  const who = current.every((c) => c.name !== E.orgFallback) ? current.map((c) => c.name).join(' and ') : '';
  const off = organisersOff({ lifecycle, canEdit: true });
  const blocked = off ?? (blocks.data?.onSale ? `Tickets are on sale for this event. ${who ? `Money from them goes to ${who}. ` : ''}Stop sales first.` : null);
  const save = async (ids: string[]) => {
    const command = organisersCommand(stored, ids);
    if (!command) { onClose(); return; }
    if (going.current) return;
    going.current = true;
    setBusy(true); setFailed(false);
    try {
      const r = (await onSave(command, ids, true)) as SaveAnswer;
      if (r?.ok !== false || r.busy) return;
      setFailed(r.raw?.network ? true : r.error || true);
      void blocks.refetch(); // refused: sales may have started since the sheet opened
    } catch { setFailed(true); } finally { going.current = false; setBusy(false); }
  };
  return (
    <AdminOrgSheet current={current} pages={pages} blocked={blocked} busy={busy} saveFailed={failed}
      loading={rows.isPending || blocks.isPending || (blocks.isError && blocks.isFetching) || (rows.isError && rows.isFetching)} loadFailed={rows.isError || blocks.isError}
      onRetryLoad={() => { if (rows.isError) void rows.refetch(); if (blocks.isError) void blocks.refetch(); }} onSave={(ids) => void save(ids)} onClose={onClose} />
  );
}

/**
 * SH-ORG: who runs the event. Add is a select of the viewer's OWN live pages (AW1: a page you do not run cannot be
 * linked), not free text. Read-only reasons show as the hint. Unchanged = closes with no save.
 */
function OwnOrgSheet({ stored, names, seriesId, lifecycle, onSave, onClose }: OrgSheetProps) {
  const { role, myPages: home } = useSeriesRole(seriesId);
  const myPages = home as unknown as MyPage[];
  const { isAdmin } = useIsAdmin();
  const canEdit = canManage(effectiveRole({ isAdmin }, role));
  // the taps, not a copy of the list: after a refused save they apply to the list as it is now (never down to nobody)
  const [edits, setEdits] = useState<ListEdits>({});
  const now = (e: ListEdits) => { const next = applyEdits(stored, e); return next.length ? next : stored; };
  const ids = now(edits);
  const put = (id: string) => setEdits((e) => editList(stored, e, id, true));
  const takeOff = (id: string) => setEdits((e) => (removeOff(now(e)) ? e : editList(stored, e, id, false)));
  const [choice, setChoice] = useState('');
  const off = organisersOff({ lifecycle, canEdit });
  const mineIds = myPages.map((p) => p.id);
  const switchedOff = useQuery({ queryKey: ['organiser', 'deactivatedPages', mineIds], queryFn: () => fetchDeactivatedPageIds(mineIds), enabled: mineIds.length > 0 });
  const offer = addablePages(myPages, [...ids, ...(switchedOff.data ?? []).filter((id) => !stored.includes(id))]);
  const known = (id: string) => names[id] ?? myPages.find((p) => p.id === id)?.name ?? E.orgFallback;
  const lastOff = !off && removeOff(ids);
  // flag organiserGuardsB: only the LAST of your pages (owned OR managed, as the database counts) still in ids is protected
  const [ownOpen, setOwnOpen] = useState(false);
  const ownLast = flags.organiserGuardsB && !off ? [...ids].reverse().find((id) => myPages.some((p) => p.id === id)) : undefined;
  const people = ids.map((id) => ({ id, name: known(id), canRemove: !off && !removeOff(ids) && id !== ownLast, ...(id === ownLast ? { caption: OWN_PAGE.caption, onTap: () => setOwnOpen((o) => !o), expanded: ownOpen } : {}) }));
  const [asked, setAsked] = useState('');
  const eventName = home.flatMap((p) => p.series ?? []).find((x) => x.id === seriesId)?.name ?? ORG.fallback;
  const ask = async () => {
    const text = OWN_PAGE.shareText(eventName);
    try {
      const how = await shareAsk(text);
      setAsked(how === 'copied' ? 'Copied.' : how === 'manual' ? `Copy this and send it to the team: ${text}` : '');
    } catch { /* share cancelled: show nothing */ }
  };
  const add = () => { if (choice) { put(choice); setChoice(''); } };
  const [askOpen, setAskOpen] = useState(false);
  const done = () => {
    const command = off ? null : organisersCommand(stored, ids);
    if (!command) { onClose(); return; }
    void onSave(command, ids);
  };
  if (flags.organiserMatchEventPage) {
    const mineOn = ids.filter((id) => myPages.some((p) => p.id === id));
    const lock = flags.organiserGuardsB && !off && mineOn.length === 1 ? mineOn[0] : undefined;
    const goneNames = stored.filter((id) => !ids.includes(id) && !offer.some((o) => o.id === id)).map(known);
    const tiles = [...ids.map((id) => ({ id, name: known(id), on: true })), ...offer.map((o) => ({ id: o.id, name: o.name, on: false }))];
    const tap = (t: { id: string; on: boolean }) => {
      if (!t.on) { put(t.id); return; }
      if (t.id === lock) { setOwnOpen((o) => !o); return; }
      takeOff(t.id);
    };
    const back = () => setAskOpen(false);
    return (
      <V2Sheet open title={askOpen ? ORG.askTitle : ORG.title} closeWord={askOpen ? ORG.back : ORG.close} onClose={askOpen ? back : onClose} className="org-sheet">
        {askOpen ? (
          <>
            <p className="org-why org-plain">{ORG.askWhy}</p>
            <a className="org-main" data-testid="org-ask-wa" href={dancerMessageUsUrl(ORG.askMessage(eventName))} target="_blank" rel="noopener noreferrer">{ORG.askButton}</a>
          </>
        ) : (
          <>
            <div className="org-sq" data-testid="org-sq">
              {tiles.map((t) => {
                const stuck = t.on && t.id !== lock && !!removeOff(ids);
                return (
                  <button key={t.id} type="button" className={`org-tile${t.on ? '' : ' org-off'}`} data-testid={t.id === lock ? 'org-own-tile' : 'org-tile'} aria-pressed={t.on} disabled={!!off || stuck} onClick={() => tap(t)}>
                    {t.name}
                    {t.id === lock && <small>{ORG.mine}</small>}
                  </button>
                );
              })}
            </div>
            {(off ?? (lastOff && !lock ? LAST_ORGANISER_REASON : undefined)) && <p className="org-why org-plain" role="status">{off ?? LAST_ORGANISER_REASON}</p>}
            {goneNames.length > 0 && <p className="org-note" data-testid="org-comes-off">{ORG.comesOff(goneNames)}</p>}
            {lock && ownOpen ? (
              <div className="org-box" data-testid="org-own-box">
                <b>{ORG.mineTitle}</b>
                <span className="org-why">{ORG.mineWhy}</span>
                <button type="button" className="org-ghost" data-testid="org-own-ask" onClick={() => setAskOpen(true)}>{ORG.ask}</button>
              </div>
            ) : !off && offer.length === 0 && (
              <div className="org-box org-calm" data-testid="org-add-empty">
                <b>{ORG.allOnTitle}</b>
                <span className="org-why">{ORG.allOnWhy}</span>
                <button type="button" className="org-ghost" data-testid="org-all-ask" onClick={() => setAskOpen(true)}>{ORG.ask}</button>
              </div>
            )}
            <button type="button" className="org-main" data-testid="org-done" onClick={done}>{ORG.done}</button>
          </>
        )}
      </V2Sheet>
    );
  }
  return (
    <V2Sheet open title={E.organisers} onClose={onClose}>
      <PeopleGroup label={E.orgGroup} people={people} role={null} onIds={NONE} hint={off ?? (lastOff ? LAST_ORGANISER_REASON : undefined)} onAdd={() => undefined} onRemove={takeOff} />
      {ownLast && (
        <div data-testid="org-own">
          {ownOpen && (
            <div className="grp" data-testid="org-own-box">
              <div className="flab">{OWN_PAGE.title}</div>
              <p className="hint">{OWN_PAGE.text}</p>
              <button type="button" className="btn pri" data-testid="org-own-ask" onClick={() => void ask()}>{OWN_PAGE.ask}</button>
              {asked && <p className="hint" role="status">{asked}</p>}
            </div>
          )}
        </div>
      )}
      {!off && (offer.length === 0 ? <p className="hint" data-testid="org-add-empty">{ADD_NONE_LEFT}</p> : (
        <div className="pickrow">
          <select className="fld" aria-label={E.orgPageLabel} value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">{E.orgChoose}</option>
            {offer.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <button type="button" className="btn sec addb" disabled={!choice} onClick={add}>{E.orgAdd}</button>
        </div>
      ))}
      <button type="button" className="btn pri" data-testid="org-done" onClick={done}>{E.orgDone}</button>
    </V2Sheet>
  );
}
