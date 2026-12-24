// Prototype only: the real event page with made-up data, plus the new one-email-box popup.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/index.css';
import '@fontsource-variable/inter';
import EventPage from '@/pages/EventPage';
import { CityProvider } from '@/contexts/CityContext';
import { AuthProvider } from '@/hooks/useAuth';
import { Flow, type Force } from './Flow';
import type { SignInStep } from './SignInBox';
import { setGoing } from './fake';
import { GateDraft } from './GateDraft';

type Case = { k: string; label: string; door?: 'going' | 'level' | 'fest' | 'gate'; start?: SignInStep; force?: Force; went?: boolean };
const CASES: Case[] = [
  { k: 'page', label: 'Tap it yourself' },
  { k: 'email', label: '1 Email', door: 'going' },
  { k: 'sending', label: 'Sending', door: 'going', force: 'sending' },
  { k: 'sendfail', label: 'Send fails', door: 'going', force: 'sendfail' },
  { k: 'ratelimit', label: 'Too many', door: 'going', force: 'ratelimit' },
  { k: 'refused', label: 'Not allowed', door: 'going', force: 'refused' },
  { k: 'offline', label: 'No signal', door: 'going', force: 'offline' },
  { k: 'code', label: '2 Code', door: 'going', start: 'code' },
  { k: 'checking', label: 'Checking', door: 'going', start: 'code', force: 'checking' },
  { k: 'wrong', label: 'Wrong code', door: 'going', start: 'code', force: 'wrong' },
  { k: 'locked', label: '3 wrong codes', door: 'going', start: 'code', force: 'locked' },
  { k: 'codefail', label: 'Check fails', door: 'going', start: 'code', force: 'codefail' },
  { k: 'resending', label: 'Sending again', door: 'going', start: 'code', force: 'resending' },
  { k: 'newperson', label: 'New person', door: 'going', start: 'finishing', force: 'newperson' },
  { k: 'expired', label: 'Old code', door: 'going', start: 'code', force: 'expired' },
  { k: 'finishing', label: '3 Signing in', door: 'going', start: 'finishing' },
  { k: 'done', label: '4 Going', went: true },
  { k: 'level', label: 'Dance level', door: 'level' },
  { k: 'fest', label: 'Festivals page', door: 'fest' },
  { k: 'gate', label: 'Who’s going' },
  { k: 'nobody', label: 'Nobody going yet', door: 'going' },
  { k: 'longname', label: 'Long name', door: 'going' },
];
const WORDS = {
  going: ['Say you’re going', 'Your first name shows on the nights you’re going to.'],
  level: ['Save your answer', 'Your answer, Strong, is kept for you.'],
  fest: ['Say you’re going', 'Your first name shows on the nights you’re going to.'],
  gate: ['See who’s coming', 'Your first name shows on the nights you’re going to.'],
} as const;
const NIGHT = { day: 'Fri', date: 8, name: 'Friday Bachata Social', line: '8pm till 1am · 12 going' };
const FEST = { day: 'Fri', date: 8, name: 'Winter Bachata Festival', line: '8 to 10 January' };
const nightFor = (c: Case) => c.door === 'level' ? undefined : c.door === 'fest' ? FEST : c.k === 'nobody' ? { ...NIGHT, line: '8pm till 1am' } : c.k === 'longname' ? { ...NIGHT, name: 'The Big Friday Bachata, Salsa and Kizomba Social with Classes' } : NIGHT;

const App = () => {
  const [k, setK] = useState('page');
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  const [fromGate, setFromGate] = useState(false);
  const c = CASES.find((x) => x.k === k)!;
  const pick = (x: Case) => { setK(x.k); setOpen(!!x.door); setN((v) => v + 1); setGoing(!!x.went); setFromGate(false); window.scrollTo(0, 0); };
  return (
    <>
      <div id="kinds" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: 6, background: '#fff' }}>
        {CASES.map((x) => (
          <button key={x.k} data-k={x.k} onClick={() => pick(x)}
            style={{ minHeight: 36, padding: '0 8px', borderRadius: 6, border: '1px solid #888', fontSize: 12, background: x.k === k ? '#222' : '#fff', color: x.k === k ? '#fff' : '#222' }}>
            {x.label}
          </button>
        ))}
      </div>
      <QueryClientProvider key={n} client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/event/friday-social']}>
          <AuthProvider><CityProvider>
            <Routes><Route path="/event/:id" element={<EventPage />} /></Routes>
            {c.k === 'gate' && !fromGate && <GateDraft onSignIn={() => { setFromGate(true); setOpen(true); }} onClose={() => setK('page')} />}
            {fromGate && <Flow open={open} onClose={() => { setOpen(false); setFromGate(false); }} title={WORDS.gate[0]} reason={WORDS.gate[1]} night={NIGHT} marks={false} />}
            {c.door && <Flow open={open} onClose={() => setOpen(false)} title={WORDS[c.door][0]} reason={WORDS[c.door][1]} start={c.start} force={c.force} marks={c.door === 'going'} night={nightFor(c)} />}
          </CityProvider></AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
