import { useState } from 'react';
import { flags } from '@/lib/featureFlags';
import { yearsDancingTextFromYears } from '@/lib/yearsDancing';
import { nationalityLabel } from '@/components/people/nationality';
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';
import { NO_EXTRAS, buildPublicDancerPage, type ContactLink, type PublicPageExtras } from '@/modules/dancer-app/public-page/model';
import { Card, Row } from './Card';
import { rt } from './tokens';

/** Only a cleaned http(s) address becomes a link (wa.me is https); mailto:, tel:, javascript: or a bare word: plain text. */
export function cleanHref(raw: string | null | undefined): string | null {
  try {
    const u = new URL((raw ?? '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}

export type StyleFamily = { family: 'Bachata' | 'Salsa' | 'Other dances' | 'Skills'; names: string[] };

const FAMILY_ORDER = ['Bachata', 'Salsa', 'Other dances', 'Skills'] as const;
const BARE_BACHATA: Record<string, string | null> = { sensual: null, dominican: null, 'dominican bachata': 'Dominican', moderna: null, traditional: null, tradicional: 'Traditional', fusion: null, influence: null };
const SKILL = /^(musicality|footwork|body movement)$|styling|shines|technique/;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * The one grouping for the dancer AND teacher Styles boxes. Bachata (every bachata style, bare or prefixed), Salsa,
 * Other dances (Zouk, Kizomba, typed junk), Skills. "Bachata Sensual" -> Sensual; bare Bachata / Salsa -> General.
 */
export function styleFamilies(styles: readonly unknown[]): StyleFamily[] {
  const out: Record<StyleFamily['family'], string[]> = { Bachata: [], Salsa: [], 'Other dances': [], Skills: [] };
  for (const raw of styles) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const s = raw.trim().replace(/\s+/g, ' ');
    const k = s.toLowerCase();
    let family: StyleFamily['family'] = 'Other dances';
    let name = s;
    if (/^bachata(\s|$)/.test(k)) { family = 'Bachata'; name = s.slice(7).trim() || 'General'; }
    else if (/^salsa(\s|$)/.test(k)) { family = 'Salsa'; name = s.slice(5).trim() || 'General'; }
    else if (Object.prototype.hasOwnProperty.call(BARE_BACHATA, k)) { family = 'Bachata'; name = BARE_BACHATA[k] ?? s; }
    else if (SKILL.test(k)) family = 'Skills';
    name = cap(name);
    if (!out[family].some((n) => n.toLowerCase() === name.toLowerCase())) out[family].push(name);
  }
  return FAMILY_ORDER.filter((f) => out[f].length).map((family) => ({ family, names: out[family] }));
}

/** SPEC .fam: the Styles box, grouped. Nothing to group: no box. */
export function StylesBox({ styles }: { styles: readonly unknown[] }) {
  const families = styleFamilies(styles);
  if (!families.length) return null;
  return (
    <Card title="Styles">
      <div style={{ padding: '10px 0 12px' }}>
        {families.map((f) => (
          <div key={f.family} style={{ display: 'grid', gridTemplateColumns: '92px 1fr', columnGap: 10, padding: '5px 0 0', fontSize: 15, lineHeight: '21.75px', fontWeight: 600 }}>
            <em style={{ fontStyle: 'normal', color: rt.accentText }}>{f.family}</em>
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{f.names.join(', ')}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

const list = (xs: readonly unknown[] | null | undefined): string[] =>
  (xs ?? []).filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean);

const CONTACT_LABEL: Record<Exclude<ContactLink['kind'], 'email'>, string> = { instagram: 'Instagram', website: 'Website', whatsapp: 'WhatsApp', facebook: 'Facebook' };
const CONTACT_ORDER = ['instagram', 'website', 'whatsapp', 'facebook'] as const;

/** One line, cut with "..." when long (S9); the link keeps the full address. */
const oneLine = (text: string) => <span style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span>;

const cup = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8" /></svg>;

const BIO_CLAMP_CHARS = 280;

/** S4: a profile with no dancing details shows one box with one line. */
const EmptyDancer = () => (
  <Card title="Dancer">
    <p style={{ margin: 0, padding: '6px 0 14px', textAlign: 'center', color: rt.mute, fontSize: 14, lineHeight: '20.3px' }}>No dancing details added yet.</p>
  </Card>
);

function Bio({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > BIO_CLAMP_CHARS;
  const clamped = long && !open;
  return (
    <div>
      <p style={{
        margin: 0, padding: clamped ? '2px 0 0' : '2px 0 12px', fontSize: 15, lineHeight: '24px', color: '#E3E8F2', whiteSpace: 'pre-line', overflowWrap: 'anywhere',
        ...(clamped ? { display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' } : {}) }}>{text}</p>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          style={{ display: 'block', margin: '0 auto', minHeight: 44, padding: '1px 6px', background: 'none', border: 0, color: rt.accentText, fontFamily: rt.fonts.body, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
        >
          {open ? 'Show less' : 'Read more'}
        </button>
      ) : null}
    </div>
  );
}

/** Mockup order: Dancer, Styles, Achievements, About me, partner, Details. extras null = that read failed: only its rows hide (S16). Never email (S3). */
export function DancerCards({ view, extras }: { view: DancerPublicViewModel; extras: PublicPageExtras | null }) {
  const page = buildPublicDancerPage(view, extras ?? NO_EXTRAS);
  const songs = list(page.songs);
  const families = styleFamilies(page.styles);
  const awards = list(page.highlights);
  const practice = view.lookingForPartner ? page.practice : null;
  // Ticked "looking for a partner" with nothing to show is not a dancing detail (the Card would drop itself).
  const partner = practice && (practice.lookingFor || list(practice.levels).length || practice.years || list(practice.goals).length || practice.details?.trim()) ? practice : null;
  const roots = nationalityLabel(view.nationality)?.name ?? null;
  const contacts = CONTACT_ORDER.map((kind) => page.contacts.find((c) => c.kind === kind)).filter((c): c is ContactLink => !!c);
  const years = page.experience ? (flags.yearsLadder ? yearsDancingTextFromYears(page.experience.years) : String(page.experience.years)) : null;
  const dancing = !!(years || page.role || songs.length || families.length || awards.length || page.bio || partner);

  return (
    <>
      {dancing ? (
        <>
          <Card title="Dancer">
            <Row label="Years dancing" value={years} />
            <Row label="Dances as" value={page.role} />
            <Row label="Favourite songs" value={songs.join(', ')} />
          </Card>
          <StylesBox styles={page.styles} />
          <Card title="Achievements">{awards.map((a, i) => <Row key={`${i}-${a}`} icon={cup} value={a} />)}</Card>
          <Card title="About me">{page.bio ? <Bio text={page.bio} /> : null}</Card>
          <Card title="Looking for a dance partner">
            <Row label="Role" value={partner?.lookingFor ?? null} />
            <Row label="Level" value={list(partner?.levels).join(', ')} />
            <Row label="Experience" value={partner?.years?.replace(/^(\d+)-(\d+) years$/, '$1 to $2 years') ?? null} />
            <Row label="Goals" value={list(partner?.goals).join(', ')} />
            <Row label="Message" value={partner?.details ?? null} />
          </Card>
        </>
      ) : <EmptyDancer />}
      <Card title="Details">
        <Row label="Roots" value={roots} />
        <Row label="Languages" value={page.languages.join(', ')} />
        {contacts.map((c) => <Row key={c.kind} label={CONTACT_LABEL[c.kind as keyof typeof CONTACT_LABEL]} value={c.kind === 'website' ? oneLine(c.label) : c.label} href={cleanHref(c.href)} />)}
      </Card>
    </>
  );
}
