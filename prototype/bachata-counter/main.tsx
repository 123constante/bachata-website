// Prototype only: the new page with made-up playing states, and the two links into it.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@/index.css';
import '@fontsource-variable/inter';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import LearnBachataLondon from '@/pages/seo/LearnBachataLondon';
import Classes from '@/pages/Classes';
import { BachataCounterScreen } from '@/modules/bachata-counter/BachataCounterScreen';
import { COPY } from '@/modules/bachata-counter/content';
import type { CounterView } from '@/modules/bachata-counter/CounterScreen';

type Kind = CounterView['parts'][number]['kind'];

const P = (name: string, kind: Kind, counts: number, number?: number) => ({ name, kind, counts, number });
const DARDOS = [P('Intro', 'intro', 32), P('Verse', 'verse', 64), P('Pre-chorus', 'pre-chorus', 32, 1), P('Chorus', 'chorus', 64, 1), P('Mambo', 'mambo', 36, 1), P('Pre-chorus', 'pre-chorus', 32, 2), P('Chorus', 'chorus', 64, 2), P('Mambo', 'mambo', 32, 2), P('Interlude', 'bridge', 16), P('Bridge', 'bridge', 24), P('Chorus', 'chorus', 64, 3), P('Outro', 'outro', 48)];
const ESA = [P('Intro', 'intro', 64), P('Interlude', 'bridge', 32, 1), P('Verse', 'verse', 200, 1), P('Interlude', 'bridge', 72, 2), P('Mambo', 'mambo', 104, 1), P('Mambo', 'mambo', 72, 2), P('Verse', 'verse', 80, 2), P('Interlude', 'bridge', 80, 3), P('Verse', 'verse', 40, 3), P('Outro', 'outro', 16)];
const BASE: CounterView = {
  songId: 'dardos', title: 'Dardos', by: 'Romeo Santos & Prince Royce', bpm: 127, elapsed: '0:00', length: '4:13', parts: DARDOS, partIndex: 0, phraseIndex: 0, phrases: 4,
  count: null, idleWord: 'Press play', state: 'ready', loop: false, message: '', problem: false, head: 0,
  songs: [{ id: 'dardos', name: 'Dardos', by: 'Romeo Santos & Prince Royce', bpm: 127 }, { id: 'esa-mujer', name: 'Esa Mujer', by: 'Luis Vargas', bpm: 166 }],
};
const ESA_VIEW: CounterView = { ...BASE, songId: 'esa-mujer', title: 'Esa Mujer', by: 'Luis Vargas', bpm: 166, length: '4:40', parts: ESA, phrases: 8 };
const SONGS: Record<string, CounterView> = { dardos: BASE, 'esa-mujer': ESA_VIEW };
const CASES = [
  { k: 'ready', label: 'First open', view: BASE },
  { k: 'load', label: 'Loading', view: { ...BASE, state: 'loading' as const, idleWord: 'Loading', message: 'Loading the song\u2026' } },
  { k: 'first', label: 'First play', view: { ...BASE, state: 'playing' as const, count: 1, message: COPY.soundTip } },
  { k: 'play', label: 'Playing', view: { ...BASE, state: 'playing' as const, elapsed: '1:08', partIndex: 3, phrases: 8, phraseIndex: 2, count: 1, head: 28.3 } },
  { k: 'short', label: 'Short 8-count', view: { ...BASE, state: 'playing' as const, elapsed: '1:46', partIndex: 4, phrases: 5, phraseIndex: 4, count: 1, head: 44.1, loop: true, message: 'Looping Mambo 1.' } },
  { k: 'paused', label: 'Paused', view: { ...BASE, elapsed: '1:08', partIndex: 3, phrases: 8, phraseIndex: 2, count: 5, head: 29.1 } },
  { k: 'fail', label: 'No signal', view: { ...BASE, message: 'The song didn\u2019t load. Check your internet, then press play to try again.', problem: true } },
  { k: 'esa', label: 'Song 2', view: ESA_VIEW },
  { k: 'learn', label: 'Link: Learn', view: BASE },
  { k: 'classes', label: 'Link: Classes', view: BASE },
];

