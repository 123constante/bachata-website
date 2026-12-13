# ev-b3 D1: mockup frames (390x844, CSS px)

Each row: element "text" @ x,y,w,h style. Styles:

- s1: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 22px 22px 0px 0px; pad 16px 16px 20px; display block; align start
- s2: font 19px/25.65px w700 ls -0.19px; color rgb(29, 10, 3); margin 0px 0px 6px; display block; align start
- s3: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); margin 0px 0px 12px; display block; align start
- s4: font 13px/17.55px w600 ls normal; color rgb(107, 95, 87); display block; align start
- s5: font 13px/17.55px w600 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); border 1px solid rgb(185, 173, 162); radius 12px; pad 0px 12px; margin 0px 0px 8px; display inline-block; align start
- s6: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(185, 72, 26); radius 16px; pad 0px 16px; display block; align center
- s7: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); border 2px solid rgb(232, 226, 220); radius 16px; margin 8px 0px 0px; display block; align center
- s8: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 0px 0px 12px; display block; align start
- s9: font 14px/18.9px w400 ls normal; color rgb(29, 10, 3); bg rgb(251, 234, 223); radius 14px; pad 10px 12px; margin 0px 0px 12px; display block; align start
- s10: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); pad 10px 16px 20px; display block; align start
- s11: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display flex; align start
- s12: font 15px/20.25px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s13: font 12px/16.2px w700 ls normal; color rgb(23, 113, 58); bg rgb(230, 244, 234); radius 99px; pad 3px 10px; display block; align start
- s14: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 2px 0px 14px; display block; align center
- s15: font 23px/31.05px w700 ls -0.23px; color rgb(29, 10, 3); display block; align center
- s16: font 12px/16.2px w400 ls normal; color rgb(107, 95, 87); display inline; align center
- s17: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display block; align center
- s18: font 15px/20.25px w700 ls normal; color rgb(107, 95, 87); border 2px solid rgb(232, 226, 220); radius 18px; pad 12px 18px; display inline-block; align center
- s19: font 30px/33px w900 ls normal; color rgb(29, 10, 3); display block; align center
- s20: font 15px/20.25px w600 ls normal; color rgb(23, 113, 58); bg rgb(230, 244, 234); radius 14px; pad 12px; margin 0px 0px 12px; display block; align start
- s21: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); border 2px solid rgb(232, 226, 220); radius 16px; margin 14px 0px 0px; display block; align center

## ev-d-move-sheet

- div.sheet @ 0,561.3,390,282.7 s1
- h2 "Move this date" @ 16,577.3,358,25.6 s2
- p.why "Pick the new day. This date only. Your other Fridays stay." @ 16,608.9,358,17.5 s3
- label "Move to" @ 16,638.5,358,77.5 s4
- input @ 16,656,358,52 s5
- button.main "Move date" @ 16,716,358,52 s6
- button.ghost "Cancel" @ 16,776,358,48 s7

## ev-d-move-booked

- div.sheet @ 0,528.5,390,315.5 s1
- h2 "12 people are on this date" @ 16,544.5,358,25.6 s2
- p "1 on the guest list, 3 going and 8 with tickets." @ 16,576.2,358,20.3 s8
- div.tell "Ticket buyers and people who said they are going get an email about the new day. 1 on the guest list cannot be emailed. " @ 16,608.4,358,95.6 s9
- button.main "Move it anyway" @ 16,716,358,52 s6
- button.ghost "Choose another day" @ 16,776,358,48 s7

## ev-d-move-done

- div.scroll @ 0,0,390,844 s10
- div.nav @ 16,10,358,40 s11
- button.link "‹ Bachata Fridays" @ 16,10,126.1,40 s12
- span.pill.ok "Live" @ 329.8,18.9,44.2,22.2 s13
- div.date @ 16,52,358,47.2 s14
- strong "Fri 18 Dec" @ 16,52,358,31 s15
- small "12 people booked" @ 144.9,83,100.1,15 s16
- div @ 16,113.2,358,101.5 s17
- span.sq "Fri Dec" @ 153,113.2,84,101.5 s18
- b "18" @ 173,147.5,44,33 s19
- div.done "Moved to Fri 15 Jan. We emailed 11 people about the new day. 1 on the guest list could not be emailed, so you may want t" @ 16,214.7,358,105 s20
- div @ 16,331.7,358,101.5 s17
- span.sq "Fri Jan" @ 153,331.7,84,101.5 s18
- b "15" @ 173,366,44,33 s19
- button.ghost "Undo" @ 16,441.2,358,48 s7

## ev-d-move-kept

- div.sheet @ 0,561.3,390,282.7 s1
- h2 "Move this date" @ 16,577.3,358,25.6 s2
- p.why "Pick the new day. This date only. Your other Fridays stay." @ 16,608.9,358,17.5 s3
- label "Move to" @ 16,638.5,358,77.5 s4
- input @ 16,656,358,52 s5
- button.main "Move date" @ 16,716,358,52 s6
- button.ghost "Cancel" @ 16,776,358,48 s7

## ev-d-move-tickets-only

- div.sheet @ 0,585.2,390,258.8 s1
- h2 "5 people are on this date" @ 16,601.2,358,25.6 s2
- p "5 with tickets." @ 16,632.9,358,20.3 s8
- div.tell "Ticket buyers get an email about the new day." @ 16,665.1,358,38.9 s9
- button.main "Move it anyway" @ 16,716,358,52 s6
- button.ghost "Choose another day" @ 16,776,358,48 s7

## ev-d-move-nobody-done

- div.scroll @ 0,0,390,844 s10
- div.nav @ 16,10,358,40 s11
- button.link "‹ Bachata Fridays" @ 16,10,126.1,40 s12
- span.pill.ok "Live" @ 329.8,18.9,44.2,22.2 s13
- div.date @ 16,52,358,47.2 s14
- strong "Fri 18 Dec" @ 16,52,358,31 s15
- small "Nobody booked yet" @ 139.2,83,111.5,15 s16
- div @ 16,113.2,358,101.5 s17
- span.sq "Fri Dec" @ 153,113.2,84,101.5 s18
- b "18" @ 173,147.5,44,33 s19
- div.done "Moved to Fri 15 Jan." @ 16,214.7,358,44.3 s20
- div @ 16,271,358,101.5 s17
- span.sq "Fri Jan" @ 153,271,84,101.5 s18
- b "15" @ 173,305.2,44,33 s19
- button.ghost "Undo" @ 16,380.5,358,48 s7

## ev-d-move-after

- div.scroll @ 0,0,390,844 s10
- div.nav @ 16,10,358,40 s11
- button.link "‹ Bachata Fridays" @ 16,10,126.1,40 s12
- span.pill.ok "Live" @ 329.8,18.9,44.2,22.2 s13
- div.date @ 16,52,358,47.2 s14
- strong "Fri 18 Dec" @ 16,52,358,31 s15
- small "12 people booked" @ 144.9,83,100.1,15 s16
- div @ 16,113.2,358,101.5 s17
- span.sq "Fri Dec" @ 153,113.2,84,101.5 s18
- b "18" @ 173,147.5,44,33 s19
- button.ghost "Move this date" @ 16,228.7,358,48 s21
