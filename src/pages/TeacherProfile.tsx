import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { optimizedImageUrl } from '@/lib/imageCdn';
import {
  ArrowLeft, MapPin, GraduationCap, Instagram, Globe, Mail, Phone,
  Users, User, Calendar, Languages, Sparkles, Trophy, BookOpen,
  MessageCircle, CheckCircle2, ExternalLink, Facebook,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { useEntitySlugOrId, useCanonicalReplaceState } from '@/lib/seo';
import ProfileEventTimeline from '@/components/profile/ProfileEventTimeline';
import { buildCityPath } from '@/lib/cityPath';
import { safeExternalHref } from '@/lib/url';
import { useCity } from '@/contexts/CityContext';
import { AlsoRoles } from '@/modules/person-page/AlsoRoles';
import { buildMailtoHref, buildTelHref } from '@/lib/contactValidation';
import { flags } from '@/lib/featureFlags';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { personPublicName } from '@/lib/personPublicName';
import { AmbassadorBadge } from '@/modules/ambassador/link/AmbassadorBadge';
import { TeacherWorldLoading, TeacherWorldMissing, TeacherWorldPage } from '@/modules/person-page/worlds/teacher';
import { PUBLIC_LINK_REL } from '@/lib/organiserLinkLabels';
import { useMemo, useSyncExternalStore } from 'react';
import { useProfileProgramAppearances } from '@/hooks/useProfileProgramAppearances';
import { londonTodayKey } from '@/lib/londonDate';
import { personCardPhoto } from '@/lib/seo/personCard';
import { usePersonSnapshot } from '@/modules/person-page/usePersonRoles';
import { personTemplateModel } from '@/modules/person-page/template/model';
import { PersonTemplate, PersonTemplateShell, PersonTemplateSkeleton } from '@/modules/person-page/template/PersonTemplate';
import { TeacherCard, classesStateOf } from '@/modules/person-page/template/TeacherCard';
import { RestoreRolePage, restoreStatus } from '@/modules/person-page/restore/RestoreDancerPage';
import { TeacherCards } from '@/modules/person-page/restore/TeacherDjCards';

type TeacherRow = {
  id: string;
  display_name?: string | null;
  first_name: string | null;
  surname: string | null;
  hide_surname: boolean | null;
  photo_url: string | null;
  teaching_styles: string[] | null;
  years_teaching: number | null;
  offers_group: boolean | null;
  offers_private: boolean | null;
  private_lesson_types: string[] | null;
  private_lesson_locations: string[] | null;
  private_travel_distance: number | null;
  travel_willingness: string | null;
  instagram: string | null;
  facebook: string | null;
  website: string | null;
  public_email: string | null;
  phone: string | null;
  nationality: string | null;
  /** People arc S4: the world draws the flag from this (the old page printed `nationality` as text). */
  nationality_code: string | null;
  languages: string[] | null;
  achievements: string[] | null;
  availability: string | null;
  faq: string | null;
  journey: string | null;
  gallery_urls: string[] | null;
  person_entity_id: string | null;
  city: { name: string } | null;
  /** dancer_profiles.bio (person template About me). Optional: only the template branch reads it. */
  bio?: string | null;
};

/**
 * /teachers/:id with flags.personTemplate ON (ARC docs/person-page/ARC.md): TOP, role tabs, the
 * teacher card, then About, built by personTemplateModel from the reads this page already makes.
 * Its own component so the flag-OFF page makes none of these reads.
 */
const noSubscribe = () => () => {};

/** restore: the dancer-restore look (flags.dancerRestore && personTemplate), same reads and model. */
function TeacherTemplatePage({ id, slug, teacher, restore = false }: { id: string; slug?: string | null; teacher: TeacherRow; restore?: boolean }) {
  const person = usePersonSnapshot(id);
  // The timeline is not dehydrated by the loader: read it after mount (server and first client render match).
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const timeline = useProfileProgramAppearances('teacher', mounted ? id : undefined, 1000);
  const snap = person.snapshot;
  const model = useMemo(
    () => personTemplateModel({
      role: 'teacher',
      id,
      slug,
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
    }),
    [id, slug, snap, teacher, timeline.data],
  );
  const breadcrumbs = buildBreadcrumbs('teacher.detail', { entityName: model.top.name ?? undefined, isLoading: false });
  const classesState = classesStateOf({ mounted, isLoading: timeline.isLoading, isError: timeline.isError, data: timeline.data });
  if (restore) {
    const cards = model.roleCard.kind === 'teacher' ? <TeacherCards card={model.roleCard} about={model.about} state={classesState} /> : null;
    return <RestoreRolePage role="teacher" id={id} slug={slug} status="ready" model={model} photo={personCardPhoto(null, teacher.photo_url)} cards={cards} onRetry={() => {}} />;
  }
  const card = model.roleCard.kind === 'teacher' ? <TeacherCard card={model.roleCard} classesState={classesState} /> : null;
  return (
    <PersonTemplateShell breadcrumbs={breadcrumbs} backHref="/teachers">
      <PersonTemplate model={model} photo={personCardPhoto(null, teacher.photo_url)} roleCard={card} tabsPending={!person.answered} />
    </PersonTemplateShell>
  );
}

/* ── helpers ─────────────────────────────────────────── */

const getInstagramHandle = (raw: string | null) => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('@')) return trimmed;
  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    const seg = url.pathname.split('/').filter(Boolean)[0];
    return seg ? `@${seg}` : '@instagram';
  } catch {
    return '@instagram';
  }
};

