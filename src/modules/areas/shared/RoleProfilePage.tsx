import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useSearchParams } from 'react-router-dom';
import { sanitizeReturnTo } from '@/lib/authRouting';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { isAreaShown } from '../home/areaStatus';
import { fetchMyRoles, myRolesQueryKey } from '../home/rolesApi';
import { AnnounceRegion, Card, ErrorState, Field, PrimaryButton, SkeletonRows, useAnnounce, useShake } from '@/modules/organiser/ui';
import { fetchMyRoleDetails, roleDetailsQueryKey, saveMyRole, type RoleDetails } from './areaApi';
import { AreaFrame } from './AreaFrame';
import { BlockedState, blockedCode, type BlockedPaths } from './BlockedState';
import { ROLE_ERROR_COPY, roleErrorCode, roleErrorMessage, type RoleErrorCode } from './errorCopy';
import { REQUIRED_HINT, ROLE_FIELDS, ROLE_NAME, ROLE_NOUN, ROLE_REQUIRED_LEAD, isGoLiveField, type Role } from './fieldRegistry';
import { FieldInput } from './inputs';
import { useSuggestedStyles } from '@/modules/areas/shared/useSuggestedStyles';
import { MyDancersSeeLine } from './DancersSeeLine';
import { flags } from '@/lib/featureFlags';
import { useLeaveGuard } from './leaveGuard';
import { SavedToast } from './SavedToast';
import { PrivateLessonsCard } from './PrivateLessonsCard';
import { hasLessonPicker } from '@/modules/teacher-way-in/lessonsDraft';
import { diffPatch, toDraft, validatePatch, withPendingDraft, type Details, type Draft } from './roleModel';

export const NOTHING_CHANGED = 'Nothing changed yet';
const SAVED = 'Saved';
const LESSONS_GROUP = 'Private lessons';
/** Back's label when the page was opened from a task (a Go live gap) that it returns to. */
const BACK_TO_TASK = 'Back';

export interface RoleProfileFormProps {
  role: Role;
  details: Details;
  saving: boolean;
  /** Called with ONLY the changed keys; never with an empty patch. */
  onSave(patch: Record<string, unknown>): void;
  serverError: string | null;
}

/** Every role field, grouped: a go-live key says it is needed, every other one is marked optional. Untouched = Save disabled, with the reason on screen. */
export function RoleProfileForm({ role, details, saving, onSave, serverError }: RoleProfileFormProps) {
  const [typed, setDraft] = useState<Draft>(() => toDraft(role, details));
  // A teacher with no saved styles starts ticked from the dancer profile. Stored only on Save.
  const suggested = useSuggestedStyles();
  // null until the first tick; then whether the pre-ticks were on screen at that moment.
  const [touchedWith, setTouchedWith] = useState<boolean | null>(null);
  const heldStyles = toDraft(role, details).teaching_styles;
  const offered = role === 'teacher' && suggested.length > 0 && Array.isArray(heldStyles) && heldStyles.length === 0;
  // Ticked before the dancer read arrived: nothing was pre-ticked, so no note.
  const fromProfile = offered && touchedWith !== false;
  const draft = useMemo<Draft>(() => (offered && touchedWith === null ? { ...typed, teaching_styles: [...suggested] } : typed), [typed, offered, touchedWith, suggested]);
  const [errors, setErrors] = useState<Record<string, RoleErrorCode>>({});
  const { shake, shakeProps } = useShake();
  // One private lessons picker: these boxes give way to it as soon as the server has its answers.
  const picker = role === 'teacher' && hasLessonPicker(details);
  // Text typed in a list box but not yet added counts as added (D27).
  const [pending, setPending] = useState<Record<string, string>>({});
  const patch = useMemo(() => diffPatch(role, details, withPendingDraft(role, draft, pending)), [role, details, draft, pending]);
  const dirty = Object.keys(patch).length > 0;
  // Pre-ticks nobody touched are not the teacher's typing: leaving then gives no warning.
  useLeaveGuard(Object.keys(diffPatch(role, details, withPendingDraft(role, typed, pending))).length > 0);
  const groups = useMemo(() => {
    const out: { name: string; fields: (typeof ROLE_FIELDS)[Role][number][] }[] = [];
    for (const f of ROLE_FIELDS[role]) {
      const g = out.find((x) => x.name === f.group);
      if (g) g.fields.push(f);
      else out.push({ name: f.group, fields: [f] });
    }
    return out;
  }, [role]);

  const submit = () => {
    if (!dirty) return;
    const found = validatePatch(role, patch);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      shake();
      return;
    }
    onSave(patch);
  };

  return (
    <form
      noValidate
      className="space-y-[16px]"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="px-[4px] text-[14px] text-[var(--mut)]" data-testid="role-required-lead">{ROLE_REQUIRED_LEAD[role]}</p>
      {groups.map((g) => (picker && g.name === LESSONS_GROUP ? <PrivateLessonsCard key={g.name} details={details} /> : (
        <Card key={g.name} label={g.name} variant="padded">
          <div className="space-y-[16px]">
            {g.fields.map((f) => {
              const id = `${role}-${f.key}`;
              const needed = isGoLiveField(role, f.key);
              return (
                <Field
                  key={f.key}
                  label={needed ? f.label : `${f.label} (optional)`}
                  htmlFor={f.kind === 'yesno' || f.key === 'teaching_styles' ? undefined : id}
                  help={needed ? [REQUIRED_HINT, f.help].filter(Boolean).join(' ') : f.help}
                  error={errors[f.key] ? ROLE_ERROR_COPY[errors[f.key]] : null}
                  testId={`field-${f.key}`}
                >
                  <FieldInput
                    field={f}
                    id={id}
                    value={draft[f.key]}
                    disabled={saving}
                    fromProfile={f.key === 'teaching_styles' && fromProfile}
                    describedBy={f.help ? `${id}-help` : undefined}
                    onPendingChange={(t) => setPending((p) => ({ ...p, [f.key]: t }))}
                    onChange={(v) => {
                      if (f.key === 'teaching_styles') setTouchedWith((w) => w ?? offered);
                      setDraft((d) => ({ ...d, [f.key]: v }));
                      if (errors[f.key]) setErrors(({ [f.key]: _gone, ...rest }) => rest);
                    }}
                  />
                  {flags.nameFixes && role === 'dj' && f.key === 'dj_name' && <MyDancersSeeLine typedDjName={draft.dj_name} />}
                </Field>
              );
            })}
          </div>
        </Card>
      )))}
      <div className="space-y-[8px]">
        {serverError && <p role="alert" data-testid="save-error" className="text-[14px] text-[var(--danger)]">{serverError}</p>}
        <PrimaryButton type="submit" testId="save-details" disabled={!dirty} loading={saving} {...shakeProps}>
          Save {ROLE_NOUN[role]} details
        </PrimaryButton>
        {!dirty && !saving && <p data-testid="save-reason" className="text-center text-[13px] text-[var(--mut)]">{NOTHING_CHANGED}</p>}
      </div>
    </form>
  );
}

