# Spec: frozen mockup markup (night-timeline.html)

```js
  const s=draft.s;
  s.people=[...s.people,name];
  if(invited)s.invited=[...(s.invited||[]),name];
  if(draft.direct){const k=draft.k,x=copy(s);write(n=>{n.s[k]=x})}
  else{draft.picking=false;form()}
}
const G={names:['Example Dancer','Sample Guest','Test Name','Demo Person'].map(name=>({name})),v:{party:'',partyg:'',both:'',bothg:'',note:'',max:'',shut:''},name:'',weekly:false,on:true,gp:'',role:'Anyone',who:'New people only',winners:1};
function guestSheet(){
  const top=$('sheet').scrollTop;
  const box=(k,l,more='inputmode="decimal"')=>`<label>${l}<input data-g="${k}" ${more} value="${esc(G.v[k])}"></label>`;
  const same=one()?'':'<p class="why">Same every week.</p>';
  const sub=(title,body)=>sheet(title,body+'<button class="main" data-x="gback">Done</button>','gback','Back');
  if(G.gp==='names')sub(`Names, ${label()}`,`<div class="two"><input data-gname="1" placeholder="Add a name" aria-label="Add a name" maxlength="80" value="${esc(G.name)}"><button class="ghost" data-x="gadd">Add</button></div>${one()?'':`<label class="check"><input type="checkbox" data-weekly="1" ${G.weekly?'checked':''}>Every week</label>`}<div>${G.names.map((x,k)=>`<div class="row"><span><b>${esc(x.name)}</b>${x.weekly?'<small>Every week</small>':''}</span><button class="link" data-gone="${k}">Remove</button></div>`).join('')||'<p class="why">No names yet.</p>'}</div>`);
  else if(G.gp==='places')sub('Places',`${box('max','Max places','inputmode="numeric" placeholder="No limit"')}${box('shut','List closes at','type="time"')}`);
  else if(G.gp==='prices')sub('Prices',`${same}<div class="two">${box('party','Party, usual (£)')}${box('partyg','Party, guest list (£)')}${box('both','Class + party, usual (£)')}${box('bothg','Class + party, guest list (£)')}</div><label>Notes for guests<textarea data-g="note" placeholder="Say my name at the door">${esc(G.v.note)}</textarea></label>`);
  else sheet('Guest list',`<button class="switch" role="switch" aria-checked="${G.on}" data-x="gon">Guest list: ${G.on?'On':'Off'}<i></i></button>${G.on?`<div class="tiles three">${[['names',G.names.length,'Names'],['places',esc(G.v.max||'Any'),'Places'],['prices','£','Prices']].map(([k,v,l])=>`<button data-gp="${k}"><b>${v}</b>${l}</button>`).join('')}</div>`:''}<button class="main" data-x="close">Done</button>`);
```