const getInstagramUrl = (raw: string | null) => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return safeExternalHref(trimmed) ?? null;
  const handle = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  return `https://instagram.com/${handle}`;
};

const getExperienceLevel = (years: number) => {
  if (years >= 10) return { label: 'Master', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' };
  if (years >= 6) return { label: 'Senior', color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30' };
  if (years >= 3) return { label: 'Experienced', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/30' };
  return { label: 'Rising', color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30' };
};

/* ── animation variants ──────────────────────────────── */

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  show: { opacity: 1, scale: 1 },
};

/* ── component ───────────────────────────────────────── */

const TeacherProfile = () => {
  const { id: routeParam } = useParams<{ id: string }>();
  const resolved = useEntitySlugOrId(routeParam, 'dancer_profiles');
  const id = resolved.id ?? undefined;
  useCanonicalReplaceState({
    arrivedViaUuid: resolved.arrivedViaUuid,
    slug: resolved.slug,
    buildPath: (s) => `/teachers/${s}`,
  });
  const navigate = useNavigate();
  const { data: teacher, isLoading, error, refetch } = useQuery({
    queryKey: ['teacher-profile', id],
    queryFn: async () => {
      if (!id) throw new Error('Teacher ID is required');

      const { data, error } = await supabase.rpc('get_public_teacher_detail_v1', { p_entity_id: id });

      if (error) throw error;
      const row = (data ?? [])[0] as unknown as
        | {
            entity_id: string;
            display_name?: string | null;
            first_name: string | null;
            surname: string | null;
            photo_url: string | null;
            gallery_urls: string[] | null;
            city: string | null;
            nationality: string | null;
            years_teaching: number | null;
            teaching_styles: string[] | null;
            languages: string[] | null;
            achievements: string[] | null;
            faq: string | null;
            journey: string | null;
            offers_private: boolean | null;
            availability: string | null;
            private_lesson_types: string[] | null;
            private_lesson_locations: string[] | null;
            private_travel_distance: number | null;
            website: string | null;
            instagram: string | null;
            facebook: string | null;
            email: string | null;
            phone: string | null;
            /** Not in the generated types yet (the RPC returns it): optional so the cast still checks. */
            nationality_code?: string | null;
            bio?: string | null;
          }
        | undefined;
      if (!row) throw new Error('Teacher not found');

      const mapped: TeacherRow = {
        id: row.entity_id,
        display_name: row.display_name,
        first_name: row.first_name,
        surname: row.surname,
        hide_surname: false,
        photo_url: row.photo_url,
        teaching_styles: row.teaching_styles,
        years_teaching: row.years_teaching,
        offers_group: false,
        offers_private: row.offers_private,
        private_lesson_types: row.private_lesson_types,
        private_lesson_locations: row.private_lesson_locations,
        private_travel_distance: row.private_travel_distance,
        travel_willingness: null,
        instagram: row.instagram,
        facebook: row.facebook,
        website: row.website,
        public_email: row.email,
        phone: row.phone,
        nationality: row.nationality,
        nationality_code: row.nationality_code ?? null,
        languages: row.languages,
        achievements: row.achievements,
        availability: row.availability,
        faq: row.faq,
        journey: row.journey,
        gallery_urls: row.gallery_urls,
        person_entity_id: null,
        city: row.city ? { name: row.city } : null,
        bio: row.bio ?? null,
      };
      return mapped;
    },
    enabled: !!id,
  });
  // No useSeo() here. TeacherProfile renders only under app/routes/teachers.tsx,
  // which wraps in InitialVisiblePageTransition and so sets RouteOwnsHeadContext --
  // useSeo returns before touching the head. That route's loader + meta() own it,
  // running resolvePublicName (not getPublicName, whose 'Teacher' fallback is a
  // placeholder a crawler reads as a real name) over the same row, so the soft-404
  // is closed on the served HTML.
  //
  // A call stood here, annotated as inert but 'kept correct anyway'. That claimed
  // more than it could: the route's meta() has a locked / no-data branch, so a
  // woken call would contradict the document rather than back it up. Deleted for
  // the reason BentoPage.tsx gives, whose census also says which useSeo calls are
  // LIVE -- do not generalise from route type (arc W22).
  const { citySlug } = useCity();
  const classesPath = buildCityPath(citySlug, 'classes');

  // Dancer restore (flags.dancerRestore && flags.personTemplate): every state, not-found and failed too, in the restored page.
  if (flags.dancerRestore && flags.personTemplate) {
    const status = restoreStatus(isLoading || resolved.isLoading, error, !!(teacher && id), 'Teacher not found');
    if (status === 'ready' && teacher && id) return <TeacherTemplatePage id={id} slug={resolved.slug} teacher={teacher} restore />;
    return <RestoreRolePage role="teacher" id={id} slug={resolved.slug} status={status} onRetry={() => void refetch()} />;
  }
  // Person template (flags.personTemplate ON; wins over personWorlds). Missing/error falls through to
  // the existing not-found state below. Flag OFF: this block is skipped and the page is as before.
  if (flags.personTemplate && (isLoading || (teacher && id && !error))) {
    if (isLoading || !teacher || !id) {
      return (
        <PersonTemplateShell breadcrumbs={buildBreadcrumbs('teacher.detail', { entityName: undefined, isLoading: true })} backHref="/teachers">
          <PersonTemplateSkeleton />
        </PersonTemplateShell>
      );
    }
    return <TeacherTemplatePage id={id} slug={resolved.slug} teacher={teacher} />;
  }
  // People arc S4 (flags.personWorlds ON): every state in the one world shell, PersonFrame (Back,
  // Share, role tabs) and the teacher world. OFF: the classic page below (AlsoRoles is only there).
  if (flags.personWorlds) {
    const name = teacher ? personPublicName({ ...teacher, entity_id: teacher.id }) : null;
    const breadcrumbs = buildBreadcrumbs('teacher.detail', { entityName: name ?? undefined, isLoading });
    if (isLoading) return <TeacherWorldLoading breadcrumbs={breadcrumbs} />;
    if (error || !teacher || !id) return <TeacherWorldMissing breadcrumbs={breadcrumbs} />;
    return (
      <TeacherWorldPage
        id={id}
        slug={resolved.slug}
        photo={teacher.photo_url}
        breadcrumbs={breadcrumbs}
        row={{
          entity_id: teacher.id,
          display_name: teacher.display_name,
          first_name: teacher.first_name,
          surname: teacher.surname,
          city: teacher.city?.name ?? null,
          nationality_code: teacher.nationality_code,
          languages: teacher.languages,
          website: teacher.website,
          instagram: teacher.instagram,
          facebook: teacher.facebook,
          years_teaching: teacher.years_teaching,
          teaching_styles: teacher.teaching_styles,
          offers_private: teacher.offers_private,
        }}
      />
    );
  }

  /* ── loading ──── */
  if (isLoading) {
    return (
      <GlobalLayout
        showSubheader={false}
        backHref="/teachers"
      >
        <div className="max-w-5xl mx-auto px-4 pb-24 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Skeleton className="col-span-2 row-span-2 h-[340px] rounded-xl" />
            <Skeleton className="h-[160px] rounded-xl" />
            <Skeleton className="h-[160px] rounded-xl" />
            <Skeleton className="h-[160px] rounded-xl" />
            <Skeleton className="h-[160px] rounded-xl" />
          </div>
        </div>
      </GlobalLayout>
    );
  }

  /* ── error / not found ──── */
  if (error || !teacher) {
    console.error('TeacherProfile error:', { error, teacher, id });
    return (
      <GlobalLayout
        showSubheader={false}
        backHref="/teachers"
        hero={{
          emoji: '🎓',
          titleWhite: 'Teacher',
          titleOrange: 'not found',
          largeTitle: true,
        }}
      >
        <div className="max-w-4xl mx-auto px-4 pb-24 text-center">
          <GraduationCap className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground mb-2">{error?.message ?? 'The teacher profile you\'re looking for doesn\'t exist.'}</p>
          {id && <p className="text-xs text-muted-foreground mb-6">ID: {id}</p>}
          <Button onClick={() => navigate('/teachers')} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Teachers
          </Button>
        </div>
      </GlobalLayout>
    );
  }

  /* ── derived data ──── */
  const displayName = personPublicName({ ...teacher, entity_id: teacher.id }) ?? 'Teacher';
  const instagramHandle = getInstagramHandle(teacher.instagram);
  const instagramUrl = getInstagramUrl(teacher.instagram);
  const websiteUrl = safeExternalHref(teacher.website);
  const facebookUrl = safeExternalHref(teacher.facebook);
  const hasExperience = typeof teacher.years_teaching === 'number' && teacher.years_teaching >= 0;
  const expLevel = hasExperience ? getExperienceLevel(teacher.years_teaching!) : null;
  const mailtoHref = buildMailtoHref(teacher.public_email);
  const telHref = buildTelHref(teacher.phone);
  const hasConnect = instagramUrl || facebookUrl || websiteUrl || mailtoHref || telHref;
  const hasLessons = teacher.offers_group || teacher.offers_private;
  const hasLanguages = teacher.languages && teacher.languages.length > 0;
  const hasAchievements = teacher.achievements && teacher.achievements.length > 0;
  const hasGallery = teacher.gallery_urls && teacher.gallery_urls.length > 0;

  // Parse FAQ as lines
  const faqLines = teacher.faq
    ? teacher.faq.split('\n').filter((l) => l.trim())
    : [];

  const teacherSubtitle = [teacher.city?.name, teacher.nationality].filter(Boolean).join(' · ');

  return (
    <GlobalLayout
      showSubheader={false}
      backHref="/teachers"
      hero={{
        emoji: '🎓',
        titleWhite: displayName,
        titleOrange: 'Teacher',
        subtitle: teacherSubtitle,
        largeTitle: true,
      }}
    >
      <div className="max-w-5xl mx-auto px-4 pb-24">
        <AlsoRoles current="teacher" id={id} slug={resolved.slug} className="pb-3" />
        <AmbassadorBadge profileId={id} />
        {/* ═══ Bento Grid ═══ */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 md:grid-cols-4 gap-4 auto-rows-[minmax(160px,auto)]"
        >
          {/* ── Teaching Experience (1×1) ── */}
          {hasExperience && expLevel && (
            <motion.div variants={itemVariants} className="col-span-1 row-span-1">
              <Card className={`h-full p-5 border-white/10 ${expLevel.bg} backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80 flex flex-col justify-between`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Experience</span>
                  </div>
                  <Badge variant="outline" className={`text-[10px] ${expLevel.color} ${expLevel.border} ${expLevel.bg}`}>
                    {expLevel.label}
                  </Badge>
                </div>
                <div className="mt-auto">
                  <div className="flex items-baseline gap-1">
                    <span className={`text-3xl font-black ${expLevel.color}`}>{teacher.years_teaching}</span>
                    <span className="text-sm font-medium text-muted-foreground">
                      {teacher.years_teaching === 1 ? 'Year' : 'Years'}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">teaching</span>
                </div>
              </Card>
            </motion.div>
          )}

          {/* ── 3. Connect (1×1) ── */}
          <motion.div variants={itemVariants} className="col-span-1 row-span-1">
            <Card className="h-full p-5 flex flex-col border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
              <div className="mb-auto">
                <div className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">Connect</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {instagramUrl && (
                  <a href={instagramUrl} target="_blank" rel={PUBLIC_LINK_REL} className="bg-gradient-to-tr from-purple-600 to-pink-600 p-2 rounded-lg flex items-center justify-center text-white hover:opacity-90 transition-opacity">
                    <Instagram className="w-5 h-5" />
                  </a>
                )}
                {facebookUrl && (
                  <a href={facebookUrl} target="_blank" rel={PUBLIC_LINK_REL} className="bg-blue-700 p-2 rounded-lg flex items-center justify-center text-white hover:opacity-90 transition-opacity">
                    <Facebook className="w-5 h-5" />
                  </a>
                )}
                {websiteUrl && (
                  <a href={websiteUrl} target="_blank" rel={PUBLIC_LINK_REL} className="bg-zinc-700 p-2 rounded-lg flex items-center justify-center text-white hover:opacity-90 transition-opacity">
                    <Globe className="w-5 h-5" />
                  </a>
                )}
                {mailtoHref && (
                  <a href={mailtoHref} className="bg-emerald-600 p-2 rounded-lg flex items-center justify-center text-white hover:opacity-90 transition-opacity">
                    <Mail className="w-5 h-5" />
                  </a>
                )}
                {telHref && (
                  <a href={telHref} className="bg-blue-600 p-2 rounded-lg flex items-center justify-center text-white hover:opacity-90 transition-opacity">
                    <Phone className="w-5 h-5" />
                  </a>
                )}
                {!hasConnect && (
                  <div className="col-span-2 text-xs text-muted-foreground text-center py-2 italic">
                    No public contacts
                  </div>
                )}
              </div>
            </Card>
          </motion.div>

          {/* ── 4. Lesson Types (2×1) ── */}
          {hasLessons && (
            <motion.div variants={itemVariants} className="col-span-2 row-span-1">
              <Card className="h-full p-6 border-teal-500/20 bg-gradient-to-br from-teal-500/10 via-cyan-500/5 to-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:border-teal-400/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-30 group-hover:opacity-60 transition-opacity">
                  <BookOpen className="w-12 h-12 text-teal-400" />
                </div>
                <div className="relative z-10 h-full flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-teal-400" />
                    <span className="text-sm font-bold uppercase tracking-wider text-teal-300">Lessons Offered</span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    {teacher.offers_group && (
                      <Badge variant="outline" className="text-sm px-3 py-1 font-semibold border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
                        <Users className="w-4 h-4 mr-1.5" /> Group Classes
                      </Badge>
                    )}
                    {teacher.offers_private && (
                      <Badge variant="outline" className="text-sm px-3 py-1 font-semibold border-blue-500/40 bg-blue-500/15 text-blue-300">
                        <User className="w-4 h-4 mr-1.5" /> Private Lessons
                      </Badge>
                    )}
                  </div>
                  {teacher.private_lesson_types && teacher.private_lesson_types.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Types:</span>
                      {teacher.private_lesson_types.map((t) => (
                        <span key={t} className="text-xs bg-teal-500/10 border border-teal-500/20 px-2 py-1 rounded-md text-teal-200">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {teacher.private_lesson_locations && teacher.private_lesson_locations.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Locations:</span>
                      {teacher.private_lesson_locations.map((loc) => (
                        <span key={loc} className="text-xs bg-cyan-500/10 border border-cyan-500/20 px-2 py-1 rounded-md text-cyan-200">
                          {loc}
                        </span>
                      ))}
                    </div>
                  )}
                  {teacher.availability && (
                    <p className="text-sm text-muted-foreground mt-1">
                      <span className="font-semibold text-teal-300">Availability:</span> {teacher.availability}
                    </p>
                  )}
                  {(teacher.travel_willingness || teacher.private_travel_distance) && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Travel:</span>
                      {teacher.travel_willingness && (
                        <span className="text-xs bg-violet-500/10 border border-violet-500/20 px-2 py-1 rounded-md text-violet-200">
                          {teacher.travel_willingness}
                        </span>
                      )}
                      {teacher.private_travel_distance && (
                        <span className="text-xs bg-violet-500/10 border border-violet-500/20 px-2 py-1 rounded-md text-violet-200">
                          Up to {teacher.private_travel_distance} km
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          )}

          {/* ── 5. Teaching Styles (1×1) ── */}
          {teacher.teaching_styles && teacher.teaching_styles.length > 0 && (
            <motion.div variants={itemVariants} className="col-span-1 row-span-1">
              <Card className="h-full p-5 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-4 text-amber-500">
                  <Sparkles className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Styles</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {teacher.teaching_styles.map((style) => (
                    <Badge key={style} variant="outline" className="bg-background/20 hover:bg-background/40 transition-colors cursor-default">
                      {style}
                    </Badge>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}

          {/* ── 6. Languages (1×1) ── */}
          {hasLanguages && (
            <motion.div variants={itemVariants} className="col-span-1 row-span-1">
              <Card className="h-full p-5 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-4 text-blue-400">
                  <Languages className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Languages</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {teacher.languages!.map((lang) => (
                    <Badge key={lang} variant="outline" className="bg-blue-500/10 border-blue-500/20 text-blue-300">
                      {lang}
                    </Badge>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}

          {/* ── 7. Instagram Handle (1×1) ── */}
          {instagramUrl && instagramHandle && (
            <motion.div variants={itemVariants} className="col-span-1 row-span-1">
              <Card className="h-full p-5 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-3 text-pink-500">
                  <Instagram className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Instagram</span>
                </div>
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel={PUBLIC_LINK_REL}
                  className="text-lg font-semibold text-foreground hover:text-primary transition-colors break-all"
                >
                  {instagramHandle}
                </a>
              </Card>
            </motion.div>
          )}

          {/* ── 8. Website (1×1) ── */}
          {websiteUrl && (
            <motion.div variants={itemVariants} className="col-span-1 row-span-1">
              <Card className="h-full p-5 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-3 text-teal-400">
                  <Globe className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Website</span>
                </div>
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel={PUBLIC_LINK_REL}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-primary transition-colors break-all"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  {(() => {
                    try {
                      return new URL(websiteUrl).hostname.replace('www.', '');
                    } catch {
                      return 'Visit website';
                    }
                  })()}
                </a>
              </Card>
            </motion.div>
          )}

          {/* ── 9. Achievements (1×1 or 2×1) ── */}
          {hasAchievements && (
            <motion.div variants={itemVariants} className={`${teacher.achievements!.length > 3 ? 'col-span-2' : 'col-span-2 md:col-span-1'} row-span-1`}>
              <Card className="h-full p-5 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-3 text-yellow-500">
                  <Trophy className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Achievements</span>
                </div>
                <ul className="space-y-1.5">
                  {teacher.achievements!.map((a, i) => (
                    <li key={i} className="text-sm text-foreground/90 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{a}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </motion.div>
          )}

          {/* ── 10. About / Journey (full width) ── */}
          {teacher.journey && (
            <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 row-span-1">
              <Card className="h-full p-6 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-3 text-primary">
                  <MessageCircle className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">About Me</span>
                </div>
                <p className="text-foreground/90 whitespace-pre-wrap leading-relaxed">{teacher.journey}</p>
              </Card>
            </motion.div>
          )}

          {/* ── 11. FAQ (full width) ── */}
          {faqLines.length > 0 && (
            <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 row-span-1">
              <Card className="h-full p-6 border-white/10 bg-card/50 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-card/80">
                <div className="flex items-center gap-2 mb-4 text-festival-teal">
                  <MessageCircle className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">FAQ</span>
                </div>
                <div className="space-y-2">
                  {faqLines.map((line, i) => (
                    <p key={i} className="text-sm text-foreground/90">{line}</p>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}

          {/* ── 12. Gallery (full width) ── */}
          {hasGallery && (
            <motion.div variants={itemVariants} className="col-span-2 md:col-span-4">
              <Card className="p-6 border-white/10 bg-card/50 backdrop-blur-sm transition-all">
                <div className="flex items-center gap-2 mb-4 text-festival-pink">
                  <Sparkles className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Gallery</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {teacher.gallery_urls!.slice(0, 8).map((url, i) => (
                    <motion.div
                      key={i}
                      whileHover={{ scale: 1.05 }}
                      className="aspect-square rounded-xl overflow-hidden border border-white/10"
                    >
                      <img src={optimizedImageUrl(url, 320)} alt={`${displayName} gallery ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                    </motion.div>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}
        </motion.div>

        {/* ═══ Event Timeline ═══ */}
        <div className="mt-8">
          <ProfileEventTimeline
            personType="teacher"
            personId={teacher.id}
            title="Event appearances"
            emptyText="No event appearances yet."
          />
        </div>
      </div>
    </GlobalLayout>
  );
};

export default TeacherProfile;