// Made-up movement only: the real page takes all of this from the song's own clock.
const before = (o: CounterView, part: number) => o.parts.slice(0, part).reduce((n, p) => n + p.counts, 0);
const at = (o: CounterView, part: number, phrase = 0, count = 1): CounterView => ({
  ...o, partIndex: part, phraseIndex: phrase, phrases: Math.ceil(o.parts[part].counts / 8), count,
  head: ((before(o, part) + phrase * 8 + count - 1) / before(o, o.parts.length)) * 100,
});
const quiet = (o: CounterView): CounterView => ({ ...o, message: '', problem: false });
const step = (o: CounterView): CounterView => {
  const left = o.parts[o.partIndex].counts - o.phraseIndex * 8;
  if ((o.count ?? 0) < Math.min(8, left)) return at(o, o.partIndex, o.phraseIndex, (o.count ?? 0) + 1);
  if (left > 8) return at(o, o.partIndex, o.phraseIndex + 1);
  if (o.loop) return at(o, o.partIndex);
  if (o.partIndex + 1 < o.parts.length) return at(o, o.partIndex + 1);
  return { ...o, state: 'ready', count: null, idleWord: 'End', message: 'End of the song. Press play to start again.' };
};

const Page = ({ start }: { start: CounterView }) => {
  const [v, setV] = useState(start);
  useEffect(() => {
    if (v.state !== 'playing') return;
    const t = setInterval(() => setV(step), Math.round(60000 / v.bpm));
    return () => clearInterval(t);
  }, [v.state, v.bpm]);
  return (
    <BachataCounterScreen view={v}
      onPlay={() => setV((o) => (o.state === 'playing' ? { ...o, state: 'ready' } : { ...quiet(o.idleWord === 'End' ? at(o, 0) : o), state: 'playing', idleWord: 'Press play', count: o.count ?? 1, message: o.count === null && o.idleWord !== 'End' ? COPY.soundTip : '' }))}
      onLoop={() => setV((o) => ({ ...o, loop: !o.loop, problem: false, message: o.loop ? 'Loop off. The song plays on.' : `Looping ${o.parts[o.partIndex].name}${o.parts[o.partIndex].number ? ` ${o.parts[o.partIndex].number}` : ''}.` }))}
      onPart={(i) => setV((o) => at(quiet(o), i))}
      onPrev={() => setV((o) => at(quiet(o), Math.max(0, o.partIndex - 1)))}
      onNext={() => setV((o) => (o.partIndex + 1 < o.parts.length ? at(quiet(o), o.partIndex + 1) : { ...o, problem: false, message: 'This is the last part.' }))}
      onSong={(id) => setV((o) => (id === o.songId || !SONGS[id] ? o : SONGS[id]))} />
  );
};

// The link line as it will sit under each page's first paragraph.
function addLink(): boolean {
  const h1 = document.querySelector('#page h1');
  if (!h1) return false;
  const after = h1.parentElement!.querySelector('p') ?? h1;
  const p = document.createElement('p');
  p.id = 'bc-link';
  p.className = 'text-sm mt-2';
  p.innerHTML = 'Not sure of the count? <a href="#" class="text-primary underline">Try the bachata counter</a>.';
  after.after(p);
  return true;
}

const App = () => {
  const [k, setK] = useState(() => new URLSearchParams(location.search).get('k') ?? 'ready');
  const c = CASES.find((x) => x.k === k) ?? CASES[0];
  useEffect(() => {
    if (k !== 'learn' && k !== 'classes') return;
    const t = setInterval(() => { if (addLink()) clearInterval(t); }, 100);
    return () => clearInterval(t);
  }, [k]);
  return (
    <>
      <QueryClientProvider key={k} client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[k === 'learn' ? '/learn-bachata-london' : k === 'classes' ? '/classes' : '/bachata-counter']}>
          <CityProvider>
            <AppChrome><div id="page">{k === 'learn' ? <LearnBachataLondon /> : k === 'classes' ? <Classes /> : <Page start={c.view} />}</div></AppChrome>
          </CityProvider>
        </MemoryRouter>
      </QueryClientProvider>
      <div id="kinds" style={{ position: 'relative', zIndex: 100, display: 'flex', flexWrap: 'wrap', gap: 4, padding: 6, background: '#fff' }}>
        <span style={{ width: '100%', fontSize: 12, color: '#222' }}>Mockup buttons (not part of the page):</span>
        {CASES.map((x) => (
          <button key={x.k} data-k={x.k} onClick={() => { setK(x.k); window.scrollTo(0, 0); }}
            style={{ minHeight: 36, padding: '0 8px', borderRadius: 6, border: '1px solid #888', fontSize: 12, background: x.k === k ? '#222' : '#fff', color: x.k === k ? '#fff' : '#222' }}>
            {x.label}
          </button>
        ))}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
