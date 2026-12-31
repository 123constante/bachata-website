// A new visit to "/" opens the saved city. "/" is one cached London page for everyone, so the choice
// is made in the browser: the script hides the page before it paints, the component then goes there.
import { useEffect } from 'react';
import { useNonce } from '../../../app/nonce';
import { LONDON, SAVED_CITY_KEY, savedCityOrLondon } from './cityList';

const WAIT = 'data-city-wait';
// A new visit only: not from our own pages, not Back, and not a redirect here (a London link under
// LONDON_301 arrives as one). In-app moves to "/" never come through here, so London links stay London.
// The timeout shows London if the app never starts.
export const SCRIPT = `(function(){try{var s=localStorage.getItem('${SAVED_CITY_KEY}');var n=(window.performance&&performance.getEntriesByType('navigation')[0])||{};if(!s||s==='${LONDON}'||n.redirectCount>0||n.type==='back_forward'||(document.referrer&&new URL(document.referrer).origin===location.origin))return;var d=document.documentElement;d.setAttribute('${WAIT}','');setTimeout(function(){d.removeAttribute('${WAIT}')},8000)}catch(e){}})()`;

export function OpenSavedCity({ go = (url: string) => window.location.replace(url) }: { go?: (url: string) => void }) {
  // The CSP refuses an inline script without it; React does not add it by itself.
  const nonce = useNonce();
  useEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute(WAIT)) return;
    void savedCityOrLondon().then((slug) => {
      // The timeout already showed London: do not pull the page away from someone using it.
      if (!root.hasAttribute(WAIT)) return;
      // Stays hidden while leaving: London must not flash first.
      if (slug !== LONDON) go(`/city/${slug}${window.location.search}`);
      else root.removeAttribute(WAIT);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per document
  }, []);
  return (
    <>
      <style>{`[${WAIT}] body{visibility:hidden}`}</style>
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
