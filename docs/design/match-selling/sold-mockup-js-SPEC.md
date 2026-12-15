# Spec: frozen mockup markup (night-timeline.html)

```js
const whoSheet=from=>sheet('Who is in','<div class="tiles" style="grid-template-columns:1fr 1fr"><button tabindex="-1"><b>9</b>In</button><button tabindex="-1"><b>3</b>Still to arrive</button></div>'+['Elena','Sam','Nina','Leo','Aisha','Tom','Priya','James','Maria'].map(n=>'<div style="display:flex;justify-content:space-between;align-items:center;min-height:48px;border-bottom:1px solid var(--line);font-weight:600"><span>'+n+'</span><span style="color:var(--mute);font-weight:400">Standard</span></div>').join('')+'<button class="main" data-x="'+(from==='sales'?'whoscan':'hscan')+'" style="width:100%;margin-top:12px">Open door scanner</button>',from,from==='sales'?'Back':'Close');
const saleRow=(name,n)=>`<button data-sale="${name}" style="display:flex;justify-content:space-between;width:100%;min-height:52px;align-items:center;border-bottom:1px solid var(--line);font-weight:600"><span>${name}</span><span style="color:var(--mute)">${n} ${n>1?'tickets':'ticket'} &rsaquo;</span></button>`;
function buyerSheet(who){
  if(who!==RF.who)RF={who,part:false,amt:'',done:''};
  const n=BUYERS.find(x=>x[0]===who)[1];
  let h='<p class="why">'+n+' Standard, &pound;'+n*10+'</p>';
  if(RF.done)h+='<div class="note" style="margin:0;text-align:center">'+RF.done+'</div>';
  if(rfLeft()>0){
    if(RF.part)h+='<label for="rfamt" style="display:block;font-weight:700;margin:10px 0 6px">Amount to refund (&pound;)</label><input id="rfamt" data-rfamt="1" inputmode="decimal" autocomplete="off" placeholder="0.00" value="'+RF.amt.replace(/[&<>"]/g,'')+'" style="width:100%;min-height:52px;border:2px solid var(--line);border-radius:14px;padding:0 14px;font:700 22px inherit"><p class="why">Up to '+rfPounds(rfLeft())+' left to refund</p><p class="why" id="rferr" role="alert" style="color:var(--red)">'+rfErr()+'</p>';
    h+='<p class="why" id="rfbody">'+rfBody()+'</p><button class="main" id="rfgo" data-rf="send" '+(rfOff()?'disabled':'')+' style="width:100%;text-align:center;background:var(--red);opacity:'+(rfOff()?'.45':'1')+'">'+rfLabel()+'</button>';
    h+='<button class="ghost" data-rf="'+(RF.part?'all':'part')+'">'+(RF.part?'Refund all of it instead':'Refund part of it')+'</button>';
  }
  sheet(who,h,'sales','Back');
}
const teamSold=()=>`<div class="tiles" style="grid-template-columns:1fr"><button tabindex="-1"><b>12</b>Sold</button></div><button class="main" data-sale="door" style="width:100%;text-align:center">Scan tickets at the door</button>${remindBox()}${[['3F2A9C1E',1],['8B41D07A',2],['C95E2F63',1]].map(([o,n])=>`<div style="display:flex;justify-content:space-between;min-height:52px;align-items:center;border-bottom:1px solid var(--line);font-weight:600"><span>Order ${o}</span><span style="color:var(--mute)">${n} ${n>1?'tickets':'ticket'}</span></div>`).join('')}<p class="why">Ticket counts only. The owner sees sales and refunds.</p>`;
// Sales report: one page behind one button on Sold (owner only). Download saves the guest list file.
function reportSheet(){
  const back=Object.values(GIVEN).reduce((a,v)=>a+v,0);
  sheet('Sales report','<div style="border-block:1px solid var(--line);padding:12px 0;margin:12px 0"><b style="display:block">Standard</b><span style="display:block;color:var(--mute)">12 sold &middot; 0 refunded &middot; 88 left of 100</span><span style="display:block;color:var(--mute)">Taken &pound;120 &middot; Refunded '+rfPounds(back)+' &middot; Net '+rfPounds(120-back)+'</span><span style="display:block;color:var(--mute);margin-top:8px">0 of 12 checked in</span></div><button class="ghost" data-sale="gfile" style="width:100%">Download guest list</button>','sales','Back');
}
// Buyers on Sold: find by name, 50 at a time. What was typed stays until the Sold square is opened again.
let FIND='',SHOWN=50;
function buyerList(){
  const f=BUYERS.filter(b=>b[0].toLowerCase().includes(FIND.trim().toLowerCase())),left=f.length-SHOWN;
  if(!f.length)return '<p class="why">No buyer with that name.</p>';
  const more=left>0?'<button class="ghost" data-x="morebuyers" style="width:100%;margin-top:10px">Show '+Math.min(50,left)+' more buyers</button>':'';
  return f.slice(0,SHOWN).map(b=>saleRow(...b)).join('')+more+(FIND.trim()?'':'<p class="why">All 12 buyers show here.</p>');
}
function saleSheet(what){
  if(what==='sold'){FIND='';SHOWN=50}
  if(what==='report')return reportSheet();
  if(what==='gfile')return sheet('Guest list file','<p class="why">Your phone saves a file you can open as a spreadsheet. One line for each order: order number, buyer name, ticket, how many, status, when paid, refunded.</p><p class="why">No emails are in it.</p>','report','Back');
  const who=BUYERS.find(b=>b[0]===what);
  if(who)return buyerSheet(who[0]);
  RF.who='';
  if(what==='door')return sheet('Door','<div class="preview" style="width:100%;height:260px;background:#14161c"></div><p class="why" style="text-align:center">Point at the dancer&rsquo;s ticket. '+(CASES[c][0]==='tonight'?9:0)+' of 12 in.</p>','sales','Back');
  if(CASES[c][0]==='teamoff')return sheet('Sold','<div class="tiles" style="grid-template-columns:1fr"><button tabindex="-1"><b>0</b>Sold</button></div>');
  if(CASES[c][0]==='team')return sheet('Sold',teamSold());
  sheet('Sold',`<div class="tiles"><button tabindex="-1"><b>12</b>Sold</button><button tabindex="-1"><b>&pound;120</b>Money</button></div>${remindBox()}<button class="main" data-sale="door">Scan tickets at the door</button>${CASES[c][0]==='tonight'?'<button class="ghost" data-x="soldwho" style="width:100%;margin-top:10px;border:2px solid var(--pri);color:var(--pri)">See who is in</button>':''}<button class="ghost" data-sale="report" style="width:100%;margin-top:10px">Sales report and guest list</button><input type="search" data-find="1" value="${FIND.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" placeholder="Find a buyer by name" aria-label="Find a buyer by name" autocomplete="off" style="width:100%;min-height:48px;margin-top:12px;border:1px solid var(--line);border-radius:12px;padding:0 12px;font:inherit"><div id="buyers">${buyerList()}</div>`);
}
```
