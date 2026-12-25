import { forwardRef, useContext, useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { QueryClientContext, useQuery } from '@tanstack/react-query';
import { ChevronRight, X } from 'lucide-react';
import { ORGANISER_AREA_HOME_PATH, type ProfileSide, type SwitcherWhere } from '@/lib/accountRouting';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import { isLeaveDirty, requestLeave } from '@/modules/areas/shared/leaveGuard';
import { fetchMyRoles, myRolesQueryKey, type RoleRow } from '@/modules/areas/home/rolesApi';
import { SideAvatar, sideTitle } from './SideAvatar';
import { avatarInitial } from './avatarFallback';
import { PersonAvatar } from './PersonAvatar';
import { flags } from '@/lib/featureFlags';
import { SwitchPill } from './SwitchPill';
import { useProfileSides } from './useProfileSides';
import { useAnswersLeft, type AnswersLeft } from './answersLeft';
import { requiredLeftText } from '@/modules/organiser/shared/profileProgress';
import { missingRoles, sheetCards, SWITCH_TITLE, SWITCH_WORD, type SheetCard, type SheetRole } from './switchR4Model';

const SHOWING_LABEL = 'Showing';
const ADD_TITLE = 'Add a profile';
const ADD_MESSAGE = 'Hi, I would like to add a DJ or teacher profile to my account.';

/** Role colours and their pale tints (owner decision 2026-12-02). */
const ROLE_COLOUR: Record<SheetRole, { fg: string; tint: string; word: string }> = {
  dancer: { fg: '#2f6bdc', tint: '#eaf1fd', word: 'Dancer' },
  teacher: { fg: '#7a45c8', tint: '#f2ebfb', word: 'Teacher' },
  dj: { fg: '#cf3b78', tint: '#fbeaf1', word: 'DJ' },
  organiser: { fg: '#e2792a', tint: '#fdf0e4', word: 'Organiser' },
};

const BENEFIT: Record<'teacher' | 'dj' | 'organiser', string> = {
  teacher: 'Get booked for classes',
  dj: 'Get booked for nights',
  organiser: 'Sell tickets online',
};

/** The fact after the role word: "2 answers left" for a held non-organiser role with required answers left; else none. */
function statusFact(card: SheetCard, left: AnswersLeft): string | undefined {
  const n = card.role === 'organiser' ? undefined : left[card.role];
  return n ? requiredLeftText(n) : undefined;
}

/** Role word (bold, role colour) plus the optional fact (grey, inherited). */
function StatusLine({ card, left }: { card: SheetCard; left: AnswersLeft }) {
  const f = statusFact(card, left);
  const col = ROLE_COLOUR[card.role];
  return (
    <>
      <b style={{ color: col.fg, fontWeight: 700 }}>{col.word}</b>
      {f && (
        <span data-testid={`switch-sheet-v2-left-${card.key}`} style={{ display: 'block', marginTop: 2, fontWeight: 700, color: '#464646' }}>
          <i aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 99, background: '#c9931a', marginRight: 6 }} />
          {f} &middot; Finish your profile
        </span>
      )}
    </>
  );
}

/** Round avatar: the photo when there is one, else the first letter in white on the role colour. */
function RoleAvatar({ photoUrl, name, role, size }: { photoUrl: string | null | undefined; name: string | null; role: SheetRole; size: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = (photoUrl ?? '').trim();
  const box = { width: size, height: size, borderRadius: '50%', flex: '0 0 auto' } as const;
  if (url !== '' && failed !== url) {
    return <img src={url} alt="" width={size} height={size} loading="lazy" data-testid="switch-sheet-v2-avatar-img" style={{ ...box, objectFit: 'cover' }} onError={() => setFailed(url)} />;
  }
  const letter = avatarInitial(name) || ROLE_COLOUR[role].word.charAt(0);
  return (
    <span
      aria-hidden="true"
      data-testid="switch-sheet-v2-avatar"
      style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'center', background: ROLE_COLOUR[role].fg, color: '#ffffff', fontWeight: 700, fontSize: Math.round(size * 0.42), lineHeight: 1 }}
    >
      {letter}
    </span>
  );
}

const TAP = 'flex min-h-[64px] w-full items-center gap-[12px] rounded-[14px] px-[14px] py-[10px] text-left';

/** Roles are read only while the sheet is open and only on a screen with a query client. */
function useSheetRoles(open: boolean): RoleRow[] | undefined {
  const uid = useAuth().user?.id;
  const q = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles, enabled: open });
  return q.data;
}

