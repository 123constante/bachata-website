// The list, and which screen is open. Everything typed or ticked lives in `state`, held by whoever shows this.
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { useState } from 'react';
import Card from './Card';
import NewSituation from './NewSituations';
import ShareLanding from './ShareLanding';
import { Bar, Btn, Pic, Toast, TONE, type ScreenProps } from './parts';
import { EVENTS, flyerArt, type Item } from './data';

const nameOf = (c: Item) => (c.ev ? EVENTS[c.ev].name : c.name ?? '');

function Row({ item, onOpen, onQuick }: { item: Item; onOpen: () => void; onQuick: () => void }) {
  const reading = item.kind === 'reading';
  return (
    <li className="p3-row p3-row-col" data-testid="inbox-row">
      <button type="button" className="p3-date-btn" style={{ padding: 0, flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12, width: '100%', textAlign: 'left', opacity: reading ? 0.6 : 1 }} disabled={reading} onClick={onOpen}>
        <img className="p3-thumb" style={{ width: 48, height: 'auto' }} src={flyerArt(item.title, item.hue)} alt="" />
        <span className="p3-grow">
          <span className="p3-row-t" style={{ display: 'block' }}>{nameOf(item)}</span>
          <span className="p3-row-s" style={{ display: 'block' }}>{item.date}</span>
          <span className={`p3-tag ${TONE[item.tone]}`} style={{ marginTop: 4 }}>{item.what}</span>
        </span>
        {!reading && <span aria-hidden="true" className="p3-mut" style={{ alignSelf: 'center' }}>&rsaquo;</span>}
      </button>
      {item.quick && (
        <button type="button" className="p3-btn p3-btn-line p3-btn-sm" style={{ alignSelf: 'flex-start', marginLeft: 60, minHeight: 44 }} onClick={onQuick}>Use for {item.date}</button>
      )}
    </li>
  );
}

export default function Inbox(props: ScreenProps) {
  const { state, set, leave } = props;
  const [zoom, setZoom] = useState<Item | null>(null);
  if (state.screen === 'wa' || state.screen === 'ig') return <ShareLanding {...props} />;
  if (state.screen === 'nw') return <NewSituation {...props} />;
  const open = state.items.find((c) => c.id === state.id);
  if (state.screen === 'card' && open) {
    return (
      <>
        <Card key={open.id} {...props} item={open} onZoom={() => setZoom(open)} />
        {zoom && (
          <Sheet title="The flyer" onClose={() => setZoom(null)}>
            <Pic title={zoom.title} hue={zoom.hue} />
          </Sheet>
        )}
      </>
    );
  }
  const left = state.items.filter((c) => c.kind !== 'reading').length;
  const quick = (item: Item) => set({
    ...state,
    items: state.items.filter((c) => c.id !== item.id),
    done: [{ title: item.title, hue: item.hue, msg: `Saved: new picture on ${nameOf(item)}, ${item.date} only.` }, ...state.done],
    toast: `Saved: new picture on ${nameOf(item)}, ${item.date} only.`,
  });
  return (
    <div className="p3-stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h1 className="p3-name">Flyer inbox</h1>
        <button type="button" className="p3-btn p3-btn-line p3-btn-sm" style={{ minHeight: 44 }} onClick={() => leave('pictures')}>+ Add a flyer</button>
      </div>
      <Toast msg={state.toast} />
      {state.first && (
        <div className="p3-card p3-stack-s">
          <strong>One step before you start</strong>
          <p className="p3-note">Put Flyer inbox on your phone. Then it shows up when you tap Share in WhatsApp.</p>
          <Btn onClick={() => set({ ...state, first: false, toast: 'Added. Now share a flyer from WhatsApp.' })}>Add to my phone</Btn>
          <p className="p3-note">If nothing happens: tap the three dots at the top right of Chrome, then &ldquo;Add to Home screen&rdquo;.</p>
        </div>
      )}
      {!state.items.length ? (
        <div className="p3-card p3-state">
          <strong>All checked</strong>
          <p>Share a flyer from WhatsApp, or add one above.</p>
        </div>
      ) : (
        <>
          <p style={{ margin: 0 }}><b>{left} to check.</b> <span className="p3-mut">Urgent ones first.</span></p>
          <ul className="p3-card p3-list">
            {state.items.map((c) => (
              <Row key={c.id} item={c} onQuick={() => quick(c)} onOpen={() => set({ ...state, screen: 'card', id: c.id, toast: '' })} />
            ))}
          </ul>
        </>
      )}
      {state.done.length > 0 && (
        <>
          <h2 className="p3-h2">Done today</h2>
          <ul className="p3-card p3-list">
            {state.done.map((d, i) => (
              <li key={i} className="p3-row">
                <img className="p3-thumb" style={{ width: 48, height: 'auto' }} src={flyerArt(d.title, d.hue)} alt="" />
                <span className="p3-grow" style={{ fontSize: 14 }}>{d.msg}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
