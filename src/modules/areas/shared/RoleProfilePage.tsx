import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { CityPicker } from '@/components/ui/city-picker';
import { useAuth } from '@/hooks/useAuth';
import { buildSignInHref, sanitizeReturnTo } from '@/lib/authRouting';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import type { BlockedPaths } from './BlockedState';
import { ROLE_NAME } from './fieldRegistry';
import { requestLeave } from './leaveGuard';
import { Quiet, Toast } from './look/parts';
import type { Role } from './look/words';
import { LESSONS_PATH } from './paths';
import { RoleAreaFrame } from './RoleAreaFrame';
import { TeacherDetails } from './screens/TeacherDetails';
import { useRoleDetailsForm } from './useRoleDetailsForm';

const DJ_PAGE_MESSAGE = 'Hi! I signed up as a DJ on Bachata Calendar and need help with my DJ page.';

export interface RoleProfilePageProps { role: Role; areaPath: string; blocked: BlockedPaths }

/** The teacher / DJ details page. Another person signed in = a fresh form, never the last one's answers. */
export function RoleProfilePage(props: RoleProfilePageProps) {
  const uid = useAuth().user?.id;
  return <RoleDetailsPage key={uid ?? 'signed-out'} {...props} />;
}

function RoleDetailsPage({ role, areaPath, blocked }: RoleProfilePageProps) {
  const form = useRoleDetailsForm(role);
  const navigate = useNavigate();
  const here = useLocation();
  const [picking, setPicking] = useState(false);
  const [choosing, setChoosing] = useState(false);
  // A Go live gap link opens this page with ?returnTo= (the event or the Go live flow): Back goes there.
  const [params] = useSearchParams();
  const returnTo = sanitizeReturnTo(params.get('returnTo'));
  if (form.notAdded) return <Navigate to={areaPath} replace />;

  const text = (key: string) => (typeof form.draft[key] === 'string' ? (form.draft[key] as string) : '');
  const photo = text('photo');
  const slots = {
    ...(picking ? {
      photo: (
        <div data-testid="photo-picker">
          <AvatarUpload
            value={photo || null}
            userId={form.uid ?? ''}
            name={form.firstName}
            allowCouple
            onBusyChange={form.setUploading}
            onZoomWaitChange={setChoosing}
            onChange={(url) => {
              form.setPhoto(url);
              if (url) setPicking(false);
            }}
          />
          <Quiet onClick={() => setPicking(false)} disabled={form.uploading} testid="photo-close">Close</Quiet>
        </div>
      ),
    } : {}),
    city: (
      <>
        <CityPicker value={text('city') || undefined} onChange={(id) => form.change('city', id)} aria-label="Your city" placeholder="Start typing your city" className="th-input" />
        <p className="th-help">Type your city, then pick it from the list.</p>
      </>
    ),
    email: (
      <>
        <p style={{ fontSize: 16, overflowWrap: 'anywhere' }} data-testid="account-email">{form.email}</p>
        <p className="th-help">The email you sign in with. It is never shown on your page.</p>
      </>
    ),
  };
  const saveHelp = {
    signIn: <Quiet onClick={form.signIn} testid="save-signin">Sign in</Quiet>,
    messageUs: <a className="th-quiet" href={dancerMessageUsUrl(role === 'dj' ? DJ_PAGE_MESSAGE : TEACHER_LISTING_MESSAGE)} target="_blank" rel="noreferrer">Message us</a>,
    finishDancer: <Quiet onClick={() => requestLeave(() => navigate(blocked.dancerProfile))}>Finish your dancer profile</Quiet>,
  };

  return (
    <RoleAreaFrame role={role} testId={`${role}-profile`}>
      <TeacherDetails
        role={role}
        state={form.state}
        back={returnTo ? 'Back' : ROLE_NAME[role]}
        name={form.name}
        photo={photo || undefined}
        sections={form.sections}
        draft={form.draft}
        measure={form.measure}
        dirty={form.dirty || form.unsavedRole}
        saving={form.saving}
        saveError={form.saveError}
        saveHelp={form.saveHelp ? saveHelp[form.saveHelp] : undefined}
        errors={form.errors}
        shake={form.shake}
        fromDancer={form.fromDancer}
        foundNumber={form.foundNumber}
        foundPublic={form.foundPublic}
        lessons={form.lessons}
        uploading={form.uploading}
        choosingPhoto={choosing}
        slots={slots}
        pending={form.pending}
        onPending={form.typing}
        onChange={form.change}
        onSave={form.save}
        onBack={() => requestLeave(() => navigate(returnTo ?? areaPath))}
        onPhoto={() => setPicking(true)}
        onLessons={() => requestLeave(() => navigate(LESSONS_PATH, { state: { depth: 1 } }))}
        onRetry={form.retry}
        onSignIn={() => navigate(buildSignInHref(`${here.pathname}${here.search}`))}
        onFinishDancer={() => navigate(blocked.dancerProfile)}
      />
      {form.saved ? <Toast>Saved</Toast> : null}
    </RoleAreaFrame>
  );
}
