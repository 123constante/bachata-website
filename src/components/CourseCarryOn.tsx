import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';

/** Same record as organiser/course/phoneDraft (a dancer page may not import that module; courseCarryOn.test.tsx pins the two). */
const DRAFT_KEY = 'course-everyone-draft';

/** Something typed, picked or read for a course that is not published yet. */
function hasDraft(): boolean {
  try {
    const a = (JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? 'null') as { a?: Record<string, unknown> } | null)?.a;
    return !!a && ['name', 'url', 'venue', 'photo', 'amt', 'days', 'picked', 't1s'].some((k) => (Array.isArray(a[k]) ? (a[k] as unknown[]).length > 0 : !!a[k]));
  } catch { return false; }
}

const never = () => () => {};

/** Home page (flags.courseEveryone): back to the course being added on this phone. Nothing on the first paint, so the server's page matches. */
export default function CourseCarryOn() {
  const on = useSyncExternalStore(never, hasDraft, () => false);
  if (!on) return null;
  return (
    <div style={{ padding: '12px 16px', maxWidth: 420, margin: '0 auto' }}>
      <Link
        to="/add-course" state={{ carry: true }} data-testid="course-carry-on"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 52, borderRadius: 15, background: '#f0703a', color: '#1d0a03', fontSize: 16, fontWeight: 700, textDecoration: 'none' }}
      >
        Carry on with your course
      </Link>
    </div>
  );
}
