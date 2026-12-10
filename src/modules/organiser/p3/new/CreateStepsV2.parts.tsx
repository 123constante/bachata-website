import { useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { flags } from '@/lib/featureFlags';
import { P3PushedShell } from '../you/surface';
import { P3_PATHS } from '../shell/paths';
import { COPY, KINDS, afterKind, backOf, parseStoredDraft, DRAFT_STORE_KEY, type CreateKind, type KindInfo } from './model';
import { LANDED_PARAM, forgetStoredDraft } from './useCreateSave';
import { FlyerStart } from './FlyerStart';
import { flyerReaderOn, forgetFlyerHandoff } from './useFlyerRead';

/** Look tokens of the Events tab (docs/design/organiser-look-arc.md), light only, px sizes (phone html is ~13.5px). */
export const LOOK = { line: '#e4dbd2', muted: '#5f5248', accent: '#f0703a', ink: '#1d0a03', accentText: '#a8461a' } as const;
export const headline: CSSProperties = { fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0, color: LOOK.ink };
export const sub: CSSProperties = { fontSize: 16, color: LOOK.muted, margin: 0 };
export const bigBtn: CSSProperties = { width: '100%', minHeight: 52, borderRadius: 15, fontSize: 17, fontWeight: 600, background: LOOK.accent, color: LOOK.ink, border: 0, cursor: 'pointer' };
export const quietBtn: CSSProperties = { ...bigBtn, background: '#fff', border: `1px solid ${LOOK.line}`, color: LOOK.ink };
export const whyLine: CSSProperties = { fontSize: 14, color: LOOK.muted, margin: 0 };

export const fieldLabel: CSSProperties = { fontSize: 13, color: LOOK.muted, display: 'block', marginBottom: 6 };
export const fieldInput: CSSProperties = { width: '100%', minHeight: 52, borderRadius: 15, border: `1px solid ${LOOK.line}`, background: '#fff', color: LOOK.ink, fontSize: 17, padding: '0 16px', boxSizing: 'border-box' };
export const problemLine: CSSProperties = { fontSize: 14, color: LOOK.accentText, margin: '6px 0 0' };

/** A labelled field in the new look: label 13px above, the control, then an optional note line. */
export function Field({ label, htmlFor, note, children }: { label: string; htmlFor?: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} style={fieldLabel}>{label}</label>
      {children}
      {note}
    </div>
  );
}

/** A choice tile (selected = 2px accent border), as the step 1 kind tiles. */
export function ChoiceTile({ title, hint, selected, onClick, disabled, testId }: { title: string; hint: string; selected: boolean; onClick: () => void; disabled?: boolean; testId: string }) {
  return (
    <button type="button" aria-pressed={selected} disabled={disabled} onClick={onClick} data-testid={testId}
      style={{ textAlign: 'left', minHeight: 64, padding: '12px 16px', borderRadius: 15, background: '#fff', color: LOOK.ink, cursor: 'pointer',
        border: selected ? `2px solid ${LOOK.accent}` : `1px solid ${LOOK.line}` }}>
      <span style={{ display: 'block', fontSize: 17, fontWeight: 700 }}>{title}</span>
      <span style={{ display: 'block', fontSize: 13, color: LOOK.muted }}>{hint}</span>
    </button>
  );
}

/** A tappable summary row in the field look: label above, today's value, the action on the right. */
export function LookRow({ title, value, action, onClick, testId, disabled }: { title: string; value: string; action: string; onClick: () => void; testId: string; disabled: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-testid={testId}
      style={{ ...fieldInput, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, textAlign: 'left', padding: '8px 16px', cursor: 'pointer' }}>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13, color: LOOK.muted }}>{title}</span>
        <span style={{ display: 'block', fontSize: 17 }}>{value}</span>
      </span>
      <span style={{ fontSize: 16, color: LOOK.accentText, flexShrink: 0 }}>{action}</span>
    </button>
  );
}

export function Shell({ title, back, end, children, testId }: { title: string; back: { to: string; label: string }; end?: ReactNode; children: ReactNode; testId: string }) {
  return (
    <P3PushedShell title={title} back={back} topBarEnd={end} testId={testId}>
      <div className="p3-stack p3-new-flow" data-testid="p3-steps-look" style={{ background: '#fff', color: LOOK.ink, gap: 20 }}>{children}</div>
    </P3PushedShell>
  );
}

