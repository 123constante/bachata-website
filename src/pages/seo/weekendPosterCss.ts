/**
 * The weekend poster's stylesheet (flag `weekendPoster`), copied from the
 * owner-approved mockup (docs/briefs/weekend-poster-mockup-ref.md on the brief
 * branch). Values are the mockup's, unchanged. Every selector is scoped under
 * `.wkp` (the poster wrapper) so nothing leaks into the app. Mockup-only rules
 * (.mock, body, html, the faux .top header, the .page wrapper) are dropped; the
 * body font/colours and the .page horizontal clip move onto `.wkp`
 * (`overflow-x:clip`, not hidden, so the sticky day bar still sticks).
 * The sticky bar sits under the site header (`--app-header-h`), not at 0.
 */
export const WEEKEND_POSTER_CSS = `
.wkp{
  --bg:#000; --bg2:#0b0b0b; --card:#121212; --line:#333; --txt:#fff; --dim:#aaa; --hot:#ffa500;
  --cond:"Avenir Next Condensed","HelveticaNeue-CondensedBlack","DIN Condensed","Roboto Condensed","sans-serif-condensed",Impact,"Arial Narrow",sans-serif;
  --serif:Georgia,"Times New Roman",serif;
  --body:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  background:var(--bg);color:var(--txt);font:15px/1.5 var(--body);font-synthesis:none;
  scroll-behavior:smooth;overflow-x:clip;-webkit-text-size-adjust:100%
}
.wkp *{box-sizing:border-box}
.wkp a{color:inherit;text-decoration:none}
.wkp a:focus-visible,.wkp button:focus-visible,.wkp summary:focus-visible{outline:2px solid var(--hot);outline-offset:3px}
.wkp .cond{font-family:var(--cond);font-weight:800;text-transform:uppercase;letter-spacing:.01em}
.wkp .hero{position:relative;padding:18px 16px 22px}
.wkp .hero::before{content:"";position:absolute;inset:-60px -40px 0 -40px;pointer-events:none;
  background:
    conic-gradient(from 196deg at 88% -6%,transparent 0 8deg,rgba(255,165,0,.20) 12deg,transparent 20deg 30deg,rgba(255,165,0,.11) 36deg,transparent 46deg 58deg,rgba(255,165,0,.07) 64deg,transparent 74deg),
    radial-gradient(60% 46% at 90% 0%,rgba(255,165,0,.22),transparent 70%)}
.wkp .hero>*{position:relative}
.wkp .kick{font-family:var(--cond);font-weight:800;text-transform:uppercase;letter-spacing:.2em;font-size:12px;line-height:1.3;color:var(--dim);margin:0 0 10px}
.wkp .kick i{font-style:normal;color:var(--hot)}
.wkp h1{margin:0;font-weight:800}
.wkp h1 .a{display:block;font-family:var(--cond);text-transform:uppercase;font-size:min(21vw,90px);line-height:.82;letter-spacing:-.01em}
.wkp h1 .b{display:block;font-family:var(--serif);font-style:italic;font-weight:400;font-size:min(11.6vw,50px);line-height:1;color:var(--hot);margin:2px 0 4px 3px;transform:rotate(-3deg);transform-origin:left center}
.wkp h1 .c{display:block;font-family:var(--cond);text-transform:uppercase;font-size:min(16.4vw,70px);line-height:.9;color:#e6e6e6;-webkit-text-stroke:1px var(--hot);letter-spacing:.01em}
.wkp .intro{margin:16px 0 0;color:#ddd;font-size:15px;line-height:1.5;max-width:34em}
@media (prefers-reduced-motion:reduce){.wkp{scroll-behavior:auto}.wkp .pin,.wkp .pin *{transition:none!important}}
.wkp .rail{position:sticky;top:var(--app-header-h,60px);z-index:20;background:rgba(0,0,0,.94);border-bottom:1px solid var(--line);margin-top:20px}
@media (max-width:767.98px){.wkp .rail{transition:top .2s ease}html.nv3-hidden .wkp .rail{--app-header-h:48px}}
@media (prefers-reduced-motion:reduce){.wkp .rail{transition:none}}
.wkp .days{display:flex}
.wkp .days a{flex:1;display:flex;align-items:baseline;justify-content:center;gap:6px;min-height:48px;padding:11px 0 9px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:20px;letter-spacing:.06em;color:var(--dim);border-bottom:3px solid transparent}
.wkp .days a small{font-family:var(--body);font-weight:400;font-size:11px;letter-spacing:0;color:#777}
.wkp .days a:first-child,.wkp .days a.on{color:#fff;border-bottom-color:var(--hot)}
.wkp .days a:first-child small,.wkp .days a.on small{color:var(--hot)}
.wkp .days.moved a:first-child:not(.on){color:var(--dim);border-bottom-color:transparent}
.wkp .days.moved a:first-child:not(.on) small{color:#777}
.wkp .day{padding:26px 16px 6px;scroll-margin-top:calc(var(--app-header-h,60px) + 70px)}
.wkp .day h2{display:grid;grid-template-columns:auto 1fr;align-items:end;column-gap:12px;margin:0 0 2px;font-weight:800}
.wkp .day h2 .n{font-family:var(--cond);font-size:104px;line-height:.78;color:var(--hot);letter-spacing:-.03em}
.wkp .day h2 .w{font-family:var(--cond);text-transform:uppercase;font-size:44px;line-height:.86;letter-spacing:.01em}
.wkp .day .cnt{margin:6px 0 0;font-size:13px;line-height:1.3;color:var(--dim)}
.wkp .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.wkp .none{color:var(--dim);font-size:15px;line-height:1.5;padding:14px 0 10px;margin:0}
.wkp .none a{color:var(--hot);text-decoration:underline;display:inline-block;min-height:44px;line-height:44px}
.wkp .allnone{margin:30px 16px 10px;padding:20px 0;border-top:3px solid #fff;border-bottom:1px solid var(--line);font-size:15px;line-height:1.5;max-width:none;color:var(--txt)}
.wkp .allnone>span:first-child{color:#ddd;font-size:17px}
.wkp .allnone a{color:var(--hot);text-decoration:underline;display:inline-block;min-height:44px;line-height:44px}
.wkp .ev{display:grid;grid-template-columns:114px 1fr;gap:16px;align-items:center;padding:20px 0;border-bottom:1px dashed var(--line);min-height:44px}
.wkp .ev.flip{grid-template-columns:1fr 114px}
.wkp .ev.flip .pin{order:2}
.wkp .ev:last-of-type{border-bottom:0}
.wkp .time{display:none;font-family:var(--cond);font-weight:800;font-size:40px;line-height:.9;color:var(--hot);letter-spacing:.01em}
.wkp .ev.hasfly:not(.noimg) .time{display:block}
.wkp .ev h3{margin:6px 0 2px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:25px;line-height:.98;letter-spacing:.01em;overflow-wrap:anywhere}
.wkp .venue{margin:0;color:var(--dim);font-size:14px;line-height:1.35}
.wkp .go{display:inline-block;margin-top:8px;font-family:var(--serif);font-style:italic;font-size:15px;color:var(--hot);border-bottom:1px solid rgba(255,165,0,.5)}
.wkp .pin{position:relative;width:114px;transform:rotate(-2.5deg);transition:transform .15s}
.wkp .flip .pin{transform:rotate(2deg)}
.wkp .pin::before{content:"";position:absolute;z-index:2;top:-7px;left:50%;width:46px;height:15px;margin-left:-23px;background:rgba(235,225,200,.42);transform:rotate(-5deg)}
.wkp .ev:active .pin{transform:rotate(0) scale(.97)}
.wkp .tile{position:relative;width:114px;height:142px;overflow:hidden;background:var(--hot);color:#000;display:flex;align-items:center;justify-content:center;font-family:var(--cond);font-weight:800;font-size:44px;letter-spacing:.01em;box-shadow:0 10px 24px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.06)}
.wkp .tile img{position:absolute;inset:0;width:114px;height:142px;object-fit:cover;display:block;background:#121212}
.wkp .faq{margin:28px 16px 0}
.wkp .faq h2,.wkp .more h2{margin:0 0 10px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:30px;line-height:.95}
.wkp .faq h2 em{font-family:var(--serif);font-style:italic;font-weight:400;text-transform:none;color:var(--hot);font-size:.8em}
.wkp .faq details{border-top:1px solid var(--line)}
.wkp .faq details:last-child{border-bottom:1px solid var(--line)}
.wkp .faq summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;min-height:44px;padding:14px 0;font-size:16px;font-weight:600;line-height:1.3}
.wkp .faq summary::-webkit-details-marker{display:none}
.wkp .faq summary::after{content:"+";font-family:var(--cond);font-weight:800;font-size:26px;line-height:1;color:var(--hot)}
.wkp .faq details[open] summary::after{content:"\\2013"}
.wkp .faq p{margin:0 0 16px;color:#ccc;font-size:15px;line-height:1.5;max-width:34em}
.wkp .more{margin:30px 0 0;padding:20px 16px 8px;background:var(--bg2);border-top:1px solid var(--line)}
.wkp .more h2{font-size:14px;letter-spacing:.2em;color:var(--dim);margin-bottom:4px}
.wkp .more a{display:grid;grid-template-columns:1fr auto;align-items:center;min-height:56px;padding:13px 0;border-bottom:1px solid #222;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:30px;line-height:1;letter-spacing:.01em}
.wkp .more a:last-child{border-bottom:0}
.wkp .more a span{color:var(--hot);font-family:var(--body);font-weight:400;font-size:20px}
.wkp footer{padding:18px 16px 24px;background:var(--bg2);color:#777;font-size:12px}
`;
