# venue-desc fix C: mockup frames (390x844, CSS px)

Each row: element "text" @ x,y,w,h style. Styles:

- s1: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 22px 22px 0px 0px; pad 16px; gap 10px; display flex; align start
- s2: font 19px/25.65px w700 ls normal; color rgb(29, 10, 3); display flex; align start
- s3: font 19px/25.65px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s4: font 15px/20.25px w400 ls normal; color rgb(107, 95, 87); bg rgb(247, 244, 241); radius 12px; display flex; align start
- s5: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s6: font 12px/16.2px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s7: font 12px/16.2px w600 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); border 1px solid rgb(185, 173, 162); radius 12px; pad 12px; margin 3px 0px 0px; display inline-block; align start
- s8: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 8px; display grid; align start
- s9: font 15px/20.25px w700 ls normal; color rgb(107, 95, 87); border 2px solid rgb(232, 226, 220); radius 18px; pad 14px; display block; align center
- s10: font 34px/37.4px w800 ls normal; color rgb(29, 10, 3); display block; align center
- s11: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); radius 14px; display block; align center
- s12: font 15px/20.25px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s13: font 17px/22.95px w800 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); border 2px solid rgb(29, 10, 3); radius 18px; pad 6px; display block; align center
- s14: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 15px 0px; display block; align start
- s15: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); display inline; align start
- s16: font 17px/22.95px w800 ls normal; color rgb(29, 10, 3); border 2px solid rgb(232, 226, 220); radius 18px; pad 6px; display block; align center
- s17: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display block; align center
- s18: font 28px/32.2px w700 ls normal; color rgb(29, 10, 3); display block; align center
- s19: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display inline; align center
- s20: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; display block; align center

## ev-v-venue-form

- div.sheet @ 0,50.6,390,793.4 s1
- header "Add a venue" @ 16,66.6,358,40 s2
- button.link "Close" @ 321.8,66.6,52.2,40 s3
- div.preview "Map with a pin" @ 16,116.6,358,110 s4
- p.why "Drag the pin if it’s in the wrong spot" @ 16,236.6,358,17.5 s5
- label "Name" @ 16,264.2,358,69.2 s6
- input @ 16,283.4,358,50 s7
- label "Number and street" @ 16,343.4,358,69.2 s6
- input @ 16,362.6,358,50 s7
- label "City" @ 16,422.6,358,69.2 s6
- input @ 16,441.8,358,50 s7
- label "Postcode" @ 16,501.8,358,69.2 s6
- input @ 16,520.9,358,50 s7
- p.why "Nearest station: Example station, 4 min walk Parking nearby: None found nearby" @ 16,580.9,358,35.1 s5
- div.tiles.three @ 16,626,358,109.9 s8
- button "Photo" @ 16,626,114,109.9 s9
- b "+" @ 32,652.2,82,37.4 s10
- button "Website" @ 138,626,114,109.9 s9
- b "+" @ 154,652.2,82,37.4 s10
- button "For dancers" @ 260,626,114,109.9 s9
- b "+" @ 276,642,82,37.4 s10
- button.main "Save venue" @ 16,745.9,358,52 s11
- button.link "Start again" @ 16,807.9,358,40 s12

## ev-v-venue-web

- div.sheet @ 0,551.6,390,292.4 s1
- header "Website and phone" @ 16,567.6,358,40 s2
- button.link "Close" @ 321.8,567.6,52.2,40 s3
- label "Website (optional)" @ 16,617.6,358,69.2 s6
- input @ 16,636.8,358,50 s7
- label "Phone (optional)" @ 16,696.8,358,69.2 s6
- input @ 16,716,358,50 s7
- button.main "Done" @ 16,776,358,52 s11

## ev-v-venue-dancers

- div.sheet @ 0,50.6,390,793.4 s1
- header "For dancers" @ 16,66.6,358,40 s2
- button.link "Close" @ 321.8,66.6,52.2,40 s3
- div.sq @ 16,116.6,358,76 s8
- button "Step-free / wheelchair access" @ 16,116.6,358,76 s13
- p @ 16,217.6,358,20.3 s14
- b "Floor" @ 16,217.6,37.4,19 s15
- div.sq @ 16,262.9,358,76 s8
- button "Wood" @ 16,262.9,80.2,76 s13
- button "Sprung" @ 104.2,262.9,80.2,76 s16
- button "Tiles" @ 192.3,262.9,80.2,76 s16
- button "Concrete" @ 280.5,262.9,93.5,76 s16
- p @ 16,363.9,358,20.3 s14
- b "Cloakroom" @ 16,363.9,79.8,19 s15
- div.sq @ 16,409.1,358,76 s8
- button "Yes" @ 16,409.1,175,76 s16
- button "No" @ 199,409.1,175,76 s16
- p @ 16,510.1,358,20.3 s14
- b "Bar" @ 16,510.1,24.8,19 s15
- div.sq @ 16,555.4,358,76 s8
- button "Yes" @ 16,555.4,175,76 s16
- button "No" @ 199,555.4,175,76 s16
- p @ 16,656.4,358,20.3 s14
- b "Free water" @ 16,656.4,77.5,19 s15
- div.sq @ 16,701.6,358,76 s8
- button "Yes" @ 16,701.6,175,76 s16
- button "No" @ 199,701.6,175,76 s16
- p.why "Skip any you don’t know. Skipped ones don’t show to dancers." @ 16,787.6,358,35.1 s5
- button.main "Done" @ 16,832.7,358,52 s11

## ev-v-venue-isthis

- div.sheet @ 0,382.3,390,461.7 s1
- header "Is this it?" @ 16,398.3,358,40 s2
- button.link "Close" @ 321.8,398.3,52.2,40 s3
- div @ 16,448.3,358,49.7 s17
- b "Sample Dance Rooms" @ 16,448.3,358,32.2 s18
- span.why "14 Example Road, E1 1AA" @ 118.9,480.5,152.2,16 s19
- div.preview "Map with a pin" @ 16,508,358,150 s4
- button.main "Yes, save venue" @ 16,668,358,52 s11
- button.ghost "Change or add details" @ 16,730,358,48 s20
- button.link "No, start again" @ 16,788,358,40 s12
