import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { EventWorkspace } from '../../events/eventModel';
import { fetchOrganiserPages } from '../../events/programmeSeriesApi';
import { ADMIN_HREF } from '../../shared/effectiveRole';
import { pillOf } from './EventShell';
import { EventStatus } from './useEventStatus';
import type { OnSave } from './WhenSheet';
import './adminBar.css';

/** Whose event it is: one organiser, "<first> +N" for several, or none. */
export function adminBarWords(organisers: readonly string[]): string {
  if (organisers.length === 0) return 'Editing an event with no organiser';
  if (organisers.length === 1) return `Editing ${organisers[0]}'s event`;
  return `Editing ${organisers[0]} +${organisers.length - 1}`;
}

/** The dark bar above the editor, for an admin only: whose event, its status (opens the status sheet) and the way back. */
export function AdminBar({ ws, saveNow, busy }: { ws: EventWorkspace; saveNow: OnSave; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  const ids = ws.organiserIds;
  const pages = useQuery({ queryKey: ['org-organiser-pages', ...ids], queryFn: () => fetchOrganiserPages(ids), enabled: ids.length > 0 });
  // Not read yet, or not readable: never claim there is no organiser.
  const words = ids.length === 0 || pages.data?.length ? adminBarWords((pages.data ?? []).map((p) => p.name)) : 'Editing this event';
  return (
    <>
      <div className="ap-admin-bar" data-testid="ap-admin-bar" role="region" aria-label="Admin">
        <span className="ap-admin-tag">ADMIN</span>
        <span className="ap-admin-words">{words}</span>
        <button type="button" className="ap-admin-status" onClick={() => setOpen(true)} data-testid="ap-status">{pillOf(ws.series.lifecycle_status, false)?.word ?? 'Status'}</button>
        <a className="ap-admin-back" href={ADMIN_HREF} data-testid="ap-admin-back">Back to admin</a>
      </div>
      {open && <EventStatus ws={ws} weekly={false} saveNow={saveNow} busy={busy} admin={{ onClose: () => setOpen(false) }} />}
    </>
  );
}
