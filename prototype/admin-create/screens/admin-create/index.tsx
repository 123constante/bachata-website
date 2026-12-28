// MOCKUP ONLY. Admin creates an event for any organiser: the REAL P3 shell, create steps and admin organisers page,
// inside the real site header and footer. New parts: "Who is it for?", the "For X" line, "Add event" and the drafts list.
import type { ReactNode } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { AppChrome } from '@/components/AppChrome';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import AdminOrganisersPage from '@/modules/admin-organisers/AdminOrganisersPage';
import { DRAFT_STORE_KEY, blankCreate } from '@/modules/organiser/p3/new/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { CreateRoute } from './CreateRoute';
import { AdminDrafts } from './AdminDrafts';
import { Into } from './Into';
import { DEMO, PAGES, SCENES, sceneOf, type Scene } from './data';
import './answers';

function Where() {
  return <p style={{ padding: 24, color: '#888' }}>WENT TO {useLocation().pathname}</p>;
}

function AdminList({ scene }: { scene: Scene }) {
  const navigate = useNavigate();
  const drafts = scene.drafts
    ? [{ seriesId: 'd1', name: 'Example Thursday Social', organiser: DEMO.name, when: 'Started today', to: P3_PATHS.event('d1') }]
    : [];
  return (
    <>
      <AdminOrganisersPage />
      <Into select='[data-testid="admin-organisers"] label.relative' before render={() => <AdminDrafts drafts={drafts} />} />
      <Into select='li[data-testid="organiser-row"]' render={(el) => {
        const page = PAGES.find((p) => el.textContent?.startsWith(p.name));
        if (!page?.live) return null;
        return (
          <button type="button" className="mb-2 h-11 w-full rounded-md border text-sm font-medium" data-testid="admin-add-event" onClick={() => navigate(P3_PATHS.createFor(page.id))}>
            Add event
          </button>
        );
      }} />
    </>
  );
}

export const cases: { id: string; label: string }[] = SCENES.map((s) => ({ id: s.id, label: s.label }));

export function entry(caseId: string): string {
  return sceneOf(caseId)?.entry ?? P3_PATHS.create;
}

let seeded = '';
function seed(scene: Scene) {
  if (seeded === scene.id) return;
  seeded = scene.id;
  sessionStorage.removeItem(DRAFT_STORE_KEY);
  if (!scene.typed) return;
  const date = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const draft = { ...blankCreate('one_date'), name: 'Example Friday Bachata', firstDate: date };
  if (scene.timed) draft.sessions = draft.sessions.map((s) => ({ ...s, start: '20:00' }));
  sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(draft));
}

export function render(caseId: string): ReactNode {
  const scene = sceneOf(caseId);
  if (!scene) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  seed(scene);
  return (
    <Routes>
      <Route path="/account/p3" element={<SiteFrame><R4Shell /></SiteFrame>}>
        <Route path="create" element={<CreateRoute scene={scene} />} />
      </Route>
      <Route path="/admin/organisers" element={<AppChrome><AdminList scene={scene} /></AppChrome>} />
      <Route path="*" element={<SiteFrame><Where /></SiteFrame>} />
    </Routes>
  );
}

export default { cases, render, entry };