/** The teacher / DJ details edit page. */
export function RoleProfilePage({ role, areaPath, blocked }: { role: Role; areaPath: string; blocked: BlockedPaths }) {
  const uid = useAuth().user?.id;
  const qc = useQueryClient();
  const [announcement, announce] = useAnnounce();
  const details = useQuery({ queryKey: roleDetailsQueryKey(role, uid), queryFn: () => fetchMyRoleDetails(role) });
  // Bumped after each save so the form restarts from what the server now holds.
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState(false);
  const hideToast = useCallback(() => setToast(false), []);
  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) => saveMyRole(role, patch),
    onSuccess: (res) => {
      qc.setQueryData<RoleDetails>(roleDetailsQueryKey(role, uid), { role: res.role, personId: res.personId, details: res.details });
      setFormKey((k) => k + 1);
      // The public Teachers list shows the styles and keeps its answer for the visit.
      if (role === 'teacher') void qc.invalidateQueries({ queryKey: ['teachers-directory-list'] });
      announce(SAVED);
      setToast(true);
    },
  });
  // A role that is not added has no details page: the person goes to the area page, which says why and offers Add (F1).
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  const progress = useProfileProgress(null);
  const name = ROLE_NAME[role];
  // A Go live gap link opens this page with ?returnTo= (the event or the Go live flow): Back goes there.
  const [params] = useSearchParams();
  const returnTo = sanitizeReturnTo(params.get('returnTo'));
  if (roles.status === 'success' && progress.status !== 'pending' && !isAreaShown(role, roles.data.find((r) => r.role === role), progress.data)) {
    return <Navigate to={areaPath} replace />;
  }
  return (
    <AreaFrame title={`${name} details`} pillRole={role} back={returnTo ? { to: returnTo, label: BACK_TO_TASK } : { to: areaPath, label: name }} testId={`${role}-profile`}>
      <AnnounceRegion message={announcement} />
      <SavedToast show={toast} onDone={hideToast} />
      {details.status === 'pending' || roles.status === 'pending' || progress.status === 'pending' ? (
        <SkeletonRows count={4} label={`Loading your ${ROLE_NOUN[role]} details`} />
      ) : details.status === 'error' && blockedCode(details.error) ? (
        <BlockedState code={blockedCode(details.error)!} paths={blocked} />
      ) : details.status === 'error' ? (
        <ErrorState
          testId="details-error"
          body={roleErrorCode(details.error) ? roleErrorMessage(details.error) : undefined}
          onRetry={() => void details.refetch()}
          retrying={details.isFetching}
        />
      ) : (
        <RoleProfileForm
          key={formKey}
          role={role}
          details={details.data.details}
          saving={save.isPending}
          serverError={save.isError ? roleErrorMessage(save.error) : null}
          onSave={(patch) => save.mutate(patch)}
        />
      )}
    </AreaFrame>
  );
}
