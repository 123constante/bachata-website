import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import type { Place, PlaceKey } from './whatsLeft';
import './leftMarks.css';

/** What the page still needs, worked out once by the editor: the red marks and the Put it live bar read the same answer. */
export interface Left {
  places: Place[]; autoFrom: string | null;
  /** Opens the sheet that fixes a place, on whichever view has it. False: no sheet here. */
  fix?: (key: PlaceKey) => boolean;
  /** The server refused the date in `autoFrom`: from now on the date is a red place instead. */
  refuseAuto?: () => void;
}
const Ctx = createContext<Left>({ places: [], autoFrom: null });
export const LeftProvider = Ctx.Provider;
export const useLeft = () => useContext(Ctx);
export const useLeftWords = (key: PlaceKey): string | null => useLeft().places.find((p) => p.key === key)?.words ?? null;

/** Scroll to the red place. False when it is not on this screen. */
export function jumpToPlace(key: PlaceKey): boolean {
  const el = document.querySelector(`[data-left="${key}"]`);
  if (!el) return false;
  el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  return true;
}

/** Marks red the parts of a view that only draws (EveryShell): `places` is test id -> place. Put the ref on a wrapper. */
export function useMarkedParts(places: Readonly<Record<string, PlaceKey>>) {
  const root = useRef<HTMLDivElement>(null);
  const left = useLeft();
  useLayoutEffect(() => {
    for (const [id, key] of Object.entries(places)) {
      const el = root.current?.querySelector(`[data-testid="${id}"]`);
      if (left.places.some((p) => p.key === key)) el?.setAttribute('data-left', key); else el?.removeAttribute('data-left');
    }
  });
  return root;
}
