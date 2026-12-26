// The whole page: the site's own header and footer, the counter, then the words search engines read.
import { Link } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs/buildBreadcrumbs';
import { CounterScreen, type CounterActions, type CounterView } from './CounterScreen';
import { COPY, SONG_LIST } from './content';
import './counter.css';

const BREADCRUMBS = buildBreadcrumbs('bachataCounter');

export function BachataCounterScreen({ view, ...actions }: { view: CounterView } & CounterActions) {
  const pick = (id: string) => {
    actions.onSong?.(id);
    document.getElementById('counter')?.scrollIntoView({ block: 'start' });
  };
  return (
    <GlobalLayout breadcrumbs={BREADCRUMBS} showSubheader={false}>
      <div id="counter" className="bc-root" style={{ scrollMarginTop: 106 }}>
        <CounterScreen view={view} {...actions} />
      </div>
      <div className="mx-auto max-w-3xl p-3 space-y-3">
        <header className="space-y-1">
          <h1 className="text-xl font-bold">{COPY.title}</h1>
          <p className="text-sm text-muted-foreground">{COPY.lead}</p>
          <p className="text-sm text-muted-foreground">{COPY.soundTip}</p>
        </header>
        <section className="space-y-1">
          <h2 className="text-base font-bold">{COPY.howTitle}</h2>
          {COPY.how.map((line) => <p key={line} className="text-sm text-muted-foreground">{line}</p>)}
        </section>
        <section className="space-y-1">
          <h2 className="text-base font-bold">{COPY.songsTitle}</h2>
          <ul className="divide-y divide-border">
            {SONG_LIST.map((s) => {
              const picked = s.id === view.songId;
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => pick(s.id)} aria-pressed={picked} className="flex min-h-[48px] w-full items-center justify-between gap-3 text-left">
                    <span className="text-sm"><span className="font-semibold">{s.name}</span> <span className="text-muted-foreground">{s.by}</span></span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {picked ? <span className="mr-2 font-semibold text-primary">On now</span> : null}
                      {s.bpm} BPM
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <Link to="/classes" className="flex min-h-[48px] items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
          {COPY.classes}
        </Link>
      </div>
    </GlobalLayout>
  );
}
