import { useState } from 'react';
import { flags } from '@/lib/featureFlags';
import { V2Sheet } from './V2Sheet';
import { PeopleGroup } from './PeopleGroup';
import { V2 } from './copy';
import {
  ADD_NONE_LEFT, LAST_ORGANISER_REASON, addablePages, addOrganiser, organisersCommand, organisersOff, removeOff, removeOrganiser, type MyPage,
} from '../../events/organisersModel';
import { useSeriesRole } from '../../events/programmeSeriesApi';
import type { OwnerCommand } from '../../shared/seriesCommands';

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

/** Same share-or-copy path as TeamSheet's defaultShare. */
async function shareAsk(text: string): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    await navigator.share({ text });
    return 'shared';
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}

/**
 * SH-ORG: who runs the event. Add is a select of the viewer's OWN live pages (AW1: a page you do not run cannot be
 * linked), not free text. Read-only reasons show as the hint. Unchanged = closes with no save.
 */
export function OrgSheet({ stored, names, seriesId, lifecycle, onSave, onClose }: {
  stored: string[]; names: Record<string, string>; seriesId: string; lifecycle: string;
  onSave: (command: OwnerCommand, ids: string[]) => void | Promise<unknown>; onClose: () => void;
}) {
  const { role, myPages: home } = useSeriesRole(seriesId);
  const myPages = home as unknown as MyPage[];
  const canEdit = role === 'owner' || role === 'manager';
  const [ids, setIds] = useState<string[]>(stored);
  const [choice, setChoice] = useState('');
  const off = organisersOff({ lifecycle, canEdit });
  const offer = addablePages(myPages, ids);
  const known = (id: string) => names[id] ?? myPages.find((p) => p.id === id)?.name ?? E.orgFallback;
  const lastOff = !off && removeOff(ids);
  // flag organiserGuardsB: only the LAST owned page still in ids is protected
  const ownLast = flags.organiserGuardsB && !off ? [...ids].reverse().find((id) => myPages.some((p) => p.id === id && (p as unknown as { role?: string }).role === 'owner')) : undefined;
  const people = ids.map((id) => ({ id, name: known(id), canRemove: !off && !removeOff(ids) && id !== ownLast }));
  const [ownOpen, setOwnOpen] = useState(false);
  const [asked, setAsked] = useState('');
  const eventName = myPages.flatMap((p) => p.series ?? []).find((x) => x.id === seriesId)?.name ?? 'this event';
  const ask = async () => {
    try { setAsked((await shareAsk(OWN_PAGE.shareText(eventName))) === 'copied' ? 'Copied.' : ''); } catch { /* share cancelled: show nothing */ }
  };
  const add = () => { if (choice) { setIds((c) => addOrganiser(c, choice)); setChoice(''); } };
  const done = () => {
    const command = off ? null : organisersCommand(stored, ids);
    if (!command) { onClose(); return; }
    void onSave(command, ids);
  };
  return (
    <V2Sheet open title={E.organisers} onClose={onClose}>
      <PeopleGroup label={E.orgGroup} people={people} role={null} onIds={NONE} hint={off ?? (lastOff ? LAST_ORGANISER_REASON : undefined)} onAdd={() => undefined} onRemove={(id) => setIds((c) => removeOrganiser(c, id))} />
      {ownLast && (
        <div data-testid="org-own">
          <button type="button" className="btn sec" data-testid="org-own-tile" aria-expanded={ownOpen} onClick={() => setOwnOpen((o) => !o)}>{known(ownLast)} &middot; {OWN_PAGE.caption}</button>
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
