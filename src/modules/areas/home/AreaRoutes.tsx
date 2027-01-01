// The person areas' routes (AREA_PATHS): Your areas, the teacher area and the
// DJ area, each with its details page. ONE lazy chunk; AuthGuard wraps it here,
// inside the chunk, exactly as the organiser area does (signed-out visitors go
// to the same /auth sign-in, with returnTo).
import { Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { AREA_PATHS, isRoleAreaPath, type AreaKey } from '@/lib/areaPaths';
import { DANCER_PROFILE_PATH, DEFAULT_AREA_PATHS, SIGN_IN_PATH } from '../shared/paths';
import { RoleAreaWait } from '../shared/RoleAreaWait';
import { DjAreaPage, DjProfilePage, TeacherAreaPage, TeacherProfilePage } from '../index';
import { YOUR_AREAS_LABEL } from './areaStatus';
import YourAreasPage from './YourAreasPage';
import { RoleSubPage } from '../shared/RoleAreaPage';
import { JourneyFirst } from '@/modules/teacher-way-in/JourneyFirst';
import { TeacherAreaWithCheck } from '../teacherProfileCheck/TeacherProfileCheck';

/** Private lessons: the picker of the sign-up journey. */
const LessonsPage = lazyWithRetry(() => import('@/modules/teacher-way-in/LessonsPage'));

/** The details list under each role area (its path is DEFAULT_AREA_PATHS[role].profile), and one screen per row under it. */
const AREA_DETAILS_SEGMENT = 'details';

/** The teacher and DJ home and details wait on their own pale screen; Your areas and the lessons picker keep the plain one. */
function Fallback({ area }: { area: AreaKey }) {
  const { pathname } = useLocation();
  if (area !== 'areas' && isRoleAreaPath(pathname)) return <RoleAreaWait role={area} />;
  return <div className="org-theme min-h-[100dvh]" aria-busy="true" />;
}

export default function AreaRoutes({ area }: { area: AreaKey }) {
  useNoindexMeta(true);
  let body;
  if (area === 'areas') {
    body = <YourAreasPage />;
  } else {
    const Area = area === 'teacher' ? TeacherAreaPage : DjAreaPage;
    const Details = area === 'teacher' ? TeacherProfilePage : DjProfilePage;
    const routes = (
      <Routes>
        <Route index element={<Area profilePath={DEFAULT_AREA_PATHS[area].profile} backPath={AREA_PATHS.areas} backLabel={YOUR_AREAS_LABEL} />} />
        <Route path={`${AREA_DETAILS_SEGMENT}/:row?`} element={<Details areaPath={AREA_PATHS[area]} />} />
        {(['classes', 'share'] as const).map((screen) => (
          <Route key={screen} path={screen} element={<RoleSubPage role={area} screen={screen} paths={{ ...DEFAULT_AREA_PATHS[area], blocked: { dancerProfile: DANCER_PROFILE_PATH, signIn: SIGN_IN_PATH } }} />} />
        ))}
        {area === 'teacher' && flags.teacherDancer ? <Route path="lessons" element={<LessonsPage />} /> : null}
      </Routes>
    );
    body = area === 'teacher' ? <JourneyFirst wait={<Fallback area={area} />}><TeacherAreaWithCheck>{routes}</TeacherAreaWithCheck></JourneyFirst> : routes;
  }
  return (
    <AuthGuard>
      <Suspense fallback={<Fallback area={area} />}>{body}</Suspense>
    </AuthGuard>
  );
}
