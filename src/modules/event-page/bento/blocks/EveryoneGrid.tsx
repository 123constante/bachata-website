import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { emitProfileView } from '@/lib/profileViewEmit';
import { hrefFor } from '@/lib/searchEntities';
import { personLinkLabel, useNightsGoing, type GoingPerson } from '@/modules/going';
import { isOwnRow, type FacePerson, type OwnFace } from './RsvpBlock';

/** The most people the sheet asks get_nights_going_v1 for (the RPC's own cap). */
export const EVERYONE_GRID_LIMIT = 200;

// The owner mockup's .sheet / .cm-* CSS, scoped under .eg-sheet. Under 360px the faces shrink to 60px.
const CSS = `
.eg-sheet .cm-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:12px}
.eg-sheet .cm-card{display:flex;flex-direction:column;align-items:center;padding:8px 3px;min-width:0;background:none;border:0;border-radius:10px;text-align:center;font-family:Roboto,system-ui,sans-serif}
.eg-sheet .cm-ph{position:relative;width:68px;height:68px;border-radius:50%;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 50% 30%,#2a1f08,#0d0a06);box-shadow:0 0 16px rgba(255,166,0,.22);font-size:26px;font-weight:800;color:#FFA600;margin-bottom:7px}
.eg-sheet .cm-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%}
.eg-sheet .cm-ph::after{content:"";position:absolute;inset:-4px;border-radius:50%;pointer-events:none;background:conic-gradient(#FFA600,transparent 28%,transparent 48%,#FFD58A 62%,transparent 80%,#FFA600);-webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 3.5px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,#0000 calc(100% - 3.5px),#000 calc(100% - 3px))}
.eg-sheet .cm-nm{width:100%;font-size:12px;line-height:1.2;font-weight:600;overflow:hidden;overflow-wrap:anywhere;background:linear-gradient(100deg,#e9dfc6 40%,#fff 50%,#e9dfc6 60%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent}
@media (max-width:359px){.eg-sheet .cm-ph{width:60px;height:60px}}
@media (prefers-reduced-motion:no-preference){
.eg-sheet .cm-card .cm-ph::after{animation:cmRdSpin 8s linear infinite}
.eg-sheet .cm-card:nth-child(4n+2) .cm-ph::after{animation-delay:-1.2s}
.eg-sheet .cm-card:nth-child(4n+3) .cm-ph::after{animation-delay:-2.5s}
.eg-sheet .cm-card:nth-child(4n) .cm-ph::after{animation-delay:-3.7s}
.eg-sheet .cm-card .cm-nm{animation:cmNameShim 5s ease-in-out infinite}
.eg-sheet .cm-card:nth-child(3n+2) .cm-nm{animation-delay:-1.7s}
.eg-sheet .cm-card:nth-child(3n) .cm-nm{animation-delay:-3.3s}
}
@keyframes cmRdSpin{to{rotate:360deg}}
@keyframes cmNameShim{0%,55%{background-position:100% 0}100%{background-position:0 0}}
`;

const keyOf = (p: GoingPerson) => p.dancer_profile_id ?? `${p.first_name}|${p.photo_url ?? ''}`;

/** Names already shown first; the 200-row read appended (own row and repeats dropped); a failed read keeps what is there. */
export const mergeGridPeople = (shown: readonly FacePerson[], fetched: readonly GoingPerson[] | undefined, own: OwnFace | null): FacePerson[] => {
  const seen = new Set(shown.filter((p) => !p.you).map(keyOf));
  const extra = (fetched ?? []).filter((p) => !(own && shown.some((s) => s.you) && isOwnRow(p, own)) && !seen.has(keyOf(p)) && seen.add(keyOf(p)));
  return [...shown, ...extra];
};

type Props = {
  occurrenceId: string;
  publicEventId: string | null;
  total: number;
  past: boolean;
  faces: FacePerson[];
  own: OwnFace | null;
  onClose: () => void;
};

const Card = ({ p, eventId }: { p: FacePerson; eventId: string | null }) => {
  const inner = (
    <>
      <span className="cm-ph">{p.photo_url ? <img src={p.photo_url} alt="" /> : (p.you ? 'Y' : (p.first_name[0] ?? '').toUpperCase())}</span>
      <span className="cm-nm">{p.you ? 'You' : p.first_name}</span>
    </>
  );
  if (p.you || !p.dancer_profile_id) return <div className="cm-card" data-testid="grid-card">{inner}</div>;
  const id = p.dancer_profile_id;
  return (
    <Link
      to={hrefFor('dancer', id)}
      className="cm-card"
      aria-label={personLinkLabel(p.first_name)}
      data-testid="grid-card"
      onClick={() => emitProfileView({ personId: id, profileType: 'dancer', context: 'event-page:going', eventId })}
    >
      {inner}
    </Link>
  );
};

/** "Everyone going": 4 across, gold rings, up to 200 people (owner mockup .sheet). */
const EveryoneGrid = ({ occurrenceId, publicEventId, total, past, faces, own, onClose }: Props) => {
  const read = useNightsGoing([occurrenceId], { limit: EVERYONE_GRID_LIMIT });
  const people = mergeGridPeople(faces, read.data?.[occurrenceId]?.people, own);
  const more = read.isSuccess ? Math.max(0, total - people.length) : 0;
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <style>{CSS}</style>
      <div className="fixed inset-0 z-[70]" style={{ background: 'rgba(0,0,0,.65)' }} onClick={onClose} data-testid="grid-dim" />
      <div
        role="dialog"
        aria-modal
        aria-label={`${total} ${past ? 'went' : 'going'}`}
        className="eg-sheet fixed inset-x-0 bottom-0 z-[71] mx-auto max-h-[78vh] max-w-[430px] overflow-auto rounded-t-[20px] border-t px-[16px] pb-[20px] pt-[8px]"
        style={{ background: '#0a0a0b', borderColor: '#b38a4e', color: '#d8ccb0' }}
        data-testid="everyone-grid"
      >
        <h3 className="my-[8px] text-center text-[18px] font-bold">{total} {past ? 'went' : 'going'}</h3>
        <div className="cm-grid">
          {people.map((p, i) => <Card key={`${keyOf(p)}-${i}`} p={p} eventId={publicEventId} />)}
        </div>
        {more > 0 && <p className="mb-[12px] text-center text-[14px]" style={{ color: '#a59474' }} data-testid="grid-more">+{more} more</p>}
        <button
          ref={close}
          type="button"
          onClick={onClose}
          className="flex min-h-[52px] w-full items-center justify-center rounded-full border text-[16px] font-extrabold"
          style={{ background: 'rgba(179,138,78,.16)', color: '#d8ccb0', borderColor: 'rgba(179,138,78,.6)' }}
        >
          Close
        </button>
      </div>
    </>
  );
};

export default EveryoneGrid;
