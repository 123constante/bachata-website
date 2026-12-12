import { TYPE_LABEL } from '../../shared/programmeModel';
import { chosenDates, type CreateDraft } from './model';
import type { SheetId } from './NewNightPage';
import type { SheetProps } from './sheetsNameDate';

/** One thing Go live still needs: the sheet that fixes it, and the row's words. */
export type Gap = readonly [field: SheetId, label: string];

/**
 * A starting session row nobody touched (same test as SheetSession's `untouched`): no times, no people, no levels,
 * and no title other than the type's own. Such a row is not "a class or party".
 */
const blankRow = (s: CreateDraft['sessions'][number]): boolean =>
  !s.start && !s.end && !(s.people ?? []).length && (!(s.title ?? '').trim() || s.title === TYPE_LABEL[s.type ?? 'class']) && !(s.levels ?? []).length;

/** What is left before Go live, in the mockup's order. `hasCover`: a flyer file is held (heldCover) or already uploaded. */
export function gaps(draft: CreateDraft, hasCover: boolean): Gap[] {
  const out: Gap[] = [];
  if (!draft.name.trim()) out.push(['name', 'Add a name']);
  if (!chosenDates(draft).length) out.push(['date', 'Add a date']);
  if (!draft.sessions.some((s) => !blankRow(s))) out.push(['session', 'Add a class or party']);
  if (!draft.venue) out.push(['place', 'Add the venue']);
  // any way the Tickets sheet can write (ticket link, door, free, or another listed method) answers "how dancers pay"
  if (!draft.pay.length) out.push(['price', 'Say how dancers pay']);
  if (!hasCover) out.push(['flyer', 'Add a flyer']);
  return out;
}

export const gapsTitle = (n: number): string => `${n} thing${n > 1 ? 's' : ''} left`;

/** The checklist: a row opens the sheet that fixes it. The saved line shows only when the server row exists and nothing failed. */
export function SheetGaps({ draft, close, hasCover, saved, openSheet }: SheetProps & { hasCover: boolean; saved: boolean; openSheet: (id: SheetId) => void }) {
  const g = gaps(draft, hasCover);
  if (!g.length) return null;
  return (
    <>
      <header className="nns-head"><b>{gapsTitle(g.length)}</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <div data-testid="nng-list">
        {g.map(([f, l]) => (
          <button key={f} type="button" className="nng-row" onClick={() => openSheet(f)} data-testid={`nng-row-${f}`}><span><b>{l}</b></span><i aria-hidden="true">&rsaquo;</i></button>
        ))}
      </div>
      {saved && <p className="nns-why" data-testid="nng-saved">Everything you have done is saved.</p>}
    </>
  );
}
