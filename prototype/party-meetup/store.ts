// Mockup only: one made-up situation in memory, changed by taps. Nothing is saved anywhere.
import { useSyncExternalStore } from 'react';
import { authState } from './mockAuth';
import { forgetWeek } from './client';
import { CHAT_ID, NEED, YOU, makeScene, type Scene } from './data';

let scene: Scene = makeScene('t-one');
let nonce = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (next: Partial<Scene>) => { scene = { ...scene, ...next }; authState.signedIn = scene.signedIn; emit(); };

export const getScene = (): Scene => scene;
export const useScene = (): Scene => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => scene);
export const useNonce = (): number => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => nonce);

/** Show another situation from its first screen. */
export const showCase = (id: string) => { forgetWeek(); nonce += 1; scene = makeScene(id); authState.signedIn = scene.signedIn; emit(); };
/** Same situation, start again at another screen (after sign-in, or from an email link). */
export const restartAt = (route: string, over: Partial<Scene> = {}) => { forgetWeek(); nonce += 1; set({ route, ...over }); };
export const chatPath = `/app/party-chat/${CHAT_ID}`;

export const join = () => {
  if (scene.mine !== 'none') return;
  const joined = scene.joined + 1;
  set({ joined, mine: joined >= NEED ? 'open' : 'in', sheet: 'card' });
};
export const closeSheet = (to: Scene['sheet']) => set({ sheet: to });

const askWhere = (s: Scene, label: string, count: number): Scene['where'] =>
  s.where || s.mine !== 'open' || count < 3 ? s.where : { want: label, wantCount: count, places: [], planId: null };

export const pick = (id: string) => {
  if (id === 'party') { set({ askParty: true }); return; }
  const o = scene.options.find((x) => x.id === id);
  if (!o || o.on) return;
  const count = o.count + 1;
  set({
    options: scene.options.map((x) => (x.id === id ? { ...x, on: true, count, faces: [YOU, ...(scene.sharp[id] ?? [])] } : x)),
    where: askWhere(scene, o.label, count),
  });
};

export const pickParty = (partyId: string | null) => {
  const p = partyId ? scene.parties.find((x) => x.id === partyId) : null;
  const label = p ? `Meet at the party: ${p.name}` : 'Meet at the party: not sure yet';
  const from = p ?? scene.unsure;
  const count = from.count + 1;
  set({
    askParty: false, goneName: null,
    options: scene.options.map((x) => (x.id === 'party' ? { ...x, label, on: true, count, faces: [YOU, ...from.sharp] } : x)),
    where: askWhere(scene, label, count),
  });
};

export const addIdea = (text: string): boolean => {
  if (scene.ideaMine || !text.trim()) return false;
  set({ ideaMine: true, options: [...scene.options, { id: 'idea-me', label: text.trim().slice(0, 40), count: 1, on: true, faces: [YOU] }] });
  return true;
};
export const reportIdea = (id: string) => set({ options: scene.options.map((x) => (x.id === id ? { ...x, reported: true } : x)) });

const withWhere = (fn: (w: NonNullable<Scene['where']>) => NonNullable<Scene['where']>) => { if (scene.where) set({ where: fn(scene.where) }); };
export const myPlaces = (s: Scene): number => s.where?.places.filter((p) => p.mine).length ?? 0;
export const addPlace = (text: string): boolean => {
  if (!scene.where || !text.trim() || myPlaces(scene) >= 3) return false;
  withWhere((w) => ({ ...w, places: [...w.places, { id: `mine-${w.places.length}`, text: text.trim().slice(0, 60), by: 'You', count: 1, agreed: true, mine: true, faces: [YOU] }] }));
  return true;
};
export const agree = (id: string) => withWhere((w) => {
  const places = w.places.map((p) => (p.id === id && !p.agreed ? { ...p, agreed: true, count: p.count + 1, faces: [YOU, ...p.faces] } : p));
  const hit = places.find((p) => p.id === id);
  // The first place to reach 3 is the plan; later ones stay listed.
  return { ...w, places, planId: w.planId ?? (hit && hit.count >= 3 ? hit.id : null) };
});
export const reportPlace = (id: string) => withWhere((w) => ({ ...w, places: w.places.map((p) => (p.id === id ? { ...p, reported: true } : p)) }));

export const sendMessage = (body: string) => {
  scene = { ...scene, msgs: [...scene.msgs, { id: `mine-${scene.msgs.length}`, profile_id: 'me', display_name: 'Sam', avatar_url: YOU.photo, body, created_at: new Date().toISOString(), mine: true }] };
};

export const adminRemove = (kind: 'person' | 'idea' | 'place' | 'message', id: string) => {
  const a = scene.admin;
  const off = <T extends { id: string; removed?: boolean }>(list: T[], hit: (x: T) => boolean): T[] => list.map((x) => (hit(x) ? { ...x, removed: true } : x));
  if (kind === 'idea') set({ admin: { ...a, ideas: off(a.ideas, (x) => x.id === id) } });
  else if (kind === 'place') set({ admin: { ...a, places: off(a.places, (x) => x.id === id) } });
  else if (kind === 'message') set({ admin: { ...a, messages: off(a.messages, (x) => x.id === id) } });
  else {
    // Removing a person takes their face, picks, idea and places off too.
    const name = a.people.find((p) => p.id === id)?.name;
    set({ admin: { ...a, people: off(a.people, (x) => x.id === id), ideas: off(a.ideas, (x) => x.by === name), places: off(a.places, (x) => x.by === name) } });
  }
};
