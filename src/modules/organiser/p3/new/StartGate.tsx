import { useContext, useLayoutEffect, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import { organiserStatus } from '../../shared/organiserStatus';
import type { HomeOrganiser } from '../../shared/selfServeApi';
import { buildableKind } from './model';
import { P3PushedShell } from '../you/surface';
import { R4PickerCtx } from '../r4/R4Shell';
import { flags } from '@/lib/featureFlags';
import { P3_PATHS } from '../shell/paths';

/*
 * S2.3 (switch organiserDraftV2 ON): what New event asks FIRST, before the kind step. No organiser page,
 * no organiser page that can take an event, or which organiser page (2 or more, none valid in `o`).
 * Pure decision + the three screens; the home read stays CreateFlow's (no data fetching here).
 */
type Page = Pick<HomeOrganiser, 'id' | 'name' | 'lifecycle_status'>;
export type StartGate<P extends Page = Page> =
  | { s: 'none' }
  | { s: 'blocked'; page: P }
  | { s: 'pick' }
  | { s: 'go'; page: P };

export const canTakeEvents = (p: Page): boolean => organiserStatus(p.name, p.lifecycle_status).newEventWhy === null;

/** `o` wins when it names a page of this login; else the one page; else ask (or screen 2 when none can take events). */
export function startGate<P extends Page>(organisers: readonly P[], o: string | null, selectedId: string | null = null): StartGate<P> {
  if (!organisers.length) return { s: 'none' };
  const named = organisers.find((x) => x.id === o) ?? (organisers.length === 1 ? organisers[0] : null);
  if (named) return canTakeEvents(named) ? { s: 'go', page: named } : { s: 'blocked', page: named };
  if (organisers.some(canTakeEvents)) return { s: 'pick' };
  return { s: 'blocked', page: organisers.find((x) => x.id === selectedId) ?? organisers[0] };
}

/** The onboarding steps (P3_PATHS.start `at`): Find for "find or claim", create-name for "make a new one". */
export const START_FIND = `${P3_PATHS.start}?at=find`;
export const START_MAKE = `${P3_PATHS.start}?at=create-name`;
export const teamMessage = (name: string) => `Hi! My organiser page ${name} cannot take new events. Can you help?`;

/** First letters of the first two words, upper case. */
export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? '').join('').toUpperCase();

function Screen({ testId, title, children }: { testId: string; title: string; children: ReactNode }) {
  return (
    <P3PushedShell title="New event" back={{ to: P3_PATHS.events, label: 'Events' }} testId={testId}>
      <div className="p3-start" data-testid={`${testId}-body`}>
        <h2 className="p3-start-title">{title}</h2>
        <div className="p3-start-stack">{children}</div>
      </div>
    </P3PushedShell>
  );
}

/** Flag organiserMatchCreatePicker, `pick` screen only: the mockup's structure (text back link, title, tiles, note; no header, no h1). */
function MatchPickScreen({ title, children, testId = 'p3-new-start-pick' }: { title: string; children: ReactNode; testId?: string }) {
  const setPicker = useContext(R4PickerCtx);
  useLayoutEffect(() => { setPicker?.(true); return () => setPicker?.(false); }, [setPicker]);
  return (
    <main className="p3-main p3-main-pushed" data-testid={testId} data-mcp="on">
      <div className="p3-mcp-nav"><Link to={P3_PATHS.events} className="p3-mcp-back" data-testid="org-back">&lsaquo; My events</Link></div>
      <div className="p3-start" data-testid={`${testId}-body`}>
        <h2 className="p3-start-title">{title}</h2>
        <div className="p3-start-stack">{children}</div>
      </div>
    </main>
  );
}

/** Flag organiserMatchStart (with organiserMatchCreatePicker, which makes the shell bare): `none` and `blocked` use the mockup's structure. */
const matchStart = () => flags.organiserMatchStart && flags.organiserMatchCreatePicker;

export function StartScreen<P extends Page>({ gate, organisers, kind }: { gate: Exclude<StartGate<P>, { s: 'go' }>; organisers: readonly P[]; kind: string | null }) {
  const navigate = useNavigate();
  const Wrap = matchStart() ? MatchPickScreen : Screen;
  if (gate.s === 'none') {
    return (
      <Wrap testId="p3-new-start-none" title="First, your organiser page">
        <p className="p3-start-why">Every event shows under your organiser page.</p>
        <Link className="p3-start-main" to={START_FIND} data-testid="p3-new-start-find">Find my organiser page</Link>
        <Link className="p3-start-second" to={START_MAKE} data-testid="p3-new-start-make">Make a new organiser page</Link>
      </Wrap>
    );
  }
  if (gate.s === 'blocked') {
    const { name } = gate.page;
    return (
      <Wrap testId="p3-new-start-blocked" title="Ask the team">
        <p className="p3-start-why" data-testid="p3-new-start-why">{organiserStatus(name, gate.page.lifecycle_status).newEventWhy}</p>
        <a className="p3-start-main" href={dancerMessageUsUrl(teamMessage(name))} target="_blank" rel="noopener noreferrer" data-testid="p3-new-start-team">Message the team</a>
        <Link className="p3-start-second" to={P3_PATHS.youPage} data-testid="p3-new-start-page">See my organiser page</Link>
      </Wrap>
    );
  }
  const kept = buildableKind(kind);
  // one tap goes on: the kind step for that page, or straight to the form when the kind is already in the URL
  const go = (id: string) => navigate(kept ? P3_PATHS.createStep('form', kept.kind, id) : P3_PATHS.createFor(id));
  const wrap = (body: ReactNode) => (flags.organiserMatchCreatePicker
    ? <MatchPickScreen title="Which organiser page is this for?">{body}</MatchPickScreen>
    : <Screen testId="p3-new-start-pick" title="Which organiser page is this for?">{body}</Screen>);
  return wrap(
    <>
      <div className="p3-start-list" role="list" data-testid="p3-new-pick">
        {organisers.map((p) => {
          const off = !canTakeEvents(p);
          return (
            <div role="listitem" key={p.id}>
              <button type="button" className="p3-start-tile" disabled={off} aria-disabled={off || undefined}
                onClick={() => { if (!off) go(p.id); }} data-testid="p3-new-pick-row" data-org={p.id}>
                <span className="p3-start-tile-in">
                  <span className="p3-start-ini" aria-hidden="true">{initials(p.name)}</span>
                  <span className="p3-start-name">{p.name}</span>
                  {off && <span className="p3-start-off">Cannot take new events right now</span>}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <p className="p3-start-note">You run more than one organiser page. The event shows under the one you pick.</p>
    </>,
  );
}

