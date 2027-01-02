// MOCKUP ONLY (course-everyone-screens). One page, made-up data, nothing is sent. The hash picks a case (cases.json); with none it
// starts on the home screen and every screen taps through. This file is the pretend app: screens.tsx only shows things.
import './mock';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/course/course.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/hooks/useAuth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { BLANK as LIVE_BLANK, type Answers, type Changed, type Venue } from '@/modules/organiser/course/answers';
import { KEYS, LINES, SCREENS, WHY, Sheet, gaps, type Flags, type P } from './screens';
import { DRAFTS, FULL, LINK, MANY_DRAFTS, MANY_PEOPLE, MANY_VENUES, PAGES, PAST_START, PEOPLE, READS, VENUES } from './data';
import cases from './cases.json';

// Nothing is picked for "book first" until the organiser taps one.
const BLANK: Answers = { ...LIVE_BLANK, book: '' };
// `a` is what the screen shows. Once a course is live there are two sets of answers: that course and the one being made;
// `other` holds whichever is not on screen.
interface State { s: string; a: Answers; other: Answers; published: boolean; live: boolean; f: Flags; hist: string[]; sheet: string; chain: boolean; one: string; note: string }
const PUB_CASES = ['live', 'seepage', 'edit', 'events'];
/** Which course the screens are on: decided by the last of these passed through, so Back follows. */
const onLive = (v: State) => [...v.hist, v.s].reverse().find((s) => ['home', 'type', 'drafts', ...PUB_CASES].includes(s));
const caseOf = () => cases.find((c) => c.k === decodeURIComponent(location.hash.slice(1)));

function initial(): State {
  const c = caseOf();
  const a = { ...BLANK, ...(c && 'full' in c ? FULL : {}), ...((c && 'a' in c ? c.a : {}) as Partial<Answers>) };
  if (c && 'full' in c && (c as { f?: Flags }).f?.past) a.start = PAST_START;
  const f = { signed: false, pages: 0, ...((c && 'f' in c ? c.f : {}) as Flags) } as Flags;
  const live = PUB_CASES.includes(c?.s ?? '');
  return { s: c?.s ?? 'home', a, other: BLANK, published: live, live, f, hist: c ? ['home'] : [], sheet: (c && 'sheet' in c ? c.sheet : '') as string, chain: !!(c && 'chain' in c), one: '', note: '' };
}

/** What the answers of a gap screen are called on the check page. */
const SCREEN_OF: Record<string, string> = { link: 'pay' };
/** Where Publish goes next: sign in first, then by how many pages the account has. */
const after = (f: Flags) => (!f.signed ? 'email' : f.pages === 2 ? 'pick' : f.pages === 1 ? 'live' : 'page');

/** The course goes live: its answers stay with the live screens, and the next course starts blank. */
const golive = (v: State): State => ({
  ...v, s: 'live', hist: ['home'], sheet: '', chain: false, published: true, live: true, other: BLANK,
  f: { ...v.f, pages: v.f.pages || 1, signed: true, from: '', past: false, refused: '', noAccess: false, err: false, empty: false },
});

