// A new visit to "/" opens the saved city or, with none saved, the visitor's guessed one. "/" is one cached
// London page for everyone, so the choice is made in the browser: the script hides the page before it paints,
// the component then goes there, or shows what is closest to a town with nothing on.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useNonce } from '../../../app/nonce';
import { cityNearby, type CityNearby } from '@/lib/cityValidity';
import { LONDON, SAVED_CITY_KEY, savedCityOrLondon } from './cityList';

const WAIT = 'data-city-wait';
/** sessionStorage: which "/" history entry shows the nearby view, or 'return' while its visitor is signing up. */
const NEARBY_AT = 'nearbyAt';
/** The guess from the page's own Server-Timing header (workers/geo.ts). Never saved. */
export type CityGuess = { city: string; code: string; country: string; lat: number; lng: number };
type Found = { data: CityNearby; guess: CityGuess };

// A new visit only: not from our own pages, not Back, and not a redirect here (a London link under
// LONDON_301 arrives as one). In-app moves to "/" never come through here, so London links stay London.
// Except back on the nearby view itself: a reload, Back, or a finished sign-up.
// The timeout shows London if the app never starts. A guess waits 2 s at most, and a tap or a scroll ends it;
// 'scroll' itself is not listened to, because a reload restores the scroll position with one.
// The guess is read only with no saved city, and not within 40 km of London.
export const SCRIPT = `(function(){try{var d=document.documentElement,s=localStorage.getItem('${SAVED_CITY_KEY}');if(s==='${LONDON}')return;var n=(window.performance&&performance.getEntriesByType('navigation')[0])||{},a=null;try{a=sessionStorage.getItem('${NEARBY_AT}')}catch(e){}var b=!s&&a&&(a==='return'||((n.type==='reload'||n.type==='back_forward')&&a===((history.state||{}).key||'default')));if(!b&&(n.redirectCount>0||n.type==='back_forward'||(document.referrer&&new URL(document.referrer).origin===location.origin)))return;if(s){d.setAttribute('${WAIT}','');setTimeout(function(){d.removeAttribute('${WAIT}')},8000);return}var t=Array.prototype.find.call(n.serverTiming||[],function(e){return e.name==='geo'});if(!t)return;var g=JSON.parse(decodeURIComponent(t.description));if(typeof g.lat!=='number'||typeof g.lng!=='number')return;var r=Math.PI/180,h=Math.pow(Math.sin((g.lat-51.5074)*r/2),2)+Math.cos(51.5074*r)*Math.cos(g.lat*r)*Math.pow(Math.sin((g.lng+0.1278)*r/2),2);if(12742*Math.asin(Math.sqrt(h))<40)return;window.__cityGuess=g;d.setAttribute('${WAIT}','guess');var end=function(){if(d.getAttribute('${WAIT}')==='guess')d.removeAttribute('${WAIT}')};setTimeout(end,2000);['pointerdown','touchmove','wheel','keydown'].forEach(function(k){addEventListener(k,end,{once:true,passive:true,capture:true})})}catch(e){}})()`;

const STYLE = `[${WAIT}] body{visibility:hidden}
[${WAIT}=guess] body::before,[${WAIT}=leaving] body::before{content:"";visibility:visible;position:fixed;left:50%;top:40%;width:36px;height:36px;margin-left:-18px;border-radius:50%;border:3px solid rgba(255,166,0,.25);border-top-color:#FFA600;animation:city-wait .8s linear infinite}
[${WAIT}=guess] body::after,[${WAIT}=leaving] body::after{content:"Finding bachata near you";visibility:visible;position:fixed;left:0;right:0;top:calc(40% + 52px);text-align:center;font-size:14px}
@keyframes city-wait{to{transform:rotate(360deg)}}`;

const countryName = (code: string) => {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? ''; } catch { return ''; }
};

function readGuess(): CityGuess | null {
  const g = (window as { __cityGuess?: { city?: string; country?: string; lat: number; lng: number } }).__cityGuess;
  if (!g) return null;
  const country = countryName(g.country ?? '');
  return { city: g.city || country, code: g.country ?? '', country, lat: g.lat, lng: g.lng };
}

const remember = (at: string) => { try { sessionStorage.setItem(NEARBY_AT, at); } catch { /* a reload then shows it as a new visit does */ } };

/** The nearby view "/" is showing, kept for Back inside the app. */
let last: (Found & { at: string }) | null = null;
/** Sign-up comes back to "/": show the nearby view again, not London. */
const willReturn = () => {
  if (last) last.at = 'return';
  remember('return');
};
/** Tests only. */
export function resetNearby() { last = null; }

export function OpenSavedCity({ go = (url: string) => window.location.replace(url), load, nearby, children }: {
  go?: (url: string) => void;
  /** Fetches the nearby view's code, so it is there when the page is shown. */
  load?: () => Promise<unknown>;
  nearby?: (found: Found & { onSignUp: () => void }) => ReactNode;
  /** The London page. */
  children?: ReactNode;
}) {
  // The CSP refuses an inline script without it; React does not add it by itself.
  const nonce = useNonce();
  const { key } = useLocation();
  const [found, setFound] = useState<Found | null>(() => (last && (last.at === key || last.at === 'return') ? last : null));

  useEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute(WAIT)) return;
    const showLondon = () => root.removeAttribute(WAIT);
    if (root.getAttribute(WAIT) !== 'guess') {
      void savedCityOrLondon().then((slug) => {
        // The timeout already showed London: do not pull the page away from someone using it.
        if (!root.hasAttribute(WAIT)) return;
        // Stays hidden while leaving: London must not flash first.
        if (slug !== LONDON) go(`/city/${slug}${window.location.search}`);
        else showLondon();
      });
      return;
    }
    const guess = readGuess();
    if (!guess || !nearby) return showLondon();
    const code = load?.();
    code?.catch(() => {});
    void (async () => {
      const data = await cityNearby({ lat: guess.lat, lng: guess.lng });
      if (!root.hasAttribute(WAIT)) return;
      if (data?.city && data.has_events_90d) {
        if (data.city.slug === LONDON) return showLondon();
        // Past the 2 s limit now: London must not show and then jump while the city's page is on its way.
        root.setAttribute(WAIT, 'leaving');
        setTimeout(showLondon, 8000);
        return go(`/city/${data.city.slug}${window.location.search}`);
      }
      if (!data || !guess.city) return showLondon();
      await code;
      if (root.hasAttribute(WAIT)) setFound({ data, guess });
    })().catch(showLondon);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per document
  }, []);

  useEffect(() => {
    if (!found) return;
    last = { ...found, at: key };
    remember(key);
    document.documentElement.removeAttribute(WAIT);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the entry it was first shown on; the city picker is an entry on top
  }, [found]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: STYLE }} />
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      {found && nearby ? nearby({ data: found.data, guess: found.guess, onSignUp: willReturn }) : children}
    </>
  );
}
