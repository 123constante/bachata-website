// Mockup only: the made-up situation on screen, and what each tap does to it. At build, real reads and saves take this file's place.
import { useSyncExternalStore } from 'react';
import { YOU, NEED } from '../party-meetup/data';
import { authState } from '../party-meetup/mockAuth';
import { forgetWeek } from '../party-meetup/client';
import { CASES, pickIn, type Scene } from './scenes';

const SAVE_FAILED = 'Couldn\u2019t save. Try again.';
const find = (id: string): Scene => (CASES.find(([c]) => c === id) ?? CASES[0])[2];

let caseId = 'in';
let scene = find(caseId);
let nonce = 0;
const subs = new Set<() => void>();
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const emit = () => subs.forEach((f) => f());

export const getScene = () => scene;
export const useScene = () => useSyncExternalStore(sub, () => scene);
export const useCaseId = () => useSyncExternalStore(sub, () => caseId);
export const useNonce = () => useSyncExternalStore(sub, () => nonce);
export const set = (over: Partial<Scene>) => { scene = { ...scene, ...over }; authState.signedIn = scene.signedIn; emit(); };
export const showCase = (id: string) => { caseId = id; scene = find(id); authState.signedIn = scene.signedIn; forgetWeek(); nonce += 1; emit(); };

/** The tap on Join. Under five: the dark pop-up. The fifth: today's "Chat is open" pop-up. */
export const join = () => {
  if (scene.joinFails) return set({ joinError: 'Couldn\u2019t join. Try again.' });
  const joined = scene.joined + 1;
  const fifth = joined >= NEED;
  set({ joined, mine: fifth ? 'open' : 'joined', sheet: fifth, pop: !fifth && !scene.off && !scene.paused, joinError: null });
};
export const openPop = () => set({ pop: true });
export const closePop = () => set({ pop: false, ask: false, error: null });
export const setDraft = (draft: string) => set({ draft, note: null });
export const pick = (id: string) => {
  if (scene.broken) return set({ error: SAVE_FAILED });
  if (id === 'party') return set({ ask: true, error: null });
  set({ options: pickIn(scene.options, scene.sharp, id), error: null });
};
export const pickParty = (id: string | null) => {
  if (scene.broken) return set({ error: SAVE_FAILED });
  const p = scene.parties.find((x) => x.id === id);
  set({ ask: false, goneName: null, error: null, options: pickIn(scene.options, scene.sharp, 'party', `Meet at the party: ${p ? p.name : 'not sure yet'}`) });
};
export const addIdea = async (text: string): Promise<boolean> => {
  if (scene.broken) { set({ error: SAVE_FAILED }); return false; }
  set({ draft: '', canAddIdea: false, error: null, options: [...scene.options, { id: 'mine', label: text.slice(0, 40), count: 1, on: true, faces: [YOU] }] });
  return true;
};
export const report = (id: string) => set({ options: scene.options.map((o) => (o.id === id ? { ...o, reported: true } : o)) });
