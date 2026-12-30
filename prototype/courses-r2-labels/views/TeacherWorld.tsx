// DRAWING COPY of src/modules/person-page/worlds/teacher/TeacherWorld.tsx: the only change is the two plain lines.
import RowLines from './RowLines';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { NationalityFlag } from '@/components/people/NationalityFlag';
import { useListImpressions } from '@/lib/listImpressions';
import { Avatar } from '@/modules/person-page/frame/Avatar';
import { TAP } from '@/modules/person-page/roleSwitch';
import { FOCUS_RING } from '@/modules/person-page/wall/tokens';
import { FONT, ROLE_COLOUR, TEACHER_PAPER as P, WORLD } from '@/modules/person-page/worlds/tokens';
import type { TeacherWorldView } from '@/modules/person-page/worlds/teacher/model';
import { PUBLIC_LINK_REL } from '@/lib/organiserLinkLabels';

const T = WORLD.teacher;
const FACE = 100;
const display = { fontFamily: FONT.teacherDisplay, fontWeight: 700 } as const;
const SECTION = { background: T.section.background, border: `1px solid ${T.section.border}` } as const;
const OUTLINE = { minHeight: TAP, fontSize: 14, color: T.accent, border: `1px solid ${T.avatar.ring}` } as const;

/**
 * The room each block takes, shared with the loading page (TeacherWorldLoading) so nothing jumps when
 * the reads answer (S4 critique: the page shifted 0.5 as it loaded). card = band 34 + 14 + face 100 + 18
 * (px, not rem: the phone root font is 13.5px, so a rem padding made the card 2px off its skeleton);
 * classes = the "Next class" box with one row (the commonest shape with a class); contact = the row's
 * fixed height (its two lines and py-2 fit inside it).
 */
export const TEACHER_ROOM = { card: 34 + 14 + FACE + 18, classes: 122, contact: 56 } as const;

/**
 * The teacher world (people arc S4): the studio timetable. A light lilac card (owner D7) with the
 * TEACHER band, the face (photo or initials), the name in Fraunces with the flag (never the code as
 * text), "Teaches in <city>" and "Speaks <languages>"; then the next classes, time first; then ONE
 * contact row and the dancer invite; the extra detail (years, styles, private lessons) only when
 * filled, under the classes. A teacher with nothing coming up gets one button to the classes
 * calendar, so a thin page still looks finished. All copy comes in on `view` (model.ts).
 */
