// Mockup only: one made-up situation in memory, changed by taps. Nothing is saved anywhere.
import { useSyncExternalStore } from 'react';
import { authState } from './mockAuth';
import { forgetWeek } from './client';
import { CHAT_ID, NEED, YOU, makeScene, morePeople, type AdminChat, type AdminData, type Scene } from './data';
import type { AdminKind, AdminThing } from './AdminChatMeetup';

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

// ---- half-typed words: kept until they are sent ----
export const setIdeaDraft = (text: string) => set({ ideaDraft: text, ideaNote: null });
export const setPlaceDraft = (text: string) => set({ placeDraft: text, placeNote: null });
/** The chat's message box. No redraw: the box holds its own words while it is open. */
export const setMsgDraft = (text: string) => { scene = { ...scene, msgDraft: text }; };

const now = () => new Date().toISOString();
const askWhere = (s: Scene, label: string, count: number): Scene['where'] =>
  s.where || s.mine !== 'open' || count < 3 ? s.where : { want: label, wantCount: count, places: [], planId: null, at: now(), planAt: null };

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

/** Back from "Which party?": nothing is recorded. */
export const backParty = () => set({ askParty: false });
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

/** Same words whatever the capitals and spaces. */
const same = (a: string, b: string) => a.toLowerCase().replace(/\s+/g, '') === b.toLowerCase().replace(/\s+/g, '');

export const addIdea = (text: string): boolean => {
  const t = text.trim();
  if (!t) return false;
  // Typed something that is already an option: join that one, never a second copy.
  const hit = scene.options.find((o) => same(o.id === 'party' ? 'Meet at the party' : o.label, t));
  if (hit) {
    const had = hit.on;
    if (!had) pick(hit.id);
    set({ ideaDraft: '', ideaNote: hit.id === 'party' && !had ? null : had ? `You already picked \u201c${hit.label}\u201d.` : `\u201c${hit.label}\u201d was already on the list, so you joined it.` });
    return true;
  }
  if (scene.ideaMine) return false;
  set({ ideaMine: true, ideaDraft: '', ideaNote: null, options: [...scene.options, { id: 'idea-me', label: t.slice(0, 40), count: 1, on: true, faces: [YOU] }] });
  return true;
};
export const reportIdea = (id: string) => set({ options: scene.options.map((x) => (x.id === id ? { ...x, reported: true } : x)) });

const withWhere = (fn: (w: NonNullable<Scene['where']>) => NonNullable<Scene['where']>, extra: Partial<Scene> = {}) => { if (scene.where) set({ where: fn(scene.where), ...extra }); };
export const myPlaces = (s: Scene): number => s.where?.places.filter((p) => p.mine).length ?? 0;
const agreed = (w: NonNullable<Scene['where']>, id: string): NonNullable<Scene['where']> => {
  const places = w.places.map((p) => (p.id === id && !p.agreed ? { ...p, agreed: true, count: p.count + 1, faces: [YOU, ...p.faces] } : p));
  const hit = places.find((p) => p.id === id);
  // The first place to reach 3 is the plan; later ones stay listed.
  const set3 = !w.planId && !!hit && hit.count >= 3;
  return { ...w, places, planId: set3 ? id : w.planId, planAt: set3 ? now() : w.planAt };
};
export const agree = (id: string) => withWhere((w) => agreed(w, id));
export const addPlace = (text: string): boolean => {
  const t = text.trim();
  const w = scene.where;
  if (!w || !t) return false;
  // Typed a place that is already listed: agree with that one, never a second copy.
  const hit = w.places.find((p) => same(p.text, t));
  if (hit) {
    withWhere((x) => agreed(x, hit.id), { placeDraft: '', placeNote: hit.agreed ? `\u201c${hit.text}\u201d is already on the list.` : `\u201c${hit.text}\u201d was already on the list, so you agreed to it.` });
    return true;
  }
  if (myPlaces(scene) >= 3) return false;
  withWhere((x) => ({ ...x, places: [...x.places, { id: `mine-${x.places.length}`, text: t.slice(0, 60), by: 'You', count: 1, agreed: true, mine: true, faces: [YOU] }] }), { placeDraft: '', placeNote: null });
  return true;
};
export const reportPlace = (id: string) => withWhere((w) => ({ ...w, places: w.places.map((p) => (p.id === id ? { ...p, reported: true } : p)) }));

