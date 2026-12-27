// Prototype only. Made-up people drawn on a canvas: no real photo of anyone is used.
export type PictureKind = 'front' | 'side' | 'back' | 'far' | 'cut' | 'view' | 'group' | 'couple' | 'couple-far' | 'crowd' | 'toon';

type Pose = 'front' | 'side' | 'back';
const SKIN = '#e8b48c';

function person(g: CanvasRenderingContext2D, x: number, y: number, r: number, pose: Pose, hair = '#3a2317', shirt = '#3b6ea8') {
  const dot = (cx: number, cy: number, rad: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill(); };
  // shoulders
  g.fillStyle = shirt;
  g.beginPath(); g.ellipse(x, y + r * 2.75, r * 1.75, r * 1.55, 0, Math.PI, Math.PI * 2); g.fill();
  g.fillRect(x - r * 1.75, y + r * 2.7, r * 3.5, r * 4);
  g.fillStyle = SKIN; g.fillRect(x - r * 0.32, y + r * 0.7, r * 0.64, r * 0.7);
  if (pose === 'back') { dot(x, y, r, hair); g.fillStyle = hair; g.fillRect(x - r * 0.9, y, r * 1.8, r * 1.1); return; }
  if (pose === 'side') {
    dot(x + r * 0.22, y - r * 0.08, r, hair);
    dot(x - r * 0.18, y + r * 0.1, r * 0.84, SKIN);
    dot(x - r, y + r * 0.2, r * 0.2, SKIN);
    dot(x - r * 0.62, y - r * 0.02, r * 0.09, '#222');
    g.strokeStyle = '#8a3b2a'; g.lineWidth = r * 0.07; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - r * 0.92, y + r * 0.56); g.lineTo(x - r * 0.58, y + r * 0.58); g.stroke();
    return;
  }
  dot(x, y, r, SKIN);
  g.fillStyle = hair; g.beginPath(); g.arc(x, y - r * 0.08, r * 1.04, Math.PI, Math.PI * 2); g.fill();
  dot(x - r * 0.36, y + r * 0.08, r * 0.09, '#222');
  dot(x + r * 0.36, y + r * 0.08, r * 0.09, '#222');
  g.strokeStyle = '#8a3b2a'; g.lineWidth = r * 0.07; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y + r * 0.3, r * 0.42, 0.25, Math.PI - 0.25); g.stroke();
}

function toon(g: CanvasRenderingContext2D) {
  const ring = (x: number, y: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke(); };
  g.fillStyle = '#ffd84d'; g.fillRect(0, 0, 1024, 1024);
  g.lineWidth = 16; g.strokeStyle = '#111';
  ring(512, 1180, 420, '#c2378c');
  ring(512, 500, 280, '#f5c9a8');
  g.fillStyle = '#7a3fd1'; g.beginPath(); g.arc(512, 440, 296, Math.PI, Math.PI * 2); g.closePath(); g.fill(); g.stroke();
  ring(410, 520, 74, '#fff'); ring(614, 520, 74, '#fff');
  g.fillStyle = '#111'; g.beginPath(); g.arc(410, 530, 36, 0, Math.PI * 2); g.arc(614, 530, 36, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(512, 610, 104, 0.2, Math.PI - 0.2); g.stroke();
}

/** One made-up picture, 1024 x 1024. */
export function picture(kind: PictureKind, bg?: string): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = el.height = 1024;
  const g = el.getContext('2d')!;
  if (kind === 'toon') { toon(g); return el; }
  const sky = g.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, '#c9d6dd'); sky.addColorStop(1, '#aebfc8');
  g.fillStyle = bg ?? sky; g.fillRect(0, 0, 1024, 1024);
  switch (kind) {
    case 'front': person(g, 512, 440, 215, 'front'); break;
    case 'side': person(g, 530, 440, 215, 'side'); break;
    case 'back': person(g, 512, 440, 215, 'back'); break;
    case 'far': person(g, 512, 470, 62, 'front'); break;
    case 'cut': person(g, 70, 440, 215, 'front'); break;
    case 'view':
      g.fillStyle = '#f5b942'; g.beginPath(); g.arc(760, 260, 110, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4c7a5a'; g.beginPath(); g.moveTo(0, 1024); g.lineTo(330, 480); g.lineTo(540, 800); g.lineTo(700, 590); g.lineTo(1024, 1024); g.fill();
      break;
    case 'group':
      person(g, 200, 500, 105, 'front', '#111', '#c2378c');
      person(g, 512, 470, 115, 'front');
      person(g, 824, 500, 105, 'front', '#7a4a21', '#2fa35c');
      break;
    case 'couple':
      person(g, 330, 470, 150, 'front');
      person(g, 700, 470, 150, 'front', '#111', '#c2378c');
      break;
    case 'couple-far':
      person(g, 360, 470, 165, 'front');
      person(g, 820, 360, 44, 'front', '#111', '#c2378c');
      break;
    case 'crowd':
      person(g, 150, 520, 80, 'front', '#7a4a21', '#2fa35c');
      person(g, 390, 480, 95, 'front');
      person(g, 640, 480, 95, 'front', '#111', '#c2378c');
      person(g, 880, 520, 80, 'front', '#5b3a8a', '#d98a2b');
      break;
  }
  return el;
}

export const pictureUrl = (kind: PictureKind): string => picture(kind).toDataURL('image/jpeg', 0.85);
export const pictureBlob = (kind: PictureKind, bg?: string): Promise<Blob> => new Promise((ok) => picture(kind, bg).toBlob((b) => ok(b!), 'image/jpeg', 0.9));
export const pictureFile = async (kind: PictureKind): Promise<File> => new File([await pictureBlob(kind)], 'me.jpg', { type: 'image/jpeg' });
