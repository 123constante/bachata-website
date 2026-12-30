// MOCKUP ONLY (never in the live build): the flyer inbox screens with made-up data. Nothing is sent anywhere.
// Case = the URL hash (page.html#case-id). The list of cases is screens/flyer-inbox/cases.json.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import cases from './screens/flyer-inbox/cases.json';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AppChrome } from '@/components/AppChrome';
import GlobalLayout from '@/components/layout/GlobalLayout';
import Inbox from './screens/flyer-inbox/Inbox';
import { stateFor, type InboxState } from './screens/flyer-inbox/data';
import type { ScreenProps } from './screens/flyer-inbox/parts';

type Dest = Parameters<ScreenProps['leave']>[0];
type View = Pick<InboxState, 'screen' | 'id' | 'nw' | 'picking'>;

const fromHash = () => (cases.find((c) => c.id === location.hash.slice(1)) ?? cases[0]).id;

// What each case holds is kept for this tab, so a reload loses nothing typed or ticked.
const KEY = 'flyer-inbox-drawing:';
const load = (id: string): InboxState => {
  try {
    const kept = sessionStorage.getItem(KEY + id);
    if (kept) return JSON.parse(kept) as InboxState;
  } catch { /* storage is off: start the case fresh */ }
  return stateFor(id);
};
const keep = (id: string, state: InboxState) => {
  try { sessionStorage.setItem(KEY + id, JSON.stringify(state)); } catch { /* storage is off */ }
};
const viewOf = ({ screen, id, nw, picking }: InboxState): View => ({ screen, id, nw, picking });

/** Stand-ins for the parts of the app the inbox opens. */
const ELSEWHERE: Record<Dest, [string, string]> = {
  event: ['The event page', 'The real one opens this event.'],
  editor: ['The event editor', 'The real one opens this event in the editor.'],
  pictures: ['Your pictures', 'The real one opens your pictures. On a computer you can also paste.'],
  venue: ['Add a new venue', 'The real one asks for the venue name and postcode. The city comes from the venue.'],
  create: ['Today\u2019s create screens', 'The real one opens the create screens you already use, with the flyer filled in.'],
};

// Nothing leaves the page: every call to the made-up server answers with nothing.
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  return new Response(url.includes('/rpc/') ? 'null' : '[]', { headers: { 'content-type': 'application/json' } });
};

function App() {
  const [{ caseId, state }, setAt] = useState(() => ({ caseId: fromHash(), state: load(fromHash()) }));
  const [away, setAway] = useState<Dest | null>(null);
  useEffect(() => keep(caseId, state), [caseId, state]);
  // The browser's Back closes the screen just opened, and keeps everything typed or ticked.
  useEffect(() => {
    const on = (e: PopStateEvent) => {
      const id = fromHash();
      setAway(null);
      setAt((at) => {
        const next = id === at.caseId ? at.state : load(id);
        return { caseId: id, state: e.state ? { ...next, ...(e.state as View), toast: '' } : next };
      });
      scrollTo(0, 0);
    };
    addEventListener('popstate', on);
    return () => removeEventListener('popstate', on);
  }, []);
  const set = (next: InboxState) => {
    if (JSON.stringify(viewOf(next)) !== JSON.stringify(viewOf(state))) {
      history.replaceState(viewOf(state), '');
      history.pushState(viewOf(next), '');
      scrollTo(0, 0);
    }
    setAt({ caseId, state: next });
  };
  // A stand-in is its own history entry, so Back returns to the screen it was opened from.
  const leave = (to: Dest) => {
    history.replaceState(viewOf(state), '');
    history.pushState(viewOf(state), '');
    setAway(to);
    scrollTo(0, 0);
  };
  const restart = () => { setAway(null); setAt({ caseId, state: stateFor(caseId) }); };
  return (
    <MemoryRouter>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <GlobalLayout showSubheader={false} showGradientBg={false} showProgressBar={false}>
              <select
                value={caseId}
                onChange={(e) => { location.hash = e.target.value; }}
                aria-label="Which case to show"
                style={{ display: 'block', margin: '6px auto', maxWidth: 'calc(100% - 24px)', font: '13px sans-serif', padding: 6, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
              >
                {[...new Set(cases.map((c) => c.group))].map((g) => (
                  <optgroup key={g} label={g}>
                    {cases.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </optgroup>
                ))}
              </select>
              {/* overflow is clipped, not hidden, so the bottom buttons can stay stuck to the screen */}
              <div className="p3-theme" data-theme="light" style={{ background: 'var(--bg)', color: 'var(--fg)', fontSize: 16, lineHeight: 1.4, minHeight: '70vh' }}>
                <div style={{ maxWidth: 560, margin: '0 auto', padding: '8px 16px 0' }}>
                  <p className="p3-note" style={{ marginBottom: 8 }}>
                    Drawing with example data. Nothing is saved or sent. <button type="button" className="p3-link" onClick={restart}>Start this case again</button>
                  </p>
                  {away ? (
                    <div className="p3-stack">
                      <div className="p3-card p3-state">
                        <strong>{ELSEWHERE[away][0]}</strong>
                        <p>{ELSEWHERE[away][1]}</p>
                      </div>
                      <button type="button" className="p3-btn" onClick={() => history.back()}>Back</button>
                    </div>
                  ) : (
                    <Inbox key={caseId} state={state} set={set} leave={leave} />
                  )}
                </div>
              </div>
            </GlobalLayout>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')!).render(<AppProviders><App /></AppProviders>);
