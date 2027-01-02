import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchIncomingAccessRequests, incomingAccessRequestsQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { TEAM_FULL_REASON, teamIsFull } from '@/modules/organiser/shared/teamModel';
import { canDecline } from '@/modules/organiser/shared/teamRules';
import { invalidateTeam } from '@/modules/organiser/shared/teamCache';
import { useTeamContext } from '@/modules/organiser/team/useTeamContext';
import { JoinRequestCard } from '@/modules/organiser/flows/fix/JoinRequest';
import { buildR4Team, type R4Waiting } from '@/modules/organiser/p3/r4/r4TeamModel';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import {
  closeInviteLink, fetchTeamR2Changes, fetchTeamR2People, setTeamR2Switches, teamR2ChangesKey, teamR2PeopleKey, undoTeamChange,
  type R4TeamR2Change, type R4TeamR2Person,
} from '@/modules/organiser/p3/r4/r4TeamR2Api';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
// week.css is not imported here (R4Team.tsx imports this file statically; week.css is already in the mockup's one css file, after onelook.css). AT BUILD: this screen needs it loaded, after onelook.css.

/** The words this layout adds; every other word stays as live. */
const WORDS = {
  back: 'You',
  add: 'Add someone',
  changes: 'Recent changes',
  handover: 'Hand over',
  doorInvite: 'Door invite',
  waiting: 'Waiting',
} as const;
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

const R4_TEAM_R2_COPY = {
  loadError: 'Could not load your team. Pull to refresh.',
  retry: 'Retry',
  lockOut: "You can't switch off your own sign-in.",
  ownerOnly: 'Only the page owner can change this.',
  optedOut: 'This person chose not to show on the public page. Only they can change that.',
  notAccepted: 'They have not accepted a door link yet. Send them one, then list them once they accept.',
  generic: 'Could not save. Try again.',
  noChanges: 'No changes yet.',
  invite: 'Invite link sent - waiting',
  close: 'Close link',
  closing: 'Closing...',
  closed: 'Link closed. It no longer works.',
  closeUsed: 'Someone has already used this link.',
  closeFailed: 'Could not close the link. Try again.',
  undo: 'Undo',
  undoing: 'Undoing...',
  undone: 'Undone.',
  undoMoved: "This changed again since, so it can't be undone.",
  undoAlready: 'Already undone.',
  undoOwner: "The owner's access can't be undone here.",
  undoGeneric: 'Could not undo. Try again.',
} as const;

/** One plain line under the row for a refused undo (message = refusal code). */
export function undoErrorLine(err: unknown): string {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? '').toLowerCase();
  if (msg.includes('state_moved_on')) return R4_TEAM_R2_COPY.undoMoved;
  if (msg.includes('already_undone')) return R4_TEAM_R2_COPY.undoAlready;
  if (msg.includes('touches_owner')) return R4_TEAM_R2_COPY.undoOwner;
  if (msg.includes('not_authorised') || msg.includes('not_authorized')) return R4_TEAM_R2_COPY.ownerOnly;
  return R4_TEAM_R2_COPY.undoGeneric;
}

const ROLE_WORD: Record<R4TeamR2Person['role'], string> = { owner: 'Owner', manager: 'Manager', contributor: 'Contributor', door: 'Door' };
const roleWord = (r: string | null) => (r && r in ROLE_WORD ? ROLE_WORD[r as R4TeamR2Person['role']] : r ? r.charAt(0).toUpperCase() + r.slice(1) : 'a role');

/** One plain line under the row for a failed switch save. */
export function switchErrorLine(err: unknown): string {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? '').toLowerCase();
  if (msg.includes('cannot_lock_out_owner')) return R4_TEAM_R2_COPY.lockOut;
  if (msg.includes('person_opted_out')) return R4_TEAM_R2_COPY.optedOut;
  if (msg.includes('seat_not_accepted')) return R4_TEAM_R2_COPY.notAccepted;
  if (/not_a_member|not_owner|not_authori|not_allowed|use_transfer|forbidden|permission|owner_only/.test(msg)) return R4_TEAM_R2_COPY.ownerOnly;
  return R4_TEAM_R2_COPY.generic;
}

