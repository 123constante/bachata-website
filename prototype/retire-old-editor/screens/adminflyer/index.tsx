// MOCKUP ONLY. I: a flyer pasted on the admin's All Events opens the website editor with that picture. Made-up data.
import { SiteFrame } from '../../shared/Frame';
import { FlyerFromAdmin, type FromAdminStatus } from './views/FlyerFromAdmin';

const art = (word: string, colour: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="${colour}"/><text x="200" y="250" fill="#fff" font-size="40" font-family="sans-serif" text-anchor="middle">${word}</text></svg>`)}`;

const cases = [
  { id: 'paste-replace', label: 'Event has a flyer' },
  { id: 'paste-first', label: 'Event has no flyer' },
  { id: 'paste-saving', label: 'Saving' },
  { id: 'paste-failed', label: 'Save failed' },
  { id: 'paste-lost', label: 'Picture did not arrive' },
];

function render(id: string) {
  const status = (['saving', 'failed', 'lost'].find((s) => id === `paste-${s}`) ?? 'ready') as FromAdminStatus;
  return (
    <SiteFrame>
      <div className="p3-theme"><FlyerFromAdmin picture={art('NEW FLYER', '#C2410C')} current={id === 'paste-first' ? null : 'old'} status={status} onUse={() => {}} onClose={() => {}} onPick={() => {}} /></div>
    </SiteFrame>
  );
}

export default { cases, render, entry: () => '/' };