export const sendMessage = (body: string) => {
  scene = { ...scene, msgDraft: '', msgs: [...scene.msgs, { id: `mine-${scene.msgs.length}`, profile_id: 'me', display_name: 'Sam', avatar_url: YOU.photo, body, created_at: now(), mine: true }] };
};

// ---- admin ----
export const adminSet = (next: Partial<AdminData>) => set({ admin: { ...scene.admin, ...next } });
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const chats = (fn: (c: AdminChat) => AdminChat, toast: string | null) => {
  adminSet({ chats: scene.admin.chats.map(fn), ...(toast ? { toast } : {}) });
  if (!toast) return;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => adminSet({ toast: null }), 4000);
};
const openOne = (fn: (c: AdminChat) => AdminChat, toast: string | null = null) => chats((c) => (c.id === scene.admin.openId ? fn(c) : c), toast);
type Row = { id: string; removed?: boolean };
const off = <T extends Row>(list: T[], hit: (x: T) => boolean): T[] => list.map((x) => (hit(x) ? { ...x, removed: true } : x));

export const adminOpenChat = (id: string) => adminSet({ view: 'chat', openId: id });
export const adminRemove = (kind: AdminKind, id: string) => {
  if (kind === 'idea') chats((c) => ({ ...c, ideas: off(c.ideas, (x) => x.id === id) }), 'Idea removed');
  else if (kind === 'place') chats((c) => ({ ...c, places: off(c.places, (x) => x.id === id) }), 'Place removed');
  else if (kind === 'message') chats((c) => ({ ...c, messages: off(c.messages, (x) => x.id === id) }), 'Message removed');
  else {
    // Removing a person takes their face, picks, idea and places off too. Only in the chat that is open.
    openOne((c) => {
      const name = c.people.find((p) => p.id === id)?.name;
      return { ...c, people: off(c.people, (x) => x.id === id), ideas: off(c.ideas, (x) => x.by === name), places: off(c.places, (x) => x.by === name) };
    }, 'Removed from chat');
  }
};
/** A ban is from every party chat, so it runs over all of them. The reason is kept for the admin log (not drawn). */
export const adminBan = (name: string, _reason: string) => chats((c) => ({
  ...c,
  people: c.people.map((x) => (x.name === name ? { ...x, removed: true, banned: true } : x)),
  ideas: off(c.ideas, (x) => x.by === name),
  places: off(c.places, (x) => x.by === name),
}), 'Banned from all party chats');
export const adminUnban = (profileId: string) => {
  const hit = (x: { id: string; name: string; banned?: boolean }) => !!x.banned && (x.id === profileId.toLowerCase() || x.name.toLowerCase() === profileId.toLowerCase());
  const was = scene.admin.chats.some((c) => c.people.some(hit));
  adminSet({ chats: scene.admin.chats.map((c) => ({ ...c, people: c.people.map((x) => (hit(x) ? { ...x, banned: false } : x)) })), unbanResult: was ? 'Unbanned.' : 'Was not banned (already).' });
};
export const adminDismiss = (kind: AdminThing, id: string) => {
  const clear = <T extends Row & { reports?: number }>(list: T[]): T[] => list.map((x) => (x.id === id ? { ...x, reports: undefined } : x));
  chats((c) => (kind === 'idea' ? { ...c, ideas: clear(c.ideas) } : kind === 'place' ? { ...c, places: clear(c.places) } : { ...c, messages: clear(c.messages) }), 'Report dismissed');
};
export const adminOlder = () => openOne((c) => ({ ...c, messages: [...c.older, ...c.messages], older: [] }));
export const adminMore = () => openOne((c) => ({ ...c, people: [...c.people, ...morePeople(c.people.length, Math.min(8, c.total - c.people.length))] }));
export const adminAnnounce = (text: string) => openOne((c) => ({
  ...c, messages: [...c.messages, { id: `a${c.messages.length}`, name: 'Bachata Calendar', time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), body: text.slice(0, 500), announcement: true }],
}), 'Announcement posted');
