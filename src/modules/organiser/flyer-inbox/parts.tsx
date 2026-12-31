// Pieces the inbox screens share. They show what they are given and hold nothing of their own.
import type { CSSProperties, ReactNode } from 'react';
import type { Tone } from './inboxApi';

export const TONE: Record<Tone, string> = { '': 'p3-tag-finished', red: 'p3-tag-cancel', amb: 'p3-tag-warn', grn: 'p3-tag-live' };
const LEFT: CSSProperties = { alignSelf: 'flex-start', textAlign: 'left', padding: 0 };

/** The small picture on a row. No picture, or one that cannot be opened: an empty box the same width. */
export const Thumb = ({ src, title }: { src?: string; title: string }) =>
  src
    ? <img loading="lazy" decoding="async" className="p3-thumb" style={{ width: 48, height: 'auto' }} src={src} alt={title ? `Flyer: ${title}` : ''} />
    : <span aria-hidden="true" className="p3-thumb p3-thumb-none" style={{ width: 48, height: 64 }} />;

export const TextLink = ({ onClick, children, danger, disabled, label }: { onClick: () => void; children: ReactNode; danger?: boolean; disabled?: boolean; label?: string }) => (
  <button type="button" className={`p3-link${danger ? ' p3-danger-t' : ''}`} style={{ ...LEFT, minHeight: 44, minWidth: 44 }} disabled={disabled} aria-label={label} onClick={onClick}>{children}</button>
);

export const Toast = ({ msg }: { msg: string }) => (msg ? <p className="p3-tag-live" role="status" style={{ margin: 0, borderRadius: 12, padding: '8px 12px', fontSize: 14, fontWeight: 600 }}>{msg}</p> : null);

/** Something did not work: said plainly, next to what it was about. */
export const Problem = ({ msg }: { msg: string }) => (msg ? <p className="p3-tag-warn" role="alert" style={{ margin: 0, borderRadius: 12, padding: '8px 12px', fontSize: 14, fontWeight: 600 }}>{msg}</p> : null);
