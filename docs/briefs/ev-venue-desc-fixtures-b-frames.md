# ev-venue-desc fixtures B: mockup frames (390x844, CSS px)

First, before building: write `INVENTORY.md` (scratch) listing every field, state and option each frame shows, where the current Website app draws it (admin app and public page: not touched), file:line cited, GAPs listed, ending with a coverage count (see the brief).

Each row: element "text" @ x,y,w,h style. Styles:

- s1: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 22px 22px 0px 0px; pad 16px; gap 10px; display flex; align start
- s2: font 19px/25.65px w700 ls normal; color rgb(29, 10, 3); display flex; align start
- s3: font 19px/25.65px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s4: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s5: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 6px; display grid; align start
- s6: font 26px/35.1px w700 ls normal; color rgb(255, 255, 255); radius 12px; display block; align center
- s7: font 12px/16.2px w700 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 99px; pad 3px 9px; display block; align center
- s8: font 14px/18.9px w700 ls normal; color rgb(185, 72, 26); border 1px dashed rgb(217, 183, 163); radius 12px; display block; align center
- s9: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); radius 14px; display block; align center
- s10: font 12px/16.2px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s11: font 12px/16.2px w600 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); border 1px solid rgb(185, 173, 162); radius 12px; pad 12px; margin 3px 0px 0px; display inline-block; align start
- s12: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; display block; align center
- s13: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); border 2px solid rgb(185, 72, 26); radius 14px; pad 12px; margin 0px 0px 10px; display block; align start
- s14: font 14px/18.9px w700 ls normal; color rgb(185, 72, 26); border 1px dashed rgb(217, 183, 163); radius 12px; display block; align center; opacity 0.4
- s15: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align center
- s16: font 34px/45.9px w400 ls normal; color rgb(255, 255, 255); radius 12px; margin 0px 93px; display flex; align start
- s17: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 8px; display grid; align start
- s18: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; display block; align center; opacity 0.4
- s19: font 14px/18.9px w600 ls normal; color rgb(179, 38, 30); margin 10px 0px 0px; display block; align center
- s20: font 13px/17.55px w400 ls normal; color rgb(179, 38, 30); display block; align start
- s21: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); radius 14px; display block; align center; opacity 0.4

## ev-v-flyer

- div.sheet @ 0,311.8,390,532.2 s1
- header "Flyer and photos" @ 16,327.8,358,40 s2
- button.link "Close" @ 321.8,327.8,52.2,40 s3
- p.why "Tap a picture to move it, remove it or make it the main one." @ 16,377.8,358,35.1 s4
- p.why "This changes Fri 11 Dec only." @ 16,422.9,358,17.5 s4
- div.pics @ 16,450.5,358,315.5 s5
- button @ 16,450.5,236.7,315.5 s6
- span.badge "★ Main" @ 22,737.8,59.7,22.2 s7
- button.addtile "+ Add" @ 258.7,450.5,115.3,153.8 s8
- button.main "Done" @ 16,776,358,52 s9

## ev-v-flyer-add

- div.sheet @ 0,514.8,390,329.2 s1
- header "Add" @ 16,530.8,358,40 s2
- button.link "Close" @ 321.8,530.8,52.2,40 s3
- button.main "Photos from your phone" @ 16,580.8,358,52 s9
- label "Or paste a video link" @ 16,642.8,358,69.2 s10
- input @ 16,662,358,50 s11
- button.ghost "Add the video" @ 16,722,358,48 s12
- button.ghost "Back to all pictures" @ 16,780,358,48 s12

## ev-v-flyer-added

- div.sheet @ 0,311.8,390,532.2 s1
- header "Flyer and photos" @ 16,327.8,358,40 s2
- button.link "Close" @ 321.8,327.8,52.2,40 s3
- p.why "Tap a picture to move it, remove it or make it the main one." @ 16,377.8,358,35.1 s4
- p.why "This changes Fri 11 Dec only." @ 16,422.9,358,17.5 s4
- div.pics @ 16,450.5,358,315.5 s5
- button @ 16,450.5,235.9,314.6 s6
- span.badge "★ Main" @ 22,736.9,59.7,22.2 s7
- button @ 257.9,450.5,116.1,154.8 s6
- button.addtile "+ Add" @ 257.9,611.2,116.1,154.8 s8
- button.main "Done" @ 16,776,358,52 s9

## ev-v-flyer-empty

- div.sheet @ 0,329.4,390,514.6 s1
- header "Flyer and photos" @ 16,345.4,358,40 s2
- button.link "Close" @ 321.8,345.4,52.2,40 s3
- p.why "Start with your flyer." @ 16,395.4,358,17.5 s4
- p.why "This changes Fri 11 Dec only." @ 16,422.9,358,17.5 s4
- div.pics @ 16,450.5,358,315.5 s5
- button.addtile "+ Add" @ 16,450.5,236.7,315.5 s8
- button.main "Done" @ 16,776,358,52 s9

