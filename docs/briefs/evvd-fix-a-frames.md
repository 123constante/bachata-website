# venue-desc fix A: mockup frames (390x844, CSS px)

Each row: element "text" @ x,y,w,h style. Styles:

- s1: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); gap 0px; display flex; align start
- s2: font 18px/24.3px w700 ls normal; color rgb(29, 10, 3); pad 0px 12px 0px 0px; gap normal 8px; display grid; align center
- s3: font 22px/29.7px w700 ls normal; color rgb(29, 10, 3); display block; align center
- s4: font 18px/24.3px w900 ls normal; color rgb(29, 10, 3); display block; align center
- s5: font 15px/20.25px w700 ls normal; color rgb(185, 72, 26); display block; align center
- s6: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); pad 8px 16px 0px; display block; align start
- s7: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); pad 10px 14px 0px; gap 8px; display grid; align start
- s8: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); bg rgb(251, 234, 223); radius 14px; display block; align center
- s9: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); pad 6px 16px 0px; gap 8px; display flex; align start
- s10: font 16px/24px w500 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); pad 14px 16px; display block; align start
- s11: font 13px/17.55px w600 ls normal; color rgb(23, 113, 58); pad 8px 16px; display block; align start
- s12: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 22px 22px 0px 0px; pad 16px; gap 10px; display flex; align start
- s13: font 19px/25.65px w700 ls normal; color rgb(29, 10, 3); display flex; align start
- s14: font 19px/25.65px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s15: font 34px/45.9px w400 ls normal; color rgb(255, 255, 255); radius 12px; margin 0px 93px; display flex; align start
- s16: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align center
- s17: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 8px; display grid; align start
- s18: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; display block; align center; opacity 0.4
- s19: font 14px/18.9px w600 ls normal; color rgb(179, 38, 30); margin 10px 0px 0px; display block; align center
- s20: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; display block; align center
- s21: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s22: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); border 2px solid rgb(185, 72, 26); radius 14px; pad 12px; margin 0px 0px 10px; display block; align start
- s23: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 6px; display grid; align start
- s24: font 26px/35.1px w700 ls normal; color rgb(255, 255, 255); radius 12px; display block; align center
- s25: font 12px/16.2px w700 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 99px; pad 3px 9px; display block; align center
- s26: font 14px/18.9px w700 ls normal; color rgb(185, 72, 26); border 1px dashed rgb(217, 183, 163); radius 12px; display block; align center; opacity 0.4
- s27: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); radius 14px; display block; align center

## ev-v-desc

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s8
- button "🧹 Tidy my words" @ 199,92.5,177,48 s8
- div.msg @ 0,140.5,390,6 s9
- textarea "Two classes, then social." @ 0,146.5,390,697.5 s10

## ev-v-desc-links

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s8
- button "🧹 Tidy my words" @ 199,92.5,177,48 s8
- div.msg @ 0,140.5,390,6 s9
- textarea "Two classes, then social." @ 0,146.5,390,663.9 s10
- div.links "✓ 2 links. Dancers can tap them." @ 0,810.5,390,33.5 s11

## ev-v-flyer-main

- div.sheet @ 0,324.5,390,519.5 s12
- header "Main picture" @ 16,340.5,358,40 s13
- button.link "Close" @ 321.8,340.5,52.2,40 s14
- div.preview @ 109,390.5,172,230 s15
- p.why "Dancers see this one first." @ 16,630.5,358,17.5 s16
- div.two @ 16,658,358,48 s17
- button.ghost "← Move earlier" @ 16,658,175,48 s18
- button.ghost "Move later →" @ 199,658,175,48 s18
- button.quiet "Remove" @ 16,726,358,44 s19
- button.ghost "Back to all pictures" @ 16,780,358,48 s20

## ev-v-flyer-full

- div.sheet @ 0,50.6,390,793.4 s12
- header "Flyer and photos" @ 16,66.6,358,40 s13
- button.link "Close" @ 321.8,66.6,52.2,40 s14
- p.why "Tap a picture to move it, remove it or make it the main one." @ 16,116.6,358,35.1 s21
- p.why "This changes Fri 11 Dec only." @ 16,161.7,358,17.5 s21
- p "1 added. 2 did not fit: 10 is the most." @ 16,189.3,358,48.3 s22
- div.pics @ 16,257.5,358,794.9 s23
- button @ 16,257.5,236.7,315.5 s24
- span.badge "★ Main" @ 22,544.9,59.7,22.2 s25
- button @ 258.7,257.5,116.1,154.8 s24
- button @ 258.7,418.3,116.1,154.8 s24
- button @ 16,579.1,115.3,153.8 s24
- button @ 137.3,579.1,115.3,153.8 s24
- button @ 258.7,579.1,116.1,154.8 s24
- button @ 16,739.8,115.3,153.8 s24
- button @ 137.3,739.8,115.3,153.8 s24
- button @ 258.7,739.8,116.1,154.8 s24
- button @ 16,900.6,115.3,153.8 s24
- button @ 137.3,900.6,115.3,153.8 s24
- button.addtile "Full" @ 258.7,900.6,116.1,154.8 s26
- p.why "10 of 10. Remove one to add another." @ 16,1062.4,358,17.5 s16
- button.main "Done" @ 16,1090,358,52 s27

## ev-v-flyer-photo

- div.sheet @ 0,290,390,554 s12
- header "Photo" @ 16,306,358,40 s13
- button.link "Close" @ 321.8,306,52.2,40 s14
- div.preview @ 109,356,172,230 s15
- button.main "★ Make it the main picture" @ 16,596,358,52 s27
- div.two @ 16,658,358,48 s17
- button.ghost "← Move earlier" @ 16,658,175,48 s20
- button.ghost "Move later →" @ 199,658,175,48 s18
- button.quiet "Remove" @ 16,726,358,44 s19
- button.ghost "Back to all pictures" @ 16,780,358,48 s20
