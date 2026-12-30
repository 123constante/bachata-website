import { forwardRef, useEffect, useState } from 'react';
import type { ProfileSide } from '@/lib/accountRouting';
import { SWITCH_TITLE, SWITCH_WORD } from '@/components/account/profiles/switchR4Model';
import { avatarInitial } from '@/components/account/profiles/avatarFallback';

/**
 * Owner decision 2026-12-02: white text on the organiser orange #e2792a is only 3.0:1, so the pill
 * uses the darker #b85a14 (4.65:1 with white) and the initial circle the darker still #8f4510.
 *
 * Weekly look (owner click 2026-12-23, "Redraw it in the new look"): the Organiser pill is a white
 * round chip like every other choice button on the organiser screens (1.5px #e8e2dc border, #1d0a03
 * word, 600 weight): no orange filled button. Its initial circle keeps the darker orange, so the
 * role colour stays as a mark. Teacher, DJ and dancer use the drawn button (areas/shared/screens/SwitchSheet).
 */
const DARK = '#8f4510';

/** The top-bar trigger for Organiser (flag switchPillV2): white chip, round photo or initial, "Switch". */
export const SwitchPill = forwardRef<HTMLButtonElement, { open: boolean; onOpen: () => void; side?: ProfileSide; dot?: boolean }>(function SwitchPill({ open, onOpen, side, dot = false }, ref) {
  const url = (side?.avatarUrl ?? '').trim();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const name = side ? (side.kind === 'organiser' ? side.name : side.firstName) : null;
  const letter = avatarInitial(name);
  const circle = { width: 34, height: 34, borderRadius: '50%', border: 'none', flex: '0 0 auto', boxSizing: 'border-box' } as const;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={dot ? `${SWITCH_TITLE}, answers left` : SWITCH_TITLE}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-testid="profile-switcher-button"
      onClick={onOpen}
      style={{ display: 'flex', alignItems: 'center', gap: 8, height: 44, minWidth: 44, padding: '0 14px 0 4px', borderRadius: 999, border: '1.5px solid #e8e2dc', background: '#ffffff', color: '#1d0a03', fontSize: 15, fontWeight: 600, flex: 'none', position: 'relative' }}
    >
      {url !== '' && !failed ? (
        <img src={url} alt="" width={34} height={34} data-testid="switch-pill-avatar-img" style={{ ...circle, objectFit: 'cover' }} onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true" data-testid="switch-pill-avatar" style={{ ...circle, display: 'flex', alignItems: 'center', justifyContent: 'center', background: DARK, color: '#ffffff', fontSize: 15, lineHeight: 1 }}>{letter}</span>
      )}
      <span data-testid="profile-switcher-label">{SWITCH_WORD}</span>
      {dot && <span aria-hidden="true" data-testid="switch-pill-dot" style={{ position: 'absolute', top: -2, right: -2, width: 22, height: 22, borderRadius: 99, background: '#c9931a', border: '2px solid #ffffff', boxSizing: 'border-box' }} />}
    </button>
  );
});
