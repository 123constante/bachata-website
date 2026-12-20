import { forwardRef, useEffect, useState } from 'react';
import type { ProfileSide } from '@/lib/accountRouting';
import { SWITCH_TITLE, SWITCH_WORD } from './switchR4Model';
import { avatarInitial } from './avatarFallback';

/**
 * Owner decision 2026-12-02: white text on the organiser orange #e2792a is only 3.0:1, so the pill
 * uses the darker #b85a14 (4.65:1 with white) and the initial circle the darker still #8f4510.
 */
const FILL = '#b85a14';
const DARK = '#8f4510';

export type SwitchPillRole = 'organiser' | 'teacher' | 'dj';
const ROLE_PILL: Record<SwitchPillRole, { fill: string; dark: string; word: string }> = {
  organiser: { fill: FILL, dark: DARK, word: 'Organiser' },
  teacher: { fill: '#7a45c8', dark: '#5b2f9a', word: 'Teacher' },
  dj: { fill: '#b3306a', dark: '#8a2150', word: 'DJ' },
};

/** The top-bar trigger for Organiser (flag switchPillV2), Teacher and DJ (flag switchPillAreas): role-colour pill, round photo or initial, "Switch". */
export const SwitchPill = forwardRef<HTMLButtonElement, { open: boolean; onOpen: () => void; side?: ProfileSide; role?: SwitchPillRole; dot?: boolean }>(function SwitchPill({ open, onOpen, side, role = 'organiser', dot = false }, ref) {
  const look = ROLE_PILL[role];
  const url = (side?.avatarUrl ?? '').trim();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const name = side ? (side.kind === 'organiser' ? side.name : side.firstName) : null;
  const letter = role === 'organiser' ? avatarInitial(name) : avatarInitial(name) || look.word.charAt(0);
  const circle = { width: 34, height: 34, borderRadius: '50%', border: '2px solid #ffffff', flex: '0 0 auto', boxSizing: 'border-box' } as const;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={dot ? `${SWITCH_TITLE}, answers left` : SWITCH_TITLE}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-testid="profile-switcher-button"
      onClick={onOpen}
      style={{ display: 'flex', alignItems: 'center', gap: 8, height: 44, minWidth: 44, padding: '0 14px 0 5px', borderRadius: 999, border: 'none', background: look.fill, color: '#ffffff', fontSize: 15, fontWeight: 700, flex: 'none', position: 'relative' }}
    >
      {url !== '' && !failed ? (
        <img src={url} alt="" width={34} height={34} data-testid="switch-pill-avatar-img" style={{ ...circle, objectFit: 'cover' }} onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true" data-testid="switch-pill-avatar" style={{ ...circle, display: 'flex', alignItems: 'center', justifyContent: 'center', background: look.dark, fontSize: 15, lineHeight: 1 }}>{letter}</span>
      )}
      <span data-testid="profile-switcher-label">{SWITCH_WORD}</span>
      {dot && <span aria-hidden="true" data-testid="switch-pill-dot" style={{ position: 'absolute', top: -2, right: -2, width: 22, height: 22, borderRadius: 99, background: '#c9931a', border: '2px solid #ffffff', boxSizing: 'border-box' }} />}
    </button>
  );
});
