import { useEffect, useState } from 'react';
import { useKeyboardInset } from '@/lib/keyboard/useKeyboardInset';

/** Brief 6 F10: the sticky Save bar's most screen it may take (52px button + 8px padding each side = 68). */
export const SAVE_BAR_MAX_PX = 72;

const EDITABLE = 'input,textarea,select,[contenteditable="true"]';

/**
 * True when the sticky Save bar, sitting on the keyboard's top edge, would cover the field being typed in.
 * `field` is the focused element's rect (layout-viewport px); the visible area is visualViewport's top + height.
 */
export const saveBarCoversField = (field: { top: number; bottom: number } | null, visibleTop: number, visibleHeight: number): boolean => {
  if (!field) return false;
  const barTop = visibleTop + visibleHeight - SAVE_BAR_MAX_PX;
  return field.bottom > barTop && field.top < visibleTop + visibleHeight;
};

export interface SaveBarPlace {
  /** px of on-screen keyboard to sit above; 0 = no keyboard (sit above the tabs). */
  keyboard: number;
  /** true while the keyboard is up and the bar would cover the focused field. */
  hidden: boolean;
}

/**
 * Where the sticky Save bar goes. The keyboard counts only while an editable field has focus and the page is
 * not pinch-zoomed (a zoom also shrinks visualViewport). Re-read on focus, typing, any scroll and
 * visualViewport changes (one frame later, after layout), so the decision never goes stale.
 */
export function useSaveBarPlace(active: boolean): SaveBarPlace {
  const kb = useKeyboardInset(active);
  const [place, setPlace] = useState<SaveBarPlace>({ keyboard: 0, hidden: false });
  useEffect(() => {
    const set = (next: SaveBarPlace) => setPlace((s) => (s.keyboard === next.keyboard && s.hidden === next.hidden ? s : next));
    if (!active) {
      set({ keyboard: 0, hidden: false });
      return;
    }
    // With no keyboard (tab-through, pinch-zoom) the browser scrolls a focused field into view itself; this
    // padding keeps that field clear of the sticky bar and the tabs under it. The page scrolls on <html>.
    const root = document.documentElement;
    const prevPad = root.style.scrollPaddingBottom;
    const shell = document.querySelector('.dancer-app');
    const tabs = (shell ? getComputedStyle(shell).getPropertyValue('--da-tabs-h').trim() : '') || '0px';
    root.style.scrollPaddingBottom = `calc(${tabs} + env(safe-area-inset-bottom) + ${SAVE_BAR_MAX_PX}px)`;
    const vv = window.visualViewport;
    const read = () => {
      const el = document.activeElement;
      const editable = el instanceof HTMLElement && el.matches(EDITABLE);
      const zoomed = Boolean(vv) && Math.abs((vv!.scale ?? 1) - 1) > 0.01;
      const keyboard = editable && !zoomed ? kb.inset : 0;
      const hidden = keyboard > 0 && saveBarCoversField(el!.getBoundingClientRect(), vv?.offsetTop ?? 0, kb.height ?? window.innerHeight);
      set({ keyboard, hidden });
    };
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    const doc: Array<keyof DocumentEventMap> = ['focusin', 'focusout', 'input'];
    doc.forEach((t) => document.addEventListener(t, later, true));
    window.addEventListener('scroll', later, { capture: true, passive: true });
    vv?.addEventListener('scroll', later);
    vv?.addEventListener('resize', later);
    return () => {
      root.style.scrollPaddingBottom = prevPad;
      cancelAnimationFrame(frame);
      doc.forEach((t) => document.removeEventListener(t, later, true));
      window.removeEventListener('scroll', later, { capture: true });
      vv?.removeEventListener('scroll', later);
      vv?.removeEventListener('resize', later);
    };
  }, [active, kb.inset, kb.height]);
  return place;
}
