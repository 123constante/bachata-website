// Pieces the inbox screens share. They show what they are given and hold nothing of their own.
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { Tone } from './inboxApi';

export const TONE: Record<Tone, string> = { '': 'p3-tag-finished', red: 'p3-tag-cancel', amb: 'p3-tag-warn', grn: 'p3-tag-live' };
export const BLOCK: CSSProperties = { width: '100%', display: 'block' };
export const BIG: CSSProperties = { fontSize: 20, fontWeight: 800, lineHeight: 1.15, color: 'var(--fg)', overflowWrap: 'anywhere' };
const LEFT: CSSProperties = { alignSelf: 'flex-start', textAlign: 'left', padding: 0 };

/** The small picture on a row. No picture, or one that cannot be opened: an empty box the same width. */
export const Thumb = ({ src, title }: { src?: string; title: string }) =>
  src
    ? <img loading="lazy" decoding="async" className="p3-thumb" style={{ width: 48, height: 'auto' }} src={src} alt={title ? `Flyer: ${title}` : ''} />
    : <span aria-hidden="true" className="p3-thumb p3-thumb-none" style={{ width: 48, height: 64 }} />;

export const TextLink = ({ onClick, children, danger, disabled, label, end }: { onClick: () => void; children: ReactNode; danger?: boolean; disabled?: boolean; label?: string; end?: boolean }) => (
  <button type="button" className={`p3-link${danger ? ' p3-danger-t' : ''}`} style={{ ...LEFT, minHeight: 44, minWidth: 44, ...(end ? { justifyContent: 'flex-end' } : null) }} disabled={disabled} aria-label={label} onClick={onClick}>{children}</button>
);

export const Toast = ({ msg }: { msg: string }) => (msg ? <p className="p3-tag-live" role="status" style={{ margin: 0, borderRadius: 12, padding: '8px 12px', fontSize: 14, fontWeight: 600 }}>{msg}</p> : null);

/** Something did not work: said plainly, next to what it was about. */
export const Problem = ({ msg }: { msg: string }) => (msg ? <p className="p3-tag-warn" role="alert" style={{ margin: 0, borderRadius: 12, padding: '8px 12px', fontSize: 14, fontWeight: 600 }}>{msg}</p> : null);

/** The whole picture, never cropped. None, or a link that stopped working: a box that says so. */
export function Pic({ src, title, none = 'No picture' }: { src?: string; title: string; none?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return src && src !== broken
    ? <img loading="lazy" decoding="async" src={src} alt={title ? `Flyer: ${title}` : 'Flyer'} style={{ ...BLOCK, height: 'auto', borderRadius: 10 }} onError={() => setBroken(src)} />
    : <span className="p3-thumb-none p3-note" style={{ ...BLOCK, borderRadius: 10, padding: '32px 8px', textAlign: 'center' }}>{src ? 'The picture did not load' : none}</span>;
}

export function Btn({ children, onClick, line, red, disabled }: { children: ReactNode; onClick: () => void; line?: boolean; red?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className={`p3-btn${line ? ' p3-btn-line' : ''}${red ? ' p3-btn-danger' : ''}`} style={{ width: '100%', minHeight: 50 }} disabled={disabled} onClick={onClick}>{children}</button>
  );
}

/** The buttons that save, held at the bottom of the screen. `why` says what is still missing, `problem` what just went wrong. */
export function Bar({ children, why, problem = '' }: { children: ReactNode; why?: string; problem?: string }) {
  return (
    <div className="p3-tray" style={{ gap: 8, paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}>
      <Problem msg={problem} />
      {children}
      {why && <p className="p3-note" style={{ textAlign: 'center' }}>{why}</p>}
    </div>
  );
}

export function Top({ onBack, onBin, middle, back = 'Inbox', busy }: { onBack: () => void; onBin?: () => void; middle?: string; back?: string; busy?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <TextLink onClick={onBack}>&lsaquo; {back}</TextLink>
      {middle && <span className="p3-note">{middle}</span>}
      {onBin && <TextLink danger end disabled={busy} onClick={onBin}>Bin</TextLink>}
    </div>
  );
}

/** A tappable list row. */
export function Pick({ title, sub, onClick, disabled, on }: { title: string; sub?: string; onClick: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <li className="p3-row">
      <button type="button" className="p3-date-btn" style={{ padding: 0, width: '100%', minHeight: 44, textAlign: 'left' }} disabled={disabled} aria-pressed={on} onClick={onClick}>
        <span className="p3-grow" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <span className="p3-row-t" style={BLOCK}>{on ? <>&#10003; </> : null}{title}</span>
          {sub && <span className="p3-row-s" style={BLOCK}>{sub}</span>}
        </span>
      </button>
    </li>
  );
}

/** A choice in a small grid: black when chosen. */
export function Opt({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`p3-btn${on ? '' : ' p3-btn-line'}`} style={{ width: '100%', minHeight: 48, borderRadius: 14, padding: '6px 8px', fontSize: 15 }} aria-pressed={on} onClick={onClick}>{children}</button>
  );
}

export const Box = ({ on }: { on: boolean }) => (
  <span aria-hidden="true" style={{ width: 26, height: 26, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 7, fontWeight: 800, border: `2px solid ${on ? 'var(--fg)' : 'var(--line-strong)'}`, background: on ? 'var(--fg)' : 'transparent', color: '#fff' }}>{on ? <>&#10003;</> : null}</span>
);
