// Who's-going sheet, signed out: the same sheet as modules/going/GoingSheet, with one email button instead of "Google" and "WhatsApp".
import { FACES_COPY } from '@/modules/going/goingCopy';

export function GateDraft({ onSignIn, onClose }: { onSignIn(): void; onClose(): void }) {
  return (
    <>
      <div className="fixed inset-0 z-[40]" style={{ background: 'rgba(0,0,0,.533)' }} onClick={onClose} />
      <div className="fixed inset-x-0 bottom-0 z-[41] mx-auto max-w-[430px] rounded-t-[22px] border-t px-[16px] pb-[22px] pt-[16px] text-[16px] [line-height:normal]" style={{ background: '#0f1a31', borderColor: '#22304f', color: '#f4efe3' }}>
        <div className="mx-auto mb-[10px] h-[5px] w-[44px] rounded-[3px]" style={{ background: '#3a4a6b' }} aria-hidden />
        <h2 className="m-0 mb-[14px] text-center text-[18px] font-bold" style={{ color: '#f4efe3' }}>{FACES_COPY.sheetTitle}</h2>
        <div className="grid grid-cols-4 gap-[12px]" style={{ filter: 'blur(6px)' }} aria-hidden>
          {Array.from({ length: 8 }, (_, i) => <span key={i} className="mx-auto h-[58px] w-[58px] rounded-full" style={{ background: ['#b5622f', '#2f7a6b', '#6b4fa0', '#a03a5c'][i % 4] }} />)}
        </div>
        <div className="mt-[16px] rounded-[16px] border p-[14px] text-center" style={{ background: '#14213b', borderColor: '#22304f' }}>
          <b className="mb-[4px] block text-[17px] font-bold">{FACES_COPY.gateTitle}</b>
          <p className="mb-[12px] mt-0 text-[14px]" style={{ color: '#9fb0d0' }}>{FACES_COPY.gateBody}</p>
          <button type="button" className="min-h-[48px] w-full rounded-full text-[15px] font-extrabold" style={{ background: '#f5a60a', color: '#1a1200' }} onClick={onSignIn}>Continue with email</button>
        </div>
        <button type="button" onClick={onClose} className="mx-auto mt-[14px] flex h-[44px] items-center px-[6px] text-[14px]" style={{ color: '#9fb0d0' }}>{FACES_COPY.close}</button>
      </div>
    </>
  );
}
