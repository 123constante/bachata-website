// Prototype only. The real sign-up photo step with a made-up person; the bar at the top taps to every state.
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/index.css';
import DancerAppRoutes from '@/modules/dancer-app/shell/DancerAppRoutes';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';
import { SCREENS, bare, scene, scenesFor, screen, type ScreenId } from './fake';
import { picture, pictureFile } from './pictures';

// The dancer app photo screen reads the picked file and saves through these; both are made up here.
photoScreenDeps.decode = (async () => ({ source: picture(scene.picture), w: 1024, h: 1024, rawW: 1024, rawH: 1024, orientation: 1, release: () => undefined, close: () => undefined })) as unknown as typeof photoScreenDeps.decode;
if (scene.offline) Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnWindowFocus: false } } });

/* ---------- taps the drawing makes for you ---------- */

const test = (id: string) => `[data-testid="${id}"]`;
/** One uploader on every screen, so one set of things to tap. */
const INPUT = test('face-input');
const ready = (sel: string) => new Promise<HTMLElement>((ok) => {
  const t = setInterval(() => { const el = document.querySelector<HTMLElement>(sel); if (el) { clearInterval(t); ok(el); } }, 50);
});
const pause = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
const tap = async (id: string) => (await ready(test(id))).click();

async function pick() {
  const input = (await ready(INPUT)) as HTMLInputElement;
  const bag = new DataTransfer();
  bag.items.add(scene.wrongFile ? new File(['These are my notes, not a photo.'], 'notes.txt', { type: 'text/plain' }) : await pictureFile(scene.picture));
  input.files = bag.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  if (!scene.wrongFile && scene.stop !== 'crop') { await pause(300); await tap('face-next'); }
}

/** Opens the screen on the chosen state: picks the made-up photo and taps on as far as that state needs. */
async function drive() {
  if (scene.stop === 'pick') return;
  await pick();
  if (scene.twice) { await ready(test('face-refusal')); await pause(600); await pick(); }
  if (scene.couple) (await ready(`${test('couple-tick')} input`)).click();
  if (scene.then) { if (scene.then === 'face-keep') await ready(test('face-keep')); await tap(scene.then); }
  // "Use this photo" is off while the background is being removed.
  if (scene.use) (await ready(`${test('face-use')}:not([disabled])`)).click();
}

/* ---------- the bar that taps to each screen and state ---------- */

const go = (s: ScreenId, id: string, hide = false) => { location.hash = `${s}/${id}${hide ? '/bare' : ''}`; location.reload(); };

function Picker() {
  const list = scenesFor(screen);
  const at = Math.max(0, list.findIndex((s) => s.id === scene.id));
  const step = (by: number) => go(screen, list[(at + by + list.length) % list.length].id);
  const groups = [...new Set(list.map((s) => s.group))];
  const arrow = { width: 44, height: 44, flexShrink: 0, borderRadius: 8, background: '#333', color: '#fff', fontSize: 20, fontWeight: 700 } as const;
  const pick = { flex: '1 1 0', minWidth: 0, height: 44, borderRadius: 8, padding: '0 6px', fontSize: 13, fontWeight: 700, background: '#fff', color: '#111' } as const;
  // Hidden: the screen has the whole phone, as on the live site. One small button brings the bar back.
  if (bare) {
    return <button type="button" data-testid="state-picker-show" aria-label="Show the bar" onClick={() => go(screen, scene.id)} style={{ position: 'fixed', top: 4, right: 4, zIndex: 9999, width: 44, height: 44, borderRadius: 22, background: 'rgba(17, 17, 17, 0.55)', color: '#fff', fontSize: 18, fontWeight: 700 }}>&equiv;</button>;
  }
  return (
    <nav data-testid="state-picker" style={{ background: '#111', color: '#fff', padding: 8, fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', gap: 4 }}>
        <button type="button" aria-label="Previous state" onClick={() => step(-1)} style={arrow}>&lsaquo;</button>
        <select aria-label="State" value={scene.id} onChange={(e) => go(screen, e.target.value)} style={pick}>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {list.filter((s) => s.group === g).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </optgroup>
          ))}
        </select>
        <button type="button" aria-label="Next state" onClick={() => step(1)} style={arrow}>&rsaquo;</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
        <p style={{ flex: '1 1 0', minWidth: 0, margin: '0 2px', fontSize: 12, lineHeight: '16px' }}>
          <b>{at + 1} of {list.length}.</b> {scene.rule} <span style={{ opacity: 0.7 }}>({SCREENS.find((s) => s.id === screen)?.where})</span>
        </p>
        <button type="button" onClick={() => go(screen, scene.id, true)} style={{ ...arrow, width: 'auto', padding: '0 10px', fontSize: 12 }}>Hide bar</button>
      </div>
    </nav>
  );
}

/* ---------- the screen ---------- */

const Screen = () => <MemoryRouter initialEntries={['/app/welcome']}><Routes><Route path="/app/*" element={<DancerAppRoutes />} /></Routes></MemoryRouter>;

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <Picker />
    <Screen />
  </QueryClientProvider>,
);
void drive();
