
const fs=require('fs'),home=require('os').homedir();
const {chromium}=require(home+'/builders/website/node_modules/playwright-core');
const base=home+'/.cache/ms-playwright/';
const shell=fs.readdirSync(base).filter(d=>d.startsWith('chromium_headless_shell-')).sort((a,b)=>b.split('-')[1]-a.split('-')[1])[0];
const checks=JSON.parse(fs.readFileSync('checks.json','utf8'));
const doc='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>[hidden]{display:none!important}body{margin:0}</style>'+fs.readFileSync('page.html','utf8');
fs.writeFileSync('wrapped.html',doc);
(async()=>{
  const b=await chromium.launch({executablePath:base+shell+'/chrome-headless-shell-linux64/chrome-headless-shell'});
  const results=[];
  for(const [i,c] of checks.entries()){
    const p=await b.newPage({viewport:{width:390,height:844}}),problems=[];
    p.on('pageerror',e=>problems.push('script error: '+e.message));
    await p.goto('file://'+process.cwd()+'/wrapped.html');
    try{for(const t of c.taps||[])await p.click(t,{timeout:3000})}catch(e){problems.push('cannot tap: '+e.message.split('\n')[0])}
    await p.waitForTimeout(300);
    const text=(await p.evaluate(()=>document.body.innerText)).toLowerCase();
    for(const s of c.shows)if(!text.includes(s.toLowerCase()))problems.push('missing: '+s);
    for(const s of c.gone||[])if(text.includes(s.toLowerCase()))problems.push('still there: '+s);
    if(await p.evaluate(()=>document.documentElement.scrollWidth>390))problems.push('page scrolls sideways');
    await p.getByText(c.shows[0]).first().scrollIntoViewIfNeeded({timeout:1000}).catch(()=>{});
    // A pop-up shade is position:fixed, so a full-page shot draws it over the first screenful only and it looks broken (2026-12-23): shoot the phone screen then.
    const popup=await p.evaluate(()=>[[1,1],[1,innerHeight-2]].some(([x,y])=>{for(let e=document.elementFromPoint(x,y);e;e=e.parentElement){const r=e.getBoundingClientRect();if(getComputedStyle(e).position==='fixed'&&r.top<=0&&r.left<=0&&r.right>=innerWidth&&r.bottom>=innerHeight)return true}return false}));
    await p.screenshot({path:(i+1)+'.png',fullPage:!popup});
    results.push({name:c.name,shot:(i+1)+'.png',problems});
    await p.close();
  }
  await b.close();
  fs.writeFileSync('results.json',JSON.stringify(results));
})().catch(e=>{console.error(e.message);process.exit(1)});
