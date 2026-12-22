// MOCKUP ONLY (never in the live build): the real dashboard (homeFixture), the real "Complete your page" card
// and the real edit box, with made-up data. Nothing is read from or sent to a server.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/index.css';
import HomeFixture from '@/modules/organiser/p3/r4/__fixtures__/homeFixture';
import { LAYER_CSS } from '@/modules/organiser/edit-in-place/parts';
import { PageCard, PageDone } from './PageCard';
import { DETAILS_CSS } from './Meter';
import { SAVE_COPY } from '@/modules/organiser/edit-in-place/draftModel';
import type { FieldKey } from '@/modules/organiser/edit-in-place/fieldRules';
import FieldSheet from './FieldSheet';
import { DetailsRow } from './DetailsRow';
import { pageDetails } from './missingDetails';

const BASE = { id: 'fx-org', name: 'Latin Motion', avatar_url: null as string | null, founded_year: null as number | null, instagram: 'latinmotion' as string | null, website: null as string | null, bio: null as string | null, socials: null, organisation_category: null, city_id: null };
const FULL = { ...BASE, avatar_url: 'x', founded_year: 2015, website: 'latinmotion.co.uk', bio: 'Bachata nights in Birmingham.' };
const CASES = {
  four: { label: '4 missing', entity: BASE, fail: false },
  one: { label: '1 missing', entity: { ...FULL, bio: null }, fail: false },
  done: { label: 'All filled', entity: FULL, fail: false },
  offline: { label: 'Save fails', entity: BASE, fail: true },
  last: { label: 'Last step', entity: { ...FULL, bio: null, website: null }, fail: false },
  editor: { label: 'Your editor', entity: BASE, fail: false },
} as const;

function RowSlot({ children }: { children: React.ReactNode }) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.createElement('div');
    const t = window.setInterval(() => {
      const hero = document.querySelector('[data-testid="r4-home-card"]');
      if (hero && !el.isConnected) { hero.after(el); setNode(el); }
    }, 60);
    return () => { window.clearInterval(t); el.remove(); };
  }, []);
  return node ? createPortal(children, node) : null;
}

function Journey({ start, fail, first }: { start: (typeof CASES)[keyof typeof CASES]['entity']; fail: boolean; first: 'home' | 'editor' }) {
  const [entity, setEntity] = useState<typeof BASE>(start as typeof BASE);
  const [screen, setScreen] = useState<'home' | 'page' | 'editor'>(first);
  const [sheet, setSheet] = useState<FieldKey | null>(null);
  // the "Save fails" case starts with a typed website, to show the text is kept
  const [typed, setTyped] = useState<Partial<Record<FieldKey, string>>>(fail ? { website: 'latinmotion.co.uk' } : {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const model = pageDetails(entity as never);
  const close = () => { setSheet(null); setError(null); };
  const save = (field: FieldKey, value: string) => {
    // nothing changed: close, send nothing
    if (value === String((entity as unknown as Record<string, unknown>)[field] ?? '')) { close(); return; }
    setTyped((t) => ({ ...t, [field]: value }));
    setSaving(true); setError(null);
    window.setTimeout(() => {
      setSaving(false);
      if (fail) { setError(SAVE_COPY.network); return; }
      setEntity((e) => ({ ...e, [field]: field === 'founded_year' ? Number(value) || null : value || null }));
      setSheet(null);
    }, 700);
  };
  return (
    <>
      <style>{LAYER_CSS + DETAILS_CSS}</style>
      {screen === 'home' ? (
        <>
          {/* the transform keeps the dashboard's fixed bars inside this box, under the case buttons */}
          <div style={{ position: 'relative', height: 'calc(100dvh - 53px)', overflow: 'auto', transform: 'translateZ(0)' }}>
            <MemoryRouter initialEntries={['/x?case=tonight']}><HomeFixture /></MemoryRouter>
          </div>
          <RowSlot><DetailsRow model={model} onOpen={() => setScreen('page')} /></RowSlot>
        </>
      ) : screen === 'editor' ? (
        // the organiser's own "Organiser page" editor: light, the same card above the rows it already has
        <div className="pd-light" style={{ minHeight: '100vh', background: '#faf7f5', color: '#17161a' }}>
          <h1 style={{ margin: 0, padding: '16px 16px 4px', fontSize: 22, fontWeight: 800, color: '#17161a' }}>{entity.name}</h1>
          <PageCard model={model} onOpen={(f) => { setSheet(f); setError(null); }} />
          {!model.rows.length && <PageDone total={model.total} />}
          <p style={{ margin: 12, padding: 16, border: '1px solid #e8e2dc', borderRadius: 16, background: '#fff', fontSize: 14, color: '#6b5f57' }}>Your editor&rsquo;s rows stay here as they are today: photo, name, city, about, links, contact, Team.</p>
        </div>
      ) : (
        <div style={{ minHeight: '100vh', background: '#0C0A0D', color: '#F6F1EA' }}>
          <button type="button" onClick={() => setScreen('home')} style={{ minHeight: 44, padding: '0 16px', background: 'none', border: 0, color: '#F6F1EA', fontWeight: 700, fontSize: 14 }}>&larr; Back</button>
          <h1 style={{ margin: 0, padding: '8px 16px', fontSize: 26, fontWeight: 800 }}>{entity.name}</h1>
          <p style={{ margin: 0, padding: '0 16px', fontSize: 13, opacity: 0.6 }}>Your public page. The rest of it stays as it is today.</p>
          <PageCard model={model} onOpen={(f) => { setSheet(f); setError(null); }} />
          {!model.rows.length && <PageDone total={model.total} />}
        </div>
      )}
      {sheet && (
        <FieldSheet key={sheet} field={sheet} initial={typed[sheet] ?? String((entity as unknown as Record<string, unknown>)[sheet] ?? '')}
          storedCategory={null} onDone={(v) => save(sheet, v)} onClose={close} saving={saving} saveError={error}
          uploadPhoto={async () => 'x'} progress={{ done: model.done, total: model.total }} cityLookups={{ search: async () => [], resolveCity: async () => null } as never} />
      )}
    </>
  );
}

function App() {
  const [key, setKey] = useState<keyof typeof CASES>('four');
  const c = CASES[key];
  return (
    <QueryClientProvider client={new QueryClient()}>
      <div id="pick" style={{ display: 'flex', overflowX: 'auto', whiteSpace: 'nowrap', gap: 6, padding: 8, background: '#fff', borderBottom: '1px solid #ddd' }}>
        {(Object.keys(CASES) as Array<keyof typeof CASES>).map((k) => (
          <button key={k} type="button" data-case={k} aria-pressed={k === key} onClick={() => setKey(k)}
            style={{ flex: 'none', minHeight: 36, padding: '0 12px', borderRadius: 999, border: '1px solid #111', background: k === key ? '#111' : '#fff', color: k === key ? '#fff' : '#111', fontWeight: 700, fontSize: 12 }}>{CASES[k].label}</button>
        ))}
      </div>
      <Journey key={key} start={c.entity} fail={c.fail} first={key === 'editor' ? 'editor' : 'home'} />
    </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
