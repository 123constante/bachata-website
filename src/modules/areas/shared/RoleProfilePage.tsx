import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CityPicker } from '@/components/ui/city-picker';
import { useAuth } from '@/hooks/useAuth';
import { buildSignInHref, sanitizeReturnTo } from '@/lib/authRouting';
import { ADD_CITY_MESSAGE, TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { readLessonsDraft } from '@/modules/teacher-way-in/lessonsDraft';
import type { BlockedPaths } from './BlockedState';
import {
  LESSON_ROWS, ROW, ROW_GROUPS, fieldsOf, isLessonRow, mainLine, rowOf, rowValue, whatsappHelp, type DetailRow, type LessonRow,
} from './detailsRows';
import { requestLeave } from './leaveGuard';
import { Quiet, Toast } from './look/parts';
import type { Role } from './look/words';
import { RoleAreaFrame } from './RoleAreaFrame';
import { LessonRows } from './screens/LessonRows';
import { RowEditor, saveWords } from './screens/RowEditor';
import { DetailControl, DetailsWait, TeacherDetails, type WaitProps } from './screens/TeacherDetails';
import { PHOTO_LINE, PHOTO_TITLE, YourPhoto } from './screens/YourPhoto';
import { useLessonsRow } from './useLessonsRow';
import { useRoleDetailsForm } from './useRoleDetailsForm';
import './look/editDetails.css';

const DJ_PAGE_MESSAGE = 'Hi! I signed up as a DJ on Bachata Calendar and need help with my DJ page.';

export interface RoleProfilePageProps { role: Role; areaPath: string; blocked: BlockedPaths }

/** Saved on a row screen: the list it goes back to says so once. */
let savedOn: string | null = null;

/** Where the row screens and the list are, whatever the page is mounted on, and the way back out of each. */
function useWays(row: DetailRow | null, areaPath: string) {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const [params] = useSearchParams();
  const from = state as { opened?: boolean; fromHome?: boolean } | null;
  // A Go live gap link opens this page with ?returnTo= (the event or the Go live flow): Back from the list goes there,
  // and every row screen carries it.
  const returnTo = sanitizeReturnTo(params.get('returnTo'));
  const list = row ? pathname.replace(/\/[^/]+\/?$/, '') : pathname.replace(/\/$/, '');
  const parent = row && (LESSON_ROWS as readonly string[]).includes(row) ? `${list}/lessons` : list;
  /** Opened from the screen before it: one step back. Opened by its address: that screen takes its place. */
  const up = () => {
    if (!row) navigate(returnTo ?? areaPath);
    else if (from?.opened) navigate(-1);
    else navigate(`${parent}${search}`, { replace: true });
  };
  return {
    list: `${list}${search}`,
    here: `${pathname}${search}`,
    open: (to: DetailRow) => navigate(`${list}/${to}${search}`, { state: { opened: true } }),
    up,
    /** Back to the screen before. The list says Saved; the home a row was opened from shows the new answer itself. */
    saved: () => {
      if (!from?.fromHome) savedOn = parent;
      up();
    },
    atList: list,
  };
}

/** The teacher / DJ details: the list, and one screen per row. Another person, or another row = a fresh form. */
export function RoleProfilePage(props: RoleProfilePageProps) {
  const uid = useAuth().user?.id;
  const slug = useParams().row;
  const row = rowOf(props.role, slug);
  const { pathname, search } = useLocation();
  // An address that is no row of this area: the list.
  if (slug !== undefined && row === null) return <Navigate to={`${pathname.replace(/\/[^/]+\/?$/, '')}${search}`} replace />;
  return <RoleDetailsPage key={`${uid ?? 'signed-out'}:${row ?? ''}`} {...props} row={row} />;
}

function RoleDetailsPage({ role, areaPath, blocked, row }: RoleProfilePageProps & { row: DetailRow | null }) {
  const form = useRoleDetailsForm(role, row);
  const navigate = useNavigate();
  const ways = useWays(row, areaPath);
  const [choosing, setChoosing] = useState(false);
  const [justSaved, setJustSaved] = useState(() => row === null && savedOn === ways.atList);
  useEffect(() => { savedOn = null; }, []);
  useEffect(() => {
    if (!justSaved) return undefined;
    const t = setTimeout(() => setJustSaved(false), 4000);
    return () => clearTimeout(t);
  }, [justSaved]);

  // Saved, and nothing typed since: back to the list, which says so.
  const done = row !== null && form.saved && !form.dirty;
  useEffect(() => {
    if (!done) return;
    ways.saved();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per save
  }, [done]);

  if (form.notAdded) return <Navigate to={areaPath} replace />;

  const wait: WaitProps | null = form.state === 'ready' ? null : {
    role, state: form.state, onRetry: form.retry,
    onSignIn: () => navigate(buildSignInHref(ways.here)),
    onFinishDancer: () => navigate(blocked.dancerProfile),
  };
  const back = () => requestLeave(ways.up);
  const messageUs = <a className="th-quiet" href={dancerMessageUsUrl(role === 'dj' ? DJ_PAGE_MESSAGE : TEACHER_LISTING_MESSAGE)} target="_blank" rel="noreferrer">Message us</a>;
  const help: Record<'signIn' | 'messageUs' | 'finishDancer', ReactNode> = {
    signIn: <Quiet center onClick={form.signIn} testid="save-signin">Sign in</Quiet>,
    messageUs,
    finishDancer: <Quiet center onClick={() => requestLeave(() => navigate(blocked.dancerProfile))}>Finish your dancer profile</Quiet>,
  };

  if (row === null) {
    const lessonsYes = role === 'teacher' && !!form.uid && readLessonsDraft(form.uid).priv === 'yes';
    const more = { details: form.details ?? {}, picker: form.picker, cityName: form.cityName, lessonsYes, contacts: form.contacts };
    const has = (key: string) => typeof form.draft[key] === 'string' && form.draft[key] !== '';
    return (
      <RoleAreaFrame role={role} testId={`${role}-profile`} bar="site">
        <TeacherDetails
          wait={wait}
          pageLive={form.measure.pageLive}
          hiddenLine={role === 'dj' ? 'Add one DJ detail, such as your DJ name, to show your page' : has('photo') && has('city') ? 'Check your city and save to show your page' : 'Needed before your page is live'}
          saved={justSaved}
          measure={{ ...form.measure, line: mainLine(form.measure) }}
          groups={ROW_GROUPS[role].map((rows) => rows.map((r) => {
            const { text, need } = rowValue(r, role, form.draft, more);
            return { key: r, label: ROW[r].label, value: text, need, onClick: () => ways.open(r) };
          }))}
          email={form.email}
          onBack={back}
        />
      </RoleAreaFrame>
    );
  }

  const frame = (body: ReactNode) => (
    <RoleAreaFrame role={role} testId={`${role}-profile`} bar="none">
      {body}
      {form.saved && form.dirty ? <Toast>Saved</Toast> : null}
    </RoleAreaFrame>
  );
  if (wait) return frame(<RowEditor title={ROW[row].title} onBack={back}><DetailsWait {...wait} /></RowEditor>);
  if (isLessonRow(row) && form.picker && form.uid) {
    return frame(<Lessons uid={form.uid} row={row} form={form} ways={ways} help={help} />);
  }
  // The database has no lesson screens yet: the boxes of before, all on the private lessons screen.
  if (isLessonRow(row) && row !== 'lessons') return <Navigate to={ways.list.replace(/\/?(\?|$)/, '/lessons$1')} replace />;

  const text = (key: string) => (typeof form.draft[key] === 'string' ? (form.draft[key] as string) : '');
  const fields = fieldsOf(form.sections, row);
  const control = () => {
    if (row === 'photo') {
      return (
        <>
          <div className="te-one"><h2 className="te-big">A photo of your face</h2><p className="te-line">{PHOTO_LINE}</p></div>
          <YourPhoto value={text('photo') || null} userId={form.uid ?? ''} name={form.firstName} onBusy={form.setUploading} onWaiting={setChoosing} onChange={form.setPhoto} disabled={form.saving} />
          {form.errors.photo ? <p className="te-err" role="alert" id="err-photo" data-testid="err-photo">{form.errors.photo}</p> : null}
        </>
      );
    }
    if (row === 'city') {
      return (
        <div className="th-field">
          <p className="te-label">Choose your city</p>
          <CityPicker anyCity value={text('city') || undefined} onChange={(id) => form.change('city', id)} aria-label="Your city" placeholder="Start typing your city" className="th-input" />
          <p className="te-small" style={{ marginTop: 6 }}>Type your city, then pick it from the list.</p>
          <p className="te-line" style={{ marginTop: 10 }}>{ROW.city.help}</p>
          {form.errors.city ? <p className="te-err" role="alert" id="err-city" data-testid="err-city">{form.errors.city}</p> : null}
          <a className="th-quiet" href={dancerMessageUsUrl(ADD_CITY_MESSAGE)} target="_blank" rel="noreferrer">Cannot find your city? Message us</a>
        </div>
      );
    }
    return fields.map((f) => (
      <DetailControl
        key={f.key}
        f={f}
        title={ROW[row].title}
        named={fields.length > 1}
        value={form.draft[f.key]}
        onChange={(v) => form.change(f.key, v)}
        fromDancer={form.fromDancer}
        typed={form.pending[f.key] ?? ''}
        onTyped={(t) => form.typing(f.key, t)}
        error={form.errors[f.key]}
        help={fields.length > 1 ? f.help : row === 'whatsapp' ? whatsappHelp(role) : ROW[row].help}
        seenAs={f.key === 'dj_name' ? text('dj_name').trim() || form.name : undefined}
      />
    ));
  };
  const save = saveWords({ saving: form.saving, uploading: form.uploading, choosing, turnsOn: form.turnsOn, dirty: form.dirty });
  return frame(
    <RowEditor title={row === 'photo' ? PHOTO_TITLE : ROW[row].title} onBack={back} backDisabled={form.uploading} save={{ ...save, onSave: form.save, shake: form.shake }} error={form.saveError} errorHelp={form.saveHelp ? help[form.saveHelp] : null}>
      {control()}
    </RowEditor>,
  );
}

function Lessons({ uid, row, form, ways, help }: { uid: string; row: LessonRow; form: ReturnType<typeof useRoleDetailsForm>; ways: ReturnType<typeof useWays>; help: Record<'signIn' | 'messageUs', ReactNode> }) {
  const s = useLessonsRow({ uid, row, details: form.details, contacts: form.contacts, unsavedRole: form.unsavedRole, onSaved: () => setSaved(true) });
  const [saved, setSaved] = useState(false);
  // After the answers are dropped, so nothing counts as typed when it leaves.
  useEffect(() => {
    if (!saved) return;
    ways.saved();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per save
  }, [saved]);
  const error = form.saveError ?? s.fault?.text ?? null;
  const way = form.saveError ? 'signIn' : s.fault?.help;
  return (
    <RowEditor title={ROW[row].title} onBack={() => requestLeave(ways.up)} save={{ ...saveWords({ saving: s.saving, dirty: s.dirty }), onSave: s.save }} error={error} errorHelp={way ? help[way] : null}>
      <LessonRows row={row} s={s} contacts={form.contacts} onOpen={(to) => s.open(() => ways.open(to))} />
    </RowEditor>
  );
}
