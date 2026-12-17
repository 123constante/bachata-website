# SPEC: Set up my profile (script-extracted from the frozen mockup)

https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc

Build from this file. `{ARROW}` = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`. Phone screen = `.ph` (390 wide). "Sam" is example data.

## CSS (verbatim)
```css
:root{--pg:#d9d4c9;--pf:#151311;--pm:#514b43}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--pg:#1c1a17;--pf:#f2eadb;--pm:#b3a999;color-scheme:dark}}
:root[data-theme="dark"]{--pg:#1c1a17;--pf:#f2eadb;--pm:#b3a999;color-scheme:dark}
body{background:var(--pg);color:var(--pf);font:15px/1.5 'Bricolage Grotesque',system-ui,sans-serif}
.wrap{max-width:1260px;margin:0 auto;padding-block:24px 48px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.wrap>h1{font-size:26px;margin:0 0 4px}.wrap>h2{font-size:19px;margin:40px 0 0}.wrap>p{margin:0;max-width:60ch;color:var(--pm)}
.row{display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start;margin-top:14px}
figure{margin:0;width:390px;max-width:100%}
figcaption{margin-bottom:8px;font-weight:800}figcaption span{display:block;font-weight:500;font-size:13px;color:var(--pm);min-height:20px}

.ph{background:#f2eadb;color:#151311;height:780px;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;padding:12px 20px 20px;box-sizing:border-box;box-shadow:0 0 0 1px #0003}
.ph *{box-sizing:border-box}.ph p,.ph h3{margin:0}
.top{display:flex;align-items:center;justify-content:space-between;height:44px;flex:none}
.back{width:44px;height:44px;margin-left:-10px;font-size:26px;display:flex;align-items:center;justify-content:center}
.n{font-size:13px;color:#6b645b}
.kick{font:800 12px/1.4 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:#e23a24}
h3{font-size:30px;line-height:33px;font-weight:800;margin:8px 0 8px!important;text-wrap:balance}
h3.big{font-size:44px;line-height:42px;letter-spacing:-.035em}
.lead{font-size:16px;color:#6b645b;margin-bottom:18px!important}
.when{font:italic 700 20px/1.3 Fraunces,serif}
.sp{flex:1}
.go{min-height:54px;border:2px solid #151311;border-radius:999px;background:#e23a24;color:#fff;font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center;box-shadow:3px 3px 0 #151311;flex:none;width:100%}
.go.off{background:#d8d0c1;border-color:#b9b0a0;color:#6b645b;box-shadow:none}
.q{min-height:44px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#6b645b;text-decoration:underline;flex:none}
.who{font-size:13px;color:#6b645b;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;flex:none;white-space:nowrap}.who u{color:#151311;font-weight:700}
.bk{display:flex;align-items:center;justify-content:center;gap:6px;border:2px solid #151311;border-radius:999px;background:#fffaf0;box-shadow:3px 3px 0 #151311;font-weight:800;font-size:15px;width:44px;height:44px;flex:none}.bk.pill{width:auto;padding:0 18px 0 14px}.bk svg{width:22px;height:22px}
.two{display:flex;gap:12px;flex:none}.two .bk{width:54px;height:54px}.two .go{flex:1;width:auto}
.why{font-size:13px;line-height:18px;color:#6b645b;text-align:center;margin-top:10px!important}
.err{font-size:14px;line-height:20px;font-weight:600;color:#b3200f;text-align:center;margin-bottom:12px!important}
.f{min-height:56px;border:2px solid #151311;border-radius:14px;background:#fffaf0;box-shadow:3px 3px 0 #151311;display:flex;align-items:center;padding:8px 16px;font-size:17px;font-weight:600;margin-bottom:10px;flex:none}
.f.sel{background:#fde3dd;border-color:#e23a24}.f.ghost{color:#6b645b;font-weight:500}
.face{width:190px;height:190px;border-radius:50%;border:2px dashed #151311;margin:18px auto;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;flex:none}
.ring{width:132px;height:132px;border-radius:50%;border:3px solid #151311;background:#e7dcc7;display:flex;align-items:center;justify-content:center;font-size:56px;font-weight:800;margin:28px 0 24px;flex:none;box-shadow:6px 6px 0 #e23a24;transform:rotate(-4deg)}
.stamp{align-self:flex-start;border:3px solid #e23a24;color:#e23a24;border-radius:10px;padding:4px 12px;font:800 14px 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;transform:rotate(-4deg);margin:28px 0 18px}
.ticket{background:#fffaf0;border:3px solid #151311;box-shadow:6px 6px 0 #151311;border-radius:6px;margin-top:22px;text-align:center;padding:22px 16px 16px;flex:none}
.ticket .ring{margin:0 auto 14px;box-shadow:none}
.ticket b{display:block;font-size:36px;line-height:36px;letter-spacing:-.035em}
.ticket .tear{border-top:3px dashed #151311;margin:16px -16px 12px}
.sk{background:#e2dacb;border-radius:12px;height:56px;margin-bottom:12px}.sk.s{height:30px;width:220px;margin-top:8px}
.card{background:#fffaf0;border:3px solid #151311;box-shadow:5px 5px 0 #151311;padding:16px;margin-top:16px;flex:none}
.card b{display:block;font-size:22px;line-height:26px;margin:4px 0 12px}.card .go{min-height:46px;font-size:15px}
.go.plain{background:#fffaf0;color:#151311}
.line{border-top:3px solid #151311;min-height:56px;display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:16px}
```

## Screens (verbatim markup)

### 1. Welcome back (Says how many questions)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="ring">S</div>
<p class="kick">Welcome back</p>
<h3 class="big">Sam, good to see you</h3>
<p class="lead">Your old details are still here. 2 quick questions.</p>
<div class="sp">
</div>
<div class="go ">Set up my profile</div>
<p class="why">Your profile will show on the site again.</p>
<div class="q">Not now</div>
<div class="q">Account settings</div>
</div>
```

### 2. City (Only if missing)
```html
<div class="ph">
<div class="top">
<span class="bk" aria-label="Back">{ARROW}</span>
<span class="n">1 of 2</span>
</div>
<h3>Where do you dance?</h3>
<p class="lead">Every city is open. Type to search.</p>
<div class="f ghost">Search your city</div>
<div class="f sel">London</div>
<div class="f">Manchester</div>
<div class="f">Birmingham</div>
<div class="sp">
</div>
<p class="why" style="margin:0 0 12px!important">Not listed? Message us and we add your city</p>
<div class="go ">Continue</div>
</div>
```

### 3. Role (Only if missing)
```html
<div class="ph">
<div class="top">
<span class="bk" aria-label="Back">{ARROW}</span>
<span class="n">2 of 2</span>
</div>
<h3>Lead, follow, or both?</h3>
<p class="lead">Helps partners find you.</p>
<div class="f">Leader</div>
<div class="f sel">Follower</div>
<div class="f">Both</div>
<div class="sp">
</div>
<div class="go ">Continue</div>
</div>
```

### 4. You&rsquo;re in (Carry on goes back to where they came from)
```html
<div class="ph">
<div class="top">
</div>
<h3 class="big">You&rsquo;re in! &#127881;</h3>
<p class="when">Welcome to the bachata scene.</p>
<div class="ticket">
<div class="ring">S</div>
<b>Sam</b>
<p class="when">London &middot; Follower</p>
<div class="tear">
</div>
<p class="kick">Your dancer profile</p>
</div>
<div class="sp">
</div>
<div class="go ">Carry on</div>
</div>
```

### Name (Only if missing)
```html
<div class="ph">
<div class="top">
<span class="bk" aria-label="Back">{ARROW}</span>
<span class="n">1 of 4</span>
</div>
<h3>What do we call you?</h3>
<p class="lead">Your first name is enough.</p>
<div class="f ghost">First name</div>
<div class="sp">
</div>
<div class="go off">Continue</div>
<p class="why">Enter your first name to continue.</p>
</div>
```

### Photo (Only if missing)
```html
<div class="ph">
<div class="top">
<span class="bk" aria-label="Back">{ARROW}</span>
<span class="n">4 of 4</span>
</div>
<h3>Add your photo</h3>
<p class="lead">So dancers know it&rsquo;s you.</p>
<div class="face">Tap to add</div>
<div class="sp">
</div>
<div class="go off">Continue</div>
<p class="why">Add a photo to continue.</p>
</div>
```

### Never had a profile (Then all four questions)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="ring">&#128075;</div>
<p class="kick">Welcome</p>
<h3 class="big">Let&rsquo;s get you on the floor</h3>
<p class="lead">4 quick questions: name, city, dance role and a photo.</p>
<div class="sp">
</div>
<div class="go ">Set up my profile</div>
<div class="q">Not now</div>
<div class="q">Account settings</div>
</div>
```

### Sent here by a locked page (No &ldquo;Not now&rdquo;)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="ring">S</div>
<p class="kick">Welcome back</p>
<h3 class="big">Sam, good to see you</h3>
<p class="lead">Set up your profile first, then your organiser page.</p>
<div class="sp">
</div>
<div class="go ">Set up my profile</div>
<p class="why">Your profile will show on the site again.</p>
<div class="q">Back to the calendar</div>
<div class="q">Account settings</div>
</div>
```

### After the tap (One tap only)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="ring">S</div>
<p class="kick">Welcome back</p>
<h3 class="big">Sam, good to see you</h3>
<p class="lead">Your old details are still here. 2 quick questions.</p>
<div class="sp">
</div>
<div class="go off">Setting up&hellip;</div>
<p class="why">Your profile will show on the site again.</p>
<div class="q">Not now</div>
<div class="q">Account settings</div>
</div>
```

### The tap failed (Try again)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="ring">S</div>
<p class="kick">Welcome back</p>
<h3 class="big">Sam, good to see you</h3>
<p class="lead">Your old details are still here. 2 quick questions.</p>
<div class="sp">
</div>
<p class="err">We couldn&rsquo;t set up your profile. Check your connection and try again.</p>
<div class="go ">Set up my profile</div>
<p class="why">Your profile will show on the site again.</p>
<div class="q">Not now</div>
<div class="q">Account settings</div>
</div>
```

### We need to check it with them (Merged, matching live profile, suspended)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="stamp">One quick thing</div>
<h3 class="big">Let&rsquo;s sort this together</h3>
<p class="lead">Message us and we&rsquo;ll set up your profile with you. You can still browse events.</p>
<div class="sp">
</div>
<div class="go ">Message us on WhatsApp</div>
<div class="q">Not now</div>
<div class="q">Account settings</div>
</div>
```

### Account set to be deleted (Their request is not touched)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="stamp">On hold</div>
<h3 class="big">Your account is set to be deleted</h3>
<p class="lead">Want to keep it? Change that in Account settings.</p>
<div class="sp">
</div>
<div class="go ">Open Account settings</div>
<div class="q">Not now</div>
</div>
```

### Checking (While we look)
```html
<div class="ph">
<div class="top">
</div>
<h3>One moment</h3>
<div class="sk s">
</div>
<div class="sk">
</div>
<div class="sk">
</div>
</div>
```

### Check failed (Try again)
```html
<div class="ph">
<div class="top">
</div>
<div class="who">sam@example.com &middot; <u>Not you? Sign out</u>
</div>
<div class="stamp">Hmm</div>
<h3>We couldn&rsquo;t check your profile</h3>
<p class="lead">Check your connection and try again.</p>
<div class="sp">
</div>
<div class="go ">Try again</div>
<div class="q">Not now</div>
<div class="q">Account settings</div>
</div>
```

### App home (Me tab and teacher check use the same card)
```html
<div class="ph">
<div class="top">
</div>
<h3 class="big">Welcome</h3>
<div class="card">
<p class="kick">Your profile</p>
<b>Get your dancer card</b>
<div class="go ">Set up my profile</div>
</div>
<div class="card">
<p class="kick">Already listed?</p>
<b>We may have a page for you</b>
<div class="go plain">Claim your page</div>
</div>
<div class="sp">
</div>
<div class="line">Account settings<span>&rsaquo;</span>
</div>
<div class="line">Sign out<span>&rsaquo;</span>
</div>
</div>
```

### Organiser set-up ()
```html
<div class="ph">
<div class="top">
</div>
<h3>Organiser set-up</h3>
<div class="card">
<p class="kick">First things first</p>
<b>Your dancer profile, then your organiser page</b>
<div class="go ">Set up my profile</div>
</div>
<div class="sp">
</div>
<div class="q">Back to the calendar</div>
</div>
```

### Team invite (They come back to the invite)
```html
<div class="ph">
<div class="top">
</div>
<div class="stamp">Team invite</div>
<h3>You&rsquo;re nearly on the team</h3>
<div class="card">
<p class="kick">One step left</p>
<b>Set up your profile, then join</b>
<div class="go ">Set up my profile</div>
</div>
<div class="sp">
</div>
<div class="q">Back to the calendar</div>
</div>
```