const LONDON = 'Europe/London';
/** "Thursday 14:00" in London time. */
export function doorUntilWords(iso: string | null): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return 'Door';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: LONDON, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `Door until ${get('weekday')} ${get('hour')}:${get('minute')}`;
}

function expiresWords(iso: string | null): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `expires ${new Intl.DateTimeFormat('en-GB', { timeZone: LONDON, day: 'numeric', month: 'long' }).format(d)}`;
}

const londonDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: LONDON }).format(d);
function agoWords(iso: string, now: Date): string {
  const d = new Date(iso);
  const mins = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24 && londonDay(d) === londonDay(now)) return `${Math.floor(mins / 60)}h ago`;
  const yesterday = new Date(now.getTime() - 86400000);
  if (londonDay(d) === londonDay(yesterday)) return 'yesterday';
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h ago`;
  return new Intl.DateTimeFormat('en-GB', { timeZone: LONDON, day: 'numeric', month: 'long' }).format(d);
}

/** One plain sentence per recent change. */
export function changeSentence(c: R4TeamR2Change, now: Date): string {
  const a = c.actor;
  const p = c.person;
  let s: string;
  switch (c.action) {
    case 'added': s = `${a} added ${p} as ${roleWord(c.toRole)}`; break;
    case 'removed': s = `${a} removed ${p} from the team`; break;
    case 'role_changed': s = `${a} changed ${p} from ${roleWord(c.fromRole)} to ${roleWord(c.toRole)}`; break;
    case 'shown': s = `${a} showed ${p} on the public page`; break;
    case 'hidden': s = `${a} hid ${p} from the public page`; break;
    case 'invite_link': s = `${a} sent an invite link`; break;
    case 'door_added': s = `${a} added ${p} to the door`; break;
    case 'door_removed': s = `${a} removed ${p} from the door`; break;
    case 'owner_handed_over': s = `${a} handed the page over to ${p}`; break;
    case 'undone': s = `${a} undid a change for ${p}`; break;
    default: s = `${a} changed ${p}`;
  }
  return `${s} - ${agoWords(c.at, now)}`;
}

export interface R4TeamR2Row {
  person: R4TeamR2Person;
  /** live door row, expired door row, or a normal row */
  kind: 'normal' | 'door' | 'door-expired';
  roleLine: string;
  signInLocked: boolean;
}

/** Rows in the order the RPC returned them. Sign-in is read-only for the owner row and for a manager viewer. */
export function buildRows(people: R4TeamR2Person[], viewerRole: string): R4TeamR2Row[] {
  return people.map((person) => ({
    person,
    kind: person.role === 'door' ? (person.doorExpired ? 'door-expired' : 'door') : 'normal',
    roleLine: person.role === 'door' && !person.doorExpired ? doorUntilWords(person.doorUntil) : ROLE_WORD[person.role],
    signInLocked: person.role === 'owner' || viewerRole !== 'owner',
  }));
}

/**
 * The ONE "people on your team" rule for the Team screen's big number: every row except an expired door
 * helper (the RPC keeps those listed for 30 days so the owner can see who helped, but they are no longer
 * on the team). P300: counting them made Team say 7 while the You hub said 4.
 */
export function teamHeadCount(rows: readonly R4TeamR2Row[]): number {
  return rows.filter((r) => r.kind !== 'door-expired').length;
}

function Switch({ label, on, disabled, onToggle, testId }: { label: string; on: boolean; disabled: boolean; onToggle: () => void; testId: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onToggle} data-testid={testId} className="nb-chip wk-tm-sw">
      <span>{label}</span> <b>{on ? 'On' : 'Off'}</b>
    </button>
  );
}

/** People who asked to join: one block each, tap to answer (the live "Waiting to join" list). */
function Waiting({ rows, onOpen }: { rows: R4Waiting[]; onOpen: (w: R4Waiting) => void }) {
  if (rows.length === 0) return null;
  return (
    <section className="wk-sec" aria-labelledby="r4-team-waiting" data-testid="r4-team-waiting">
      <h2 id="r4-team-waiting" className="wk-head">Waiting to join ({rows.length})</h2>
      <div className="wk-blocks">
        {rows.map((w) => (
          <button key={w.key} type="button" className="nnt-block wk-block" onClick={() => onOpen(w)} data-testid="r4-team-waiting-row">
            <b>{w.name}</b>
            <small>{w.word} · {WORDS.waiting}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function R4TeamR2() {
  const ctx = useTeamContext();
  const qc = useQueryClient();
  const org = ctx.organiser?.id;
  const people = useQuery({ queryKey: teamR2PeopleKey(org), queryFn: () => fetchTeamR2People(org!), enabled: !!org });
  const changes = useQuery({ queryKey: teamR2ChangesKey(org), queryFn: () => fetchTeamR2Changes(org!), enabled: !!org });
  const [over, setOver] = useState<Record<string, { canSignIn: boolean; onPublic: boolean }>>({});
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<R4TeamR2Person | null>(null);
  const [openChanges, setOpenChanges] = useState(false);
  const editor = ctx.viewerRole === 'owner' || ctx.viewerRole === 'manager';
  const requests = useQuery({
    queryKey: incomingAccessRequestsQueryKey(org),
    queryFn: () => fetchIncomingAccessRequests(org!),
    enabled: !!org && editor,
  });
  const [open, setOpen] = useState<R4Waiting | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const answer = params.get('answer');
  const waiting = buildR4Team({ load: 'ready', viewerRole: ctx.viewerRole, members: ctx.members, listed: ctx.listed, requests: requests.data }).waiting;
  const shown = open ?? (answer ? waiting.find((w) => w.key === answer) ?? null : null);
  const full = teamIsFull(ctx.members.length, false);
  const closeShown = () => {
    setOpen(null);
    if (!answer) return;
    const next = new URLSearchParams(params);
    next.delete('answer');
    setParams(next, { replace: true });
  };

  const latestTap = useRef<Record<string, number>>({});
  const save = useMutation({
    mutationFn: (v: { userId: string; canSignIn: boolean; onPublic: boolean; tap: number }) => setTeamR2Switches(org!, v.userId, v.canSignIn, v.onPublic),
    // Callbacks live on the hook, not on mutate(): per-call ones only fire for the newest call (P680).
    onError: (err, v) => {
      // A newer tap on the same person sends the full state, so only the newest one rolls back.
      if (latestTap.current[v.userId] !== v.tap) return;
      setOver((o) => { const { [v.userId]: _drop, ...rest } = o; return rest; });
      setGone((g) => { const n = new Set(g); n.delete(v.userId); return n; });
      setErrs((e) => ({ ...e, [v.userId]: switchErrorLine(err) }));
    },
    onSettled: (_data, _err, v) => {
      void invalidateTeam(qc, org).then(() => {
        if (latestTap.current[v.userId] !== v.tap) return;
        setOver((o) => { const { [v.userId]: _drop, ...rest } = o; return rest; });
        // The list is fresh from the server now, so an Undo or a re-add can show the person again.
        setGone((g) => { const n = new Set(g); n.delete(v.userId); return n; });
      });
    },
  });
  const [undoing, setUndoing] = useState<Set<string>>(new Set());
  const [undoErrs, setUndoErrs] = useState<Record<string, string>>({});
  const refreshTeam = () => invalidateTeam(qc, org);
  const [closing, setClosing] = useState<Set<string>>(new Set());
  const [closeErrs, setCloseErrs] = useState<Record<string, string>>({});
  // The result of a close is said at the top, which can be off screen from the link tapped.
  const saidRef = useRef<HTMLParagraphElement>(null);
  const [saidScroll, setSaidScroll] = useState(0);
  useEffect(() => { if (saidScroll) saidRef.current?.scrollIntoView?.({ block: 'center' }); }, [saidScroll]);
  const sayClose = (line: string) => { setSaid(line); setSaidScroll((n) => n + 1); };
  const closeLink = (id: string) => {
    setSaid(null);
    setCloseErrs((e) => { const { [id]: _drop, ...rest } = e; return rest; });
    setClosing((s) => new Set(s).add(id));
    closeInviteLink(org!, id).then(
      () => { sayClose(R4_TEAM_R2_COPY.closed); },
      (err) => {
        // A used link leaves the list on refresh, so its line is said at the top.
        if (String((err as Error).message).includes('invite_used')) sayClose(R4_TEAM_R2_COPY.closeUsed);
        else setCloseErrs((e) => ({ ...e, [id]: R4_TEAM_R2_COPY.closeFailed }));
      },
    ).finally(() => {
      // The button frees at once: a slow list reload must not hold it.
      setClosing((s) => { const n = new Set(s); n.delete(id); return n; });
      void refreshTeam();
    });
  };
  const undo = (id: string) => {
    setUndoErrs((e) => { const { [id]: _drop, ...rest } = e; return rest; });
    setUndoing((s) => new Set(s).add(id));
    undoTeamChange(org!, id).then(
      () => { setSaid(R4_TEAM_R2_COPY.undone); },
      (err) => { setUndoErrs((e) => ({ ...e, [id]: undoErrorLine(err) })); },
    ).then(() => refreshTeam()).finally(() => setUndoing((s) => { const n = new Set(s); n.delete(id); return n; }));
  };
  const run = (p: R4TeamR2Person, next: { canSignIn: boolean; onPublic: boolean }, removing: boolean) => {
    setErrs((e) => { const { [p.userId]: _drop, ...rest } = e; return rest; });
    setOver((o) => ({ ...o, [p.userId]: next }));
    if (removing) setGone((g) => new Set(g).add(p.userId));
    const tap = (latestTap.current[p.userId] ?? 0) + 1;
    latestTap.current[p.userId] = tap;
    save.mutate({ userId: p.userId, ...next, tap });
  };
  const flip = (p: R4TeamR2Person, which: 'canSignIn' | 'onPublic') => {
    const cur = over[p.userId] ?? { canSignIn: p.canSignIn, onPublic: p.onPublic };
    const next = { ...cur, [which]: !cur[which] };
    if (!next.canSignIn && !next.onPublic) { setConfirm(p); return; }
    run(p, next, false);
  };

  if (ctx.loading || (!!org && people.isPending)) {
    return <div className="r4-stack" data-testid="r4-team-r2-loading" aria-busy="true"><div className="r4-skel" /><div className="r4-skel" /></div>;
  }
  if (ctx.failed || people.isError || !org) {
    return (
      <div className="r4-card r4-tile" role="alert" data-testid="r4-team-r2-error">
        <p className="r4-sub">{R4_TEAM_R2_COPY.loadError}</p>
        <button type="button" className="r4-btn r4-btn-42 r4-btn-quiet" onClick={() => { ctx.retry(); void people.refetch(); }} data-testid="r4-team-r2-retry">{R4_TEAM_R2_COPY.retry}</button>
      </div>
    );
  }

  const now = new Date();
  const rows = buildRows(people.data!.people, ctx.viewerRole).filter((r) => !gone.has(r.person.userId));
  const invites = people.data!.invites;
  const count = teamHeadCount(rows);
  // Weekly layout (owner 2026-12-23): centred title with the head count as the small line, one block per person
  // (the two switches are round chips, dark = on), the dashed "Add someone" box, round chips, and the bottom bar.
  return (
    <div className="ev2 ev2-look ev2-page evs-page wk wk-team" data-testid="r4-team-r2">
      <div className="evs-top">
        <Link className="evs-back" to={P3_PATHS.you} data-testid="p3-edit-back">{'\u2039'} {WORDS.back}</Link>
        <span />
      </div>
      <div className="evs-date">
        <div className="evs-mid">
          <h1 className="evs-l1">Team</h1>
          <div className="evs-l2" data-testid="team-look-count">{count} {count === 1 ? 'person' : 'people'} on your team</div>
        </div>
      </div>
      <div className="nb-root">
      {said && <p ref={saidRef} className="nb-why wk-say" role="status" data-testid="r4-team-said">{said}</p>}
      {editor && requests.isError && (
        <p className="nb-why wk-say wk-problem" role="alert" data-testid="r4-team-requests-error">We could not load join requests. <button type="button" className="wk-door-word" onClick={() => void requests.refetch()}>Try again</button></p>
      )}
      <Waiting rows={waiting} onOpen={setOpen} />
      <div className="wk-blocks" data-testid="r4-team-r2-list">
        {rows.map((r) => {
          const p = r.person;
          const cur = over[p.userId] ?? { canSignIn: p.canSignIn, onPublic: p.onPublic };
          const expired = r.kind === 'door-expired';
          return (
            <div key={p.userId} className="nnt-block wk-block wk-tm" data-testid="r4-team-r2-row" data-role={p.role} data-expired={expired ? '' : undefined}>
              <Link to={P3_PATHS.youTeamPerson(p.userId)} className="wk-tm-name" data-testid="r4-team-r2-name">
                <span className="wk-tm-who">
                  <span className="nb-pill">
                    {p.avatarUrl
                      ? <img src={p.avatarUrl} alt="" loading="lazy" width={30} height={30} className="wk-tm-photo" />
                      : <i aria-hidden="true" className="wk-av">{initials(p.name)}</i>}
                    <span className="wk-tm-n">{p.name}{p.isYou ? ' (you)' : ''}</span>
                  </span>
                  <small data-testid="r4-team-r2-role">{r.roleLine}</small>
                </span>
                <span className="nb-fact-go" aria-hidden="true">&rsaquo;</span>
              </Link>
              {expired ? (
                <Link to={P3_PATHS.youTeamDoorInvite} className="nb-chip wk-go" data-testid="r4-team-r2-readd">Re-add</Link>
              ) : (
                <div className="nb-chips">
                  <Switch label="Can sign in" on={p.role === 'owner' ? true : cur.canSignIn} disabled={r.signInLocked} onToggle={() => flip(p, 'canSignIn')} testId="r4-team-r2-signin" />
                  <Switch label="On public page" on={cur.onPublic} disabled={false} onToggle={() => flip(p, 'onPublic')} testId="r4-team-r2-public" />
                </div>
              )}
              {errs[p.userId] && <p className="nb-why wk-problem" role="alert" data-testid="r4-team-r2-rowerr">{errs[p.userId]}</p>}
            </div>
          );
        })}
      </div>
      {invites.map((i, n) => (
        <p key={i.id ?? n} className="nb-why wk-say wk-mute" data-testid="r4-team-r2-invite">
          <span>{R4_TEAM_R2_COPY.invite}</span>
          {i.expiresAt && <span> · {expiresWords(i.expiresAt)}</span>}
          {ctx.viewerRole === 'owner' && i.id && i.role !== 'owner' && (
            <> <button type="button" className="wk-door-word" data-testid="r4-team-r2-close" disabled={closing.has(i.id)} onClick={() => closeLink(i.id!)}>
              {closing.has(i.id) ? R4_TEAM_R2_COPY.closing : R4_TEAM_R2_COPY.close}
            </button></>
          )}
          {i.id && closeErrs[i.id] && <span className="wk-problem" role="alert" data-testid="r4-team-r2-closeerr"> {closeErrs[i.id]}</span>}
        </p>
      ))}
      <Link to={P3_PATHS.youTeamAdd} className="nb-add wk-go" data-testid="r4-team-r2-add-box">+ {WORDS.add}</Link>
      <nav className="nb-chips" aria-label="Team" data-testid="r4-team-r2-chips">
        {changes.data && (
          <button type="button" className="nb-chip" aria-expanded={openChanges} onClick={() => setOpenChanges((v) => !v)} data-testid="r4-team-r2-changes-toggle">{WORDS.changes}</button>
        )}
        {ctx.viewerRole === 'owner' && <Link to={P3_PATHS.youHandover} className="nb-chip wk-go" data-testid="r4-team-r2-handover">{WORDS.handover}</Link>}
        <Link to={P3_PATHS.youTeamDoorInvite} className="nb-chip wk-go" data-testid="r4-team-r2-doorinvite">{WORDS.doorInvite}</Link>
      </nav>
      {changes.data && openChanges && (
        <section className="wk-sec" data-testid="r4-team-r2-changes">
          {changes.data.length === 0
            ? <p className="nb-why wk-say" data-testid="r4-team-r2-nochanges">{R4_TEAM_R2_COPY.noChanges}</p>
            : <ul className="wk-tm-changes">{changes.data.slice(0, 20).map((c, n) => {
              const sentence = changeSentence(c, now);
              const canUndo = ctx.viewerRole === 'owner' && c.canUndo && !!c.id;
              if (!canUndo) return <li key={n} data-testid="r4-team-r2-change">{sentence}</li>;
              const id = c.id!;
              const busy = undoing.has(id);
              return (
                <li key={n} data-testid="r4-team-r2-change">
                  <div className="wk-tm-line">
                    <span>{sentence}</span>
                    <button type="button" className="wk-door-word" data-testid="r4-team-r2-undo" aria-label={`Undo: ${sentence}`} disabled={busy} onClick={() => undo(id)}>
                      {busy ? R4_TEAM_R2_COPY.undoing : R4_TEAM_R2_COPY.undo}
                    </button>
                  </div>
                  {undoErrs[id] && <p className="nb-why wk-problem" role="alert" data-testid="r4-team-r2-undoerr">{undoErrs[id]}</p>}
                </li>
              );
            })}</ul>}
        </section>
      )}
      </div>
      <div className="evs-foot">
        <div className="evs-btns wk-one">
          <Link to={P3_PATHS.youTeamAdd} className="evs-btn evs-share" data-testid="r4-team-r2-add">{WORDS.add}</Link>
        </div>
      </div>
      {shown && (
        <Sheet title={shown.name} onClose={closeShown}>
          <div className="r4-sheet" data-testid="r4-team-request">
            <JoinRequestCard organiserId={org} request={shown.request} blockedReason={full ? TEAM_FULL_REASON : null}
              declineGate={canDecline(ctx.viewerRole, ctx.members, full)}
              onAnswered={(msg) => {
                closeShown(); setSaid(msg);
                void qc.invalidateQueries({ queryKey: teamR2PeopleKey(org) });
                void qc.invalidateQueries({ queryKey: teamR2ChangesKey(org) });
              }} />
          </div>
        </Sheet>
      )}
      {confirm && (
        <Sheet title={`Remove ${confirm.name} from the team?`} onClose={() => setConfirm(null)}>
          <div className="r4-sheet r4-stack">
            <button type="button" className="r4-btn r4-btn-42" data-testid="r4-team-r2-remove"
              onClick={() => { const p = confirm; setConfirm(null); run(p, { canSignIn: false, onPublic: false }, true); }}>Remove</button>
            <button type="button" className="r4-btn r4-btn-42 r4-btn-quiet" data-testid="r4-team-r2-cancel" onClick={() => setConfirm(null)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
