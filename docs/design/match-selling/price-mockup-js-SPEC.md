# Spec: frozen mockup markup (night-timeline.html)

```js
  else if(f==='price')sheet('Tickets',asks()?`<b>${label()}</b><p class="why">This changes the price for this event only. Other events keep the usual price.</p>${draft.value.map(([n,v],k)=>`<label>${n} (£)<input data-price="${k}" inputmode="decimal" value="${esc(v)}"></label>`).join('')}<button class="main" data-x="save">Publish change</button><button class="link" data-open="every">Change the usual price</button>`:`<b>${every?'Every '+FS.day:label()}</b>${ticketBody(T,draft.view,false,'save',draft.err,true)}`);
```
