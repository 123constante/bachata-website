import { useState } from 'react';
import { nationalityLabel } from '@/components/people/nationality';
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';
import { NO_EXTRAS, buildPublicDancerPage, type ContactLink, type PublicPageExtras } from '@/modules/dancer-app/public-page/model';
import { Card, Row } from './Card';
import { rt } from './tokens';

/**
 * Only a cleaned http(s) address may become a link (wa.me is https). Anything else (mailto:, tel:,
 * javascript:, a bare word) is shown as plain text, never as an href.
 */
export function cleanHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export type StyleFamily = { family: 'Bachata' | 'Salsa' | 'Other'; names: string[] };

/**
 * S5: "Bachata Sensual" -> Bachata: Sensual; a bare "Bachata" -> Bachata: General; same for Salsa.
 * Everything else (Zouk, Kizomba, typed junk) goes to Other, as typed. Empty families are dropped.
 */
export function styleFamilies(styles: readonly unknown[]): StyleFamily[] {
  const out: Record<StyleFamily['family'], string[]> = { Bachata: [], Salsa: [], Other: [] };
  for (const raw of styles) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const s = raw.trim().replace(/\s+/g, ' ');
    const m = /^(bachata|salsa)(?:\s+(.+))?$/i.exec(s);
    const family = m ? (m[1].toLowerCase() === 'bachata' ? 'Bachata' : 'Salsa') : 'Other';
    const name = m ? (m[2] ?? 'General') : s;
    if (!out[family].includes(name)) out[family].push(name);
  }
  return (['Bachata', 'Salsa', 'Other'] as const).filter((f) => out[f].length).map((family) => ({ family, names: out[family] }));
}

const list = (xs: readonly unknown[] | null | undefined): string[] =>
  (xs ?? []).filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean);

const CONTACT_LABEL: Record<Exclude<ContactLink['kind'], 'email'>, string> = { instagram: 'Instagram', website: 'Website', whatsapp: 'WhatsApp', facebook: 'Facebook' };
const CONTACT_ORDER = ['instagram', 'website', 'whatsapp', 'facebook'] as const;

/** One line, cut with "..." when long (S9); the link keeps the full address. */
const oneLine = (text: string) => (
  <span style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span>
);

const cup = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}>
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8" />
  </svg>
);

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
      <p
        data-testid="restore-bio"
        style={{
          margin: 0, padding: clamped ? '2px 0 0' : '2px 0 12px', fontSize: 15, lineHeight: '24px', color: '#E3E8F2', whiteSpace: 'pre-line', overflowWrap: 'anywhere',
          ...(clamped ? { display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' } : {}),
        }}
      >
        {text}
      </p>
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

/**
 * The dancer page cards in the mockup order (S4, S5, S9): Dancer, Styles, Achievements, About me,
 * Looking for a dance partner, Details. `extras` null = the bio / languages / WhatsApp read failed or
 * was not made: only those rows are hidden (S16). Contacts come from buildPublicDancerPage, minus
 * email (S3: email and phone never shown).
 */
export function DancerCards({ view, extras }: { view: DancerPublicViewModel; extras: PublicPageExtras | null }) {
  const page = buildPublicDancerPage(view, extras ?? NO_EXTRAS);
  const songs = list(page.songs);
  const families = styleFamilies(page.styles);
  const awards = list(page.highlights);
  const partner = view.lookingForPartner ? page.practice : null;
  const partnerLevels = list(partner?.levels).join(', ');
  const partnerGoals = list(partner?.goals).join(', ');
  const roots = nationalityLabel(view.nationality)?.name ?? null;
  const contacts = CONTACT_ORDER.map((kind) => page.contacts.find((c) => c.kind === kind)).filter((c): c is ContactLink => !!c);
  const years = page.experience ? String(page.experience.years) : null;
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
          <Card title="Styles">
            {families.length ? (
              <div style={{ padding: '0 0 10px' }}>
                {families.map((f) => (
                  <div key={f.family} style={{ display: 'grid', gridTemplateColumns: '92px 1fr', columnGap: 10, padding: '5px 0 0', fontSize: 15, lineHeight: '21.75px', fontWeight: 600 }}>
                    <em style={{ fontStyle: 'normal', color: rt.accentText }}>{f.family}</em>
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{f.names.join(', ')}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>
          <Card title="Achievements">
            {awards.map((a, i) => <Row key={`${i}-${a}`} icon={cup} value={a} />)}
          </Card>
          <Card title="About me">{page.bio ? <Bio text={page.bio} /> : null}</Card>
          <Card title="Looking for a dance partner">
            <Row label="Role" value={partner?.lookingFor ?? null} />
            <Row label="Level" value={partnerLevels} />
            <Row label="Experience" value={partner?.years?.replace(/^(\d+)-(\d+) years$/, '$1 to $2 years') ?? null} />
            <Row label="Goals" value={partnerGoals} />
            <Row label="Message" value={partner?.details ?? null} />
          </Card>
        </>
      ) : (
        <EmptyDancer />
      )}
      <Card title="Details">
        <Row label="Roots" value={roots} />
        <Row label="Languages" value={page.languages.join(', ')} />
        {contacts.map((c) => {
          const href = cleanHref(c.href);
          const label = CONTACT_LABEL[c.kind as keyof typeof CONTACT_LABEL];
          return <Row key={c.kind} label={label} value={c.kind === 'website' ? oneLine(c.label) : c.label} href={href} />;
        })}
      </Card>
    </>
  );
}
