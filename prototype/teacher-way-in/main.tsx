// Prototype only. Made-up data; nothing is sent anywhere.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import { GlobalHeader } from '@/components/GlobalHeader';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import { PosterLook, WhiteLook, DarkLook } from './views/IsThisYou';
import photo from './face.jpg';

const LOOKS = [['a', 'A: Sign-up poster'], ['b', 'B: Plain white'], ['c', 'C: Teachers dark']] as const;
const teacher = { name: 'Carlos Mendes', city: 'London', photo };

const App = () => {
  const [look, setLook] = useState<(typeof LOOKS)[number][0]>('a');
  const [said, setSaid] = useState('');
  const p = { teacher, onYes: () => setSaid('Drawing only: next comes the email code.'), onNo: () => setSaid('Drawing only: next comes "find yourself".') };
  return (
    <>
      <style>{'#bar{position:fixed;left:0;right:0;top:0;height:44px;z-index:2147483000;display:flex;gap:4px;padding:4px;box-sizing:border-box;background:#222}#bar button{flex:1;border:1px solid #666;border-radius:8px;background:#222;color:#fff;font-size:12px}#bar button[aria-pressed=true]{background:#fff;color:#000}#stage{padding-top:44px;min-height:100vh;display:flex;flex-direction:column}#stage>.org-door{font-family:"Inter Variable",system-ui,sans-serif;flex:1;background:#fff;padding:20px 16px;display:flex;flex-direction:column}#stage>.org-door>.d-part{flex:1;display:flex;flex-direction:column}#stage>.dancer-app{flex:1;padding:8px 16px}.stage-c{padding-top:60px}.dancer-app[data-look=poster] .poster-signup button.poster-signup-q{display:block;width:100%;text-align:center;min-height:48px}#said{position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483000;background:#222;color:#fff;border-radius:10px;padding:10px;font-size:13px;text-align:center}'}</style>
      <div id="bar">
        {LOOKS.map(([k, l]) => <button key={k} type="button" data-look-pick={k} aria-pressed={look === k} onClick={() => { window.scrollTo(0, 0); setSaid(''); setLook(k); }}>{l}</button>)}
      </div>
      <div id="stage">
        {look === 'a' && <PosterLook {...p} />}
        {look === 'b' && <WhiteLook {...p} />}
        {look === 'c' && (
          <div className="stage-c" style={{ transform: 'translateZ(0)' }}>
            <AuthProvider><CityProvider><SearchProvider><GlobalHeader /><DarkLook {...p} /><GlobalFooter /></SearchProvider></CityProvider></AuthProvider>
          </div>
        )}
      </div>
      {said && <p id="said" onClick={() => setSaid('')}>{said}</p>}
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><App /></MemoryRouter></QueryClientProvider>,
);
