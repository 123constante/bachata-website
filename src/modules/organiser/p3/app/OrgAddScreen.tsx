import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { goDone } from '../../flows/doneState';
import { ADD_ROLE_REASON, TEAM_FULL_REASON, shortName } from '../../shared/teamModel';
import { ONE_PERSON_LINK } from '../../shared/singleUseLink';
import { AddConfirm } from '../../team/AddConfirm';
import { useAddSomeone } from '../../team/useAddSomeone';
import { KitLoading } from '../../ui/StateKit';
import { P3_PATHS } from '../shell/paths';
import { Head, Li, LoadError } from './parts';

type Role = 'manager' | 'door';
const ROLES: readonly { id: Role; name: string; line: string }[] = [
  { id: 'manager', name: 'Manager', line: 'Runs events, sees no money' },
  { id: 'door', name: 'Door', line: 'Checks people in, sees no money' },
];

/**
 * Add someone: the role, then a link (Manager: a one-person link; Door: today's door link for one night) or a
 * search by name (Manager only). The role and the typed name sit in the address, so reload and Back keep them.
 */
export function OrgAddScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const picked = params.get('role');
  const query = params.get('q') ?? '';
  // Person's "Add them back" opens this with the name typed: that search only ever adds a manager.
  const role: Role | null = picked === 'manager' || picked === 'door' ? picked : query ? 'manager' : null;
  const [finding, setFinding] = useState(query !== '');
  const [hint, setHint] = useState(false);
  const a = useAddSomeone({ query, searching: role === 'manager' });
  const set = (key: 'role' | 'q', value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key === 'q' && !picked && role) next.set('role', role);
    setParams(next, { replace: true });
    setHint(false);
  };

  const head = <Head title="Add someone" back="Team" to={P3_PATHS.youTeam} />;
  // Two or more pages on the login: say which one this is about.
  const which = a.ctx.organisers.length >= 2 && a.pageName ? <p className="oa-note" data-testid="p3-team-page-name">{a.pageName}</p> : null;
  const say = (line: string) => <div className="oa" data-testid="oa-add">{head}{which}<p className="oa-note" data-testid="add-read-only">{line}</p></div>;
  if (a.ctx.loading) return <div className="oa">{head}<KitLoading layout="list" onRetry={a.ctx.retry} testId="oa-add-loading" /></div>;
  if (a.ctx.failed) return <div className="oa" data-testid="oa-add">{head}<LoadError onRetry={a.ctx.retry} /></div>;
  if (!a.organiser) return say('Choose a page on Team first.');
  if (!a.allowed || a.refused) return say(ADD_ROLE_REASON);

  /** Nothing goes out before a role is picked; Door has its own link screen (it is for one night). */
  const act = (manager: () => void) => () => {
    if (!role) { setHint(true); return; }
    if (role === 'door') { navigate(P3_PATHS.youTeamDoorInvite); return; }
    manager();
  };
  const done = (name: string) => goDone(navigate, { title: 'Added', message: `${shortName(name)} is a Manager${a.ctx.organisers.length >= 2 ? ` of ${a.pageName}` : ''}`, seriesId: null }, P3_PATHS.youTeam, P3_PATHS.youDone);
  const open = finding && role === 'manager';
  return (
    <div className="oa" data-testid="oa-add">
      {head}
      {which}
      <small className="oa-lab" id="oa-add-role">WHAT WILL THEY DO?</small>
      <div role="radiogroup" aria-labelledby="oa-add-role">
        {ROLES.map((r) => (
          <button key={r.id} type="button" role="radio" aria-checked={role === r.id} className={role === r.id ? 'oa-li oa-picked' : 'oa-li'} onClick={() => set('role', r.id)} data-testid={`role-chip-${r.id}`}>
            <b>{r.name}<small>{r.line}</small></b><span className="oa-end">{role === r.id ? 'Picked' : ''}</span>
          </button>
        ))}
      </div>
      {hint && <p className="oa-note oa-hot" role="alert" data-testid="oa-add-hint">Pick what they will do first.</p>}
      {open ? (
        <>
          <input type="search" className="oa-find" value={query} onChange={(e) => set('q', e.target.value)} placeholder="Find them by name" aria-label="Find them by name" autoComplete="off" data-testid="add-search" />
          {a.full && <p className="oa-note" data-testid="add-full">{TEAM_FULL_REASON}</p>}
          {a.error && <p className="oa-note oa-del" role="alert" data-testid="add-error">{a.error}</p>}
          {a.searchError && <p className="oa-note" role="alert" data-testid="add-search-error">{a.searchError} <button type="button" className="oa-chip" onClick={a.searchAgain}>Try again</button></p>}
          {a.results?.map((p) => <Li key={p.profileId} onClick={() => a.confirm({ profileId: p.profileId, name: p.name })} disabled={a.full || a.adding} title={p.name} sub={p.city ?? undefined} end="Add" testId="add-result" />)}
          {a.results?.length === 0 && <p className="oa-note" data-testid="add-no-results">No one found. Use the invite link below.</p>}
        </>
      ) : (
        <button type="button" className="oa-card" disabled={role === 'door'} aria-describedby={role === 'door' ? 'oa-door-why' : undefined} onClick={act(() => setFinding(true))} data-testid="oa-find-open">Find them by name</button>
      )}
      {role === 'door' && <p className="oa-note" id="oa-door-why">Door people join with a link for one night. Pick the night next.</p>}
      <button type="button" className="oa-go" disabled={a.minting} aria-busy={a.minting || undefined} onClick={act(a.whatsapp)} data-testid="add-whatsapp">{a.minting ? 'Making link\u2026' : 'Invite by WhatsApp link'}</button>
      <button type="button" className="oa-pill" disabled={a.minting} onClick={act(a.copy)} data-testid="add-copy-link">Copy link instead</button>
      {role === 'manager' && <p className="oa-note" data-testid="add-one-person">{ONE_PERSON_LINK}</p>}
      {a.message && <p className="oa-note" role="status" data-testid="add-said">{a.message}</p>}
      {a.linkError && <p className="oa-note oa-del" role="alert" data-testid="add-link-error">{a.linkError}</p>}
      {a.serverFull && <Link to={P3_PATHS.youTeam} className="oa-pill">Back to the team</Link>}
      <AddConfirm person={a.confirming} pageName={a.pageName} pending={a.adding} full={a.full} onAdd={() => a.add(done)} onCancel={() => a.confirm(null)} />
    </div>
  );
}
