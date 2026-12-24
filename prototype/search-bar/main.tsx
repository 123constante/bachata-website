// Prototype only: the real Explore panel with made-up data, under the new search bar.
import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft } from 'lucide-react';
import '@/index.css';
import { ExplorePanel, type ExploreView } from '@/components/search/explore/ExplorePanel';
import { AttentionSearchInput } from '@/components/search/AttentionSearchInput';

const Screen = () => {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [lightDone, setLightDone] = useState(false);
  const [view, setView] = useState<ExploreView>('filters');
  const ref = useRef<HTMLInputElement>(null);
  const back = () => { if (focused || q) { setQ(''); ref.current?.blur(); } setView('filters'); };
  return (
    <div className="fixed inset-x-0 bottom-0 top-[48px] flex flex-col bg-[#1c2430]">
      <div className="flex h-[56px] flex-none items-center gap-[4px] border-b border-[#ffa80026] bg-[#0b0b0b] pl-[2px] pr-[10px]">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={back} aria-label="Back" className="grid h-[44px] w-[44px] flex-none place-items-center text-[#f5f0fa]">
          <ArrowLeft className="h-[22px] w-[22px]" />
        </button>
        <AttentionSearchInput
          inputRef={ref}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ('')}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          lightDone={lightDone}
          onLightDone={() => setLightDone(true)}
          aria-label="Search events, venues and people"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      <ExplorePanel citySlug="london-gb" view={view} onShowResults={() => setView('results')} onNavigate={() => {}} className={focused || q ? 'hidden' : 'min-h-0 flex-1'} />
      {focused && !q ? (
        <div className="px-[20px] py-[28px] text-center text-[#b4bbc6]">
          <p className="mb-[4px] text-[16px] font-bold text-[#f5f0fa]">Your searches show up here</p>
          <p className="text-[13px]">Type a name, venue or night to start.</p>
        </div>
      ) : null}
    </div>
  );
};

const App = () => {
  const [open, setOpen] = useState(0);
  return (
    <>
      <div className="fixed inset-x-0 top-0 flex h-[48px] items-center justify-center bg-white">
        <button type="button" data-k="again" onClick={() => setOpen(open + 1)} className="h-[36px] rounded-md border border-[#888] px-[14px] text-[13px] text-[#222]">Open the screen again</button>
      </div>
      <Screen key={open} />
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
