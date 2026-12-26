// Prototype only. The real app frame and photo screen; the face check is faked to give each new refusal.
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/index.css';
import DancerAppRoutes from '@/modules/dancer-app/shell/DancerAppRoutes';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';

type Case = 'turned' | 'drawn';
const which: Case = location.hash === '#drawn' ? 'drawn' : 'turned';

/** A made-up face, drawn here: side on for "turned", a cartoon for "drawn". */
function picture(c: Case): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = el.height = 1024;
  const g = el.getContext('2d')!;
  const dot = (x: number, y: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = c === 'drawn' ? '#ffd84d' : '#c9d6dd';
  g.fillRect(0, 0, 1024, 1024);
  dot(512, 1150, 420, '#3b6ea8');
  dot(512, 470, 270, '#e8b48c');
  g.fillStyle = '#3a2a1c'; g.beginPath(); g.arc(c === 'drawn' ? 512 : 540, 440, 285, Math.PI * (c === 'drawn' ? 1 : 0.95), Math.PI * (c === 'drawn' ? 2 : 2.35)); g.fill();
  if (c === 'drawn') {
    dot(415, 480, 70, '#fff'); dot(610, 480, 70, '#fff'); dot(415, 490, 34, '#222'); dot(610, 490, 34, '#222');
    g.lineWidth = 16; g.strokeStyle = '#111'; g.beginPath(); g.arc(512, 470, 270, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(512, 570, 100, 0.2, Math.PI - 0.2); g.stroke();
  } else {
    dot(245, 500, 60, '#e8b48c'); dot(350, 440, 24, '#222');
    g.lineWidth = 16; g.strokeStyle = '#8a3b2a'; g.beginPath(); g.moveTo(270, 600); g.lineTo(380, 610); g.stroke();
  }
  return el;
}

const file = () => new Promise<File>((ok) => picture(which).toBlob((b) => ok(new File([b!], 'me.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.9));

photoScreenDeps.decode = (async () => ({ source: picture(which), w: 1024, h: 1024, rawW: 1024, rawH: 1024, orientation: 1, release: () => undefined, close: () => undefined })) as unknown as typeof photoScreenDeps.decode;
photoScreenDeps.frame = (async () => ({ kind: 'refused', reason: which })) as unknown as typeof photoScreenDeps.frame;

const ready = (sel: string) => new Promise<HTMLElement>((ok) => {
  const t = setInterval(() => { const el = document.querySelector<HTMLElement>(sel); if (el) { clearInterval(t); ok(el); } }, 50);
});

/** Picks the made-up photo and taps Next, so the page opens on the refusal. */
async function drive() {
  const input = (await ready('[data-testid="photo-input-library"]')) as HTMLInputElement;
  const bag = new DataTransfer();
  bag.items.add(await file());
  input.files = bag.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  (await ready('[data-testid="photo-crop-done"]')).click();
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <nav style={{ display: 'flex', gap: 8, padding: 8, background: '#111' }}>
      {([['turned', 'Turned away'], ['drawn', 'Drawing or AI']] as const).map(([c, label]) => (
        <button key={c} type="button" onClick={() => { location.hash = c; location.reload(); }} style={{ flex: 1, height: 36, borderRadius: 8, fontSize: 14, fontWeight: 700, background: which === c ? '#fff' : '#333', color: which === c ? '#111' : '#fff' }}>{label}</button>
      ))}
    </nav>
    <MemoryRouter initialEntries={['/app/me/photo']}>
      <Routes><Route path="/app/*" element={<DancerAppRoutes />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
void drive();
