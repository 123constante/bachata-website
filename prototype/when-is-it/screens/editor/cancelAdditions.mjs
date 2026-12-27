// MOCKUP BUILD ONLY. The small additions the drawing makes to the app's own cancel sheet
// (src/modules/organiser/p3/v2/CancelNight.tsx, OneOffCancelSheet), applied in memory while it is bundled.
// This list is what a builder adds to the real component. A line that no longer matches stops the build.
const ADD = [
  ['function OneOffCancelSheet({ dateLong, soldCount, busy, onKeep, onCancel, onSeeBuyers }: {',
    'export function OneOffCancelSheet({ night = {}, dateLong, soldCount, busy, onKeep, onCancel, onSeeBuyers }: {'],
  // open on the confirm step with the reason and the error still there (after a failed send)
  ['  const [pick, setPick] = useState<{ key: string; label: string } | null>(null);\n  const { error, sending, send, clear } = useSend(onCancel);',
    '  const [pick, setPick] = useState(night.pick ?? null);\n  const [old, setOld] = useState(night.failed ?? null);\n  const sent = useSend(onCancel);\n  const { sending, send, clear } = sent;\n  const error = sent.error ?? old;'],
  // step 1: name the night, say what dancers see, show tickets sold
  ['      <NewSheet title={CN.why} onClose={onKeep}>\n        <p className="cn1-why">{CN.whySub}</p>',
    '      <NewSheet title={night.title ?? CN.why} onClose={onKeep}>\n        {night.body && <p className="cn1-p">{night.body}</p>}\n        <SoldBlock soldCount={soldCount} onSeeBuyers={onSeeBuyers} />\n        {night.title && <p className="cn1-p"><b>{CN.why}</b></p>}\n        <p className="cn1-why">{CN.whySub}</p>'],
  // step 1: a way out that is as big as the rest
  ['        ))}\n      </NewSheet>',
    '        ))}\n        <button type="button" className="cn1-ghost" data-testid="cancel-keep" onClick={onKeep}>Keep it</button>\n      </NewSheet>'],
  // step 2: a night, not "the event"
  ['<NewSheet title={CN.oneTitle(dateLong)}', '<NewSheet title={night.title ?? CN.oneTitle(dateLong)}'],
  ["onClick={() => void send(pick.label)}>{CN.oneYes}</button>",
    "onClick={() => { setOld(null); void send(pick.label); }}>{error ? CN.tryAgain : night.yes ?? CN.oneYes}</button>"],
  ['onClick={() => { clear(); setPick(null); }}>{CN.back}', 'onClick={() => { clear(); setOld(null); setPick(null); }}>{CN.back}'],
];

export const cancelAdditions = {
  name: 'drawing-cancel-additions',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replace(/\\/g, '/').split('?')[0].endsWith('src/modules/organiser/p3/v2/CancelNight.tsx')) return null;
    let out = code.replace(/\r\n/g, '\n');
    for (const [from, to] of ADD) {
      if (!out.includes(from)) throw new Error(`cancelAdditions: not found in CancelNight.tsx: ${from}`);
      out = out.replace(from, () => to);
    }
    return { code: out, map: null };
  },
};
