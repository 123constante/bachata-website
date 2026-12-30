// The list, and which card is open. Ticks and typed words live here, so they survive going back to the list.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Card, { type Draft } from './Card';
import { CARDS, listFor, type Item } from './data';

const EMPTY: Draft = { picks: {}, texts: {} };
const PAGE = 100;

const STATE_TAG: Record<Item['state'], { word: string; tone: string }> = {
  ready: { word: 'Ready', tone: 'p3-tag-live' },
  reading: { word: 'Reading', tone: '' },
  failed: { word: 'Could not read it', tone: 'p3-tag-warn' },
  stuck: { word: 'Still reading', tone: 'p3-tag-warn' },
};

function Row({ item, onOpen, onRetry }: { item: Item; onOpen: () => void; onRetry: () => void }) {
  const dim = item.datePassed ? { opacity: 0.55 } : undefined;
  const tag = item.kind === 'saved' ? { word: 'Saved', tone: '' } : STATE_TAG[item.state];
  return (
    <li className="p3-row p3-row-col" data-testid="inbox-row">
      <button type="button" className="p3-date-btn" style={{ padding: 0, flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }} onClick={onOpen} disabled={item.state === 'reading' || item.state === 'stuck'}>
        <img className="p3-thumb" src={item.flyer} alt="" style={dim} />
        <span className="p3-grow">
          <span className="p3-row-t" style={{ display: 'block', ...dim }}>{item.name}</span>
          <span className="p3-row-s" style={{ display: 'block' }}>{item.when}</span>
          <span className="p3-row-tags">
            <span className={`p3-tag ${tag.tone}`}>{tag.word}</span>
            {item.datePassed && <span className="p3-tag p3-tag-finished">Date passed</span>}
            {item.cancelled && <span className="p3-tag p3-tag-cancel">Cancelled</span>}
          </span>
        </span>
      </button>
      {item.state === 'stuck' && (
        <>
          <span className="p3-row-s">This has taken more than 3 minutes.</span>
          <button type="button" className="p3-btn p3-btn-line" onClick={onRetry}>Try again</button>
        </>
      )}
    </li>
  );
}

function AddFlyer() {
  const [got, setGot] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if ([...(e.clipboardData?.items ?? [])].some((i) => i.type.startsWith('image/'))) setGot('Picture pasted. This is a drawing, so nothing was sent.');
    };
    addEventListener('paste', paste);
    return () => removeEventListener('paste', paste);
  }, []);
  return (
    <div className="p3-stack-s">
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files?.length) setGot('Picture picked. This is a drawing, so nothing was sent.'); }} />
      <button type="button" className="p3-btn" onClick={() => file.current?.click()}>Add a flyer</button>
      <p className="p3-note">On a computer you can also paste a picture.</p>
      {got && <p className="p3-warn" role="status">{got}</p>}
    </div>
  );
}

export default function Inbox({ list, open: first }: { list: string; open?: string }) {
  // A card case starts on its card; its list holds that card too, so Back lands somewhere true.
  const [items, setItems] = useState<Item[]>(() => {
    const base = listFor(list);
    const extra = CARDS.find((c) => c.id === first);
    return extra && !base.some((c) => c.id === first) ? [...base, extra] : base;
  });
  const [openId, setOpenId] = useState<string | null>(first ?? null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [done, setDone] = useState<string[]>([]);
  const [shown, setShown] = useState(PAGE);
  const scroll = useRef(0);
  const open = items.find((c) => c.id === openId);
  const rows = items.filter((c) => !done.includes(c.id));
  const left = rows.filter((c) => c.kind !== 'saved');

  // Back returns to the list at the same place; a card opens at its top.
  useLayoutEffect(() => { window.scrollTo(0, openId ? 0 : scroll.current); }, [openId]);

  if (list === 'noaccess') {
    return (
      <div className="p3-card p3-state">
        <strong>This inbox is for the Bachata Calendar team</strong>
        <p>Your account cannot open it. Sign in with a team account, or go back to the calendar.</p>
      </div>
    );
  }

  if (open) {
    const next = left.find((c) => c.id !== open.id && (c.state === 'ready' || c.state === 'failed'));
    return (
      <Card
        key={open.id}
        item={open}
        draft={drafts[open.id] ?? EMPTY}
        setDraft={(d) => setDrafts((all) => ({ ...all, [open.id]: d }))}
        onBack={() => setOpenId(null)}
        onDone={() => setDone((d) => [...d, open.id])}
        onNext={next ? () => setOpenId(next.id) : undefined}
      />
    );
  }

  return (
    <div className="p3-stack">
      <h1 className="p3-name">Flyer inbox</h1>
      {list === 'loading' ? (
        <div className="p3-card p3-state" aria-busy="true"><strong>Loading your flyers&hellip;</strong></div>
      ) : list === 'error' ? (
        <div className="p3-card p3-state" role="alert">
          <strong>Your flyers did not load</strong>
          <p>Check your signal, then try again.</p>
          <a className="p3-btn p3-btn-link" href="#inbox">Try again</a>
        </div>
      ) : (
        <>
          <AddFlyer />
          {left.length === 0 ? (
            <div className="p3-card p3-state">
              <strong>Nothing to check</strong>
              <p>Share a flyer from your phone, or add one above.</p>
            </div>
          ) : (
            <>
              <h2 className="p3-h2">{left.length} to check</h2>
              <ul className="p3-card p3-list">
                {rows.slice(0, shown).map((c) => (
                  <Row
                    key={c.id}
                    item={c}
                    onOpen={() => { scroll.current = window.scrollY; setOpenId(c.id); }}
                    onRetry={() => setItems((all) => all.map((x) => (x.id === c.id ? { ...x, state: 'reading' } : x)))}
                  />
                ))}
              </ul>
              {shown < rows.length && <button type="button" className="p3-btn p3-btn-line" onClick={() => setShown(shown + PAGE)}>Load more</button>}
            </>
          )}
          <a className="p3-link" href="#add-to-home">Add the inbox to your home screen</a>
        </>
      )}
    </div>
  );
}
