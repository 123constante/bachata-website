// The ONE mapping from a person's sides and roles to the area rows of the Switch sheet and of Your areas:
// both read it, so the same area shows the same name, face and words on both.
import { APP_HOME_PATH, ORGANISER_AREA_HOME_PATH, type ProfileSide, type SwitcherWhere } from '@/lib/accountRouting';
import { AREA_PATHS } from '@/lib/areaPaths';
import { FINISH_PROFILE_PATH } from '@/lib/profileCompletion';
import { sideTitle } from '@/components/account/profiles/SideAvatar';
import { sheetCards } from '@/components/account/profiles/switchR4Model';
import type { ProfileProgress } from '@/modules/organiser/shared/profileProgress';
import type { Area, AreaRow } from '../shared/look/areas';
import { areaStatus, isAreaShown } from './areaStatus';
import type { RoleRow } from './rolesApi';

type Progress = Pick<ProfileProgress, 'steps' | 'declined'> | undefined;
interface Facts {
  sides: readonly ProfileSide[];
  roles: readonly RoleRow[] | undefined;
  progress: Progress;
  dancer?: Parameters<typeof areaStatus>[3];
  /** True while the dancer's own "things left" is still on its way: no words yet. */
  dancerPending?: boolean;
  /** The DJ row is named by this when known (useDjName); else the first name. */
  djName?: string | null;
}

/** have / status tag / "things left" line of one area. */
function facts(role: Area, f: Facts): Pick<AreaRow, 'have' | 'status' | 'left'> {
  const row = f.roles?.find((r) => r.role === role);
  const st = areaStatus(role, row, f.progress, f.dancer);
  if (st.kind === 'declined') return { have: 'no', status: { tone: null, words: st.words }, left: null };
  if (st.kind === 'not-held') return { have: 'none', status: { tone: null, words: st.words }, left: null };
  if (role === 'dancer' && f.dancerPending) return { have: 'added', status: null, left: null };
  if (st.kind === 'complete') return { have: 'added', status: { tone: 'ok', words: st.words }, left: null };
  return { have: 'added', status: { tone: 'warn', words: st.words }, left: st.words };
}

/** A dancer side is a held area whatever the roles read says; with no dancer row, complete = no step left open. */
const dancerRole = (f: Facts): RoleRow => ({
  role: 'dancer', active: true,
  complete: f.roles?.find((r) => r.role === 'dancer')?.complete ?? !f.progress?.steps.some((s) => s.area === 'dancer' && !s.done),
});

const personOf = (sides: readonly ProfileSide[]) => {
  const d = sides.find((s) => s.kind === 'dancer');
  return d?.kind === 'dancer' ? { name: d.firstName?.trim() ?? '', photo: d.avatarUrl } : { name: '', photo: null };
};

/** The sheet: Dancer, one row per organiser page, Teacher, DJ; an area not held is an add row. */
export function sheetRows(f: Facts, where: SwitcherWhere): AreaRow[] {
  const cards = sheetCards(f.sides, undefined, where);
  const person = personOf(f.sides);
  const out: AreaRow[] = [];
  const addRow = (role: Area, to?: string): AreaRow => ({ key: role, role, name: '', ...facts(role, f), have: facts(role, f).have === 'no' ? 'no' : 'none', to });
  for (const kind of ['dancer', 'organiser'] as const) {
    const held = cards.filter((c) => c.role === kind);
    for (const c of held) {
      const side = c.side as ProfileSide;
      out.push({
        key: c.key, role: kind, name: sideTitle(side), photo: side.avatarUrl, current: c.current, to: c.to,
        ...(kind === 'dancer' ? facts('dancer', { ...f, roles: [dancerRole(f)] }) : { have: 'added' as const, status: null, left: null }),
      });
    }
    if (held.length === 0) out.push({ key: kind, role: kind, name: '', have: 'none', status: null, to: kind === 'dancer' ? FINISH_PROFILE_PATH : ORGANISER_AREA_HOME_PATH });
  }
  for (const role of ['teacher', 'dj'] as const) {
    const row = f.roles?.find((r) => r.role === role);
    if (!isAreaShown(role, row, f.progress)) { out.push(addRow(role)); continue; }
    const name = (role === 'dj' && f.djName) || person.name;
    out.push({ key: role, role, name, photo: person.photo, current: where.area === role, to: AREA_PATHS[role], ...facts(role, f) });
  }
  return out;
}

const PAGE_TO: Record<'dancer' | 'organiser', string> = { dancer: APP_HOME_PATH, organiser: ORGANISER_AREA_HOME_PATH };

/** Your areas: one row per area. A row with no address asks "Do you...?" first. */
export function pageRows(f: Facts): AreaRow[] {
  const person = personOf(f.sides);
  const organisers = f.sides.filter((s) => s.kind === 'organiser');
  return (['dancer', 'organiser', 'teacher', 'dj'] as const).map((role) => {
    const base = facts(role, f);
    const mine = base.have === 'added';
    const first = organisers[0];
    const name = role === 'organiser'
      ? first ? `${sideTitle(first)}${organisers.length > 1 ? ` and ${organisers.length - 1} more` : ''}` : ''
      : (role === 'dj' && f.djName) || person.name;
    const photo = role === 'organiser' ? first?.avatarUrl : person.photo;
    const to = role === 'teacher' || role === 'dj' ? (mine ? AREA_PATHS[role] : undefined) : mine ? PAGE_TO[role] : role === 'dancer' ? FINISH_PROFILE_PATH : ORGANISER_AREA_HOME_PATH;
    return { key: role, role, name, photo, to, ...base };
  });
}
