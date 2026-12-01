import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { NationalityFlag } from '@/components/people/NationalityFlag';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import type { PublicDancerPageModel } from './model';

/**
 * Public dancer page, "M1" look (owner-picked 2026-12-01): centred photo + name, a green partner
 * block, then ONE white card of label/value rows. Shown only with dancerPageFieldsFlag.on.
 * Pure view of PublicDancerPageModel. Email and phone are never rendered here (the contact
 * section is a slot the page fills, exactly as the teal page does). Explicit px sizes: the
 * site's html font is ~13.5px on phones, so rem renders small.
 */
const GROUND = '#EEF1F5';
const INK = '#111827';
const GREEN = '#0A6B57';
const LINK = '#0A6B57';
const LABEL = '#4B5563';
const CARD_BORDER = '#D5DBE3';
const CHIP_BG = '#E1F3EE';
const CHIP_INK = '#0A4F41';
const PHOTO_PX = 104;
const FLAG_BASIS_PX = 91;
const BIO_CLAMP_CHARS = 280;
const TAP = { minHeight: 44 } as const;

export type DancerPageM1Props = {
  model: PublicDancerPageModel;
  embedded?: boolean;
  back?: boolean;
  /** The existing Share / Going / Contact / Join sections, built by the page (logic untouched). */
  slots?: { share?: ReactNode; sections?: ReactNode };
};

const Row = ({ label, children, testId }: { label: string; children: ReactNode; testId: string }) => (
  <div className="flex gap-3 py-2.5" style={{ borderTop: `1px solid ${CARD_BORDER}` }} data-testid={testId}>
    <div className="shrink-0 text-[10.5px] font-bold uppercase tracking-[.6px] pt-[3px]" style={{ width: 92, color: LABEL }}>{label}</div>
    <div className="min-w-0 flex-1 text-[14px] leading-snug break-words" style={{ color: INK }}>{children}</div>
  </div>
);

const Lines = ({ items }: { items: string[] }) => (
  <ul className="space-y-1">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
);

const Bio = ({ text }: { text: string }) => {
  const [open, setOpen] = useState(false);
  const long = text.length > BIO_CLAMP_CHARS || text.split('\n').length > 6;
  return (
    <div>
      <p
        id="dancer-m1-bio-text"
        className="whitespace-pre-line"
        style={open || !long ? undefined : { display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        data-testid="dancer-m1-bio-text"
      >{text}</p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="dancer-m1-bio-text"
          className="text-[14px] font-bold underline"
          style={{ ...TAP, color: LINK, background: 'transparent' }}
          data-testid="dancer-m1-bio-toggle"
        >{open ? 'Show less' : 'Read more'}</button>
      )}
    </div>
  );
};

