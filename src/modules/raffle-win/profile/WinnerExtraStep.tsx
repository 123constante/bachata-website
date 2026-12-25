import { YEAR_OPTIONS } from '@/modules/setup-profile/moreQuestionData';
import type { WinnerKey } from '@/modules/setup-profile/profileFinishApi';
import { BIO_MAX, STYLE_OPTIONS } from './extraFields';
import { ProfileStep, type ProfileChrome } from './ProfileStep';

// What a raffle winner fills in after the profile steps (start year, then five more), all required,
// in the same raffle look. View only: the answer and the actions all come in as props.

interface WinnerExtraStepProps {
  question: WinnerKey;
  chrome: ProfileChrome;
  /** Typed text (surname, Instagram, phone, bio) or the picked year option. */
  text: string;
  onText: (next: string) => void;
  styles: readonly string[];
  onToggleStyle: (style: string) => void;
  noInstagram: boolean;
  onNoInstagram: (next: boolean) => void;
  onContinue: () => void;
  saving?: boolean;
  error?: string | null;
}

const INPUT = 'h-[60px] w-full flex-none rounded-[18px] border-[1.5px] border-[rgba(247,236,217,.16)] bg-[rgba(247,236,217,.08)] px-[18px] text-[22px] font-bold text-[#f7ecd9] outline-none focus:border-[#ff5470] disabled:opacity-40';
const HINT = 'm-0 text-[13.5px] leading-[1.3] text-[rgba(247,236,217,.68)]';

const HEADING: Record<WinnerKey, string> = {
  year: 'How long have you been dancing?',
  surname: 'What is your surname?',
  instagram: 'What is your Instagram?',
  phone: 'What is your phone number?',
  styles: 'Which styles do you dance?',
  bio: 'Say a little about you',
};

export function WinnerExtraStep({ question, chrome, text, onText, styles, onToggleStyle, noInstagram, onNoInstagram, onContinue, saving = false, error = null }: WinnerExtraStepProps) {
  const filled = question === 'styles'
    ? styles.length > 0
    : question === 'instagram'
      ? noInstagram || text.trim() !== ''
      : text.trim() !== '';
  return (
    <ProfileStep
      key={question}
      chrome={chrome}
      heading={HEADING[question]}
      canContinue={filled && !saving}
      onContinue={onContinue}
      continueLabel={chrome.index + 1 >= chrome.total ? 'Finish' : undefined}
    >
      {error && <p role="alert" className="m-0 text-[14px] font-semibold text-[#ff5470]">{error}</p>}
      {question === 'year' && (
        <div className="flex flex-col gap-[8px]">
          {YEAR_OPTIONS.map((o) => {
            const on = text === o.id;
            return (
              <button key={o.id} type="button" aria-pressed={on} onClick={() => onText(o.id)}
                className={`flex min-h-[56px] w-full items-center justify-between rounded-[16px] border-[1.5px] px-[16px] text-left text-[17px] font-bold ${on ? 'border-[#3ddbb4] bg-[rgba(61,219,180,.12)]' : 'border-[rgba(247,236,217,.16)]'}`}>
                {o.name}
                <b aria-hidden="true" className={`text-[#3ddbb4] ${on ? 'visible' : 'invisible'}`}>&#10003;</b>
              </button>
            );
          })}
        </div>
      )}
      {question === 'surname' && (
        <>
          <p className={HINT}>You can hide it from other dancers later in your profile.</p>
          <input type="text" autoComplete="family-name" placeholder="Surname" aria-label="Surname" value={text} onChange={(e) => onText(e.target.value)} className={INPUT} />
        </>
      )}
      {question === 'instagram' && (
        <>
          <input type="text" autoCapitalize="none" autoCorrect="off" placeholder="@yourname" aria-label="Instagram" value={text} disabled={noInstagram} onChange={(e) => onText(e.target.value)} className={INPUT} />
          <button
            type="button"
            aria-pressed={noInstagram}
            onClick={() => onNoInstagram(!noInstagram)}
            className={`flex min-h-[56px] w-full items-center justify-between rounded-[16px] border-[1.5px] px-[16px] text-left text-[17px] font-bold ${noInstagram ? 'border-[#3ddbb4] bg-[rgba(61,219,180,.12)]' : 'border-[rgba(247,236,217,.16)]'}`}
          >
            I don&rsquo;t have it
            <b aria-hidden="true" className={`text-[#3ddbb4] ${noInstagram ? 'visible' : 'invisible'}`}>&#10003;</b>
          </button>
        </>
      )}
      {question === 'phone' && (
        <>
          <p className={HINT}>Private. Other dancers never see it.</p>
          <input type="tel" autoComplete="tel" placeholder="07700 900123" aria-label="Phone number" value={text} onChange={(e) => onText(e.target.value)} className={INPUT} />
        </>
      )}
      {question === 'styles' && (
        <>
          <p className={HINT}>Pick as many as you like.</p>
          <div className="flex flex-wrap gap-[8px]">
            {STYLE_OPTIONS.map((s) => {
              const on = styles.includes(s);
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => onToggleStyle(s)}
                  className={`rounded-full border-[1.5px] px-[16px] py-[12px] text-[16px] font-bold ${on ? 'border-[#3ddbb4] bg-[rgba(61,219,180,.12)]' : 'border-[rgba(247,236,217,.16)]'}`}>
                  {s}
                </button>
              );
            })}
          </div>
        </>
      )}
      {question === 'bio' && (
        <>
          <p className={HINT}>One or two lines. Others see this on your profile.</p>
          <textarea aria-label="Your bio" value={text} maxLength={BIO_MAX} onChange={(e) => onText(e.target.value)}
            className="min-h-[150px] w-full resize-none rounded-[16px] border-[1.5px] border-[rgba(247,236,217,.16)] bg-transparent px-[16px] py-[14px] text-[16px] leading-[1.35] text-[#f7ecd9] outline-none" />
          <span className="self-end text-[12.5px] text-[rgba(247,236,217,.68)]">{text.length} / {BIO_MAX}</span>
        </>
      )}
    </ProfileStep>
  );
}
