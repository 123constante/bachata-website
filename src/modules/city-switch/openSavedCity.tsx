// A new visit to "/" opens the saved city. "/" is one cached London page for everyone, so the choice
// is made in the browser: the script hides the page before it paints, the component then goes there.
import { useEffect } from 'react';
import { LONDON, SAVED_CITY_KEY, savedCityOrLondon } from './cityList';

const WAIT = 'data-city-wait';
// Not from our own pages: that is not a new visit. The timeout shows London if the app never starts.
const SCRIPT = `(function(){try{var s=localStorage.getItem('${SAVED_CITY_KEY}');if(!s||s==='${LONDON}'||(document.referrer&&new URL(document.referrer).origin===location.origin))return;var d=document.documentElement;d.setAttribute('${WAIT}','');setTimeout(function(){d.removeAttribute('${WAIT}')},8000)}catch(e){}})()`;

export function OpenSavedCity({ go = (url: string) => window.location.replace(url) }: { go?: (url: string) => void }) {
  useEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute(WAIT)) return;
    void savedCityOrLondon().then((slug) => {
      // Stays hidden while leaving: London must not flash first.
      if (slug !== LONDON) go(`/city/${slug}${window.location.search}`);
      else root.removeAttribute(WAIT);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per document
  }, []);
  return (
    <>
      <style>{`[${WAIT}] body{visibility:hidden}`}</style>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
