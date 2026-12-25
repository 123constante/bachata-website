import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { emitProfileView } from '@/lib/profileViewEmit';
import { hrefFor } from '@/lib/searchEntities';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
import { FACES_COPY, GOING_COPY, moreText, personLinkLabel, sheetSubText } from './goingCopy';
import type { GoingFacePerson } from './goingRpc';
import { useNightsGoingFaces } from './useNightGoing';

/** The sheet lists at most this many (the RPC's own cap); the rest is "+N more". */
const GOING_SHEET_MAX = 200;
/** Blank circles behind the signed-out gate (the server sends no one). */
const GATE_CIRCLES = 8;

// Every size and colour is the frozen spec's (docs/design/who-going-spec c1..c5), in px.
const FACE_BORDER = '2px solid #142039';
const FACE_COLORS = ['#ffc94a', '#ff8a65', '#7fd6c2', '#c3a6ff', '#ff9fc0', '#9ecbff', '#b9e27a'];
const MUTED = '#a9b3c7';
const PRIMARY: CSSProperties = { background: 'linear-gradient(180deg,#ffd64b,#ffb200)', color: '#3a2603' };
const BTN = 'mt-[8px] flex h-[48px] w-full items-center justify-center rounded-[14px] px-[6px] text-[15px] font-bold [line-height:normal]';

const faceColor = (i: number): string => FACE_COLORS[i % FACE_COLORS.length];
const faceInitial = (p: Pick<GoingFacePerson, 'first_name'>): string => (p.first_name?.[0] ?? '').toUpperCase();

