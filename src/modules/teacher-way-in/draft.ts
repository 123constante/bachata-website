// The hand-off to /teach/questions: written once, after a page is claimed or a new teacher's email is proven.
export type TeachDraft = {
  v: 1;
  role: 'teaching';
  listed: boolean;
  profileId: string | null;
  claimId: string | null;
  name: string;
  city: string;
  /** Whose answers these are: another account on this phone never gets them. */
  uid?: string;
  /** The answers on /teach/questions, so a reload or an error loses nothing. */
  q?: TeachAnswers;
  /** The answers of the teacher + dancer journey (flags.teacherDancer). `q` then only carries dup, notMe, done and from. */
  j?: JourneyAnswers;
  /** Set by journeyDoor. The teaching role is on already. */
  hasRole?: boolean;
  /** Where Back on the first question goes (a path of this site). */
  back?: string;
  /** Where the end goes instead of the finished page (after a claim link: the teacher area). */
  next?: string;
};

export type JourneyStep = 'name' | 'city' | 'styles' | 'lead' | 'face' | 'nation' | 'dyears' | 'partner' | 'wa' | 'years' | 'private' | 'p1' | 'p2' | 'p3' | 'psheet';
/** Absent = not touched: the saved answer shows and nothing is sent. null = the person took a pick off. */
export type JourneyAnswers = {
  /** The questions of this journey, from the server's list. Decided once; the end may add one the server still misses. */
  plan?: JourneyStep[];
  /** 2 = kept in today's order (journeyState inNewOrder). */
  order?: 2;
  /** The furthest question reached. */
  far?: JourneyStep;
  /** Asked again at the end because the server still listed them: never a third time. */
  again?: JourneyStep[];
  /** "I teach" is saved. */
  intent?: boolean;
  /** The teaching role is on. */
  role?: boolean;
  name?: string;
  styles?: string[];
  nation?: string;
  dyear?: number | null;
  /** "I don't dance yet". */
  notDancing?: boolean;
  partner?: TeachAnswers['partner'];
  wa?: string;
  insta?: string;
  years?: string;
  priv?: 'yes' | 'no' | null;
  kinds?: string[];
  places?: string[];
  facts?: string[];
  teaches?: string | null;
  area?: string;
  miles?: number | null;
  price?: string;
  first?: string | null;
  firstPlan?: string;
  way?: 'whatsapp' | 'instagram';
  ways?: { whatsapp: string; instagram: string };
};
/** The typed answers alone, for another page than the one they were typed for. The name stays with the old page. */
export const typedOnly = ({ plan: _p, order: _o, far: _f, again: _a, intent: _i, role: _r, name: _n, ...typed }: JourneyAnswers): JourneyAnswers => typed;

export type TeachQuestion = 'name' | 'city' | 'years' | 'styles' | 'private' | 'lead' | 'dyears' | 'partner' | 'face';
/** null = not touched: nothing is sent for it. */
export type TeachAnswers = {
  /** The questions of this journey, decided once. */
  steps: TeachQuestion[] | null;
  /** The furthest question reached. */
  at: number;
  name: string | null;
  years: string | null;
  styles: string[] | null;
  priv: string[] | null;
  dyear: number | null;
  partner: { answer: 'yes' | 'no' | null; kinds: string[]; role: string | null; years: '0-2' | '2-5' | '5+' | 'any' | null; details: string } | null;
  /** The listed page that may be theirs (its id, or 'find' when only the name matched). */
  dup: string | null;
  /** They said that page is not them. */
  notMe: boolean;
  /** Everything is saved: the finished page. off = the teacher role is switched off. */
  done: { off: boolean } | null;
  /** History position of the first question, so the end can fold the question entries into one. */
  from?: number;
};
export const NO_ANSWERS: TeachAnswers = { steps: null, at: 0, name: null, years: null, styles: null, priv: null, dyear: null, partner: null, dup: null, notMe: false, done: null };

