// MOCKUP ONLY. The frame around the REAL R4Shell (and through it the REAL EditorV2). It adds the NEW parts only:
// the ADMIN bar above, and the dates panel on the left of a 560px column (900px and wider; a chip strip above it on a phone). Nothing inside the real
// screens is copied or changed. Tapping a date opens the real night screen by setting ?night= on the same address.
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { londonTodayKey } from '@/lib/londonDate';
import { AdminBar } from './AdminBar';
import { DatesPanel } from './DatesPanel';
import { adminBarWords, upcomingRows } from './adminModel';
import { sceneOf } from './data';
import './admin-editor.css';

export function AdminFrame({ caseId, children }: { caseId: string; children: ReactNode }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // The route's own param; read from the address because this frame sits above the matched event route.
  const seriesId = /\/events\/([^/?]+)/.exec(pathname)?.[1];
  const ws = useEventWorkspace(seriesId);
  const scene = sceneOf(caseId);
  const rows = ws.data ? upcomingRows(ws.data.dates ?? [], londonTodayKey()) : [];
  const selected = new URLSearchParams(search).get('night');
  const selectedRow = rows.find((r) => r.id === selected);
  const all = () => {
    navigate(pathname);
    setTimeout(() => document.querySelector<HTMLElement>('[data-testid=evs-all-dates]')?.click(), 100);
  };
  return (
    <div className="ap-admin" data-testid="ap-admin">
      <AdminBar words={adminBarWords(scene?.organisers ?? [])} backHref="/admin" />
      <div className="ap-cols">
        <DatesPanel rows={rows} selectedId={selected} onPick={(id) => navigate(id ? `${pathname}?night=${encodeURIComponent(id)}` : pathname)} onAll={all} />
        <div className="ap-column">
          {selectedRow && <p className="ap-scope" role="status" data-testid="ap-scope">Only {selectedRow.label}. Other dates stay the same.</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
