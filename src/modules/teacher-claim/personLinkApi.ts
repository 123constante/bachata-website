// One link per person: their teacher page plus organiser pages. The six database calls (admin repo #3993), typed. No React.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import type { ClaimRole } from './claimAnyoneApi';
import type { Gets } from './ClaimScreens';

type PageKind = 'teacher' | 'organiser';
type Missing = 'styles' | 'levels' | 'years' | 'logo' | 'kind';
export type LinkStatus = 'none' | 'open' | 'expired';
export type WaitingPerson = {
  profileId: string; name: string | null; city: string | null; roles: ClaimRole[]; hasPhoto: boolean; upcomingClasses: number;
  /** false = a claimed teacher: this link carries organiser pages only. */
  own: boolean; isPair: boolean; linkStatus: LinkStatus; linkPageIds: string[];
  pages: { id: string; name: string; why: 'phone' | 'email' | 'team'; ticked: boolean }[];
};
export type LoosePage = { id: string; name: string; city: string | null; linkStatus: LinkStatus; linkPageIds: string[] };
export type WaitingList = { total: number; people: WaitingPerson[]; loose: LoosePage[]; addable: { id: string; name: string }[] };

type PeekStatus = 'open' | 'mine' | 'used' | 'revoked' | 'expired' | 'invalid';
export type LinkPagePic = { kind: PageKind; name: string; city: string | null; photo: string | null; missing: Missing[] };
export type PersonPeek = { status: PeekStatus; name: string | null; city: string | null; pageOnly: boolean; gets: LinkPagePic[] };
type RedeemStatus = 'redeemed' | 'partly' | 'already_mine' | 'used' | 'revoked' | 'expired' | 'invalid' | 'email_unproven' | 'rate_limited';
export type Missed = { kind: PageKind; name: string; reason: 'taken' | 'has_teacher_page' };
export type PersonRedeem = { status: RedeemStatus; got: LinkPagePic[]; missed: Missed[] };

const PEEK: PeekStatus[] = ['open', 'mine', 'used', 'revoked', 'expired', 'invalid'];
const REDEEM: RedeemStatus[] = ['redeemed', 'partly', 'already_mine', 'used', 'revoked', 'expired', 'invalid', 'email_unproven', 'rate_limited'];
const ROLES: ClaimRole[] = ['teaching', 'djing', 'dancing'];
const MISSING: Missing[] = ['styles', 'levels', 'years', 'logo', 'kind'];
const MALFORMED = 'malformed_answer';

type Row = Record<string, unknown>;
const isObj = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isObj) : []);
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const kindOf = (v: unknown): PageKind => (v === 'organiser' ? 'organiser' : 'teacher');
const linkOf = (r: Row): { linkStatus: LinkStatus; linkPageIds: string[] } => ({
  linkStatus: r.link_status === 'open' || r.link_status === 'expired' ? r.link_status : 'none', linkPageIds: texts(r.link_page_ids),
});
const pics = (v: unknown): LinkPagePic[] => rows(v).map((r) => ({
  kind: kindOf(r.kind), name: str(r.name) ?? 'Your page', city: str(r.city), photo: str(r.photo_url), missing: MISSING.filter((m) => texts(r.missing).includes(m)),
}));

async function call(fn: string, args: Row): Promise<Row> {
  const { data, error } = await rpcLoose(fn, args);
  if (error) throw new Error(error.message);
  if (!isObj(data)) throw new Error(MALFORMED);
  return data;
}

// ---- the owner's list -------------------------------------------------------------------------
export async function fetchWaitingList(search: string): Promise<WaitingList> {
  const d = await call('admin_person_links_list_v1', { p_search: search });
  if (!Array.isArray(d.people)) throw new Error(MALFORMED);
  const people = rows(d.people).map((r): WaitingPerson => ({
    profileId: String(r.profile_id ?? ''), name: str(r.name), city: str(r.city), roles: ROLES.filter((x) => texts(r.roles).includes(x)),
    hasPhoto: r.has_photo === true, upcomingClasses: typeof r.upcoming_classes === 'number' ? r.upcoming_classes : 0,
    own: r.own === true, isPair: r.is_pair === true, ...linkOf(r),
    pages: rows(r.pages).map((p) => ({ id: String(p.entity_id ?? ''), name: str(p.name) ?? 'Unnamed page', why: p.why === 'phone' || p.why === 'email' ? p.why : 'team', ticked: p.ticked === true })),
  }));
  return {
    total: typeof d.total === 'number' ? d.total : people.length, people,
    loose: rows(d.loose).map((r) => ({ id: String(r.entity_id ?? ''), name: str(r.name) ?? 'Unnamed page', city: str(r.city), ...linkOf(r) })),
    addable: rows(d.addable).map((r) => ({ id: String(r.entity_id ?? ''), name: str(r.name) ?? 'Unnamed page' })),
  };
}