function step(was: State, act: string, val?: unknown): State {
  // A read that failed still keeps the flyer photo (a pasted link is kept as typed).
  const failed = was.s === 'read' && !!(was.f.refused || was.f.noAccess || was.f.err || was.f.empty);
  const leaving = failed && ['hand', 'go', 'back'].includes(act);
  // "Found nothing" is about that one read: it must not empty the venue list later.
  const v = leaving ? { ...was, a: was.f.from === 'link' ? was.a : { ...was.a, photo: true }, f: { ...was.f, empty: false } } : was;
  const go = (s: string, extra: Partial<State> = {}): State => ({ ...v, sheet: '', ...extra, s, hist: s === v.s ? v.hist : [...v.hist, v.s] });
  const set = (patch: Partial<Answers>, extra: Partial<State> = {}): State => ({ ...v, ...extra, a: { ...v.a, ...patch } });
  const toggle = <X,>(list: X[], x: X) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const x = val as string;
  if (act.startsWith('set:')) {
    const k = act.slice(4) as keyof Answers;
    return set({ [k]: val } as Partial<Answers>, k === 'start' ? { f: { ...v.f, past: false } } : k === 'book' ? { sheet: '' } : {});
  }
  switch (act) {
    // What the live app does outside these screens: said in a note here.
    case 'whatsapp': return { ...v, note: 'WhatsApp opens with your course name and link ready to send.', sheet: 'note' };
    case 'copy': return { ...v, note: 'Link copied.', sheet: 'note' };
    case 'stripe': return { ...v, note: 'Stripe\u2019s own pages open here.', sheet: 'note' };
    case 'booklink': return { ...v, note: `Opens ${v.a.link}`, sheet: 'note' };
    case 'tab': return { ...v, note: 'The organiser app has this screen today.', sheet: 'note' };
    case 'keep': return step(v, 'back');
    case 'join': return go('waiting');
    case 'carry': return go('check', { chain: false });
    case 'throw': return { ...v, sheet: 'throw' };
    case 'go': return go(x, x === 'check' ? { chain: false } : x === 'type' ? { f: { ...v.f, empty: false } } : {});
    case 'edit': return go(SCREEN_OF[x] ?? x, { chain: false });
    case 'back': return { ...v, sheet: '', s: v.hist.at(-1) ?? 'home', hist: v.hist.slice(0, -1) };
    case 'home': return { ...v, s: 'home', hist: [], sheet: '' };
    case 'retry': return { ...v, f: { ...v.f, load: false, slow: false, err: false, off: false } };
    case 'sheet': return { ...v, sheet: x };
    case 'shut': return { ...v, sheet: '' };
    case 'other': return { ...v, note: 'These go to the screens the app has today.', sheet: 'note' };
    case 'note': return { ...v, note: x, sheet: 'note' };
    case 'hand': { const g = gaps(v.a)[0]?.k ?? 'check'; return go(SCREEN_OF[g] ?? g, { chain: g !== 'check', f: { ...v.f, from: '' } }); }
    case 'next': {
      // Saved from Edit goes back to Edit, never to the check page with its Publish.
      if (!v.chain) return v.live ? { ...v, sheet: '', s: 'edit', hist: v.hist.slice(0, v.hist.lastIndexOf('edit')) } : go('check');
      const g = gaps(v.a)[0]?.k;
      return go(g ? SCREEN_OF[g] ?? g : 'check', { chain: !!g });
    }
    case 'read': return go(v.f.signed ? 'read' : 'gate', { f: { ...v.f, from: x as 'flyer' | 'link' } });
    case 'found': {
      // Only empty answers are filled: what the person typed stays.
      const found = READS[v.f.from || 'flyer'] as Partial<Answers>;
      const fill = Object.fromEntries(Object.entries(found).filter(([k]) => JSON.stringify(v.a[k as keyof Answers]) === JSON.stringify(BLANK[k as keyof Answers])));
      const cut = (fill.name?.length ?? 0) > 80;
      if (cut) fill.name = fill.name!.slice(0, 80);
      return { ...v, a: { ...v.a, ...fill, out: {} }, f: { ...v.f, cut }, s: 'check', hist: v.hist.filter((s) => !['read', 'gate', 'gcode'].includes(s)) };
    }
    case 'publish': {
      const g = gaps(v.a)[0]?.k;
      if (v.f.past) return go('many', { chain: false });
      if (g) return go(SCREEN_OF[g] ?? g, { chain: true });
      if (!v.a.book) return { ...v, sheet: 'book' };
      return after(v.f) === 'live' ? golive(v) : go(after(v.f));
    }
    case 'authed': {
      if (x === 'gcode') return { ...v, s: 'read', f: { ...v.f, signed: true }, hist: v.hist.filter((s) => s !== 'gate') };
      const f = { ...v.f, signed: true };
      const to = after(f);
      // Its button said "Next": back to the check page, where Publish puts it live.
      if (to === 'live') return { ...v, s: 'check', sheet: '', chain: false, f, hist: v.hist.filter((s) => !['check', 'email', 'code'].includes(s)) };
      const next = { ...go(to), f };
      return to === 'pick' ? { ...next, hist: next.hist.filter((s) => s !== 'email' && s !== 'code') } : next;
    }
    case 'tg': {
      const k = val as keyof typeof KEYS;
      const out = { ...v.a.out };
      const left = out[k];
      // Answered again since it was left out: the tick leaves the new answer out, never brings the old one back.
      if (left && WHY[k](v.a)) { delete out[k]; return set({ ...left.data, out }); }
      const line = LINES.find((l) => l.k === k)!;
      const data = Object.fromEntries(KEYS[k].map((key) => [key, v.a[key]])) as Partial<Answers>;
      const blank = Object.fromEntries(KEYS[k].filter((key) => key !== 'often').map((key) => [key, BLANK[key]])) as Partial<Answers>;
      return set({ ...blank, out: { ...out, [k]: { text: line.val(v.a), data } } });
    }
    case 'redo': {
      // Takes back only what the read filled in; what the person typed or changed stays.
      const read = READS[v.f.from || 'flyer'] as Partial<Answers>;
      const same = (key: keyof Answers) => [read[key], BLANK[key]].some((y) => JSON.stringify(y) === JSON.stringify(v.a[key]));
      const clear = Object.fromEntries(Object.values(KEYS).filter((keys) => keys.every(same)).flat().map((key) => [key, BLANK[key]])) as Partial<Answers>;
      return go('start', { a: { ...v.a, ...clear, out: {} }, f: { ...v.f, from: '' } });
    }
    case 'resend': return { ...v, f: { ...v.f, resent: true, expired: false, err: false } };
    case 'pagenext': return v.a.pname.trim() === 'Maria' && !v.f.taken ? go('match') : v.a.pname.trim() === 'Sam' ? go('page', { f: { ...v.f, surname: true } }) : go('pic');
    case 'rename': return { ...v, s: 'page', hist: v.hist.filter((s) => s !== 'page'), f: { ...v.f, taken: true, surname: true } };
    case 'golive': return gaps(v.a).length || !v.a.book ? go('check') : golive(v);
    case 'own': return set({ own: true, days2: [] });
    case 'same': return set({ own: false, days: [...v.a.days, ...v.a.days2].sort(), days2: [], t2s: '', t2e: '' });
    case 'day1': return set({ days: toggle(v.a.days, val as number).sort(), days2: v.a.days2.filter((d) => d !== val), odd: {} });
    case 'day2': return set({ days2: toggle(v.a.days2, val as number).sort(), days: v.a.days.filter((d) => d !== val), odd: {} });
    case 'num': return set({ n: Math.min(16, Math.max(2, Number(val))) });
    case 'often': return set({ often: x, odd: {}, skips: [] });
    case 'adddate': return set({ picked: [...v.a.picked, x].sort() }, { sheet: '' });
    case 'drop': return set({ picked: v.a.picked.filter((d) => d !== x) });
    case 'one': return { ...v, sheet: 'one', one: x };
    case 'saveone': {
      const { key, to, usual } = val as { key: string; to: Changed; usual: Changed };
      const odd = { ...v.a.odd };
      if (to.date === usual.date && to.s === usual.s && to.e === usual.e) delete odd[key]; else odd[key] = to;
      return set({ odd }, { sheet: '' });
    }
    case 'unodd': { const odd = { ...v.a.odd }; delete odd[x]; return set({ odd }, { sheet: '' }); }
    case 'skipw': return set({ skips: toggle(v.a.skips, val as number) }, { sheet: '' });
    case 'pickvenue': return set({ venue: (val as Venue).name, q: '' });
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

/** One tap, then put the right course's answers on screen. */
function run(v: State, act: string, val?: unknown): State {
  const n = step(v, act, val);
  const live = n.published && PUB_CASES.includes(onLive(n) ?? '');
  return live === n.live ? n : { ...n, live, a: n.other, other: n.a };
}

/** The courses not finished yet: the one being made first. */
const draftsOf = ({ a, f, published }: State) => (f.empty || (published && !a.name) ? [] : f.many ? MANY_DRAFTS
  : a.name ? [a.name, ...DRAFTS.filter((d) => d !== a.name)].slice(0, f.signed === false ? 1 : 3) : DRAFTS.slice(0, 1))
  .map((name, i) => ({ id: name, name, past: !!f.past && i === 0, keep: !!f.manager }));

function Stage() {
  const [v, setV] = useState(initial);
  const send: P['send'] = (act, val) => { setV((p) => run(p, act, val)); if (!act.startsWith('set:') && ['go', 'edit', 'next', 'back', 'publish', 'golive', 'hand', 'found', 'authed', 'home', 'redo'].includes(act)) scrollTo(0, 0); };
  useEffect(() => {
    // The header is the real one: its "Add event" goes to a page this mockup does not have.
    const add = (e: Event) => { if ((e.target as Element).closest('[data-act="add-event"]')) { e.preventDefault(); e.stopPropagation(); send('go', 'type'); } };
    addEventListener('click', add, true);
    return () => removeEventListener('click', add, true);
  }, []);
  const p: P = { a: v.a, f: v.f, chain: v.chain, sheet: v.sheet, one: v.one, note: v.note, published: v.published, live: v.live, send, today: '2026-12-31', near: VENUES[0], tapToFind: true,
    lists: { venues: v.f.empty ? [] : v.f.many ? MANY_VENUES : VENUES, people: v.f.empty ? [] : v.f.many ? MANY_PEOPLE : PEOPLE, pages: PAGES, drafts: draftsOf(v), link: LINK } };
  const Screen = SCREENS[v.s];
  return (
    <>
      {/* Drawing only: jump to the other kinds of course. */}
      <div data-demo="" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, background: '#222' }}>
        {[['fix-gaps', 'Flyer, signed out'], ['fix-next', 'All filled'], ['fix-publish', 'Has one page'], ['fix-pages', 'Has two pages'], ['fix-past', 'Date over'], ['fix-long', 'Long name'], ['fix-name', 'Name box'], ['fix-price', 'Price box']].map(([k, w]) => (
          <button key={k} type="button" data-demo={k} onClick={() => { location.hash = k; }} style={{ fontSize: 12, color: '#fff', border: '1px solid #888', borderRadius: 6, padding: '6px 8px' }}>{w}</button>
        ))}
      </div>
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