export function TeacherWorld({ view, photo, classes, onRetry }: {
  view: TeacherWorldView;
  photo: string | null;
  /** The class read: rows show only when 'ready'. */
  classes: 'loading' | 'failed' | 'ready';
  onRetry: () => void;
}) {
  const track = useListImpressions('profile');
  return (
    <div data-testid="teacher-world" className="flex flex-col gap-3" style={{ fontFamily: FONT.body, color: T.ink }}>
      <div data-testid="teacher-card" className="overflow-hidden rounded-[18px]" style={{ background: T.card.background, color: T.card.ink, boxShadow: '0 10px 30px #00000066' }}>
        <div className="relative flex items-center px-[14px]" style={{ height: 34, background: P.band }}>
          <span className="font-extrabold" style={{ fontSize: 12, letterSpacing: '0.24em', color: P.bandInk }}>TEACHER</span>
          <i
            aria-hidden
            className="absolute"
            style={{
              right: 14, top: 11, width: 40, height: 12,
              background: `radial-gradient(circle at 6px 6px, ${T.ground} 5px, transparent 5.5px), radial-gradient(circle at 34px 6px, ${T.ground} 5px, transparent 5.5px)`,
            }}
          />
        </div>
        <div
          className="flex items-center gap-[14px] px-[14px] pb-[18px] pt-[14px]"
          style={{ backgroundImage: `repeating-linear-gradient(0deg, ${P.rule} 0 1px, transparent 1px 26px)`, backgroundPosition: '0 6px' }}
        >
          <div className="relative flex-none" style={{ width: FACE, height: FACE }}>
            <Avatar name={view.big} photo={photo} world="teacher" size={FACE} />
          </div>
          <div className="min-w-0">
            <h1 data-testid="teacher-name" className="m-0" style={{ ...display, fontSize: view.big.length > 18 ? 23 : 27, lineHeight: 1.1, color: T.card.ink, overflowWrap: 'anywhere' }}>
              {view.big}
              {view.flag ? (
                <span data-testid="teacher-flag" className="relative ml-2 inline-block align-middle" style={{ width: 24, height: 16 }}>
                  <NationalityFlag code={view.flag} size={48} placement="inset" inset={0} />
                </span>
              ) : null}
            </h1>
            {view.lines.map((l) => (
              <p key={l} data-testid="teacher-line" className="m-0 mt-[6px] font-semibold" style={{ fontSize: 14, color: T.card.muted }}>{l}</p>
            ))}
          </div>
        </div>
      </div>

      {classes === 'loading' ? (
        <div data-testid="teacher-classes-loading" aria-busy="true" aria-label="Loading classes" className="animate-pulse rounded-[18px]" style={{ ...SECTION, height: TEACHER_ROOM.classes }} />
      ) : null}

      {classes === 'failed' ? (
        <section data-testid="teacher-classes-failed" className="rounded-[18px] px-3 py-[14px]" style={SECTION}>
          <p className="m-0" style={{ fontSize: 14, color: P.rowMuted }}>Couldn&rsquo;t load the classes.</p>
          <button type="button" onClick={onRetry} className={`mt-2 w-full rounded-full font-bold ${FOCUS_RING}`} style={OUTLINE}>
            Try again
          </button>
        </section>
      ) : null}

      {/* Where the classes would be: nothing coming up says so, then what the visitor can do. */}
      {classes === 'ready' && view.emptyAction ? (
        <div data-testid="teacher-empty" className="flex flex-col gap-2">
          <p data-testid="teacher-empty-note" className="m-0 text-center" style={{ fontSize: 14, color: P.rowMuted }}>{view.emptyAction.note}</p>
          <Link
            to={view.emptyAction.href}
            data-testid="teacher-empty-action"
            className={`flex items-center justify-center rounded-full font-extrabold ${FOCUS_RING}`}
            style={{ minHeight: TAP, fontSize: 14, color: ROLE_COLOUR.teacher.on, background: ROLE_COLOUR.teacher.fill }}
          >
            {view.emptyAction.label}
          </Link>
        </div>
      ) : null}

      {classes === 'ready' && view.upcoming.length ? (
        <section data-testid="teacher-classes" className="rounded-[18px] px-3 py-[14px]" style={SECTION}>
          <h2 className="m-0 mb-2" style={{ ...display, fontSize: 22, lineHeight: 1.15, color: T.ink }}>{view.heading}</h2>
          <div className="flex flex-col gap-[6px]">
            {view.upcoming.map((c) => (
              <Link
                key={c.eventId}
                ref={track(c.eventId)}
                to={`/event/${c.eventId}`}
                data-testid="teacher-class"
                className={`flex items-center gap-[14px] rounded-[14px] px-3 py-2 ${FOCUS_RING}`}
                style={{ minHeight: 60, background: T.section.row, borderLeft: `4px solid ${T.accent}` }}
              >
                {c.time ? <span data-testid="teacher-class-time" className="flex-none" style={{ ...display, fontSize: 22, color: P.time }}>{c.time}</span> : null}
                <span className="flex min-w-0 flex-1 flex-col">
                  {c.date ? <b data-testid="teacher-class-date" style={{ fontSize: 15, color: P.rowInk }}>{c.date}</b> : null}
                  <RowLines id={c.eventId} tone="paper" />
                  <small style={{ fontSize: 13, color: P.rowMuted, overflowWrap: 'anywhere' }}>{c.venue ? `${c.name} \u00B7 ${c.venue}` : c.name}</small>
                </span>
                <ChevronRight className="h-4 w-4 flex-none" style={{ color: P.rowMuted }} aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Owner: the extra detail only when filled, under the classes. */}
      {view.details.length ? (
        <dl data-testid="teacher-details" className="m-0 flex flex-col gap-2 rounded-[18px] px-3 py-3" style={SECTION}>
          {view.details.map((d) => (
            <div key={d.label} className="flex items-baseline justify-between gap-3">
              <dt className="flex-none font-bold uppercase" style={{ fontSize: 11, letterSpacing: '0.12em', color: P.contactKey }}>{d.label}</dt>
              <dd className="m-0 min-w-0 text-right" style={{ fontSize: 14, color: P.rowInk, overflowWrap: 'anywhere' }}>{d.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {/* Shown while the classes load too (it comes from the teacher row): it used to arrive with them, 58 px lower. */}
      {view.contact ? (
        <a
          href={view.contact.href}
          target="_blank"
          rel={PUBLIC_LINK_REL}
          data-testid="teacher-contact"
          className={`flex items-center gap-3 rounded-[14px] px-3 py-2 ${FOCUS_RING}`}
          style={{ minHeight: TEACHER_ROOM.contact, ...SECTION }}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <small className="font-bold uppercase" style={{ fontSize: 11, letterSpacing: '0.12em', color: P.contactKey }}>{view.contact.label}</small>
            <span className="truncate" style={{ fontSize: 15, color: P.rowInk }}>{view.contact.value}</span>
          </span>
          <ChevronRight className="h-4 w-4 flex-none" style={{ color: P.rowMuted }} aria-hidden />
        </a>
      ) : null}

      {view.invite ? (
        <Link
          to={view.invite.href}
          data-testid="teacher-invite"
          className={`flex items-center justify-center rounded-full px-3 text-center font-bold ${FOCUS_RING}`}
          style={{ minHeight: TAP, fontSize: 14, color: WORLD.dancer.avatar.ink, background: WORLD.dancer.avatar.background, border: `1px solid ${WORLD.dancer.avatar.ring}` }}
        >
          {view.invite.label}
        </Link>
      ) : null}
    </div>
  );
}
