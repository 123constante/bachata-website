// MOCKUP ONLY. C: more classes on a course ("All dates" page, then "Add more classes"), with made-up data.
import { useState } from 'react';
import type { SeriesWorkspace, WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { SiteFrame } from '../../shared/Frame';
import { DatesSheet } from './views/DatesSheet';
import { AddClassesPage } from './views/AddClassesPage';

const DAY = 864e5;
// Next Tuesday on, so the drawing never shows passed dates.
const start = (() => { const d = new Date(Date.now() + DAY); while (d.getUTCDay() !== 2) d.setTime(d.getTime() + DAY); return d.getTime(); })();
const iso = (w: number) => new Date(start + w * 7 * DAY).toISOString().slice(0, 10);
const words = (w: number) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(start + w * 7 * DAY).replace(',', '');

const classes = (n: number): WorkspaceDate[] => Array.from({ length: n }, (_, i) => ({
  id: `d${i}`, occurrence_date: iso(i), lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [],
  session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null, tickets_sold: 0, going: i ? 0 : 7, guest_list: 0,
}));

const ws = (dates: WorkspaceDate[], status: string) => ({
  series: { id: 'course-1', format: 'course', lifecycle_status: status, recurrence_rule: { frequency: 'weekly' }, version: 3 },
  hasSessions: true, dates,
}) as unknown as SeriesWorkspace;

const FINISHED = 'This event has finished, so its dates can\u2019t change here. Ask the Bachata Calendar team.';

const cases = [
  { id: 'weeks-list', label: 'All dates, new button' },
  { id: 'weeks-add', label: 'Add 2 classes' },
  { id: 'weeks-change', label: 'Change the price' },
  { id: 'weeks-one', label: '1 class, no course price' },
  { id: 'weeks-full', label: 'Course is full (16)' },
  { id: 'weeks-saving', label: 'Saving' },
  { id: 'weeks-error', label: 'Save failed' },
  { id: 'weeks-added', label: 'After saving' },
  { id: 'weeks-none', label: 'No classes coming up' },
  { id: 'weeks-over', label: 'Course finished' },
  { id: 'weeks-guest', label: 'Guest teacher: no button' },
  { id: 'weeks-loading', label: 'Loading' },
];

const PAGE = ['weeks-add', 'weeks-change', 'weeks-one', 'weeks-full', 'weeks-saving', 'weeks-error'];

function Weeks({ id }: { id: string }) {
  const [more, setMore] = useState(id === 'weeks-one' ? 1 : 2);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [change, setChange] = useState(id === 'weeks-change');
  const [price, setPrice] = useState(id === 'weeks-change' ? '75' : '60');
  const [open, setOpen] = useState(PAGE.includes(id));
  const had = id === 'weeks-full' ? 16 : 6;
  const rows: { date: string; word: string }[] = [];
  for (let w = had; rows.length < Math.min(more, 16 - had); w += 1) if (!skipped.includes(words(w))) rows.push({ date: words(w), word: `Class ${had + rows.length + 1}` });
  const list = id === 'weeks-none' || id === 'weeks-loading' || id === 'weeks-over' ? [] : classes(id === 'weeks-added' ? 8 : 6);
  const over = id === 'weeks-over';
  return (
    <SiteFrame>
      {open
        ? <AddClassesPage lastClass={words(had - 1)} more={more} max={16 - had} rows={rows} booked={id === 'weeks-one' ? 0 : 7}
            wholePrice={id === 'weeks-one' ? '' : '60'} total={had + more} change={change} newPrice={price}
            busy={id === 'weeks-saving'} problem={id === 'weeks-error' ? 'Not saved. Your choices are still here. Check your signal and try again.' : null}
            onMore={setMore} onChangePrice={setChange} onNewPrice={setPrice} onSkip={(d) => setSkipped((s) => [...s, d])}
            onSave={() => {}} onClose={() => setOpen(false)} />
        : <DatesSheet open dates={list} ws={ws(list, over ? 'ended' : 'published')} seriesStatus={over ? 'ended' : 'published'} loading={id === 'weeks-loading'}
            minDate={iso(0)} onPick={() => {}} onClose={() => {}} onCancel={async () => ({ ok: false }) as never}
            onAddClasses={id === 'weeks-guest' ? undefined : () => setOpen(true)} classesBlocked={over ? FINISHED : null} />}
    </SiteFrame>
  );
}

export default { cases, render: (id: string) => <Weeks key={id} id={id} />, entry: () => '/' };