export function storedDraft() {
  try { return parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY)); } catch { return null; }
}

const MAIN: CreateKind[] = ['one_date', 'weekly', 'workshop'];
const MORE: CreateKind[] = ['monthly', 'class_party', 'other_dates', 'course', 'festival', 'online'];
const MAIN_LABEL: Partial<Record<CreateKind, string>> = { workshop: 'Festival or workshop' };

/** Step 1: "What kind of night?" (also reached with no kind chosen yet). */
export function KindTilesStep({ organiserId, pageCount, current }: { organiserId: string | null; pageCount: number; current: CreateKind | null }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const today = useLondonToday();
  const [more, setMore] = useState(false);
  const [flyerOpen, setFlyerOpen] = useState(false);
  const flyerOn = flyerReaderOn();
  const pick = (k: KindInfo) => {
    if (k.deferred) return;
    forgetFlyerHandoff();
    const kept = storedDraft();
    // S2.13 R1: the same kind again on the screen that holds this created draft (its sid on the link) keeps the draft and its sid
    const sid = params.get(LANDED_PARAM);
    const held = flags.organiserDraftV2 && !!kept?.created && kept.kind === k.kind && current === k.kind && !!sid && kept.seriesId === sid;
    if (!held && (!kept || kept.created || kept.kind !== k.kind)) forgetStoredDraft();
    const to = afterKind(k.kind, organiserId, pageCount);
    const url = to.includes('at=form') ? `${to}&step=2` : to;
    navigate(held && sid ? `${url}&${LANDED_PARAM}=${encodeURIComponent(sid)}` : url);
  };
  const tile = (k: KindInfo) => (
    <button key={k.kind} type="button" disabled={!!k.deferred} aria-pressed={current === k.kind} aria-describedby={k.deferred ? `p3-new-why-${k.kind}` : undefined}
      onClick={() => pick(k)} data-testid={`p3-new-kind-${k.kind}`}
      style={{ textAlign: 'left', minHeight: 64, padding: '12px 16px', borderRadius: 15, background: '#fff', color: LOOK.ink, cursor: k.deferred ? 'default' : 'pointer',
        border: current === k.kind ? `2px solid ${LOOK.accent}` : `1px solid ${LOOK.line}`, opacity: k.deferred ? 0.6 : 1 }}>
      <span style={{ display: 'block', fontSize: 17, fontWeight: 700 }}>{MAIN_LABEL[k.kind] ?? k.label}</span>
      <span style={{ display: 'block', fontSize: 13, color: LOOK.muted }}>{k.hint}</span>
      {k.deferred && <span id={`p3-new-why-${k.kind}`} style={{ display: 'block', fontSize: 13, color: LOOK.accentText }}>{k.deferred}</span>}
    </button>
  );
  const back = current ? { to: P3_PATHS.events, label: 'Cancel' } : backOf('kind', '', organiserId, pageCount);
  return (
    <Shell title="Step 1 of 4" back={back} testId="p3-new-kind">
      {flyerOn && flyerOpen ? (
        <FlyerStart today={today} organiserId={organiserId} pageCount={pageCount} onBlank={() => setFlyerOpen(false)} />
      ) : (<>
        <h2 style={headline}>What kind of night?</h2>
        <div style={{ display: 'grid', gap: 12 }} data-testid="p3-steps-kinds">
          {MAIN.map((m) => KINDS.find((k) => k.kind === m)!).map(tile)}
          {more && MORE.map((m) => KINDS.find((k) => k.kind === m)!).map(tile)}
        </div>
        {!more && (
          <button type="button" onClick={() => setMore(true)} data-testid="p3-steps-more"
            style={{ minHeight: 44, background: 'none', border: 0, color: LOOK.accentText, fontSize: 16, textAlign: 'left', cursor: 'pointer' }}>More kinds</button>
        )}
        <p style={whyLine} data-testid="p3-steps-kind-note">{COPY.kindNote}</p>
        {flyerOn && (
          <button type="button" onClick={() => setFlyerOpen(true)} data-testid="p3-new-flyer" style={{ ...quietBtn, textAlign: 'left', padding: '12px 16px' }}>
            Start from a flyer<br /><span style={{ fontSize: 13, color: LOOK.muted, fontWeight: 400 }}>Pick a photo of your flyer and we fill in what it says</span>
          </button>
        )}
      </>)}
    </Shell>
  );
}
