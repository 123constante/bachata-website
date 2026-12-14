# Mockup frames (390x844, CSS px)

First, before building: write `INVENTORY.md` (scratch) listing every field, state and option each frame shows, where the current Website app draws it (admin app and public page: not touched), file:line cited, GAPs listed, ending with a coverage count (see the brief).

Each row: element "text" @ x,y,w,h style. Styles:

- s1: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 22px 22px 0px 0px; pad 16px; gap 10px; display flex; align start
- s2: font 19px/25.65px w700 ls normal; color rgb(29, 10, 3); display flex; align start
- s3: font 19px/25.65px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s4: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s5: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 8px; display grid; align start
- s6: font 17px/22.95px w800 ls normal; color rgb(29, 10, 3); border 2px solid rgb(232, 226, 220); radius 18px; pad 6px; display block; align center
- s7: font 15px/20.25px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s8: font 25px/33.75px w800 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); border 1px solid rgb(185, 173, 162); radius 12px; pad 12px; margin 3px 0px 0px; display block; align center
- s9: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); radius 14px; display block; align center
- s10: font 13px/17.55px w600 ls normal; color rgb(107, 95, 87); display block; align center
- s11: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; display block; align center
- s12: font 15px/20.25px w700 ls normal; color rgb(179, 38, 30); margin 15px 0px; display block; align center
- s13: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 15px 0px; display block; align start
- s14: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); display inline; align start
- s15: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display block; align center
- s16: font 28px/32.2px w700 ls normal; color rgb(29, 10, 3); display block; align center
- s17: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display inline; align center
- s18: font 15px/20.25px w400 ls normal; color rgb(107, 95, 87); bg rgb(247, 244, 241); radius 12px; display flex; align start

## ev-v-venue-findby

- div.sheet @ 0,412.9,390,431.1 s1
- header "Find it by" @ 16,428.9,358,40 s2
- button.link "Close" @ 321.8,428.9,52.2,40 s3
- p.why "Now: The Vaults Bar, Soho" @ 16,478.9,358,17.5 s4
- p.why "This changes Fri 11 Dec only." @ 16,506.5,358,17.5 s4
- div.sq @ 16,534,358,244 s5
- button "Venue name" @ 16,534,358,76 s6
- button "Postcode" @ 16,618,358,76 s6
- button "Google Maps link" @ 16,702,358,76 s6
- button.link "Back" @ 16,788,358,40 s7

## ev-v-venue-findby-every

- div.sheet @ 0,440.5,390,403.5 s1
- header "Find it by" @ 16,456.5,358,40 s2
- button.link "Close" @ 321.8,456.5,52.2,40 s3
- p.why "Now: The Vaults Bar, Soho" @ 16,506.5,358,17.5 s4
- div.sq @ 16,534,358,244 s5
- button "Venue name" @ 16,534,358,76 s6
- button "Postcode" @ 16,618,358,76 s6
- button "Google Maps link" @ 16,702,358,76 s6
- button.link "Back" @ 16,788,358,40 s7

## ev-v-venue-name

- div.sheet @ 0,567,390,277 s1
- header "Venue name" @ 16,583,358,40 s2
- button.link "Close" @ 321.8,583,52.2,40 s3
- input @ 16,636,358,80 s8
- button.main "Find it" @ 16,726,358,52 s9
- button.link "Back" @ 16,788,358,40 s7

## ev-v-venue-postcode

- div.sheet @ 0,567,390,277 s1
- header "Postcode" @ 16,583,358,40 s2
- button.link "Close" @ 321.8,583,52.2,40 s3
- input @ 16,636,358,80 s8
- button.main "Find it" @ 16,726,358,52 s9
- button.link "Back" @ 16,788,358,40 s7

## ev-v-venue-link

- div.sheet @ 0,567,390,277 s1
- header "Google Maps link" @ 16,583,358,40 s2
- button.link "Close" @ 321.8,583,52.2,40 s3
- input @ 16,636,358,80 s8
- button.main "Find it" @ 16,726,358,52 s9
- button.link "Back" @ 16,788,358,40 s7

## ev-v-venue-results

- div.sheet @ 0,460,390,384 s1
- header "Which one is it?" @ 16,476,358,40 s2
- button.link "Close" @ 321.8,476,52.2,40 s3
- div.sq @ 16,526,358,244 s5
- button "The Vaults Bar" @ 16,526,358,76 s6
- span "Soho · already on Bachata Calendar" @ 24,566.7,342,17.5 s10
- button "Sample Dance Rooms" @ 16,610,358,76 s6
- span "14 Example Road, E1 1AA" @ 24,650.7,342,17.5 s10
- button "Vaults Basement" @ 16,694,358,76 s6
- span "2 Example Street, W1 1AA" @ 24,734.7,342,17.5 s10
- button.ghost "None of these" @ 16,780,358,48 s11

## ev-v-venue-find-empty

- div.sheet @ 0,506.8,390,337.3 s1
- header "Venue name" @ 16,522.8,358,40 s2
- button.link "Close" @ 321.8,522.8,52.2,40 s3
- input @ 16,575.8,358,80 s8
- p "Type it first." @ 16,680.8,358,20.3 s12
- button.main "Find it" @ 16,726,358,52 s9
- button.link "Back" @ 16,788,358,40 s7

## ev-v-venue-nearby

- div.sheet @ 0,546.7,390,297.3 s1
- header "Add a venue" @ 16,562.7,358,40 s2
- button.link "Close" @ 321.8,562.7,52.2,40 s3
- p @ 16,627.7,358,20.3 s13
- b "Is it The Vaults Bar?" @ 16,627.7,144.2,19 s14
- p.why "We already have a venue 40 m away: The Vaults Bar, Soho." @ 16,672.9,358,35.1 s4
- button.main "Yes, use that one" @ 16,718,358,52 s9
- button.ghost "No, it’s a different place" @ 16,780,358,48 s11

## ev-v-venue-isthis

- div.sheet @ 0,382.3,390,461.7 s1
- header "Is this it?" @ 16,398.3,358,40 s2
- button.link "Close" @ 321.8,398.3,52.2,40 s3
- div @ 16,448.3,358,49.7 s15
- b "Sample Dance Rooms" @ 16,448.3,358,32.2 s16
- span.why "14 Example Road, E1 1AA" @ 118.9,480.5,152.2,16 s17
- div.preview "Map with a pin" @ 16,508,358,150 s18
- button.main "Yes, save venue" @ 16,668,358,52 s9
- button.ghost "Change or add details" @ 16,730,358,48 s11
- button.link "No, start again" @ 16,788,358,40 s7
