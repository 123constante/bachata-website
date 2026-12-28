// MOCKUP ONLY (never in the live build): the real pages with made-up data. Nothing is sent to a server.
// Case = the URL hash (page.html#case-id). Each screen folder screens/<group>/index.tsx exports
// { cases, render(caseId), entry(caseId) }. The entry is the address the real router starts on for that case.
import './shared/session';
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { rpcHandlers, tableHandlers } from './shared/rpc';

type Case = { id: string; label: string };
type ScreenModule = { cases: Case[]; render: (caseId: string) => ReactNode; entry: (caseId: string) => string };

// Eager: every group loads before the first render, so its rpc handlers are registered in time.
const modules = import.meta.glob<ScreenModule>('./screens/*/index.tsx', { eager: true, import: 'default' });
const groups = Object.entries(modules).map(([path, mod]) => ({ group: path.split('/')[2], ...mod }));
const all = groups.flatMap((g) => g.cases.map((c) => ({ ...c, group: g.group })));
const byId = new Map(all.map((c) => [c.id, c]));

// Every /rpc/ call from the screens goes here. A screen registers its own answers via shared/rpc.ts.
// The event page puts the picture store's address before a picture that has none: take it off a made-up picture.
// React sets src twice: as an attribute, then as a property.
const plainSrc = (v: unknown) => String(v).replace(/^https:\/\/mockup\.invalid\/.*?(?=data:|blob:)/, '');
const setAttr = Element.prototype.setAttribute;
HTMLImageElement.prototype.setAttribute = function (name: string, value: string) {
  setAttr.call(this, name, name === 'src' ? plainSrc(value) : value);
};
const srcProp = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
Object.defineProperty(HTMLImageElement.prototype, 'src', { ...srcProp, set(v: string) { srcProp.set!.call(this, plainSrc(v)); } });

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const name = url.split('/rpc/')[1]?.split('?')[0];
  let body: unknown = null;
  if (name && rpcHandlers.has(name)) {
    let args: unknown = undefined;
    try { args = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined; } catch { args = undefined; }
    try { body = await rpcHandlers.get(name)!(args); } catch { return new Response(JSON.stringify({ message: 'made-up failure', code: '42501' }), { status: 403, headers: { 'content-type': 'application/json' } }); }
  } else if (!url.includes('/rpc/')) {
    body = tableHandlers.get(url.split('/rest/v1/')[1]?.split('?')[0] ?? '')?.() ?? [];
  }
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

const caseFromHash = (): string => {
  const id = decodeURIComponent(location.hash.slice(1));
  return byId.has(id) ? id : all[0]?.id ?? '';
};

// The screen for the chosen case. key remounts it, so each case starts from its own state.
function Stage({ caseId }: { caseId: string }) {
  const mod = groups.find((g) => g.cases.some((c) => c.id === caseId));
  if (!mod) return <p style={{ padding: 24 }}>No case yet. Add one in screens/&lt;group&gt;/index.tsx.</p>;
  return <div key={caseId}>{mod.render(caseId)}</div>;
}

function entryOf(caseId: string): string {
  const mod = groups.find((g) => g.cases.some((c) => c.id === caseId));
  return mod ? mod.entry(caseId) : '/';
}

function Picker({ value }: { value: string }) {
  return (
    <select
      value={value}
      onChange={(e) => { location.hash = e.target.value; scrollTo(0, 0); }}
      aria-label="Which case to show"
      style={{ position: 'fixed', top: 4, right: 4, zIndex: 9999, width: 108, font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
    >
      {groups.map((g) => (
        <optgroup key={g.group} label={g.group}>
          {g.cases.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function App() {
  const [caseId, setCaseId] = useState(caseFromHash);
  useEffect(() => {
    const on = () => setCaseId(caseFromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  // The router starts on the case's own address (keyed, so each case begins fresh).
  return (
    <MemoryRouter key={caseId} initialEntries={[entryOf(caseId)]}>
      <CityProvider>
        <SearchProvider>
          <Stage caseId={caseId} />
        </SearchProvider>
      </CityProvider>
      <Picker value={caseId} />
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <App />
  </AppProviders>,
);