function Sheet({ where, onClose, titleId }: { where: SwitcherWhere; onClose: () => void; titleId: string }) {
  const { state } = useProfileSides();
  const roles = useSheetRoles(true);
  const navigate = useNavigate();
  const sheet = useRef<HTMLDivElement>(null);
  const sides = state.status === 'ready' ? state.sides : [];
  const cards = state.status === 'ready' ? sheetCards(sides, roles, where) : [];
  const dancerSide = sides.find((x) => x.kind === 'dancer');
  const dancerName = dancerSide?.kind === 'dancer' ? dancerSide.firstName : null;
  const missing = state.status === 'ready' ? missingRoles(sides, roles) : [];
  const left = useAnswersLeft(true, dancerSide !== undefined);

  // Same leave-guard as the R4 sheet's rows: unsaved typing asks Discard first.
  const pick = (to: string) => (e: MouseEvent) => {
    if (isLeaveDirty()) {
      e.preventDefault();
      onClose();
      requestLeave(() => navigate(to));
    } else onClose();
  };

  useEffect(() => {
    const el = sheet.current;
    el?.querySelector<HTMLElement>('[data-testid="switch-sheet-v2-close"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && el) {
        const f = Array.from(el.querySelectorAll<HTMLElement>('a[href],button'));
        if (f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const chevron = <ChevronRight aria-hidden="true" className="shrink-0" style={{ width: 18, height: 18, color: '#6b6b6b' }} />;

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50" data-testid="switch-sheet-v2-backdrop" onClick={onClose}>
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="switch-sheet-v2"
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#ffffff', color: '#111111', colorScheme: 'light' }}
        className="max-h-[calc(100dvh-16px)] w-full max-w-[480px] overflow-y-auto rounded-t-[20px] pb-[calc(16px+env(safe-area-inset-bottom))] pt-[8px] shadow-xl"
      >
        <div aria-hidden="true" className="mx-auto mb-[4px] h-[5px] w-[40px] rounded-full" style={{ background: '#d9d9d9' }} />
        <div className="flex items-center justify-between pl-[16px] pr-[4px]">
          <h2 id={titleId} style={{ fontSize: 20, fontWeight: 700, color: '#17161a', margin: 0, textAlign: 'left', lineHeight: 1.2 }}>{SWITCH_TITLE}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex min-h-[44px] min-w-[44px] items-center justify-center" data-testid="switch-sheet-v2-close">
            <X aria-hidden="true" style={{ width: 20, height: 20 }} />
          </button>
        </div>
        <div className="flex flex-col gap-[10px] px-[16px] pt-[8px]">
          {state.status === 'loading' && <p className="text-[14px]" style={{ color: '#464646' }} aria-busy="true">Loading your profiles&hellip;</p>}
          {state.status === 'failed' && (
            <p className="text-[14px]" style={{ color: '#464646' }} data-testid="switch-sheet-v2-failed">
              We could not load your profiles. Close this and try again in a moment.
            </p>
          )}
          {cards.map((c) => {
            const col = ROLE_COLOUR[c.role];
            const person = dancerName?.trim() || null;
            const title = c.side ? sideTitle(c.side) : person ?? col.word;
            const avatarName = c.side ? (c.side.kind === 'organiser' ? c.side.name : c.side.firstName) : person;
            return (
              <Link
                key={c.key}
                to={c.to}
                onClick={pick(c.to)}
                aria-current={c.current ? 'true' : undefined}
                data-testid={`switch-sheet-v2-card-${c.key}`}
                className={TAP}
                style={
                  c.current
                    ? { border: `2px solid ${col.fg}`, background: col.tint }
                    : { border: '1px solid #e5e5e5', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }
                }
              >
                <RoleAvatar photoUrl={c.side?.avatarUrl} name={avatarName ?? null} role={c.role} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{title}</span>
                  <span className="block text-[13px]" style={{ color: '#464646' }}><StatusLine card={c} left={left} /></span>
                </span>
                {c.current ? (
                  <span
                    className="shrink-0 rounded-full px-[10px] py-[4px] text-[12px] font-semibold leading-none"
                    style={{ background: col.fg, color: '#fff' }}
                    data-testid="switch-sheet-v2-showing"
                  >
                    {SHOWING_LABEL}
                  </span>
                ) : chevron}
              </Link>
            );
          })}
          {missing.length > 0 && (
            <section aria-label={ADD_TITLE} data-testid="switch-sheet-v2-add" className="mt-[6px] flex flex-col gap-[10px]">
              <h3 className="text-[13px] font-semibold" style={{ color: '#464646' }}>{ADD_TITLE}</h3>
              {missing.map((r) => {
                const col = ROLE_COLOUR[r];
                const style = { border: `1.5px dashed ${col.fg}`, background: col.tint };
                const body = (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-semibold" style={{ color: col.fg }}>{col.word}</span>
                      <span className="block text-[13px]" style={{ color: '#464646' }}>{BENEFIT[r]}</span>
                    </span>
                    {chevron}
                  </>
                );
                return r === 'organiser' ? (
                  <Link key={r} to={ORGANISER_AREA_HOME_PATH} onClick={pick(ORGANISER_AREA_HOME_PATH)} className={TAP} style={style} data-testid={`switch-sheet-v2-benefit-${r}`}>{body}</Link>
                ) : (
                  <a key={r} href={dancerMessageUsUrl(ADD_MESSAGE)} target="_blank" rel="noopener noreferrer" className={TAP} style={style} data-testid={`switch-sheet-v2-benefit-${r}`}>{body}</a>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

type PillProps = { open: boolean; onOpen: () => void; side?: ProfileSide; role: 'organiser' | 'teacher' | 'dj'; hasDancer: boolean; withClient: boolean };
/** Gold dot (home-simple C): another role (not the one on screen) has required answers left. No query client = no dot. */
const PillWithDot = forwardRef<HTMLButtonElement, PillProps>(function PillWithDot({ withClient, hasDancer, role, ...rest }, ref) {
  if (!withClient) return <SwitchPill ref={ref} role={role} {...rest} />;
  return <PillWithDotInner ref={ref} role={role} hasDancer={hasDancer} {...rest} />;
});
const PillWithDotInner = forwardRef<HTMLButtonElement, Omit<PillProps, 'withClient'>>(function PillWithDotInner({ hasDancer, role, ...rest }, ref) {
  const left = useAnswersLeft(true, hasDancer);
  const dot = (['dancer', 'teacher', 'dj'] as const).some((a) => a !== role && (left[a] ?? 0) > 0);
  return <SwitchPill ref={ref} role={role} dot={dot} {...rest} />;
});

/** "Switch profile", new look (flag switchSheetV2). Same trigger as the R4 sheet; the sheet is white, light only. */
export function SwitchSheetV2({ where, pill: pillProp = false }: { where: SwitcherWhere; pill?: boolean }) {
  const { state } = useProfileSides();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const client = useContext(QueryClientContext);
  const dancer = where.area === 'dancer';
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const current = state.status === 'ready' ? sheetCards(state.sides, undefined, where).find((c) => c.current) : undefined;
  const areaRole = where.area === 'teacher' || where.area === 'dj' ? where.area : null;
  const pill = pillProp && ((flags.switchPillV2 && where.area === 'organiser') || (flags.switchPillAreas && areaRole !== null));
  // Teacher and DJ cards carry no side: the pill shows the person's dancer photo.
  const pillSide = areaRole ? (state.status === 'ready' ? state.sides.find((s) => s.kind === 'dancer') : undefined) : current?.side;
  return (
    <>
      {pill ? (
        <PillWithDot ref={trigger} open={open} onOpen={() => setOpen(true)} side={pillSide} role={areaRole ?? 'organiser'} hasDancer={state.status === 'ready' && state.sides.some((s) => s.kind === 'dancer')} withClient={!!client} />
      ) : (
      <button
        ref={trigger}
        type="button"
        aria-label={SWITCH_TITLE}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="profile-switcher-button"
        onClick={() => setOpen(true)}
        className={
          dancer
            ? 'flex h-[44px] shrink-0 items-center gap-[8px] rounded-full pl-[6px] pr-[12px] text-[14px] font-semibold'
            : 'flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full'
        }
        style={dancer ? { border: '1px solid var(--da-border)', background: 'var(--da-surface)', color: 'var(--da-text)' } : undefined}
      >
        {current?.side ? <SideAvatar side={current.side} size={32} /> : <PersonAvatar photoUrl={null} name={null} size={32} />}
        {dancer && <span data-testid="profile-switcher-label">{SWITCH_WORD}</span>}
      </button>
      )}
      {open && client && createPortal(<Sheet where={where} onClose={close} titleId={titleId} />, document.body)}
    </>
  );
}

export default SwitchSheetV2;
