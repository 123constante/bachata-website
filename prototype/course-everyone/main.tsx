// MOCKUP ONLY (course-everyone-screens). One page, made-up data, nothing is sent. The hash picks a case (cases.json); with none it
// starts on the home screen and every screen taps through. This file is the pretend app: screens.tsx only shows things.
import './mock';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import './course.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/hooks/useAuth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { BLANK, FULL, READS, type Answers } from './data';
import { SCREENS, Sheet, classes, gaps, type Flags, type P } from './screens';
import cases from './cases.json';

interface State { s: string; a: Answers; f: Flags; hist: string[]; sheet: string; chain: boolean; one: string }
const caseOf = () => cases.find((c) => c.k === decodeURIComponent(location.hash.slice(1)));

function initial(): State {
  const c = caseOf();
  const a = { ...BLANK, ...(c && 'full' in c ? FULL : {}), ...((c && 'a' in c ? c.a : {}) as Partial<Answers>) };
  const f = { signed: false, pages: 0, ...((c && 'f' in c ? c.f : {}) as Flags) } as Flags;
  return { s: c?.s ?? 'home', a, f, hist: c ? ['home'] : [], sheet: (c && 'sheet' in c ? c.sheet : '') as string, chain: !!(c && 'chain' in c), one: '' };
}

/** What the answers of a gap screen are called on the check page. */
const SCREEN_OF: Record<string, string> = { link: 'pay' };
const after = (f: Flags) => (f.pages === 2 ? 'pick' : f.pages === 1 ? 'live' : f.signed ? 'page' : 'email');

