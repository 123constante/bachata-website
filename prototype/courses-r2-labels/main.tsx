// MOCKUP ONLY (never in the live build): the real parts with made-up data. Nothing is sent to a server.
// Address: page.html#<case>/<new|today>.
import './shared/clock';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { rpcHandlers, tableHandlers } from './shared/rpc';
import './shared/answers';
import { setShowNew } from './shared/labels';
import { CASES } from './screens';

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const name = url.split('/rpc/')[1]?.split('?')[0];
  let body: unknown = null;
  if (name && rpcHandlers.has(name)) {
    let args: unknown = undefined;
    try { args = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined; } catch { args = undefined; }
    body = await rpcHandlers.get(name)!(args);
  } else if (!url.includes('/rpc/')) {
    body = tableHandlers.get(url.split('/rest/v1/')[1]?.split('?')[0] ?? '')?.() ?? [];
  }
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

const read = () => {
  const [id, mode] = decodeURIComponent(location.hash.slice(1)).split('/');
  return { id: CASES.some((c) => c.id === id) ? id : CASES[0].id, mode: mode === 'today' ? 'today' : 'new' };
};

function App() {
  const [at, setAt] = useState(read);
  useEffect(() => {
    const on = () => { setAt(read()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  setShowNew(at.mode === 'new');
  const c = CASES.find((x) => x.id === at.id)!;
  const box = { font: '700 12px sans-serif', padding: '6px 8px', borderRadius: 8, border: '2px solid #FFA600' } as const;
  return (
    <>
      <div key={`${at.id}/${at.mode}`}>
        <AppProviders>
          <MemoryRouter initialEntries={[c.entry]}><CityProvider><SearchProvider>{c.render()}</SearchProvider></CityProvider></MemoryRouter>
        </AppProviders>
      </div>
      <div data-picker="" style={{ position: 'fixed', left: 8, right: 8, bottom: 8, zIndex: 9999, display: 'flex', gap: 6 }}>
        <select aria-label="Which case to show" value={at.id} onChange={(e) => { location.hash = `${e.target.value}/${at.mode}`; }} style={{ ...box, flex: 1, minWidth: 0, background: '#fff', color: '#111' }}>
          {CASES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        {(['today', 'new'] as const).map((m) => (
          <button key={m} type="button" onClick={() => { location.hash = `${at.id}/${m}`; }} style={{ ...box, background: at.mode === m ? '#FFA600' : '#fff', color: '#111' }}>{m === 'new' ? 'New' : 'Today'}</button>
        ))}
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
