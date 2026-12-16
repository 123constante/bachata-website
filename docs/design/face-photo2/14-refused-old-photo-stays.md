# Spec: face-photo2/14-refused-old-photo-stays (390 wide; box = x,y,w,h in CSS px at 390x844)

- div.ph @ 0,0,342,281: font 15px/21px w400 ls normal; color rgb(245, 245, 245); bg rgb(18, 18, 18); border 1px solid rgb(51, 51, 51); radius 22px; pad 20px 16px; gap 14px; display flex; align start
- p.rule "Just you. A close photo of your face." @ 17,21,308,21: font 15px/21px w700 ls normal; color rgb(245, 245, 245); display block; align start
- div.row @ 17,56,308,88: font 15px/21px w400 ls normal; color rgb(245, 245, 245); gap 18px; display flex; align start
- span.av @ 17,56,88,88: font 15px/21px w400 ls normal; color rgb(245, 245, 245); display block; align start
- svg @ 17,56,88,88: font 15px/21px w400 ls normal; color rgb(245, 245, 245); radius 50%; display block; align start
- i.x "�" @ 85,50,26,26: font 18px/26px w400 ls normal; color rgb(255, 255, 255); bg rgb(192, 54, 44); radius 50%; display block; align center
- div @ 123,58,202,84: font 15px/21px w400 ls normal; color rgb(245, 245, 245); display block; align start
- button.s "Upload Photo" @ 123,58,122,48: font 15px/normal w400 ls normal; color rgb(245, 245, 245); border 1px solid rgb(119, 119, 119); radius 8px; pad 0px 14px; display inline-block; align center
- p.hint "Recommended: Square JPG or PNG, max 2MB." @ 123,112,202,30: font 11px/15px w400 ls normal; color rgb(245, 245, 245); margin 6px 0px 0px; display block; align start; opacity 0.7
- div.bad @ 17,158,308,102: font 15px/21px w400 ls normal; color rgb(245, 245, 245); gap 12px; display flex; align start
- svg @ 17,158,102,102: font 15px/21px w400 ls normal; color rgb(245, 245, 245); border 3px solid rgb(224, 69, 58); radius 10px; display block; align start
- p "Youre too far away. Choose a closer photo." @ 131,188,194,42: font 15px/21px w400 ls normal; color rgb(245, 245, 245); display block; align start