function step(v: State, act: string, val?: unknown): State {
  const go = (s: string, extra: Partial<State> = {}): State => ({ ...v, sheet: '', ...extra, s, hist: s === v.s ? v.hist : [...v.hist, v.s] });
  const set = (patch: Partial<Answers>, extra: Partial<State> = {}): State => ({ ...v, ...extra, a: { ...v.a, ...patch } });
  const toggle = <X,>(list: X[], x: X) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const x = val as string;
  if (act.startsWith('set:')) {
    const k = act.slice(4) as keyof Answers;
    return set({ [k]: val } as Partial<Answers>, k === 'start' ? { f: { ...v.f, past: false } } : {});
  }
  switch (act) {
    case 'go': return go(x, x === 'check' ? { chain: false } : {});
    case 'edit': return go(SCREEN_OF[x] ?? x, { chain: false });
    case 'back': return { ...v, sheet: '', s: v.hist.at(-1) ?? 'home', hist: v.hist.slice(0, -1) };
    case 'home': return { ...v, s: 'home', hist: [], sheet: '' };
    case 'retry': return { ...v, f: { ...v.f, load: false, slow: false, err: false, off: false } };
    case 'sheet': return { ...v, sheet: x };
    case 'shut': return { ...v, sheet: '' };
    case 'note': return set({ q: x }, { sheet: 'note' });
    case 'hand': { const g = gaps(v.a)[0]?.k ?? 'check'; return go(SCREEN_OF[g] ?? g, { chain: g !== 'check', f: { ...v.f, from: '' } }); }
    case 'next': {
      if (!v.chain) return go('check');
      const g = gaps(v.a)[0]?.k;
      return go(g ? SCREEN_OF[g] ?? g : 'check', { chain: !!g });
    }
    case 'read': return go(v.f.signed ? 'read' : 'gate', { f: { ...v.f, from: x as 'flyer' | 'link' } });
    case 'found': {
      // Only empty answers are filled: what the person typed stays.
      const found = READS[v.f.from || 'flyer'] as Partial<Answers>;
      const fill = Object.fromEntries(Object.entries(found).filter(([k]) => JSON.stringify(v.a[k as keyof Answers]) === JSON.stringify(BLANK[k as keyof Answers])));
      return { ...v, a: { ...v.a, ...fill }, s: 'check', hist: v.hist.filter((s) => !['read', 'gate', 'gcode'].includes(s)) };
    }
    case 'publish': {
      const g = gaps(v.a)[0]?.k;
      if (v.f.past) return go('many', { chain: false });
      if (g) return go(SCREEN_OF[g] ?? g, { chain: true });
      return go(after(v.f), after(v.f) === 'live' ? { chain: false } : {});
    }
    case 'authed': return x === 'gcode' ? { ...v, s: 'read', f: { ...v.f, signed: true }, hist: v.hist.filter((s) => s !== 'gate') } : { ...go('page'), f: { ...v.f, signed: true } };
    case 'resend': return { ...v, f: { ...v.f, resent: true, expired: false, err: false } };
    case 'pagenext': return v.a.pname.trim() === 'Maria' && !v.f.taken ? go('match') : v.a.pname.trim() === 'Sam' ? go('page', { f: { ...v.f, surname: true } }) : go('pic');
    case 'rename': return { ...v, s: 'page', hist: v.hist.filter((s) => s !== 'page'), f: { ...v.f, taken: true, surname: true } };
    case 'golive': return gaps(v.a).length ? go('check') : { ...go('live'), hist: ['home'], f: { ...v.f, pages: v.f.pages || 1, signed: true } };
    case 'own': return set({ own: true, days2: [] });
    case 'same': return set({ own: false, days: [...v.a.days, ...v.a.days2].sort(), days2: [], t2s: '', t2e: '' });
    case 'day1': return set({ days: toggle(v.a.days, val as number).sort(), days2: v.a.days2.filter((d) => d !== val) });
    case 'day2': return set({ days2: toggle(v.a.days2, val as number).sort(), days: v.a.days.filter((d) => d !== val) });
    case 'num': return set({ n: Math.min(16, Math.max(2, Number(val))) });
    case 'often': return set({ often: x, odd: [], skips: [] });
    case 'adddate': return set({ picked: [...v.a.picked, x].sort() });
    case 'drop': return set({ picked: v.a.picked.filter((d) => d !== x) });
    case 'one': return { ...v, sheet: 'one', one: x };
    case 'saveone': return set({ odd: [...v.a.odd, v.one || classes(v.a)[2]?.date || ''] }, { sheet: '' });
    case 'skipweek': { const w = classes(v.a).find((c) => c.date === v.one)?.week ?? 0; return set({ skips: [...v.a.skips, w] }, { sheet: '' }); }
    case 'pickvenue': return set({ venue: x, q: '' });
    case 'usesame': case 'addmine': return set({ venue: act === 'usesame' ? 'Example Dance Studio' : v.a.vname.trim() }, { s: 'venue', sheet: '', hist: v.hist.filter((s) => s !== 'venue') });
    case 'free': return set({ free: !v.a.free });
    case 'one1': return set({ one: !v.a.one, amt1: '' });
    case 'pay': return set({ pay: toggle(v.a.pay, x) });
    case 'photo': return set({ photo: !!val });
    case 'pic': return set({ pic: true });
    case 'level': return set({ level: v.a.level === x ? '' : x });
    case 'teach': return set({ teachers: toggle(v.a.teachers, x), q: '' });
    case 'upto': return set({ upto: Math.min(16, Math.max(2, v.a.upto + Number(val))) });
    case 'wipe': return { ...v, a: BLANK, sheet: '', s: 'type' };
    case 'thrown': return { ...v, a: BLANK, sheet: '', f: { ...v.f, empty: true } };
    default: return v;
  }
}

function Stage() {
  const [v, setV] = useState(initial);
  const send: P['send'] = (act, val) => { setV((p) => step(p, act, val)); if (!act.startsWith('set:') && ['go', 'edit', 'next', 'back', 'publish', 'golive', 'hand', 'found', 'authed', 'home'].includes(act)) scrollTo(0, 0); };
  useEffect(() => {
    const add = () => { send('go', 'type'); };
    addEventListener('ce-add', add);
    return () => removeEventListener('ce-add', add);
  }, []);
  const p: P = { a: v.a, f: v.f, chain: v.chain, sheet: v.sheet, send };
  const Screen = SCREENS[v.s];
  return (
    <>
      <Screen {...p} />
      {v.sheet && <Sheet p={p} />}
    </>
  );
}

addEventListener('hashchange', () => location.reload());
const start = caseOf()?.s ?? 'home';
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><AuthProvider><TooltipProvider>
    <MemoryRouter initialEntries={[start === 'home' ? '/' : '/add-course']}>
      <CityProvider>
        <SearchProvider>
          <AppChrome><Stage /></AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </TooltipProvider></AuthProvider></QueryClientProvider>,
);
