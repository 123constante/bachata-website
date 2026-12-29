// MOCKUP ONLY. The festival screens inside the REAL organiser shell, with the real site header and footer around it.
import { useState, type ReactNode } from 'react';
import { Route, Routes, useParams } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { TODAY, addDays } from '../../shared/dates';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { R4FestivalTop } from '@/modules/organiser/p3/r4/R4FestivalTop';
import { StateCard } from '@/modules/organiser/p3/screens/parts';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { ADMIN_HREF } from '@/modules/organiser/shared/effectiveRole';
import '@/modules/organiser/p3/v2/adminBar.css';
import '@/modules/organiser/p3/v2/v2.css';
import '../admin-editor/answers';
import { FestivalNew } from './FestivalNew';
import { FestivalPage } from './FestivalPage';
import { FestivalDay } from './FestivalDay';
import { FestivalPasses, FestivalPictures } from './FestivalExtras';
import { CASES, FIRST, seriesIdOf, type Case, type Day, type Sheet } from './data';

// A made-up picture: a plain coloured square with a number.
const pic = (i: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="hsl(${i * 47},55%,45%)"/><text x="150" y="175" font-size="80" fill="white" text-anchor="middle">${i + 1}</text></svg>`)}`;
const redate = (days: Day[], first: string) => days.map((d, i) => ({ ...d, date: addDays(first, i) }));

function Scene({ c }: { c: Case }) {
  const { seriesId } = useParams<{ seriesId: string }>();
  const ws = useEventWorkspace(seriesId);
  const [screen, setScreen] = useState(c.screen);
  const [form, setForm] = useState(c.form);
  const [days, setDays] = useState(c.days ?? []);
  const [passes, setPasses] = useState(c.passes ?? []);
  const [photos, setPhotos] = useState(() => { const all = Array.from({ length: c.photos ?? 0 }, (_, i) => pic(i)); return { cover: all[0] ?? '', gallery: all.slice(1) }; });
  const [link, setLink] = useState(c.link ?? '');
  const [draft, setDraft] = useState(c.status === 'draft');
  const [sheet, setSheet] = useState<Sheet>(c.sheet ?? { kind: 'closed' });
  const [day, setDay] = useState(c.day ?? 0);
  const [open, setOpen] = useState<number | 'new' | null>(c.open ?? null);
  const [stale, setStale] = useState(c.stale === true);
  const [dropped, setDropped] = useState(c.dropped ?? []);
  const readOnly = c.readOnly === true;
  const close = () => setSheet({ kind: 'closed' });

  if (c.load === 'loading') return <div className="p3-screen"><StateCard title="Loading the festival…" testId="fe-loading"><span /></StateCard></div>;
  if (c.load === 'error') return <div className="p3-screen"><StateCard title="The festival did not load" testId="fe-error"><p>Check your connection.</p><button type="button" className="as-go">Try again</button></StateCard></div>;
  if (screen === 'new' && form) {
    return <FestivalNew form={form} organisers={['Ada Demo Crew', 'Sam Demo Crew']} today={TODAY} onChange={setForm}
      onCreate={() => { setDays(redate(Array.from({ length: Math.round((Date.parse(form.last) - Date.parse(form.first)) / 86_400_000) + 1 }, () => ({ date: '', sessions: [] })), form.first)); setLink(form.link); setDraft(true); setScreen('page'); }} />;
  }
  if (!ws.data) return <p style={{ padding: 24 }}>Loading the event&hellip;</p>;

  // Days removed or moved: passes keep the same day number; a day that no longer exists drops off the pass.
  const reshape = (next: Day[], map: (old: string) => string | null) => {
    const lost: string[] = [];
    setPasses(passes.map((p) => { const kept = p.days.map(map).filter((d): d is string => !!d); if (p.days.length && !kept.length) lost.push(p.name); return { ...p, days: kept }; }));
    setDropped(lost);
    setDays(next);
  };
  const setSessions = (f: (s: Day['sessions']) => Day['sessions']) => { setDays(days.map((d, i) => (i === day ? { ...d, sessions: f(d.sessions) } : d))); setOpen(null); };

  if (screen === 'day' && days[day]) {
    return (
      <FestivalDay day={days[day]} index={day} readOnly={readOnly} stale={stale} open={open} confirmDrop={sheet.kind === 'dropDay'}
        onBack={() => setScreen('page')} onOpen={setOpen} onReload={() => setStale(false)}
        onDone={(s) => setSessions((list) => (typeof open === 'number' ? list.map((x, i) => (i === open ? s : x)) : [...list, { ...s, key: `n${list.length}` }]))}
        onRemove={(s) => setSessions((list) => list.filter((x) => x.key !== s.key))}
        onAskDrop={(yes) => (yes ? setSheet({ kind: 'dropDay', date: days[day].date }) : close())}
        onDrop={() => {
          const rest = days.filter((_, i) => i !== day);
          const next = redate(rest, days[0].date);
          reshape(next, (old) => { const at = rest.findIndex((d) => d.date === old); return at < 0 ? null : next[at].date; });
          close(); setScreen('page');
        }} />
    );
  }
  if (screen === 'passes') {
    return <FestivalPasses passes={passes} days={days.map((d) => d.date)} dropped={dropped} readOnly={readOnly} sheet={sheet} onSheet={setSheet} onBack={() => setScreen('page')}
      onSave={(p) => { setPasses(p.id === 'new' ? [...passes, { ...p, id: `p${passes.length}` }] : passes.map((x) => (x.id === p.id ? p : x))); setDropped(dropped.filter((n) => n !== p.name)); close(); }}
      onDelete={(id) => { setPasses(passes.filter((p) => p.id !== id)); close(); }} />;
  }
  if (screen === 'pictures') {
    return <FestivalPictures photos={photos} readOnly={readOnly} onPhotos={setPhotos} onBack={() => setScreen('page')}
      onAdd={() => { const next = pic(photos.gallery.length + 1); setPhotos(photos.cover ? { ...photos, gallery: [...photos.gallery, next] } : { cover: pic(0), gallery: [] }); }} />;
  }
  return (
    <div className="p3-screen">
      <div className="ap-admin-bar" role="region" aria-label="Admin">
        <span className="ap-admin-tag">ADMIN</span>
        <span className="ap-admin-words">Ada Demo Crew</span>
        <a className="ap-admin-back" href={ADMIN_HREF}>Back to admin</a>
      </div>
      <div className="ev2 ev2-look evs-page fe-admin">
        <R4FestivalTop ws={ws.data} firstDay={days[0]?.date ?? FIRST} ticketing={false} headliners={false} sheetLink={null} cancelledNight={readOnly} />
      </div>
      <FestivalPage days={days} passes={passes} photos={(photos.cover ? 1 : 0) + photos.gallery.length} link={link} draft={draft} readOnly={readOnly}
        sheet={sheet} onSheet={setSheet} onDay={(i) => { setDay(i); setScreen('day'); }} onPasses={() => setScreen('passes')} onPictures={() => setScreen('pictures')}
        onAddDay={() => { setDays([...days, { date: addDays(days[days.length - 1].date, 1), sessions: [] }]); close(); }}
        onMove={(to) => { const next = redate(days, to); reshape(next, (old) => next[days.findIndex((d) => d.date === old)]?.date ?? null); close(); }}
        onCopy={(to) => setSheet({ kind: 'copy', to, done: true })}
        onLink={(v) => { setLink(v); close(); }} onLive={() => setDraft(false)} />
    </div>
  );
}

export const cases = CASES.map((c) => ({ id: c.id, label: c.label }));

export function entry(caseId: string): string {
  return `/account/p3/events/${seriesIdOf(caseId)}`;
}

export function render(caseId: string): ReactNode {
  const c = CASES.find((x) => x.id === caseId);
  if (!c) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  return (
    <SiteFrame>
      <Routes>
        <Route path="/account/p3" element={<R4Shell />}>
          <Route path="events/:seriesId" element={<Scene c={c} />} />
        </Route>
        <Route path="*" element={<p style={{ padding: 24 }}>Left the drawing.</p>} />
      </Routes>
    </SiteFrame>
  );
}

export default { cases, render, entry };
