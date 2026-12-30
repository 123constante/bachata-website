// Pieces the inbox screens share. They show what they are given and hold nothing of their own.
import type { CSSProperties, ReactNode } from 'react';
import { flyerArt, type InboxState, type Item } from './data';

export type ScreenProps = {
  state: InboxState;
  set: (next: InboxState) => void;
  /** Leaves the inbox for another part of the app. */
  leave: (to: 'event' | 'editor' | 'pictures' | 'venue' | 'create') => void;
};

export const TONE: Record<Item['tone'], string> = { '': 'p3-tag-finished', red: 'p3-tag-cancel', amb: 'p3-tag-warn', grn: 'p3-tag-live' };
export const BLOCK: CSSProperties = { width: '100%', display: 'block' };
export const BIG: CSSProperties = { fontSize: 20, fontWeight: 800, lineHeight: 1.15, color: 'var(--fg)', overflowWrap: 'anywhere' };
const LEFT: CSSProperties = { alignSelf: 'flex-start', textAlign: 'left', padding: 0 };

export const Pic = ({ title, hue, width }: { title: string; hue: number; width?: number }) => (
  <img src={flyerArt(title, hue)} alt="Made-up flyer" style={{ ...BLOCK, width: width ?? '100%', flex: 'none', borderRadius: 10 }} />
);

export const TextLink = ({ onClick, children, danger }: { onClick: () => void; children: ReactNode; danger?: boolean }) => (
  <button type="button" className={`p3-link${danger ? ' p3-danger-t' : ''}`} style={LEFT} onClick={onClick}>{children}</button>
);

export function Btn({ children, onClick, line, red, disabled }: { children: ReactNode; onClick: () => void; line?: boolean; red?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className={`p3-btn${line ? ' p3-btn-line' : ''}${red ? ' p3-btn-danger' : ''}`} style={{ width: '100%', minHeight: 50 }} disabled={disabled} onClick={onClick}>{children}</button>
  );
}

/** The buttons that save, held at the bottom of the screen. `why` says what is still missing. */
export function Bar({ children, why }: { children: ReactNode; why?: string }) {
  return (
    <div className="p3-tray" style={{ gap: 8, paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}>
      {children}
      {why && <p className="p3-note" style={{ textAlign: 'center' }}>{why}</p>}
    </div>
  );
}

export const Toast = ({ msg }: { msg: string }) => (msg ? <p className="p3-tag-live" role="status" style={{ margin: 0, borderRadius: 12, padding: '8px 12px', fontSize: 14, fontWeight: 600 }}>{msg}</p> : null);

export function Top({ onBack, onBin, middle, back = 'Inbox' }: { onBack: () => void; onBin?: () => void; middle?: string; back?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <TextLink onClick={onBack}>&lsaquo; {back}</TextLink>
      {middle && <span className="p3-note">{middle}</span>}
      {onBin && <TextLink danger onClick={onBin}>Bin</TextLink>}
    </div>
  );
}

/** A tappable list row. */
export function Pick({ title, sub, tag, onClick, on }: { title: string; sub?: string; tag?: string; onClick: () => void; on?: boolean }) {
  return (
    <li className="p3-row">
      <button type="button" className="p3-date-btn" style={{ padding: 0, width: '100%', textAlign: 'left' }} aria-pressed={on} onClick={onClick}>
        <span className="p3-grow">
          <span className="p3-row-t" style={BLOCK}>{on ? <>&#10003; </> : null}{title}</span>
          {sub && <span className="p3-row-s" style={BLOCK}>{sub}</span>}
          {tag && <span className="p3-tag p3-tag-warn">{tag}</span>}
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

export const Box = ({ mark, on }: { mark?: boolean; on: boolean }) => (
  <span aria-hidden="true" data-mark={mark} style={{ width: 26, height: 26, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 7, fontWeight: 800, border: `2px solid ${on ? 'var(--fg)' : 'var(--line-strong)'}`, background: on ? 'var(--fg)' : 'transparent', color: '#fff' }}>{on ? <>&#10003;</> : null}</span>
);
