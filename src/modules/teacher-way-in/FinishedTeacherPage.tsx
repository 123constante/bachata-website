// The person's own public teacher page, drawn under the buttons of the finished screen from the parts and the read of the live page.
import { useQuery } from '@tanstack/react-query';
import { useProfileProgramAppearances } from '@/hooks/useProfileProgramAppearances';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { visibleRoles } from '@/lib/searchEntities';
import { personCardPhoto } from '@/lib/seo/personCard';
import { fetchTeacherProfile, type TeacherRow } from '@/lib/teacherProfileData';
import { shareUrlFor } from '@/modules/person-page/frame/share';
import { Header, Tabs } from '@/modules/person-page/restore/Header';
import { PrivateLessonsBox } from '@/modules/person-page/restore/PrivateLessonsBox';
import { TeacherCards } from '@/modules/person-page/restore/TeacherDjCards';
import { rt } from '@/modules/person-page/restore/tokens';
import { TopRow } from '@/modules/person-page/restore/TopRow';
import { personTemplateModel } from '@/modules/person-page/template/model';
import { classesStateOf } from '@/modules/person-page/template/TeacherCard';
import { usePersonSnapshot } from '@/modules/person-page/usePersonRoles';
import { lessonsOf, whatsappLine } from './lessonsView';
import { teacherPageHref } from './paths';

/** The same key as the public page, so "See my page" opens on what is shown here. */
export const teacherPageKey = (id: string) => ['teacher-profile', id] as const;
export const useTeacherPage = (id: string, enabled: boolean) => useQuery({ queryKey: teacherPageKey(id), queryFn: () => fetchTeacherProfile(id), enabled, retry: false, staleTime: 60_000 });

export function FinishedTeacherPage({ id, teacher }: { id: string; teacher: TeacherRow }) {
  const snap = usePersonSnapshot(id).snapshot;
  const timeline = useProfileProgramAppearances('teacher', id, 1000);
  const model = personTemplateModel({
    role: 'teacher',
    id,
    slug: null,
    roles: snap?.heldRoles ?? snap?.roles ?? ['teacher'],
    teacherPagesOpen: flags.teacherDetail,
    team: snap?.organisers?.[0] ?? null,
    row: {
      entity_id: teacher.id,
      display_name: teacher.display_name,
      first_name: teacher.first_name,
      surname: teacher.surname,
      city: teacher.city?.name ?? null,
      nationality_code: teacher.nationality_code,
      bio: teacher.bio ?? null,
      languages: teacher.languages,
      instagram: teacher.instagram,
      website: teacher.website,
      years_teaching: teacher.years_teaching,
      teaching_styles: teacher.teaching_styles,
    },
    classes: timeline.data ?? [],
    today: londonTodayKey(),
  });
  const lessons = lessonsOf(teacher);
  const whatsapp = whatsappLine(teacher);
  return (
    <div data-testid="restore-teacher-page" style={{ flex: 1, background: '#0B1426', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13, lineHeight: '18.85px' }}>
      <div className="mx-auto" style={{ maxWidth: 480, padding: '0 10px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <TopRow backHref="/teachers" shareUrl={shareUrlFor('teacher', null, { pathname: teacherPageHref(id) })} shareTitle={`${model.top.name ?? 'Teacher'} on Bachata Calendar`} />
        <Header name={model.top.name} photo={personCardPhoto(null, teacher.photo_url)} nationality={model.top.flag} city={model.top.city} />
        <Tabs roles={[...new Set(['teacher' as const, ...visibleRoles(snap?.heldRoles ?? snap?.roles ?? ['teacher'], flags.teacherDetail)])]} current="teacher" slug={id} />
        {model.roleCard.kind === 'teacher' ? (
          <TeacherCards card={model.roleCard} about={model.about} state={classesStateOf({ mounted: true, isLoading: timeline.isLoading, isError: timeline.isError, data: timeline.data })} lessons={lessons ? <PrivateLessonsBox lessons={lessons} /> : null} whatsapp={whatsapp} />
        ) : null}
      </div>
    </div>
  );
}