export async function issuePersonLink(profileId: string | null, pageIds: string[]): Promise<{ token: string }> {
  const d = await call('admin_issue_person_link_v1', { p_profile_id: profileId, p_entity_ids: pageIds });
  const token = str(d.token);
  if (d.ok !== true || !token) throw new Error(MALFORMED);
  return { token };
}

// ---- the link itself --------------------------------------------------------------------------
export const personLinkPath = (token: string): string => `/claim/person/${encodeURIComponent(token)}`;

/** person = who to greet; null = a page whose owner we do not know. */
export function personLinkMessage(person: string | null, own: boolean, pages: number, url: string): string {
  const first = person?.trim().split(/\s+/)[0];
  const what = own && pages === 0 ? 'your profile is' : own ? 'your pages are' : pages === 1 ? 'your page is' : 'your pages are';
  return `${first ? `Hi ${first}` : 'Hi'}, ${what} on Bachata Calendar. Tap to make ${what.endsWith('is') ? 'it' : 'them'} yours: ${url}`;
}

export async function peekPersonLink(token: string): Promise<PersonPeek> {
  const d = await call('peek_person_link_v1', { p_token: token });
  return { status: PEEK.find((s) => s === d.status) ?? 'invalid', name: str(d.name), city: str(d.city), pageOnly: d.page_only === true, gets: pics(d.gets) };
}

export async function redeemPersonLink(token: string): Promise<PersonRedeem> {
  const d = await call('redeem_person_link_v1', { p_token: token });
  return {
    status: REDEEM.find((s) => s === d.status) ?? 'invalid', got: pics(d.got),
    missed: rows(d.missed).map((m) => ({ kind: kindOf(m.kind), name: str(m.name) ?? 'One page', reason: m.reason === 'has_teacher_page' ? m.reason : 'taken' })),
  };
}

const MISSING_WORDS: Record<Missing, string> = { styles: 'styles', levels: 'levels', years: 'years teaching', logo: 'logo', kind: 'kind of page' };
/** What the public page does not show yet, in one line; null when the page is filled. */
export function emptyLine(missing: Missing[]): string | null {
  const w = missing.map((m) => MISSING_WORDS[m]);
  if (!w.length) return null;
  const all = w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0];
  return `${all[0].toUpperCase()}${all.slice(1)} not filled in yet.`;
}

const PAGE_WORD: Record<PageKind, Gets['kind']> = { teacher: 'Teacher page', organiser: 'Organiser page' };
export const toGets = (pages: LinkPagePic[]): Gets[] => pages.map((p) => ({ kind: PAGE_WORD[p.kind], name: p.name, city: p.city, photo: p.photo, empty: emptyLine(p.missing) }));

// ---- the owner's undo (from the email) --------------------------------------------------------
export type LinkClaim = { state: 'ask' | 'done' | 'missing' | 'denied'; email: string; gets: Gets[] };
export type LinkUndo = { state: 'done' | 'already' | 'kept' | 'missing' | 'denied'; kept: string[] };
const noAnswer = (e: unknown): 'missing' | 'denied' | null => {
  const m = e instanceof Error ? e.message : '';
  // A cut-off link is not a claim id: the server refuses it as text.
  return /invalid input syntax/.test(m) ? 'missing' : /admin_only|permission denied/.test(m) ? 'denied' : null;
};

export async function readLinkClaim(claimId: string): Promise<LinkClaim> {
  try {
    const d = await call('admin_person_link_claim_v1', { p_claim_id: claimId });
    if (d.state !== 'ask' && d.state !== 'done' && d.state !== 'missing') throw new Error(MALFORMED);
    return { state: d.state, email: str(d.email) ?? 'This person', gets: toGets(pics(d.gets)) };
  } catch (e) {
    const state = noAnswer(e);
    if (state) return { state, email: '', gets: [] };
    throw e;
  }
}

export async function undoLinkClaim(claimId: string): Promise<LinkUndo> {
  try {
    const d = await call('admin_undo_person_link_v1', { p_claim_id: claimId });
    if (d.state !== 'done' && d.state !== 'already' && d.state !== 'kept' && d.state !== 'missing') throw new Error(MALFORMED);
    return { state: d.state, kept: texts(d.kept_names) };
  } catch (e) {
    const state = noAnswer(e);
    if (state) return { state, kept: [] };
    throw e;
  }
}
