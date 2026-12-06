// Been-here-before (brief w3b, switch raffleBeenHereWinner): two-organiser night, "which have you been to?".
// Controlled: the parent owns ticks, busy and the RPC. Nothing is saved until Done.
import type { BeenOrganiser } from '../model';
import { BEEN_RETRY, toBody } from './HonestySheet';

type Props = {
  organisers: BeenOrganiser[];
  ticked: string[];
  busy: boolean;
  saveFailed: boolean;
  onToggle: (organiserId: string) => void;
  onDone: () => void;
  onBack: () => void;
};

export default function BeenBeforeTickList({ organisers, ticked, busy, saveFailed, onToggle, onDone, onBack }: Props) {
  const blocked = ticked.length === 0 || busy;
  return toBody(
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/65" onClick={busy ? undefined : onBack} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-label="Which have you been to?" data-testid="been-which" className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 rounded-t-[28px] border-t border-white/15 bg-[#23122d] px-5 pb-6 pt-4 text-[#f7ecd9]">
        <h2 className="text-[26px] leading-[1.05] font-extrabold">Which have you been to?</h2>
        <p className="text-[13px] text-[#f7ecd9]/75">Tick all that apply.</p>
        {organisers.map((o) => {
          const on = ticked.includes(o.organiserId);
          return (
            <button key={o.organiserId} type="button" role="checkbox" aria-checked={on} disabled={busy} onClick={() => onToggle(o.organiserId)}
              className={`flex min-h-[64px] w-full items-center gap-3 rounded-[16px] border-2 px-3 py-2 text-left text-[16px] font-bold ${on ? 'border-[#3ddbb4]' : 'border-[#f7ecd9]/35'}`}>
              <span aria-hidden="true" className={`flex h-[26px] w-[26px] flex-none items-center justify-center rounded-[8px] border-[2.5px] text-[16px] ${on ? 'border-[#3ddbb4] bg-[#3ddbb4] text-[#150a1c]' : 'border-[#f7ecd9]/60 text-transparent'}`}>&#10003;</span>
              <span className="min-w-0 break-words">{o.name}</span>
            </button>
          );
        })}
        {saveFailed && !busy ? <p role="alert" data-testid="been-retry" className="text-center text-[13.5px] font-bold text-[#ff5470]">{BEEN_RETRY}</p> : null}
        <button type="button" aria-disabled={blocked} onClick={() => { if (!blocked) onDone(); }}
          className={`mt-1.5 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[16px] text-[16px] font-bold ${blocked && !busy ? 'bg-[#321c3f] text-[#f7ecd9]/40' : 'bg-[#ec3458] text-white'} ${busy ? 'opacity-60' : ''}`}>
          {busy ? <span aria-hidden="true" className="h-[18px] w-[18px] flex-none animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : null}Done
        </button>
        <button type="button" disabled={busy} onClick={onBack} className="p-3 text-center text-[15px] font-semibold underline opacity-80 disabled:opacity-40">Back to dates</button>
      </section>
    </div>,
  );
}
