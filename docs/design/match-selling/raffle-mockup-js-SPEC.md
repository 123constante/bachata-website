# Spec: frozen mockup markup (night-timeline.html)

```js
  $('sheet').scrollTop=top;
}
// Raffle you cannot change: switched off by us, or team member (not owner or manager). Same controls, greyed out.
const rafOff=()=>CASES[c][0]==='rafoff';
const dim=(l,list,on)=>'<div><span class="lab">'+l+'</span><div class="chips">'+list.map(x=>'<button disabled aria-pressed="'+(x===on)+'">'+x+'</button>').join('')+'</div></div>';
function raffleSheet(){
  if(rafOff())return sheet(`Raffle, ${label()}`,'<button class="switch" role="switch" aria-checked="false" disabled>Raffle: Off<i></i></button><p class="why">Switched off by Bachata Calendar. Message us to change this.</p>');
  if(isTeam())return sheet(`Raffle, ${label()}`,'<div class="hero"><b>'+F('Raffle')+'</b>entered</div><div class="steps"><span class="on">Open</span><span class="on">Entries</span><span>Closed</span><span>Winner</span></div>'+dim('Leader or follower can win',['Anyone','Leaders','Followers'],G.role)+dim('First time or everyone',['New people only','Everyone'],G.who)+'<button class="main" disabled style="width:100%">Close the raffle</button><p class="why">View only: ask the owner.</p>');
  sheet(`Raffle, ${label()}`,`<div class="hero"><b>${F('Raffle')}</b>entered</div><div class="steps"><span class="on">Open</span><span class="on">Entries</span><span>Closed</span><span>Winner</span></div><div><span class="lab">Leader or follower can win</span>${chips(['Anyone','Leaders','Followers'],[G.role],'role')}</div><div><span class="lab">First time or everyone${one()?'':' (same every week)'}</span>${chips(['New people only','Everyone'],[G.who],'aud')}</div><div><span class="lab">How many winners</span><div class="step"><button class="ghost" data-win="-1" aria-label="One less" ${G.winners>1?'':'disabled'}>−</button><b>${G.winners}</b><button class="ghost" data-win="1" aria-label="One more" ${G.winners<10?'':'disabled'}>+</button></div></div><button class="main" data-x="shut">Close the raffle</button>`);
}
function form(){
  const top=$('sheet').scrollTop;
```
