import { createContext, useContext } from 'react';
import type { Place, PlaceKey } from './whatsLeft';
import './leftMarks.css';

/** What the page still needs, worked out once by the editor: the red marks and the Put it live bar read the same answer. */
export interface Left { places: Place[]; autoFrom: string | null }
const Ctx = createContext<Left>({ places: [], autoFrom: null });
export const LeftProvider = Ctx.Provider;
export const useLeft = () => useContext(Ctx);
export const useLeftWords = (key: PlaceKey): string | null => useLeft().places.find((p) => p.key === key)?.words ?? null;

/** Scroll to the red place. False when it is not on this screen. */
export function jumpToPlace(key: PlaceKey): boolean {
  const el = document.querySelector(`[data-left="${key}"]`);
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}
