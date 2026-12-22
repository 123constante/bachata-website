// One segment per detail. The same meter on the dashboard row, the card and the sheet.
export function Meter({ done, total }: { done: number; total: number }) {
  return (
    <span className="pd-meter" role="progressbar" aria-label="Page completion" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      {Array.from({ length: total }, (_, i) => <i key={i} data-on={i < done} />)}
    </span>
  );
}

export const DETAILS_CSS = `
.pd-meter { display: flex; gap: 4px; }
.pd-meter i { flex: 1; height: 6px; border-radius: 999px; background: #eee7e0; position: relative; overflow: hidden; }
.pd-meter i::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: #b9481a; transform: scaleX(0); transform-origin: left; transition: transform .6s cubic-bezier(.16,1,.3,1) .1s; }
.pd-meter i[data-on="true"]::after { transform: scaleX(1); }

.pd-row { display: block; width: calc(100% - 0px); margin: 16px 0; padding: 14px 14px 14px 16px; border: 1px solid #e8e2dc; border-radius: 16px; background: #fff; color: #17161a; font: inherit; text-align: left; cursor: pointer; }
.pd-row:active { background: #fbf7f4; }
.pd-row-top { display: flex; align-items: center; gap: 10px; }
.pd-row-words { flex: 1; min-width: 0; }
.pd-row b { display: block; font-size: 16px; line-height: 21px; font-weight: 800; }
.pd-row-names { display: block; margin-top: 2px; font-size: 13px; line-height: 17.5px; color: #6b5f57; }
.pd-row svg { flex: none; color: #b9481a; }
.pd-row .pd-meter { margin-top: 12px; }

.pd-card { margin: 12px; padding: 20px 16px 6px; border-radius: 20px; background: #fff; color: #17161a; }
.pd-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
.pd-head h2 { margin: 0; font-size: 20px; line-height: 26px; font-weight: 800; letter-spacing: -.02em; color: #17161a; }
.pd-head span { font-size: 13px; font-weight: 700; color: #6b5f57; white-space: nowrap; font-variant-numeric: tabular-nums; }
.pd-list { list-style: none; margin: 10px 0 0; padding: 0; }
.pd-list li + li { border-top: 1px solid #efe9e3; }
.pd-item { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 68px; padding: 12px 0; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.pd-ico { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: #f7f2ee; color: #5a4d45; }
li:first-child .pd-ico { background: #fbeae2; color: #b9481a; }
.pd-words { flex: 1; min-width: 0; }
.pd-label { display: block; font-size: 15px; line-height: 20px; font-weight: 700; }
.pd-label small { margin-left: 6px; font-size: 12px; font-weight: 500; color: #75685f; }
.pd-why { display: block; margin-top: 2px; font-size: 13px; line-height: 17.5px; color: #6b5f57; }
.pd-act { flex: none; display: grid; place-items: center; min-width: 60px; min-height: 40px; padding: 0 12px; border-radius: 12px; font-size: 14px; font-weight: 800; color: #b9481a; }
li:first-child .pd-act { background: #b9481a; color: #fff; }
.pd-light .pd-card { border: 1px solid #e8e2dc; }
.pd-doneline { display: flex; align-items: center; gap: 8px; margin: 0; padding: 14px 0 12px; font-size: 15px; font-weight: 700; }
.pd-doneline svg { color: #1f7a46; }

.pd-sheet ::selection, .pd-card ::selection { background: #fbd9c8; }
.pd-sheet input, .pd-sheet textarea { caret-color: #b9481a; }
.pd-sheet input:focus, .pd-sheet textarea:focus { outline: none; border-color: #b9481a !important; box-shadow: 0 0 0 3px rgba(185,72,26,.18); }
.pd-row:focus-visible, .pd-item:focus-visible, .pd-sheet button:focus-visible { outline: 3px solid #b9481a; outline-offset: 2px; border-radius: 12px; }
@media (prefers-reduced-motion: reduce) { .pd-meter i::after { transition: none; } }
`;
