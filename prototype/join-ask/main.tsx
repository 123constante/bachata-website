// MOCKUP ONLY (never in the live build): the real app as a signed-out visitor, made-up data.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@/index.css';
import { AppProviders, AppShell } from '@/App';
import { JOIN_ASK_STORAGE_KEY } from '@/lib/joinAsk';
import { setLook } from './mockJoinAsk';

// nothing leaves the page: every read gets an empty answer
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });

const PAGES = [['home', 'Home', '/'], ['classes', 'Classes', '/classes'], ['parties', 'Parties', '/parties'], ['monday', 'Monday', '/bachata-london-monday']] as const;

const Choice = ({ on, k, onClick, children }: { on: boolean; k: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" data-k={k} onClick={onClick} style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid #8a8178', background: on ? '#1d1a17' : '#fff', color: on ? '#fff' : '#1d1a17', fontSize: 14, fontWeight: 600 }}>{children}</button>
);

function App() {
  const [path, setPath] = useState<string>('/');
  const [look, pickLook] = useState<'bar' | 'card'>('bar');
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  const again = () => {
    try { window.localStorage.removeItem(JOIN_ASK_STORAGE_KEY); } catch { /* sandbox */ }
    setRun((n) => n + 1);
  };
  const choose = (v: 'bar' | 'card') => { setLook(v); pickLook(v); again(); };
  return (
    <>
      <MemoryRouter key={run} initialEntries={[path]}>
        <AppShell />
      </MemoryRouter>
      <div id="pick" style={{ position: 'fixed', left: 8, bottom: 92, zIndex: 2000, maxWidth: 'calc(100vw - 16px)' }}>
        {open && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10, marginBottom: 8, borderRadius: 14, background: '#e9e6e2', boxShadow: '0 6px 24px rgba(0,0,0,.35)' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <Choice k="bar" on={look === 'bar'} onClick={() => choose('bar')}>A: bottom bar</Choice>
              <Choice k="card" on={look === 'card'} onClick={() => choose('card')}>B: card in page</Choice>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {PAGES.map(([k, label, to]) => (
                <Choice key={k} k={k} on={path === to} onClick={() => { setPath(to); setOpen(false); again(); }}>{label}</Choice>
              ))}
            </div>
          </div>
        )}
        <Choice k="menu" on={open} onClick={() => setOpen((v) => !v)}>Mockup choices</Choice>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders><App /></AppProviders>,
);
