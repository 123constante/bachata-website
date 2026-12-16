<title>New dancer sign-up</title>
<meta name="description" content="The whole dancer sign-up in one look, tappable on a phone">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&display=swap">
<style>
/* one phone-sized column = the real screen; step jumper above it */
:root{--bg:#f2eadb;--ink:#151311;--mute:#6b645b;--card:#fffaf0;--red:#e23a24;--sel:#fde3dd;color-scheme:light}
body{background:#e7e3dc;color:var(--ink);font-family:"Bricolage Grotesque",system-ui,sans-serif}
.wrap{max-width:420px;margin:0 auto;padding-block:8px;padding-left:16px;padding-right:16px}
#jump{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:6px}#jump button{font-family:inherit;flex:none;min-width:36px;min-height:36px;border:1.5px solid var(--ink);border-radius:9px;background:#fff;color:var(--ink);font:600 13px inherit}#xs{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:6px}#xs button{flex:none;min-height:34px;border:1.5px solid var(--ink);border-radius:9px;background:#fff;color:var(--ink);font:600 12px inherit;padding:0 10px}#xs button[aria-pressed=true]{background:var(--ink)!important;color:#fff}.err{color:#b3200f;font-weight:600;font-size:14px;margin:6px 0 12px}.tc{font-size:13px;margin:6px 0}.sk{height:56px;border-radius:14px;background:#e2dacb;margin-bottom:10px}
#jump button[aria-pressed=true]{background:var(--ink)!important;border-color:var(--ink)!important;color:#fff}
.ph{height:760px;border-radius:26px;overflow:hidden;border:6px solid #000;display:flex;flex-direction:column;box-sizing:border-box;padding:14px 18px 10px;background:var(--bg);position:relative}
.top{display:flex;align-items:center;gap:10px;min-height:44px}
.back{font:600 26px inherit;background:none;border:0;color:var(--ink);width:44px;height:44px;margin-left:-10px;padding:0}
.bar{flex:1;height:6px;border-radius:9px;background:#d8d0c1}.bar i{display:block;height:6px;border-radius:9px;background:var(--red)}
.n{font-size:13px;color:var(--mute);white-space:nowrap}
.mid{flex:1;min-height:0;overflow-y:auto;padding:0 4px 4px 0}
h1{font-size:30px;font-weight:800;line-height:1.1;margin:18px 0 8px;text-wrap:balance}
p{margin:0 0 18px;color:var(--mute);font-size:16px}
.f,.o{display:block;box-sizing:border-box;width:100%;min-height:56px;background:var(--card);border:2px solid var(--ink);border-radius:14px;box-shadow:3px 3px 0 var(--ink);color:var(--ink);font:600 17px "Bricolage Grotesque",system-ui,sans-serif;padding:8px 16px;margin-bottom:10px;text-align:left}
.o small{display:block;font-weight:400;font-size:13px;color:var(--mute)}
[aria-pressed=true]{background:var(--sel)!important;border-color:var(--red)!important}
.chips{display:flex;flex-wrap:wrap;gap:10px}.chips .o{width:auto;min-height:46px;border-radius:999px;margin:0}
textarea.f{height:120px}
.code{letter-spacing:.5em;text-align:center;font-size:24px}.code::placeholder{letter-spacing:normal;font-size:18px}input[type=range]{accent-color:var(--red)}
.go{display:block;width:100%;min-height:54px;border-radius:999px;border:2px solid var(--ink);background:var(--red);color:#fff;font:800 17px "Bricolage Grotesque",system-ui,sans-serif;box-shadow:3px 3px 0 var(--ink);margin-top:8px}
.go:disabled{background:#d8d0c1;color:#6b645b;box-shadow:none;border-color:#b9b0a0}
.why{font-size:13px;color:var(--mute);text-align:center;margin:6px 0 0;min-height:18px}
.q{display:block;margin:0 auto;background:none;border:0;color:var(--mute);font:400 14px "Bricolage Grotesque",system-ui,sans-serif;min-height:38px}
.face{width:190px;height:190px;border-radius:50%;border:2px dashed var(--ink);background:var(--card);margin:6px auto 16px;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:600}
.face.on{border-style:solid;border-color:var(--red);background:var(--sel)}
.sheet{position:absolute;left:0;right:0;bottom:0;top:60px;background:var(--card);border-top:2px solid var(--ink);border-radius:22px 22px 0 0;display:flex;flex-direction:column;padding:10px 18px}
.sheet h2{margin:4px 0;font-size:22px}.sheet h3{font-size:14px;margin:12px 0 8px}
.bk{background:var(--ink);color:#fff;border-radius:12px;padding:10px 14px;font-weight:600;font-size:14px;margin-bottom:8px}
.tk{background:var(--card);border:2px solid var(--ink);border-radius:18px;box-shadow:3px 3px 0 var(--ink);padding:14px;text-align:center;margin-bottom:12px}.tk b{display:block;font-size:20px}.tk small{display:block;color:var(--mute);font-size:13px}
.qr{width:210px;height:210px;margin:10px auto;border:2px solid var(--ink);border-radius:12px;background:repeating-conic-gradient(var(--ink) 0 25%,#fff 0 50%) 0 0/28px 28px;display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--red);text-shadow:0 0 6px #fff,0 0 6px #fff,0 0 6px #fff}
.fin{display:flex;align-items:center;gap:10px;background:var(--sel);border:2px solid var(--red);border-radius:14px;padding:8px 12px;font-weight:600;font-size:14px;margin-bottom:10px}.fin span{flex:1}.fin button{font:800 14px "Bricolage Grotesque",system-ui,sans-serif;min-height:40px;border-radius:999px;border:2px solid var(--ink);background:var(--red);color:#fff;padding:0 16px}
.peek{display:block;width:100%;height:110px;border:2px dashed #b9b0a0;border-radius:14px;background:#e2dacb;font:600 15px "Bricolage Grotesque",system-ui,sans-serif;color:var(--mute)}
.mini{display:flex;align-items:center;gap:14px;width:100%;text-align:left;background:var(--card);border:2px solid var(--ink);border-radius:16px;box-shadow:3px 3px 0 var(--ink);padding:12px;margin-bottom:14px;color:var(--ink);font:400 13px "Bricolage Grotesque",system-ui,sans-serif}.mini .qr{width:76px;height:76px;margin:0;flex:none;background-size:12px 12px}.mini b{display:block;font-size:18px}.mini u{display:block;font-weight:600;margin-top:4px}
.join{background:var(--sel);border:2px solid var(--red);border-radius:20px;padding:18px 16px 14px;margin-bottom:12px}.join h1{margin:0 0 8px}.join p{color:var(--ink)}
.tabs{display:flex;justify-content:space-around;border-top:2px solid var(--ink);padding-top:10px;font-size:13px;color:var(--mute)}.tabs b{color:var(--red)}
</style>
<div class="wrap"><div id="jump"></div><div id="xs"></div><div class="ph" id="ph"></div></div>
<script>
var S=['Email','Code','Who are you','Name','City','Lead or follow','Styles','Years','Partner','Photo','Bio','You’re in'];
var i=0,v={},sheet=false,ph=document.getElementById('ph'),j=document.getElementById('jump');
j.innerHTML=S.map(function(s,k){return '<button data-j="'+k+'" aria-label="'+s+'">'+(k+1)+'</button>'}).join('');
function has(k,x){return (v[k]||[]).indexOf(x)>-1}
function opts(k,list,chip){return (chip?'<div class="chips">':'')+list.map(function(o){o=[].concat(o);return '<button class="o" data-k="'+k+'" data-v="'+o[0]+'" aria-pressed="'+has(k,o[0])+'">'+o[0]+(o[1]?'<small>'+o[1]+'</small>':'')+'</button>'}).join('')+(chip?'</div>':'')}
function field(k,ph_,cls){return '<input class="f '+(cls||'')+'" data-t="'+k+'" aria-label="'+ph_+'" placeholder="'+ph_+'" value="'+(v[k]||'')+'">'}
function screen(){
 var one=function(k){return (v[k]||[]).length>0};
 switch(i){
 case 0:return ['Enter your email','No password. We email you an 8-digit code and a sign-in link.',field('email','you@email.com')+'<p style="font-size:13px;margin-top:6px">By continuing you accept our Terms and Privacy.</p>','Send my code',!!v.email,'Enter your email to continue.'];
 case 1:return ['Check your email','Click the link in the email, or enter the 8-digit code from it.',field('code','8-digit code','code')+'<p class="tc">Entering the code confirms you agree to our Terms and Privacy.</p><p class="tc">Already have an account? Use the email you signed up with.</p>'+'<button class="q">Resend code</button><button class="q" data-to="0">Use a different email</button>','Sign me in',!!v.code,'Enter the code to continue.'];
 case 2:if(!v.roles)v.roles=['Dancer'];return ['Who’s hitting the floor?','Pick all that fit. Change anytime.',opts('roles',[['Dancer','Find nights and partners'],['Organiser','Run events and classes'],['Teacher','Share your classes'],['DJ','Play at nights']]),'Continue',one('roles'),'Pick at least one to continue.'];
 case 3:return ['What do we call you?','Your first name is enough.',field('name','First name'),'Continue',!!v.name,'Enter your first name to continue.'];
 case 4:return ['Where do you dance?','Every city is open. Type to search.',field('q','Search your city')+opts('city',['London','Birmingham','Leeds','Sheffield','Manchester'])+'<button class="q">Not listed? Message us and we add your city</button>','Continue',one('city'),'Pick your city from the list to continue.'];
 case 5:return ['Lead, follow, or both?','Helps partners find you.',opts('lead',['Leader','Follower','Both']),'Continue',one('lead'),'Pick Leader, Follower or Both to continue.'];
 case 6:return ['Which styles do you dance?','Pick at least one.',opts('styles',['Bachata Sensual','Bachata Moderna','Bachata Tradicional','Salsa On1','Salsa On2','Kizomba','Zouk'],1),'Continue',one('styles'),'Pick at least one style to continue.'];
 case 7:var y=['Less than a year','1 year ago'];for(var n=2;n<=76;n++)y.push(n+' years ago');return ['How long have you danced?','Required. We store the year you started.',opts('years',y),'Continue',one('years'),'Pick one to continue.'];
 case 8:return ['Looking for a dance partner?','Say yes and we show you to dancers who want a partner.',opts('partner',['Yes, I am','No, just social dancing']),'Continue',one('partner'),'Pick one to continue.'];
 case 9:var on=!!v.photo;return ['Show us your face','A photo is required. Partners and organisers need to know who you are.','<div class="face'+(on?' on':'')+'">'+(on?'Your photo<br>looks here':'Your face,<br>looking at the camera')+'</div>'+(on?'<button class="o" data-ph="0">Take another</button>':'<button class="o" data-ph="1">Take photo</button><button class="o" data-ph="1">Choose from my photos</button>'),'Use this photo',on,'Add a photo to continue.'];
 case 10:return ['Tell us about you','Optional. Skip any time.','<textarea class="f" data-t="bio" aria-label="A short bio" placeholder="A short bio (optional)">'+(v.bio||'')+'</textarea>'+field('link','Instagram or other link (optional)'),'Finish',true,''];
 default:return ['You’re in'+(v.name?', '+v.name:'')+'! 🎉','Welcome to the '+((v.city||[])[0]||'London')+' bachata scene.','<p>Next: make your profile shine.</p>','Go to my Home',true,''];
 }
}
var X=['Ticket option 1','Ticket option 2','Ticket option 3','Back again','Sending','Too many sends','Invite only','Wrong code','Code expired','Locked','Crop photo','Photo refused','Photo not saved','Offline','Loading','Save failed','No city match','Signed out','Bad link','Camera off','No tickets','Several tickets','Night over','Refunded','Ticket loading','Ticket slow','Ticket offline','Ticket signed out','Home error'],x=null;
function state(n){
 if(n==='Ticket option 1')return '<div class="bk" role="status">You’re booked — Example night</div><div class="mid"><div class="tk"><b>Example night</b><small>Sat 19 Dec</small><div class="qr" role="img" aria-label="Your door QR code">Your QR code</div><small>Show this at the door</small></div><div class="fin"><span>Finish your profile to unlock the rest</span><button data-to="2">Start</button></div><button class="peek" data-to="2" aria-label="Home preview, locked">🔒 Home</button></div><div class="tabs"><b>Tickets</b><span>Home 🔒</span><span>Nights 🔒</span><span>Me 🔒</span></div>';
 if(n==='Ticket option 2'){if(!v.roles)v.roles=['Dancer'];return '<div class="bk" role="status">You’re booked. Your ticket is saved.</div><div class="top"><div class="bar"><i style="width:11.1%"></i></div><span class="n">1 of 9</span></div><div class="mid"><h1>Who’s hitting the floor?</h1><p>Pick all that fit. Change anytime.</p>'+opts('roles',[['Dancer','Find nights and partners'],['Organiser','Run events and classes'],['Teacher','Share your classes'],['DJ','Play at nights']])+'</div><button class="go" data-to="3" '+((v.roles||[]).length?'':'disabled')+'>Continue</button><button class="q" data-later>Later: show my ticket</button>'}
 if(n==='Ticket option 3')return '<div class="bk" role="status">You’re booked — Example night</div><div class="mid"><button class="mini" data-big><span class="qr" aria-hidden="true"></span><span><b>Example night</b>Sat 19 Dec<u>Tap to show at the door</u></span></button><div class="join"><h1>Now make your dancer profile</h1><p>Add your photo and styles so dancers and organisers know who you are. 9 quick questions.</p><button class="go" data-to="2">Start</button></div><button class="peek" data-to="2" aria-label="Home preview, locked">🔒 Home</button></div><div class="tabs"><b>Tickets</b><span>Home 🔒</span><span>Nights 🔒</span><span>Me 🔒</span></div>';
 if(n==='Ticket big')return '<div class="mid"><div class="tk" style="margin-top:70px"><b>Example night</b><small>Sat 19 Dec</small><div class="qr" role="img" aria-label="Your door QR code" style="width:100%;height:auto;aspect-ratio:1">Your QR code</div><small>Show this at the door</small></div></div><button class="go" data-small>Close</button>';
 var TK={'No tickets':['','<div class="tk"><b>No upcoming tickets</b><small>Nights you book show here</small></div>'],
 'Several tickets':['','<button class="mini" data-big><span class="qr" aria-hidden="true"></span><span><b>Example night</b>Sat 19 Dec<u>Tap to show at the door</u></span></button><button class="q">+2 more tickets</button>'],
 'Night over':['','<div class="tk"><b>Example night has passed</b><small>Hope you had a good one</small></div>'],
 'Refunded':['','<div class="tk"><b>Example night</b><small>This ticket was refunded. It will not get you in.</small></div>'],
 'Ticket loading':['','<div class="sk"></div><p>Loading your ticket…</p>'],
 'Ticket slow':['','<div class="sk"></div><p>Still loading. Your ticket email has the code too.</p>'],
 'Ticket offline':['','<div class="tk"><b>You are offline</b><small>Show the code in your ticket email, or try again.</small></div><button class="q">Try again</button>']};
 if(TK[n])return '<div class="mid">'+TK[n][1]+'<div class="join"><h1>Now make your dancer profile</h1><p>Add your photo and styles so dancers and organisers know who you are. 9 quick questions.</p><button class="go" data-to="2">Start</button></div></div><div class="tabs"><b>Tickets</b><span>Home 🔒</span><span>Nights 🔒</span><span>Me 🔒</span></div>';
 var e=function(t){return '<p class="err" role="alert">'+t+'</p>'},em=field('email','you@email.com')+'<p style="font-size:13px;margin-top:6px">By continuing you accept our Terms and Privacy.</p>',cd=field('code','8-digit code','code');
 var m={'Back again':['Welcome back','Your answers are saved. You were on question 4 of 9.','','Carry on where I was'],
 'Sending':['Enter your email','No password. We email you an 8-digit code and a sign-in link.',em,'Still sending…'],
 'Too many sends':['Enter your email','No password. We email you an 8-digit code and a sign-in link.',em+e('Too many emails just now. Wait a few minutes, then try again.'),'Send my code'],
 'Invite only':['Enter your email','No password. We email you an 8-digit code and a sign-in link.',em+e('Sign-up is by invite for this email.')+'<button class="o">Message us on WhatsApp</button><button class="o">Request access</button>','Send my code'],
 'Wrong code':['Check your email','Type the 8-digit code we sent.',cd+e('That code is not right. 4 tries left.')+'<p class="tc">Entering the code confirms you agree to our Terms and Privacy.</p><p class="tc">Already have an account? Use the email you signed up with.</p>'+'<button class="q">Resend code (30s)</button><button class="q">Use a different email</button>','Sign me in'],
 'Code expired':['Check your email','Type the 8-digit code we sent.',cd+e('This code has run out. Codes last a few minutes.')+'<button class="q">Use a different email</button>','Send a new code'],
 'Locked':['Check your email','Type the 8-digit code we sent.',cd+e('Too many tries. Send a new code to carry on.')+'<button class="q">Use a different email</button>','Send a new code'],
 'Crop photo':['Your photo','Drag to position, pinch or use the slider to zoom. Keep your head and shoulders inside the outline.','<div class="face on">Your photo</div><input type="range" aria-label="Zoom" style="width:100%"><button class="o">Choose a different photo</button>','Next'],
 'Photo refused':['Show us your face','Head and shoulders, facing the camera. This is how people find you.',e('We could not open that photo. Choose a JPG, PNG or WebP photo instead.')+'<button class="o">Take photo</button><button class="o">Choose from my photos</button><p class="tc">If your camera does not open, allow camera access for this site in your browser settings, or choose from your photos instead.</p>','Use this photo'],
 'Photo not saved':['Your photo','This is how people will see you.','<div class="face on">Your photo</div>'+e('Your photo uploaded but we could not save it to your profile. Check your connection and try again.')+'<button class="o">Take another</button>','Try again'],
 'Offline':['Your photo','You are offline. You can still pick and crop a photo; saving needs a connection.','<div class="face on">Your photo</div>','Use this photo'],
 'Loading':['One moment','Loading…','<div class="sk"></div><div class="sk"></div><div class="sk"></div>','Continue'],
 'Save failed':['What do we call you?','Your first name is enough.','<input class="f" value="Amara" aria-label="First name">'+e('That was a lot of saves in a short time. Wait a few minutes, then try again.')+'<button class="q">Message us on WhatsApp</button>','Try again'],
 'Signed out':['Sign in again','Your saved answers are safe.',em,'Send my code'],
 'Bad link':['Tell us about you','Optional. Skip any time.','<textarea class="f" aria-label="A short bio">I love social dancing</textarea><input class="f" value="insta amara" aria-label="Instagram or other link">'+e('That link does not look right. Paste the full address, starting with https://'),'Finish'],
 'Camera off':['Show us your face','A photo is required. Partners and organisers need to know who you are.',e('Your camera is blocked. Choose a photo from your phone instead.')+'<button class="o">Choose from my photos</button>','Use this photo'],
 'Ticket signed out':['Your tickets','Sign in with the email you bought with.',em,'Send my code'],
 'Home error':['Home','We could not load your Home.',e('Check your connection and try again.'),'Try again'],
 'No city match':['Where do you dance?','Every city is open. Type to search.','<input class="f" value="Zzz" aria-label="Search your city"><button class="o">No match. Message us and we add your city</button>','Continue']}[n];
 var off=['Sending','Offline','Loading','No city match','Photo refused','Camera off'].indexOf(n)>-1;
 return '<div class="top"></div><div class="mid"><h1>'+m[0]+'</h1><p>'+m[1]+'</p>'+m[2]+'</div><button class="go" '+(off?'disabled':'')+'>'+m[3]+'</button><div class="why"></div>';
}
function draw(){
 var s=screen(),step=i-1,bar=i>=2&&i<=10;
 var top=i===0||i===11?'<div class="top"></div>':'<div class="top">'+(i>2?'<button class="back" data-to="'+(i-1)+'" aria-label="Back">‹</button>':'')+(bar?'<div class="bar"><i style="width:'+(step/9*100)+'%"></i></div><span class="n">'+step+' of 9</span>':'')+'</div>';
 var h=top+'<div class="mid"><h1>'+s[0]+'</h1><p>'+s[1]+'</p>'+s[2]+'</div><button class="go" data-go '+(s[4]?'':'disabled')+'>'+s[3]+'</button><div class="why">'+(s[4]?'':s[5])+'</div>'+(i===10?'<button class="q">Skip for now</button>':'');
 if(sheet){var ok=(v.kind||[]).length&&(v.their||[]).length&&(v.yrs||[]).length;h+='<div class="sheet"><button class="q" data-close style="align-self:flex-end;margin:0">Close ✕</button><div class="mid"><h2>Your ideal partner</h2><h3>What kind</h3>'+opts('kind',['Social dancing','Classes','Performance','Competition'],1)+'<h3>Their role</h3>'+opts('their',['Leader','Follower','Either'],1)+'<h3>Years dancing</h3>'+opts('yrs',['0-2','2-5','5+','Any'],1)+'<h3>Message</h3>'+field('line','A line to potential partners')+'</div><button class="go" data-save '+(ok?'':'disabled')+'>Save</button><div class="why">'+(ok?'':'Pick a kind, their role and years dancing to save.')+'</div></div>'}
 if(x){h=state(x)}
 var m=ph.querySelector('.mid'),t=m?m.scrollTop:0;var sm=ph.querySelector('.sheet .mid'),st=sm?sm.scrollTop:0;
 ph.innerHTML=h;ph.querySelector('.mid').scrollTop=ph.dataset.at==i?t:0;ph.dataset.at=i;if(sheet&&!x)ph.querySelector('.sheet .mid').scrollTop=st;[].forEach.call(xs.children,function(b){b.setAttribute('aria-pressed',b.textContent===x)});[].forEach.call(j.children,function(b,k){b.setAttribute('aria-pressed',!x&&k===i)});
}
var xs=document.getElementById('xs');xs.innerHTML=X.map(function(n){return '<button data-x>'+n+'</button>'}).join('');
function to(k){i=k;x=null;sheet=false;draw()}
xs.addEventListener('click',function(e){var b=e.target.closest('button');if(b){x=b.textContent;draw()}});
j.addEventListener('click',function(e){var b=e.target.closest('button');if(b)to(+b.dataset.j)});
ph.addEventListener('input',function(e){var k=e.target.dataset.t;if(!k)return;v[k]=e.target.value;var b=ph.querySelector('[data-go]'),ok=screen()[4];b.disabled=!ok;b.nextSibling.textContent=ok?'':screen()[5]});
ph.addEventListener('click',function(e){
 var t=e.target.closest('button');if(!t)return;var d=t.dataset;
 if(d.k){var multi=['roles','styles','kind'].indexOf(d.k)>-1,a=v[d.k]||[];v[d.k]=multi?(a.indexOf(d.v)>-1?a.filter(function(x){return x!==d.v}):a.concat(d.v)):[d.v];draw()}
 else if(d.to!==undefined)to(+d.to);
 else if(d.ph!==undefined){v.photo=+d.ph;draw()}
 else if(t.hasAttribute('data-big')){x='Ticket big';draw()}
 else if(t.hasAttribute('data-small')){x='Ticket option 3';draw()}
 else if(t.hasAttribute('data-later')){x='Ticket option 1';draw()}
 else if(t.hasAttribute('data-close')){sheet=false;draw()}
 else if(t.hasAttribute('data-save')){to(9)}
 else if(t.hasAttribute('data-go')){if(i===8&&(v.partner||[])[0]==='Yes, I am'){sheet=true;draw()}else if(i<11)to(i+1)}
});
draw();
</script>