export function DancerPageM1({ model, embedded = false, back = true, slots }: DancerPageM1Props) {
  const p = model.practice;
  const looking = model.stamp !== null && p !== null;
  const exp = model.experience;
  const since = exp ? new Date().getFullYear() - exp.years : null;
  const partnerCols = looking
    ? [
        p.lookingFor && { label: 'Wants', value: p.lookingFor },
        p.years && { label: 'Dancing', value: p.years },
        p.goals.length > 0 && { label: 'For', value: p.goals.join(', ') },
      ].filter((x): x is { label: string; value: string } => Boolean(x))
    : [];
  const sub = [
    'Dancer',
    model.city,
  ].filter(Boolean);

  return (
    <div data-profile="dancer" data-testid="dancer-page-v2" data-look="m1" className="relative z-10 mx-auto w-full px-3 pb-6" style={{ maxWidth: 480, background: GROUND, color: INK, isolation: 'isolate' }}>
      {!embedded && back && (
        <div className="flex items-center" style={TAP}>
          <Link to="/dancers" className="inline-flex items-center gap-2 text-[15px] font-bold" style={{ ...TAP, color: LINK }} data-testid="dancer-back">
            <ArrowLeft className="w-4 h-4" aria-hidden /> Back
          </Link>
        </div>
      )}
      {embedded && <div style={{ height: 8 }} />}

      <header className="text-center" data-testid="dancer-portrait">
        {!embedded && (
          <>
            <div className="relative mx-auto" style={{ width: PHOTO_PX, height: PHOTO_PX }} data-testid={model.avatarUrl ? undefined : 'dancer-portrait-placeholder'}>
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center" style={{ background: GREEN }}>
                <PersonAvatar photoUrl={model.avatarUrl ? optimizedImageUrl(model.avatarUrl, srcWidthFor(PHOTO_PX * 2)) : null} name={model.name} size={PHOTO_PX} loading="eager" alt={model.name} />
              </div>
              <NationalityFlag code={model.nationalityCode} size={FLAG_BASIS_PX} placement="corner" />
            </div>
            <h1 className="mt-2 text-[22px] font-extrabold leading-tight break-words" style={{ color: INK }} data-testid="dancer-name">{model.name}</h1>
          </>
        )}
        <p className="mt-0.5 text-[14px]" style={{ color: LABEL }} data-testid="dancer-role-line">{sub.join(' \u00b7 ')}</p>
      </header>

      {looking && (
        <section className="mt-3 rounded-[10px] p-3" style={{ background: GREEN, color: '#fff' }} data-testid="dancer-practice">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-extrabold">Looking for a partner</h2>
            <span className="text-[13px] font-bold">Open</span>
          </div>
          {partnerCols.length > 0 && (
            <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${partnerCols.length}, minmax(0, 1fr))` }} data-testid="dancer-m1-partner-cols">
              {partnerCols.map((c) => (
                <div key={c.label} className="min-w-0">
                  <div className="text-[10.5px] font-bold uppercase tracking-[.6px]" style={{ opacity: 0.85 }}>{c.label}</div>
                  <div className="text-[14px] font-bold break-words">{c.value}</div>
                </div>
              ))}
            </div>
          )}
          {p.details && <p className="mt-2 text-[14px] leading-snug break-words whitespace-pre-line" data-testid="dancer-m1-partner-note">{p.details}</p>}
        </section>
      )}

      <section className="mt-3 rounded-[10px] px-3 pb-1" style={{ background: '#fff', border: `1px solid ${CARD_BORDER}` }} aria-label="Details" data-testid="dancer-m1-card">
        {model.role && <Row label="Role" testId="m1-role">{model.role}</Row>}
        {model.city && <Row label="City" testId="m1-city">{model.city}</Row>}
        {model.nationality && <Row label="From" testId="m1-from">{model.nationality}</Row>}
        {model.languages.length > 0 && <Row label="Languages" testId="m1-languages">{model.languages.join(', ')}</Row>}
        {exp && (
          <Row label="Dancing" testId="m1-dancing">
            {exp.years} {exp.years === 1 ? 'year' : 'years'}{since !== null && since > 1900 && exp.years > 0 ? ` \u00b7 since ${since}` : ''}
          </Row>
        )}
        {model.styles.length > 0 && (
          <Row label="Styles" testId="m1-styles">
            <div className="flex flex-wrap gap-1.5">
              {model.styles.map((s, i) => <span key={i} className="rounded-full px-2.5 py-0.5 text-[13px] font-bold" style={{ background: CHIP_BG, color: CHIP_INK }}>{s}</span>)}
            </div>
          </Row>
        )}
        {model.songs.length > 0 && <Row label="Songs" testId="m1-songs"><Lines items={model.songs} /></Row>}
        {model.highlights.length > 0 && <Row label="Achievements" testId="m1-achievements"><Lines items={model.highlights} /></Row>}
        {model.bio && <Row label="About" testId="m1-about"><Bio text={model.bio} /></Row>}
      </section>

      {(slots?.share || slots?.sections) && (
        <div className="mt-3 rounded-[14px] px-3 pb-4 pt-1" style={{ background: '#06191F', color: '#EAF7FA' }} data-testid="dancer-m1-teal-sections">
          {slots.share && <div className="flex justify-end">{slots.share}</div>}
          {slots.sections}
        </div>
      )}
    </div>
  );
}

export default DancerPageM1;
