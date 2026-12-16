# Spec: page/badcode (390x844@2x; box = x,y,w,h in CSS px at 390x844)

- div @ 0,0,390,652: font 14px/19.6px w400 ls normal; color rgb(255, 255, 255); pad 12px 16px 80px; display block; align start
- p.crumb "Home : Claim your profile" @ 16,12,358,16.8: font 12px/16.8px w400 ls normal; color rgb(171, 171, 171); margin 0px 0px 10px; display block; align start
- h1 "Check your email" @ 16,38.8,358,30.8: font 22px/30.8px w700 ls normal; color rgb(255, 255, 255); margin 0px 0px 6px; display block; align start
- p.mut "Please sign in with the email code first, so we know it is y" @ 16,83.6,358,39.2: font 14px/19.6px w400 ls normal; color rgb(171, 171, 171); margin 14px 0px; display block; align start
- div.proof @ 16,136.8,358,295.6: font 14px/19.6px w400 ls normal; color rgb(255, 255, 255); bg rgb(20, 13, 0); border 1px solid rgb(102, 67, 0); radius 8px; pad 12px; margin 8px 0px 0px; display block; align start
- p "We’ve emailed a code to . It can take a minute; check your s" @ 29,163.8,332,39.2: font 14px/19.6px w400 ls normal; color rgb(255, 255, 255); margin 14px 0px; display block; align start
- b "your@email.com" @ 184.4,163.8,111.1,19: font 14px/19.6px w700 ls normal; color rgb(255, 255, 255); display inline; align start
- p.sm "Code from your email" @ 29,217,332,18.2: font 13px/18.2px w400 ls normal; color rgb(255, 255, 255); margin 13px 0px; display block; align start
- input @ 29,254.2,332,44: font 16px/normal w400 ls normal; color rgb(255, 255, 255); bg rgb(0, 0, 0); border 1px solid rgb(51, 51, 51); radius 12px; pad 0px 12px; margin 6px 0px 10px; display inline-block; align start
- div @ 29,308.2,332,44: font 14px/19.6px w400 ls normal; color rgb(255, 255, 255); gap 8px; display flex; align start
- button.btn "Confirm" @ 29,308.2,77.7,44: font 14px/normal w600 ls normal; color rgb(0, 0, 0); bg rgb(255, 166, 0); radius 99px; pad 0px 12px; display flex; align center
- button.btn.ghost "Resend in 30s" @ 114.7,308.2,120.2,44: font 14px/normal w600 ls normal; color rgb(255, 255, 255); border 1px solid rgb(51, 51, 51); radius 12px; pad 0px 12px; display flex; align center; opacity 0.5
- p.bad "That code did not work. Check it against the latest email, o" @ 29,366.2,332,39.2: font 14px/19.6px w400 ls normal; color rgb(248, 113, 113); margin 14px 0px; display block; align start