/** The city search being typed and the pick (views/CityAndPhoto), for this account and over this saved city only. Cleared at sign-out. */
const CITY_DRAFT_KEY = 'teach.city';
type CityDraft = { query: string; pick: { id: string; name: string } | null };
export const cityDraft = {
  read(uid: string, base: string | null): CityDraft | null {
    try {
      const k = JSON.parse(sessionStorage.getItem(CITY_DRAFT_KEY) ?? 'null') as (CityDraft & { uid: string; base: string | null }) | null;
      if (!k || k.uid !== uid || k.base !== base || typeof k.query !== 'string') return null;
      if (k.pick && (typeof k.pick.id !== 'string' || typeof k.pick.name !== 'string')) return null;
      return { query: k.query, pick: k.pick ?? null };
    } catch {
      return null;
    }
  },
  write(uid: string, base: string | null, { query, pick }: CityDraft): void {
    try { sessionStorage.setItem(CITY_DRAFT_KEY, JSON.stringify({ uid, base, query, pick })); } catch { /* blocked storage: kept on the screen only */ }
  },
  clear(): void {
    try { sessionStorage.removeItem(CITY_DRAFT_KEY); } catch { /* nothing kept */ }
  },
};

/** The invite or claim link whose button was tapped signed out: coming back signed in, the claim runs without a second tap. */
const INVITE_TAP_KEY = 'teach.tap';
const tappedLinks = (): string[] => {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(INVITE_TAP_KEY) ?? '[]');
    return Array.isArray(kept) ? kept.filter((l) => typeof l === 'string') : [];
  } catch {
    return [];
  }
};
const keepTapped = (links: string[]) => { try { sessionStorage.setItem(INVITE_TAP_KEY, JSON.stringify(links)); } catch { /* blocked storage: one more tap */ } };
/** Several links can be open in one tab: each keeps its own tap. */
export const inviteTap = {
  has: (link: string): boolean => tappedLinks().includes(link),
  add: (link: string): void => keepTapped([...tappedLinks().filter((l) => l !== link), link]),
  drop: (link: string): void => { if (inviteTap.has(link)) keepTapped(tappedLinks().filter((l) => l !== link)); },
};

/** The last step of a class invite, for this account and this invite only. */
const CLASS_DRAFT_KEY = 'teach.class';
type ClassDraft = { first: string; surname: string; levels: string[] };
export const classDraft = {
  read(uid: string, link: string): ClassDraft | null {
    try {
      const k = JSON.parse(sessionStorage.getItem(CLASS_DRAFT_KEY) ?? 'null') as (ClassDraft & { uid: string; link: string }) | null;
      if (!k || k.uid !== uid || k.link !== link || typeof k.first !== 'string' || typeof k.surname !== 'string' || !Array.isArray(k.levels)) return null;
      return { first: k.first, surname: k.surname, levels: k.levels.filter((l) => typeof l === 'string') };
    } catch {
      return null;
    }
  },
  write(uid: string, link: string, draft: ClassDraft): void {
    try { sessionStorage.setItem(CLASS_DRAFT_KEY, JSON.stringify({ uid, link, ...draft })); } catch { /* blocked storage: kept on the screen only */ }
  },
  clear(): void { try { sessionStorage.removeItem(CLASS_DRAFT_KEY); } catch { /* nothing kept */ } },
};

/** Cleared at sign-out: lib/personScopedStorage holds the same words. */
export const TEACH_DRAFT_KEY = 'teach.draft';
export const TEACH_QUESTIONS_PATH = '/teach/questions';

/** Only while storage is blocked: the hand-off still works inside this page. */
let held: TeachDraft | null = null;

export function writeTeachDraft(draft: Omit<TeachDraft, 'v'>): void {
  const next: TeachDraft = { ...draft, v: 1 };
  try {
    sessionStorage.setItem(TEACH_DRAFT_KEY, JSON.stringify(next));
    held = null;
  } catch {
    held = next;
  }
}

export function readTeachDraft(): TeachDraft | null {
  if (held) return held;
  try {
    const kept = JSON.parse(sessionStorage.getItem(TEACH_DRAFT_KEY) ?? 'null') as TeachDraft | null;
    return kept && kept.v === 1 && typeof kept.listed === 'boolean' ? kept : null;
  } catch {
    return null;
  }
}

export function clearTeachDraft(): void {
  held = null;
  try {
    sessionStorage.removeItem(TEACH_DRAFT_KEY);
  } catch {
    /* nothing kept */
  }
}