## ev-v-flyer-every

- div.sheet @ 0,339.4,390,504.6 s1
- header "Flyer and photos" @ 16,355.4,358,40 s2
- button.link "Close" @ 321.8,355.4,52.2,40 s3
- p.why "Tap a picture to move it, remove it or make it the main one." @ 16,405.4,358,35.1 s4
- div.pics @ 16,450.5,358,315.5 s5
- button @ 16,450.5,236.7,315.5 s6
- span.badge "★ Main" @ 22,737.8,59.7,22.2 s7
- button.addtile "+ Add" @ 258.7,450.5,115.3,153.8 s8
- button.main "Done" @ 16,776,358,52 s9

## ev-v-flyer-full

- div.sheet @ 0,50.6,390,793.4 s1
- header "Flyer and photos" @ 16,66.6,358,40 s2
- button.link "Close" @ 321.8,66.6,52.2,40 s3
- p.why "Tap a picture to move it, remove it or make it the main one." @ 16,116.6,358,35.1 s4
- p.why "This changes Fri 11 Dec only." @ 16,161.7,358,17.5 s4
- p "1 added. 2 did not fit: 10 is the most." @ 16,189.3,358,48.3 s13
- div.pics @ 16,257.5,358,794.9 s5
- button @ 16,257.5,236.7,315.5 s6
- span.badge "★ Main" @ 22,544.9,59.7,22.2 s7
- button @ 258.7,257.5,116.1,154.8 s6
- button @ 258.7,418.3,116.1,154.8 s6
- button @ 16,579.1,115.3,153.8 s6
- button @ 137.3,579.1,115.3,153.8 s6
- button @ 258.7,579.1,116.1,154.8 s6
- button @ 16,739.8,115.3,153.8 s6
- button @ 137.3,739.8,115.3,153.8 s6
- button @ 258.7,739.8,116.1,154.8 s6
- button @ 16,900.6,115.3,153.8 s6
- button @ 137.3,900.6,115.3,153.8 s6
- button.addtile "Full" @ 258.7,900.6,116.1,154.8 s14
- p.why "10 of 10. Remove one to add another." @ 16,1062.4,358,17.5 s15
- button.main "Done" @ 16,1090,358,52 s9

## ev-v-flyer-main

- div.sheet @ 0,324.5,390,519.5 s1
- header "Main picture" @ 16,340.5,358,40 s2
- button.link "Close" @ 321.8,340.5,52.2,40 s3
- div.preview @ 109,390.5,172,230 s16
- p.why "Dancers see this one first." @ 16,630.5,358,17.5 s15
- div.two @ 16,658,358,48 s17
- button.ghost "← Move earlier" @ 16,658,175,48 s18
- button.ghost "Move later →" @ 199,658,175,48 s18
- button.quiet "Remove" @ 16,726,358,44 s19
- button.ghost "Back to all pictures" @ 16,780,358,48 s12

## ev-v-flyer-photo

- div.sheet @ 0,290,390,554 s1
- header "Photo" @ 16,306,358,40 s2
- button.link "Close" @ 321.8,306,52.2,40 s3
- div.preview @ 109,356,172,230 s16
- button.main "★ Make it the main picture" @ 16,596,358,52 s9
- div.two @ 16,658,358,48 s17
- button.ghost "← Move earlier" @ 16,658,175,48 s12
- button.ghost "Move later →" @ 199,658,175,48 s18
- button.quiet "Remove" @ 16,726,358,44 s19
- button.ghost "Back to all pictures" @ 16,780,358,48 s12

## ev-v-flyer-video-first-error

- div.sheet @ 0,487.3,390,356.7 s1
- header "Add" @ 16,503.3,358,40 s2
- button.link "Close" @ 321.8,503.3,52.2,40 s3
- button.main "Photos from your phone" @ 16,553.3,358,52 s9
- label "Or paste a video link" @ 16,615.3,358,69.2 s10
- input @ 16,634.5,358,50 s11
- button.ghost "Add the video" @ 16,694.5,358,48 s12
- p.why "Add a picture first. A video cannot be the main one." @ 16,752.5,358,17.5 s20
- button.ghost "Back to all pictures" @ 16,780,358,48 s12

## ev-v-flyer-video-tile

- div.sheet @ 0,262.5,390,581.5 s1
- header "Video" @ 16,278.5,358,40 s2
- button.link "Close" @ 321.8,278.5,52.2,40 s3
- div.preview "▶" @ 109,328.5,172,230 s16
- button.main "★ Make it the main picture" @ 16,568.5,358,52 s21
- p.why "A video cannot be the main picture." @ 16,630.5,358,17.5 s15
- div.two @ 16,658,358,48 s17
- button.ghost "← Move earlier" @ 16,658,175,48 s18
- button.ghost "Move later →" @ 199,658,175,48 s18
- button.quiet "Remove" @ 16,726,358,44 s19
- button.ghost "Back to all pictures" @ 16,780,358,48 s12