/** One circle: the photo when the server sent one, else the initial (blank when no name). */
export const FaceCircle = ({ p, i, size, style }: { p: GoingFacePerson; i: number; size: number; style?: CSSProperties }) => (
  <span
    className="relative grid flex-none place-items-center overflow-hidden rounded-full font-extrabold [line-height:normal]"
    style={{ width: size, height: size, fontSize: size >= 58 ? 20 : 16, color: '#3a2603', border: FACE_BORDER, background: faceColor(i), ...style }}
    data-testid={p.photo_url ? 'face-photo' : 'face-initial'}
    aria-hidden
  >
    {p.photo_url ? <img src={p.photo_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : faceInitial(p)}
  </span>
);

const Person = ({ p, i, eventId, onNoPage }: { p: GoingFacePerson; i: number; eventId: string | null; onNoPage: () => void }) => {
  const cls = 'flex min-w-0 flex-col items-center gap-[6px] bg-transparent p-0 text-center text-[16px] [line-height:normal]';
  const inner = (
    <>
      <FaceCircle p={p} i={i} size={58} />
      <span className="block w-full truncate" data-testid="sheet-name">{p.first_name ?? ''}</span>
    </>
  );
  if (p.kind === 'dancer' && p.dancer_profile_id && p.first_name) {
    const id = p.dancer_profile_id;
    return (
      <Link
        to={hrefFor('dancer', id)}
        className={cls}
        style={{ color: 'inherit' }}
        aria-label={personLinkLabel(p.first_name)}
        data-testid="sheet-person-link"
        onClick={() => emitProfileView({ personId: id, profileType: 'dancer', context: 'event-page:going', eventId })}
      >
        {inner}
      </Link>
    );
  }
  return <button type="button" className={cls} onClick={onNoPage} data-testid="sheet-person">{inner}</button>;
};

type Props = {
  occurrenceId: string;
  publicEventId: string | null;
  total: number;
  past: boolean;
  /** "Friday 18 Dec" (nightLine), for the sub line. */
  nightDate: string | null;
  signedIn: boolean;
  /** The tile's faces, shown while the 200-row read loads. */
  faces: readonly GoingFacePerson[];
  /** Where sign-in returns: this same night (the sheet is closed there: it is local state). */
  returnTo: string;
  /** signinPopup: one email button; the page opens the sign-in box once this sheet is closed. */
  onEmailSignIn?: () => void;
  onClose: () => void;
};

/** "Who's going" sheet. Close, the scrim, Escape and the phone's back all close it. */
const GoingSheet = ({ occurrenceId, publicEventId, total, past, nightDate, signedIn, faces, returnTo, onEmailSignIn, onClose }: Props) => {
  const navigate = useNavigate();
  const read = useNightsGoingFaces([occurrenceId], { enabled: signedIn, limit: GOING_SHEET_MAX });
  const people = signedIn ? (read.data?.[occurrenceId]?.people ?? faces) : [];
  const more = signedIn && read.isSuccess ? Math.max(0, total - people.length) : 0;
  const [toast, setToast] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closedBy = useRef(false);

  // Back closes the sheet: one history entry while open, popped by Close / scrim too.
  useEffect(() => {
    window.history.pushState({ ...(window.history.state ?? {}), goingSheet: true }, '');
    const onPop = () => {
      closedBy.current = true;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => {
    if (closedBy.current) return;
    closedBy.current = true;
    if (window.history.state?.goingSheet) window.history.back();
    onClose();
  };
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(false), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const signIn = () => {
    // The existing sign-in (AuthPromptModal's route); no going intent: looking is not going.
    stashPendingReturnTo(returnTo);
    closedBy.current = true;
    navigate(buildSignInHref(returnTo, 'signup'), { replace: Boolean(window.history.state?.goingSheet) });
  };

  return (
    <>
      <div className="fixed inset-0 z-[70]" style={{ background: 'rgba(0,0,0,.533)' }} onClick={close} data-testid="sheet-scrim" />
      <div
        role="dialog"
        aria-modal
        aria-label={past ? FACES_COPY.sheetTitlePast : FACES_COPY.sheetTitle}
        className="fixed inset-x-0 bottom-0 z-[71] mx-auto max-h-[100dvh] max-w-[430px] overflow-y-auto rounded-t-[22px] border-t px-[16px] pb-[22px] pt-[16px] text-[16px] [line-height:normal]"
        style={{ background: '#0f1a31', borderColor: '#22304f', color: '#f4efe3' }}
        data-testid="going-sheet"
      >
        <div className="mx-auto mb-[10px] h-[5px] w-[44px] rounded-[3px]" style={{ background: '#3a4a6b' }} aria-hidden />
        <h2 className="m-0 text-center text-[18px] font-bold">{past ? FACES_COPY.sheetTitlePast : FACES_COPY.sheetTitle}</h2>
        <p className="mb-[14px] mt-[4px] text-center text-[13px]" style={{ color: MUTED }} data-testid="sheet-sub">{sheetSubText(total, past, nightDate)}</p>
        {signedIn ? (
          <>
            <div className="grid grid-cols-4 gap-x-[8px] gap-y-[12px]" data-testid="sheet-grid">
              {people.map((p, i) => <Person key={`${p.dancer_profile_id ?? 'i'}-${i}`} p={p} i={i} eventId={publicEventId} onNoPage={() => setToast(true)} />)}
            </div>
            {more > 0 && <p className="mb-0 mt-[12px] text-center text-[14px]" style={{ color: MUTED }} data-testid="sheet-more">{moreText(more)}</p>}
            {read.isError && (
              <p className="mb-0 mt-[12px] text-center text-[14px]" style={{ color: '#ffb454' }} data-testid="sheet-error">
                {FACES_COPY.loadFailed}{' '}
                <button type="button" className="min-h-[44px] underline" onClick={() => void read.refetch()}>{GOING_COPY.retry}</button>
              </p>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-x-[8px] gap-y-[12px]" style={{ filter: 'blur(6px)' }} aria-hidden data-testid="sheet-grid-blurred">
              {Array.from({ length: Math.min(total, GATE_CIRCLES) }, (_, i) => (
                <span key={i} className="flex flex-col items-center gap-[6px]">
                  <FaceCircle p={{ kind: 'initial', dancer_profile_id: null, first_name: null, photo_url: null }} i={i} size={58} />
                  <span className="block h-[19px]" />
                </span>
              ))}
            </div>
            <div className="mt-[16px] rounded-[16px] border p-[14px] text-center" style={{ background: '#14213b', borderColor: '#22304f' }} data-testid="sheet-gate">
              <b className="mb-[4px] block text-[17px] font-bold">{FACES_COPY.gateTitle}</b>
              <p className="mb-[12px] mt-0 text-[14px]" style={{ color: MUTED }}>{FACES_COPY.gateBody}</p>
              {onEmailSignIn ? (
                <button type="button" className="min-h-[48px] w-full rounded-full text-[15px] font-extrabold" style={{ background: '#f5a60a', color: '#1a1200' }} onClick={() => { close(); onEmailSignIn(); }} data-testid="gate-email">Continue with email</button>
              ) : (
                <>
                  <button type="button" className={BTN} style={PRIMARY} onClick={signIn} data-testid="gate-google">{FACES_COPY.google}</button>
                  <button type="button" className={`${BTN} border`} style={{ background: '#0c1528', borderColor: '#22304f', color: '#f4efe3' }} onClick={signIn} data-testid="gate-whatsapp">{FACES_COPY.whatsapp}</button>
                </>
              )}
            </div>
          </>
        )}
        <button ref={closeRef} type="button" onClick={close} className="mx-auto mt-[14px] flex h-[44px] items-center px-[6px] text-[14px]" style={{ color: MUTED }} data-testid="sheet-close">
          {FACES_COPY.close}
        </button>
        {toast && (
          <div role="status" className="sticky bottom-0 mt-[8px] rounded-[14px] p-[12px] text-center text-[14px]" style={{ background: '#22304f' }} data-testid="sheet-toast">
            {FACES_COPY.noPage}
          </div>
        )}
      </div>
    </>
  );
};

export default GoingSheet;
