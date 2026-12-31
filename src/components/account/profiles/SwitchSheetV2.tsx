import { forwardRef, useContext, useEffect, useRef, useState, type ComponentType, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { QueryClientContext, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProfileSide, SwitcherWhere } from '@/lib/accountRouting';
import { AREA_PATHS } from '@/lib/areaPaths';
import { flags } from '@/lib/featureFlags';
import { loadEmberFont } from '@/modules/organiser/ui';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { requestSwitch } from '@/modules/areas/shared/leaveGuard';
import { sheetRows } from '@/modules/areas/home/areaRows';
import { fetchMyRoles, myRolesQueryKey } from '@/modules/areas/home/rolesApi';
import { useAddArea } from '@/modules/areas/home/useAddArea';
import { useDancerForAreas } from '@/modules/areas/home/useDancerForAreas';
import { useDjName } from '@/modules/areas/home/useDjName';
import { SwitchButton, SwitchSheet, type SwitchSheetProps } from '@/modules/areas/shared/screens/SwitchSheet';
import '@/modules/areas/shared/look/teacherArea.css';
import { SideAvatar } from './SideAvatar';
import { PersonAvatar } from './PersonAvatar';
import { SwitchPill } from './SwitchPill';
import { SwitchHint } from './SwitchHint';
import { useProfileSides } from './useProfileSides';
import { useAnswersLeft } from './answersLeft';
import { sheetCards, SWITCH_TITLE } from './switchR4Model';

/** The organiser app draws the open sheet in its own page: `View` inside the element `at`. The page holds `open`, so its bell can close it. */
export interface SwitchPanel { at: HTMLElement | null; View: ComponentType<SwitchSheetProps>; open: boolean; setOpen: (open: boolean) => void; /** Something of this page's own needs adding: the dot shows too. */ dot: boolean }

type PillProps = { open: boolean; onOpen: () => void; side?: ProfileSide; hasDancer: boolean; withClient: boolean };
/** Organiser pill gold dot: another role has required answers left. No query client = no dot. */
const PillWithDot = forwardRef<HTMLButtonElement, PillProps>(function PillWithDot({ withClient, hasDancer, ...rest }, ref) {
  if (!withClient) return <SwitchPill ref={ref} {...rest} />;
  return <PillWithDotInner ref={ref} hasDancer={hasDancer} {...rest} />;
});
const PillWithDotInner = forwardRef<HTMLButtonElement, Omit<PillProps, 'withClient'>>(function PillWithDotInner({ hasDancer, ...rest }, ref) {
  const left = useAnswersLeft(true, hasDancer);
  const dot = (['dancer', 'teacher', 'dj'] as const).some((a) => (left[a] ?? 0) > 0);
  return <SwitchPill ref={ref} dot={dot} {...rest} />;
});

/** The organiser app's chip: the word Switch, orange with a dot when the panel has something to finish. A tap opens and closes it. */
const SwitchChip = forwardRef<HTMLButtonElement, { open: boolean; onOpen: () => void; hasDancer: boolean; own: boolean }>(function SwitchChip({ open, onOpen, hasDancer, own }, ref) {
  const left = useAnswersLeft(true, hasDancer);
  const dot = own || (['dancer', 'teacher', 'dj'] as const).some((a) => (left[a] ?? 0) > 0);
  return (
    <button ref={ref} type="button" aria-label={dot ? `${SWITCH_TITLE}, something to finish` : SWITCH_TITLE} aria-expanded={open}
      data-testid="profile-switcher-button" onClick={onOpen} className={dot ? 'oa-chip oa-hot' : 'oa-chip'}>Switch{dot && <> &bull;</>}</button>
  );
});

const ROLE_WORD_FOR = { teacher: 'teacher', dj: 'dj' } as const;

/** The open sheet: the person's own reads, handed to the drawn screen. Read only while it is open. */
function Sheet({ where, onClose, onAdd, View = SwitchSheet }: { where: SwitcherWhere; onClose: () => void; onAdd: (role: 'teacher' | 'dj') => void; View?: ComponentType<SwitchSheetProps> }) {
  const uid = useAuth().user?.id;
  const { state } = useProfileSides();
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  const progress = useProfileProgress(null);
  const dancer = useDancerForAreas();
  const djName = useDjName(roles.data);
  const navigate = useNavigate();
  const qc = useQueryClient();
  useEffect(() => { loadEmberFont(); }, []);

  // Try again always shows the wait, so a tap is never silent: with no signal the read only pauses and fails again.
  const [retrying, setRetrying] = useState(false);
  const retry = () => {
    setRetrying(true);
    void Promise.allSettled([
      qc.refetchQueries({ type: 'active', predicate: (q) => q.state.status === 'error' || q.state.fetchStatus === 'paused' }),
      new Promise((done) => setTimeout(done, 600)),
    ]).then(() => setRetrying(false));
  };

  // Rows already read stay up through a failed refetch. No signal and nothing cached is a failure, not a long wait.
  const failed = state.status === 'failed' || (roles.data === undefined && (roles.isError || roles.fetchStatus === 'paused'));
  const waiting = state.status !== 'ready' || roles.data === undefined || progress.fetchStatus === 'fetching' && progress.isPending;
  const rows = !failed && !waiting && state.status === 'ready'
    ? sheetRows({ sides: state.sides, roles: roles.data, progress: progress.data, dancer: dancer.data, dancerPending: dancer.isPending, djName }, where)
    : [];

  // A row is a real link: the dancer shell's leave guard has already had its say (defaultPrevented). A form with
  // unsaved typing asks Discard first.
  const onGo = (to: string, e: MouseEvent) => {
    if (e.defaultPrevented) return onClose();
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onClose();
    const go = () => navigate(to, to === AREA_PATHS.areas ? { state: { from: where.area } } : undefined);
    requestSwitch(go);
  };

  return (
    <View
      state={retrying ? 'loading' : failed ? 'error' : waiting ? 'loading' : 'ready'}
      current={where.area}
      rows={rows}
      allTo={AREA_PATHS.areas}
      onGo={onGo}
      onAdd={onAdd}
      onClose={onClose}
      onRetry={retry}
    />
  );
}

type TriggerProps = { where: SwitcherWhere; open: boolean; onOpen: () => void };

/** The drawn Switch button: the person's face, the area, "Switch", and a gold dot when another area has answers left. */
const DrawnTrigger = forwardRef<HTMLButtonElement, TriggerProps & { withClient: boolean }>(function DrawnTrigger({ withClient, ...props }, ref) {
  return withClient ? <DottedButton ref={ref} {...props} /> : <Button ref={ref} dot={false} {...props} />;
});
const DottedButton = forwardRef<HTMLButtonElement, TriggerProps>(function DottedButton(props, ref) {
  const { state } = useProfileSides();
  const left = useAnswersLeft(true, state.status === 'ready' && state.sides.some((s) => s.kind === 'dancer'));
  const dot = (['dancer', 'teacher', 'dj'] as const).some((a) => a !== props.where.area && (left[a] ?? 0) > 0);
  return <Button ref={ref} dot={dot} {...props} />;
});
const Button = forwardRef<HTMLButtonElement, TriggerProps & { dot: boolean }>(function Button({ where, ...rest }, ref) {
  const { state } = useProfileSides();
  const side = state.status === 'ready' ? state.sides.find((s) => s.kind === 'dancer') : undefined;
  return <SwitchButton ref={ref} current={where.area} name={side?.kind === 'dancer' ? (side.firstName ?? '') : ''} photo={side?.avatarUrl} {...rest} />;
});

/** "Switch": the drawn button and sheet (flag switchSheetV2). The organiser area keeps its own pill. */
export function SwitchSheetV2({ where, pill: pillProp = false, panel }: { where: SwitcherWhere; pill?: boolean; panel?: SwitchPanel }) {
  const { state } = useProfileSides();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = panel ? panel.open : ownOpen;
  const setOpen = panel ? panel.setOpen : setOwnOpen;
  const trigger = useRef<HTMLButtonElement>(null);
  const client = useContext(QueryClientContext);
  const drawn = where.area === 'dancer' || (pillProp && flags.switchPillAreas && (where.area === 'teacher' || where.area === 'dj'));
  const organiserPill = pillProp && flags.switchPillV2 && where.area === 'organiser';
  const close = () => setOpen(false);
  const current = state.status === 'ready' ? sheetCards(state.sides, undefined, where).find((c) => c.current) : undefined;
  const organiser = state.status === 'ready' && state.sides.some((x) => x.kind === 'organiser');
  const onBar = (trigger: ReactNode) => (client ? <SwitchHint organiser={organiser}>{trigger}</SwitchHint> : trigger);
  // Focused first: a tap does not focus a button everywhere, and the sheet gives focus back to what had it.
  const onOpen = () => { trigger.current?.focus(); setOpen(panel ? !open : true); };
  const button = { ref: trigger, open, onOpen };
  return (
    <>
      {panel && client ? (
        <SwitchChip {...button} own={panel.dot} hasDancer={state.status === 'ready' && state.sides.some((s) => s.kind === 'dancer')} />
      ) : drawn ? (
        // On the dancer's cream bar the button brings its own wrapper (red outline); on the pale bar the frame has one.
        where.area === 'dancer' ? onBar(<span className="th th-onbar" data-role="dancer"><DrawnTrigger {...button} where={where} withClient={!!client} /></span>) : <DrawnTrigger {...button} where={where} withClient={!!client} />
      ) : organiserPill ? (
        <PillWithDot {...button} side={current?.side} hasDancer={state.status === 'ready' && state.sides.some((s) => s.kind === 'dancer')} withClient={!!client} />
      ) : (
        <button
          ref={trigger}
          type="button"
          aria-label={SWITCH_TITLE}
          aria-haspopup="dialog"
          aria-expanded={open}
          data-testid="profile-switcher-button"
          onClick={() => setOpen(true)}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full"
        >
          {current?.side ? <SideAvatar side={current.side} size={32} /> : <PersonAvatar photoUrl={null} name={null} size={32} />}
        </button>
      )}
      {client && <Host where={where} open={open} onClose={close} panel={panel} />}
    </>
  );
}

/** Holds the sheet and the "Do you...?" step that Add opens after it closes. */
function Host({ where, open, onClose, panel }: { where: SwitcherWhere; open: boolean; onClose: () => void; panel?: SwitchPanel }) {
  const { ask, sheet } = useAddArea();
  const drawn = <Sheet where={where} onClose={onClose} onAdd={(role) => { onClose(); ask(ROLE_WORD_FOR[role]); }} View={panel?.View} />;
  return (
    <>
      {open && (panel ? panel.at && createPortal(drawn, panel.at) : drawn)}
      {sheet}
    </>
  );
}

export default SwitchSheetV2;
