# Raffle job 3: festival box, owner picked option B (click 2026-12-24)

Only option B in the file below is approved. A and C are not.

````html
<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Festival raffle box: three ways it could work</title>
<meta name="claude:search" content="Three phone mockups, A, B and C, of the free raffle box on a festival page, all in the dark Lucky Reels look the festival page already has. Each one shows open to enter, you are in and winner picked, with made-up data and a line saying what real data it needs.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&display=swap">
<style>
/* ---- page shell (mockup only) ---- */
html,body{margin:0;padding:0}
body{background:#d9d0bf;-webkit-text-size-adjust:100%}
.page{max-width:390px;margin:0 auto;overflow-x:hidden}

/* ---- copied from src/components/raffles/raffleTimeline.css (origin/draw/raffle-job3-timeline) ---- */
.rtl-d,.rtl-d *{box-sizing:border-box}
.rtl-d button,.rtl-d a{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;text-decoration:none}
.rtl-d h1,.rtl-d h2,.rtl-d h3,.rtl-d p,.rtl-d ul,.rtl-d ol{margin:0;padding:0}
.rtl-d ul,.rtl-d ol{list-style:none}
.rtl-d{background-color:#f2eadb;background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1.2px);background-size:5px 5px;color:#151311;font-size:16px;line-height:1.4;font-family:"Bricolage Grotesque","Inter Tight",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.rtl-d .in{padding:16px}
.rtl-d .ph{border:2px dashed #a79e90;border-radius:4px;color:#6b6257;font-size:14px;padding:14px;text-align:center;margin:12px 0}
.rtl-d .evt{font-size:13px;font-weight:700;color:#6b6257;letter-spacing:.06em;text-transform:uppercase}
.rtl-d .evn{font-size:26px;font-weight:800;letter-spacing:-.02em;line-height:1.1;margin:2px 0}
.rtl-d .blk{background:#151311;color:#fffaf0;padding:22px 16px 20px}
.rtl-d .ey{font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#e23a24}
.rtl-d .blk .ey{color:#fffaf0;opacity:.8}
.rtl-d .go{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:64px;background:#e23a24;color:#fff;border:2px solid #151311;border-radius:0;font-size:20px;font-weight:800;padding:0 16px;text-transform:uppercase;letter-spacing:-.01em;text-align:left}
.rtl-d .blk .go{border-color:#fffaf0}
.rtl-d .sub{font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin:18px 0 8px;opacity:.8}
.rtl-d .cnt{display:flex;border-top:3px solid #151311;border-bottom:3px solid #151311}
.rtl-d .cnt div{flex:1;padding:10px 8px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;border-left:2px solid #151311;min-width:0}
.rtl-d .cnt div:first-child{border-left:0}
.rtl-d .cnt b{display:block;font-size:30px;line-height:1;letter-spacing:-.03em}
.rtl-d .chip{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border:2px solid #fffaf0;font-size:18px;font-weight:800;text-transform:uppercase;margin-top:4px}
.rtl-d .note{font-size:15px;margin-top:10px;opacity:.85}
.rtl-d .won{font-size:18px;font-weight:800;margin-top:2px}
.rtl-d .reels{display:flex;gap:8px;margin:6px 0 12px}
.rtl-d .reels span{flex:1;height:64px;display:flex;align-items:center;justify-content:center;background:#fffaf0;color:#e23a24;font-size:36px;font-weight:800}
.rtl-d .blk .cnt{border-color:#fffaf0;margin:16px -16px}
.rtl-d .blk .cnt div{border-color:#fffaf0}
.rtl-d .cnt small{display:block;font-size:12px;font-weight:500;text-transform:none;letter-spacing:0;opacity:.8;margin-top:2px}
.rtl-d .cnt b.sm{font-size:22px;letter-spacing:-.02em;padding:4px 0}
.rtl-d .go small{display:block;font-size:12px;letter-spacing:.08em;opacity:.9}
.rtl-d .rtl-h2{font-weight:800;text-transform:uppercase;letter-spacing:-.035em;line-height:.92;color:inherit;overflow-wrap:anywhere;margin:0;font-size:44px;margin:8px 0 16px}
.rtl-d .go span{min-width:0}
.rtl-d .stick div{background:#151311;color:#fffaf0;padding:8px 16px;font-size:14px;font-weight:700}

/* ---- small additions for the mockups, same colours and type ---- */
.rtl-d .reels span{min-width:0}
.rtl-d .reels span.two{flex-direction:column;font-size:30px;line-height:1}
.rtl-d .reels span.two em{font-style:normal;display:block;max-width:100%;padding:0 4px;margin-top:4px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#151311;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rtl-d .reels span.open{background:none;border:2px dashed #fffaf0;color:#fffaf0}
.rtl-d .reels span.open em{color:#fffaf0}
.rtl-d .cnt div{overflow-wrap:anywhere}

/* labels around the mockups (not part of the box) */
.intro{padding:20px 16px 18px;border-bottom:3px solid #151311}
.intro h1{font-size:30px;font-weight:800;letter-spacing:-.02em;line-height:1.05;text-transform:none}
.intro p{font-size:16px;margin-top:10px}
.madeup{display:inline-block;margin-top:12px;padding:6px 10px;border:2px solid #151311;background:#fffaf0;font-size:14px;font-weight:700}
.opt{padding:22px 16px 16px;border-top:3px solid #151311;background:#fffaf0}
.opt .letter{display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:#e23a24;color:#fff;font-size:30px;font-weight:800;line-height:1}
.opt h2{font-size:26px;font-weight:800;letter-spacing:-.02em;line-height:1.1;text-transform:none;margin-top:10px}
.opt .diff{font-size:16px;margin-top:8px}
.opt .data{font-size:15px;margin-top:12px;padding:10px 12px;border:2px solid #151311;background:#f2eadb}
.opt .data b{font-weight:800}
.state{padding:18px 16px 8px;font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#151311}
.state small{display:block;font-size:14px;font-weight:500;letter-spacing:0;text-transform:none;color:#6b6257;margin-top:2px}
.gap{height:10px}
.end{padding:20px 16px 28px;font-size:15px;color:#6b6257;border-top:3px solid #151311}
</style>
</head>
<body>
<div class="page rtl-d">

  <div class="intro">
    <h1>Festival raffle box: three ways it could work</h1>
    <p>Same look as the box on the festival page today. Only what the box tells the dancer changes.</p>
    <span class="madeup">Made-up festival, names and numbers</span>
  </div>

  <!-- ================================ A ================================ -->
  <div class="opt">
    <span class="letter">A</span>
    <h2>True numbers, same box</h2>
    <p class="diff">The box stays exactly as it is, but the three numbers come from the one shared draw that Enter really joins.</p>
    <p class="data"><b>Data it needs:</b> dancers in the draw, passes for this festival and the winner&rsquo;s first name. <b>All of it exists today</b> (the public raffle board already sends it); &ldquo;You&rsquo;re in&rdquo; is remembered on the phone only.</p>
  </div>

  <p class="state">A &middot; Open to enter<small>Shown inside the festival page</small></p>
  <div class="in" style="padding-bottom:4px">
    <p class="evt">Friday 15 to Sunday 17 January</p>
    <p class="evn">Made-up Bachata Festival</p>
    <div class="ph">The top of the festival page, as it is today</div>
  </div>
  <section class="rtl-part" aria-label="Festival raffle, option A, open">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">Win a free pass</h2>
      <p class="sub" style="margin-top:0">Lucky Reels</p>
      <div class="reels" aria-hidden="true"><span>7</span><span>7</span><span>7</span></div>
      <p class="won">Win &mdash; a free pass to this festival</p>
      <div class="cnt">
        <div><b>1,284</b>Dancers in the draw<small>One draw, every event</small></div>
        <div><b>2</b>Free passes<small>For this festival</small></div>
        <div><b class="sm">Free</b>Entry<small>no purchase</small></div>
      </div>
      <button class="go" type="button"><span><small>Enter Raffle</small>Pull to enter</span><span aria-hidden="true">&rarr;</span></button>
      <p class="note">Free to enter &middot; one entry per person &middot; just your phone</p>
    </div>
  </section>
  <div class="in" style="padding-top:4px"><div class="ph">The other parts of the page, as they are today</div></div>

  <p class="state">A &middot; You are in</p>
  <section class="rtl-part" aria-label="Festival raffle, option A, entered">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">Win a free pass</h2>
      <p class="sub" style="margin-top:0">Lucky Reels</p>
      <div class="reels" aria-hidden="true"><span>7</span><span>7</span><span>7</span></div>
      <p class="won">Win &mdash; a free pass to this festival</p>
      <div class="cnt">
        <div><b>1,285</b>Dancers in the draw<small>You are one of them</small></div>
        <div><b>2</b>Free passes<small>For this festival</small></div>
        <div><b class="sm">Free</b>Entry<small>no purchase</small></div>
      </div>
      <p class="chip" role="status"><span aria-hidden="true">&#10003;</span> You&rsquo;re in</p>
      <p class="note">If you win, we message you on WhatsApp.</p>
    </div>
  </section>

  <p class="state">A &middot; Winner picked</p>
  <section class="rtl-part" aria-label="Festival raffle, option A, winner">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">We have a winner</h2>
      <p class="sub" style="margin-top:0">Lucky Reels</p>
      <div class="reels" aria-hidden="true"><span>7</span><span>7</span><span>7</span></div>
      <p class="won">Maya and Leo won</p>
      <p class="note">Both free passes are gone &mdash; thanks for playing.</p>
    </div>
  </section>
  <div class="gap"></div>

  <!-- ================================ B ================================ -->
  <div class="opt">
    <span class="letter">B</span>
    <h2>Each reel is a free pass</h2>
    <p class="diff">The reels stop being decoration: one reel per free pass, and each fills with a winner&rsquo;s first name while Enter stays open until the last pass is won.</p>
    <p class="data"><b>Data it needs:</b> how many passes this festival gives, how many are left and the winners&rsquo; first names. <b>All of it exists today</b> (same public raffle board); a festival can give 1 to 10 passes, so the number of reels changes.</p>
  </div>

  <p class="state">B &middot; Open to enter<small>No pass won yet</small></p>
  <section class="rtl-part" aria-label="Festival raffle, option B, open">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">Win a free pass</h2>
      <p class="sub" style="margin-top:0">Lucky Reels &middot; 3 passes to win</p>
      <div class="reels" role="img" aria-label="Three free passes, none won yet">
        <span class="two open">?<em>Pass 1</em></span><span class="two open">?<em>Pass 2</em></span><span class="two open">?<em>Pass 3</em></span>
      </div>
      <p class="won">One of these could be yours</p>
      <div class="cnt">
        <div><b>3</b>Passes left<small>Of 3</small></div>
        <div><b>1,284</b>Dancers in the draw<small>One draw, every event</small></div>
        <div><b class="sm">Free</b>Entry<small>no purchase</small></div>
      </div>
      <button class="go" type="button"><span><small>Enter Raffle</small>Pull to enter</span><span aria-hidden="true">&rarr;</span></button>
      <p class="note">Free to enter &middot; one entry per person &middot; just your phone</p>
    </div>
  </section>

  <p class="state">B &middot; You are in<small>One pass already won, two still to win</small></p>
  <section class="rtl-part" aria-label="Festival raffle, option B, entered">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">Win a free pass</h2>
      <p class="sub" style="margin-top:0">Lucky Reels &middot; 2 passes to win</p>
      <div class="reels" role="img" aria-label="Pass 1 won by Maya, passes 2 and 3 still to win">
        <span class="two">M<em>Maya</em></span><span class="two open">?<em>Pass 2</em></span><span class="two open">?<em>Pass 3</em></span>
      </div>
      <p class="won">Maya won the first pass</p>
      <div class="cnt">
        <div><b>2</b>Passes left<small>Of 3</small></div>
        <div><b>1,285</b>Dancers in the draw<small>You are one of them</small></div>
        <div><b class="sm">Free</b>Entry<small>no purchase</small></div>
      </div>
      <p class="chip" role="status"><span aria-hidden="true">&#10003;</span> You&rsquo;re in</p>
      <p class="note">If you win, we message you on WhatsApp.</p>
    </div>
  </section>

  <p class="state">B &middot; Winner picked<small>Every pass has a winner</small></p>
  <section class="rtl-part" aria-label="Festival raffle, option B, all winners">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">All passes won</h2>
      <p class="sub" style="margin-top:0">Lucky Reels</p>
      <div class="reels" role="img" aria-label="Winners: Maya, Leo and Aaliyah">
        <span class="two">M<em>Maya</em></span><span class="two">L<em>Leo</em></span><span class="two">A<em>Aaliyah</em></span>
      </div>
      <p class="won">Maya, Leo and Aaliyah won</p>
      <p class="note">All 3 free passes are gone &mdash; thanks for playing.</p>
    </div>
  </section>
  <div class="gap"></div>

  <!-- ================================ C ================================ -->
  <div class="opt">
    <span class="letter">C</span>
    <h2>Countdown on the reels</h2>
    <p class="diff">The reels become a clock counting down to the moment entries close, so the box pushes dancers to enter now.</p>
    <p class="data"><b>Data it needs:</b> the day and time entries close for this festival, plus the winner&rsquo;s first name. <b>The closing time is not sent to the page today</b> (the server works it out but the public raffle board leaves it out, so a small database change is needed); the winner&rsquo;s name exists.</p>
  </div>

  <p class="state">C &middot; Open to enter</p>
  <section class="rtl-part" aria-label="Festival raffle, option C, open">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">Win a free pass</h2>
      <p class="sub" style="margin-top:0">Lucky Reels &middot; time left to enter</p>
      <div class="reels" role="img" aria-label="2 days, 23 hours and 14 minutes left to enter">
        <span class="two">02<em>Days</em></span><span class="two">23<em>Hours</em></span><span class="two">14<em>Minutes</em></span>
      </div>
      <p class="won">Win &mdash; a free pass to this festival</p>
      <div class="cnt">
        <div><b class="sm">18:00</b>Closes<small>Thursday 14 January</small></div>
        <div><b class="sm">2</b>Free passes<small>For this festival</small></div>
        <div><b class="sm">Free</b>Entry<small>no purchase</small></div>
      </div>
      <button class="go" type="button"><span><small>Enter Raffle</small>Pull to enter</span><span aria-hidden="true">&rarr;</span></button>
      <p class="note">Free to enter &middot; one entry per person &middot; just your phone</p>
    </div>
  </section>

  <p class="state">C &middot; You are in<small>The clock keeps running</small></p>
  <section class="rtl-part" aria-label="Festival raffle, option C, entered">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">Win a free pass</h2>
      <p class="sub" style="margin-top:0">Lucky Reels &middot; winner picked in</p>
      <div class="reels" role="img" aria-label="Winner picked in 2 days, 23 hours and 9 minutes">
        <span class="two">02<em>Days</em></span><span class="two">23<em>Hours</em></span><span class="two">09<em>Minutes</em></span>
      </div>
      <p class="won">Win &mdash; a free pass to this festival</p>
      <div class="cnt">
        <div><b class="sm">18:00</b>Closes<small>Thursday 14 January</small></div>
        <div><b class="sm">2</b>Free passes<small>For this festival</small></div>
        <div><b class="sm">Free</b>Entry<small>no purchase</small></div>
      </div>
      <p class="chip" role="status"><span aria-hidden="true">&#10003;</span> You&rsquo;re in</p>
      <p class="note">If you win, we message you on WhatsApp after entries close on Thursday 14 January.</p>
    </div>
  </section>

  <p class="state">C &middot; Winner picked</p>
  <section class="rtl-part" aria-label="Festival raffle, option C, winner">
    <div class="blk">
      <p class="ey">Free Prize Draw</p>
      <h2 class="rtl-h2" style="margin-bottom:14px">We have a winner</h2>
      <p class="sub" style="margin-top:0">Lucky Reels</p>
      <div class="reels" aria-hidden="true"><span>7</span><span>7</span><span>7</span></div>
      <p class="won">Maya and Leo won</p>
      <p class="note">Entries closed on Thursday 14 January &mdash; thanks for playing.</p>
    </div>
  </section>

  <p class="end">Everything on this page is made up for the drawing. Nothing here is live.</p>
</div>
</body>
</html>
````
