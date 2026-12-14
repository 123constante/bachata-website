# ev-venue-desc fixtures A: mockup frames (390x844, CSS px)

First, before building: write `INVENTORY.md` (scratch) listing every field, state and option each frame shows, where the current Website app draws it (admin app and public page: not touched), file:line cited, GAPs listed, ending with a coverage count (see the brief).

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
- s11: font 15px/20.25px w700 ls normal; color rgb(29, 10, 3); bg rgb(251, 234, 223); radius 14px; display block; align center; opacity 0.4
- s12: font 13px/17.55px w400 ls normal; color rgb(107, 95, 87); display block; align start
- s13: font 13px/17.55px w700 ls normal; color rgb(185, 72, 26); display block; align left
- s14: font 13px/17.55px w600 ls normal; color rgb(23, 113, 58); pad 8px 16px; display block; align start
- s15: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); pad 10px 16px 20px; display block; align start
- s16: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display flex; align start
- s17: font 15px/20.25px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s18: font 12px/16.2px w700 ls normal; color rgb(23, 113, 58); bg rgb(230, 244, 234); radius 99px; pad 4px 10px; display block; align start
- s19: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 2px 0px 14px; gap 8px; display flex; align start
- s20: font 20px/27px w400 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 12px; display block; align center; opacity 0.3
- s21: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display block; align center
- s22: font 23px/31.05px w700 ls -0.23px; color rgb(29, 10, 3); display block; align center
- s23: font 12px/16.2px w400 ls normal; color rgb(107, 95, 87); display inline; align center
- s24: font 20px/27px w400 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 12px; display block; align center
- s25: font 15px/20.25px w600 ls normal; color rgb(23, 113, 58); bg rgb(230, 244, 234); radius 12px; pad 10px 12px; margin 0px 0px 12px; display block; align start
- s26: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap normal 8px; display grid; align start
- s27: font 13px/17.55px w700 ls normal; color rgb(29, 10, 3); pad 11px 0px 0px; display block; align start
- s28: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 0px 0px 6px; gap 6px; display flex; align start
- s29: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(251, 234, 223); radius 16px; pad 10px 12px; gap 2px; display flex; align start
- s30: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 2px; display flex; align left
- s31: font 16px/21.6px w700 ls normal; color rgb(29, 10, 3); display block; align left
- s32: font 12px/16.2px w400 ls normal; color rgb(107, 95, 87); display block; align left
- s33: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 6px 0px 0px; gap 6px; display flex; align start
- s34: font 14px/18.9px w700 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 99px; pad 0px 12px 0px 5px; gap 6px; display flex; align start
- s35: font 12px/16.2px w700 ls normal; color rgb(255, 255, 255); bg rgb(15, 118, 110); radius 50%; display flex; align start
- s36: font 12px/16.2px w700 ls normal; color rgb(107, 95, 87); display block; align start
- s37: font 15px/20.25px w400 ls normal; color rgb(47, 35, 112); bg rgb(236, 232, 251); radius 16px; pad 10px 12px; gap 2px; display flex; align start
- s38: font 15px/20.25px w400 ls normal; color rgb(47, 35, 112); gap 2px; display flex; align left
- s39: font 16px/21.6px w700 ls normal; color rgb(47, 35, 112); display block; align left
- s40: font 15px/20.25px w400 ls normal; color rgb(47, 35, 112); margin 6px 0px 0px; gap 6px; display flex; align start
- s41: font 13px/17.55px w600 ls normal; color rgb(107, 95, 87); display block; align start
- s42: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display block; align start
- s43: font 15px/20.25px w700 ls normal; color rgb(185, 72, 26); border 1px dashed rgb(217, 183, 163); radius 16px; margin 8px 0px 0px; display block; align center
- s44: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 4px 0px 0px; gap 6px 4px; display flex; align start
- s45: font 13px/17.55px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 99px; pad 8px 6px; display block; align center
- s46: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); border 2px solid rgb(232, 226, 220); radius 18px; pad 10px 14px; margin 12px 0px 0px; gap 10px; display flex; align left
- s47: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); display flex; align left
- s48: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 0px 10px 0px 0px; display flex; align left
- s49: font 12px/16.2px w700 ls normal; color rgb(255, 255, 255); bg rgb(15, 118, 110); border 2px solid rgb(255, 255, 255); radius 50%; display flex; align left
- s50: font 12px/16.2px w700 ls normal; color rgb(255, 255, 255); bg rgb(15, 118, 110); border 2px solid rgb(255, 255, 255); radius 50%; margin 0px 0px 0px -8px; display flex; align left
- s51: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); display block; align left
- s52: font 20px/27px w400 ls normal; color rgb(107, 95, 87); display block; align left
- s53: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); margin 12px 0px 0px; gap 8px; display grid; align start
- s54: font 15px/20.25px w700 ls normal; color rgb(107, 95, 87); border 2px solid rgb(232, 226, 220); radius 18px; pad 14px; display block; align center
- s55: font 34px/37.4px w800 ls normal; color rgb(29, 10, 3); display block; align center
- s56: font 14px/18.9px w600 ls normal; color rgb(179, 38, 30); margin 10px 0px 0px; display block; align center
- s57: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); pad 10px 16px; display block; align start
- s58: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 8px; display grid; align start
- s59: font 15px/18px w600 ls normal; color rgb(29, 10, 3); border 1px solid rgb(232, 226, 220); radius 14px; pad 4px 8px; display block; align center
- s60: font 15px/20.25px w700 ls normal; color rgb(255, 255, 255); bg rgb(29, 10, 3); radius 14px; display block; align center
- s61: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); radius 22px 22px 0px 0px; pad 16px; gap 10px; display flex; align start
- s62: font 19px/25.65px w700 ls normal; color rgb(29, 10, 3); display flex; align start
- s63: font 19px/25.65px w600 ls normal; color rgb(185, 72, 26); display flex; align left
- s64: font 15px/20.25px w400 ls normal; color rgb(29, 10, 3); gap 7px; display grid; align start
- s65: font 15px/20.25px w600 ls normal; color rgb(29, 10, 3); bg rgb(255, 255, 255); border 1px solid rgb(185, 173, 162); radius 12px; pad 12px; display block; align start
- s66: font 13px/17.55px w400 ls normal; color rgb(179, 38, 30); display block; align start
- s67: font 13px/17.55px w600 ls normal; color rgb(23, 113, 58); bg rgb(230, 244, 234); border 1px solid rgb(230, 244, 234); radius 99px; pad 8px 6px; display block; align center
- s68: font 34px/45.9px w400 ls normal; color rgb(255, 255, 255); radius 12px; display flex; align start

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

## ev-v-desc-every

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- div.ai @ 0,57,390,58 s7
- button "✨ Write it for me" @ 14,67,177,48 s8
- button "🧹 Tidy my words" @ 199,67,177,48 s8
- div.msg @ 0,115,390,6 s9
- textarea "Two classes, then social." @ 0,121,390,723 s10

## ev-v-desc-empty

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s8
- button "🧹 Tidy my words" @ 199,92.5,177,48 s11
- div.msg @ 0,140.5,390,23.5 s9
- span "To tidy, type or paste something first." @ 16,146.5,229.1,17.5 s12
- textarea "Two classes, then social." @ 0,164.1,390,679.9 s10

## ev-v-desc-writing

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s11
- button "🧹 Tidy my words" @ 199,92.5,177,48 s11
- div.msg @ 0,140.5,390,23.5 s9
- span "Writing …" @ 16,146.5,58.5,17.5 s12
- textarea "Two classes, then social." @ 0,164.1,390,679.9 s10

## ev-v-desc-written

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s8
- button "🧹 Tidy my words" @ 199,92.5,177,48 s8
- div.msg @ 0,140.5,390,46 s9
- span "Written from what is on this event. Check it." @ 16,149,229.7,35.1 s12
- button "Put my words back" @ 253.7,146.5,120.3,40 s13
- textarea "Two classes, then social." @ 0,186.5,390,657.5 s10

## ev-v-desc-tidying

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s11
- button "🧹 Tidy my words" @ 199,92.5,177,48 s11
- div.msg @ 0,140.5,390,23.5 s9
- span "Tidying …" @ 16,146.5,60.6,17.5 s12
- textarea "Two classes, then social." @ 0,164.1,390,679.9 s10

## ev-v-desc-tidied

- div.sheet.full @ 0,0,390,844 s1
- header @ 0,0,390,57 s2
- button.x "×" @ 0,0,64,56 s3
- b "Description" @ 72,15.8,185.4,24.3 s4
- button "Publish change" @ 265.4,0,112.6,56 s5
- p.why "This changes Fri 11 Dec only." @ 0,57,390,25.5 s6
- div.ai @ 0,82.5,390,58 s7
- button "✨ Write it for me" @ 14,92.5,177,48 s8
- button "🧹 Tidy my words" @ 199,92.5,177,48 s8
- div.msg @ 0,140.5,390,46 s9
- span "Spaced out. Check it." @ 16,157.8,131.6,17.5 s12
- button "Put my words back" @ 253.7,146.5,120.3,40 s13
- textarea "Two classes, then social." @ 0,186.5,390,657.5 s10

## ev-v-desc-undone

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
- div.links "✓ 2 links. Dancers can tap them." @ 0,810.5,390,33.5 s14

## ev-v-desc-saved

- div.scroll @ 0,0,390,771 s15
- div.nav @ 16,10,358,40 s16
- button.link "‹ My events" @ 16,10,85.2,40 s17
- span.live "Live" @ 329.8,17.9,44.2,24.2 s18
- div.date @ 16,52,358,47.2 s19
- button.arrow "‹" @ 16,53.6,44,44 s20
- div @ 68,52,254,47.2 s21
- strong "Fri 11 Dec" @ 68,52,254,31 s22
- small "Bachata Fridays" @ 149.7,83,90.6,15 s23
- button.arrow "›" @ 330,53.6,44,44 s24
- div.note "Live now for Fri 11 Dec." @ 16,113.2,358,40.3 s25
- div.slot @ 16,165.5,358,113.8 s26
- time "8pm" @ 16,165.5,46,113.8 s27
- div.cols @ 70,165.5,304,107.8 s28
- div.block @ 70,165.5,304,107.8 s29
- button.open @ 82,175.5,280,39.8 s30
- b "Beginners class" @ 82,175.5,280,21.6 s31
- small "to 9pm · Beginner" @ 82,199.1,280,16.2 s32
- div.pills @ 82,223.3,280,40 s33
- span "Ana" @ 82,223.3,80.3,40 s34
- i.face "A" @ 87,228.3,30,30 s35
- span "Marco" @ 168.3,223.3,142.4,40 s34
- i.face "M" @ 173.3,228.3,30,30 s35
- small "Invited" @ 258.7,235.2,40.1,16.2 s36
- div.slot @ 16,279.3,358,159.8 s26
- time "9pm" @ 16,279.3,46,159.8 s27
- div.cols @ 70,279.3,304,153.8 s28
- div.block @ 70,279.3,304,153.8 s29
- button.open @ 82,289.3,280,39.8 s30
- b "Improvers class" @ 82,289.3,280,21.6 s31
- small "to 10pm · Improver" @ 82,312.9,280,16.2 s32
- div.pills @ 82,337,280,86 s33
- span "Sofia" @ 82,337,164.3,40 s34
- i.face "S" @ 87,342,30,30 s35
- small "Not claimed" @ 164.4,349,69.9,16.2 s36
- span "James" @ 82,383,148.7,40 s34
- i.face "J" @ 87,388,30,30 s35
- small "Expired" @ 174.3,395,44.4,16.2 s36
- div.slot @ 16,439,358,134 s26
- time "10pm" @ 16,439,46,134 s27
- div.cols @ 70,439,304,128 s28
- div.block.party @ 70,439,304,128 s37
- button.open @ 82,449,280,60 s38
- b "Social" @ 82,449,280,21.6 s39
- small "to 2am" @ 82,472.6,280,16.2 s32
- div.pills @ 82,517,280,40 s40
- span "DJ Leo" @ 82,517,99.5,40 s34
- i.face "DL" @ 87,522,30,30 s35
- div.slot.last @ 16,573,358,17.5 s26
- time "2am" @ 16,573,46,17.5 s41
- span @ 70,573,304,17.5 s42
- button.add "+ Add a class or party" @ 16,598.6,358,48 s43
- div.chips.facts @ 16,650.6,358,86 s44
- button "Venue" @ 16,650.6,116.7,40 s45
- button "Tickets" @ 136.7,650.6,116.7,40 s45
- button "Flyer" @ 257.3,650.6,116.7,40 s45
- button "Video" @ 16,696.6,177,40 s45
- button "Description" @ 197,696.6,177,40 s45
- button.row @ 16,748.6,358,56 s46
- span @ 32,761.6,308.3,30 s47
- span @ 32,761.6,244.3,30 s48
- i.face "A" @ 32,761.6,30,30 s49
- i.face "B" @ 54,761.6,30,30 s50
- i.face "C" @ 76,761.6,30,30 s50
- i.face "+2" @ 98,761.6,30,30 s50
- b "5 going" @ 286.3,766.5,54,20.3 s51
- i "›" @ 350.3,763.1,7.7,27 s52
- div.tiles.three @ 16,816.6,358,109.9 s53
- button "Sold" @ 16,816.6,114,109.9 s54
- b "12" @ 32,842.7,82,37.4 s55
- button "Guests" @ 138,816.6,114,109.9 s54
- b "4" @ 154,842.7,82,37.4 s55
- button "In the raffle" @ 260,816.6,114,109.9 s54
- b "12" @ 276,832.6,82,37.4 s55
- button.quiet "Cancel Fri 11 Dec" @ 16,936.5,358,44 s56
- div.foot @ 0,771,390,73 s57
- div @ 16,782,358,52 s58
- button.ghost "See it as dancers see it" @ 16,782,175,52 s59
- button.main "Share Fri 11 Dec" @ 199,782,175,52 s60

## ev-v-video

- div.sheet @ 0,592.9,390,251.1 s61
- header "Video" @ 16,608.9,358,40 s62
- button.link "Close" @ 321.8,608.9,52.2,40 s63
- button.main "⬆ Upload from my phone" @ 16,658.9,358,52 s60
- div.linkrow @ 16,720.9,358,52 s64
- input @ 16,720.9,273,52 s65
- button.main "Add" @ 296,720.9,78,52 s60
- p.why "YouTube or Vimeo link, or a short clip up to 50 MB." @ 16,782.9,358,17.5 s12
- p.why "Same every week." @ 16,810.5,358,17.5 s12

## ev-v-video-instagram

- div.sheet @ 0,547.8,390,296.2 s61
- header "Video" @ 16,563.8,358,40 s62
- button.link "Close" @ 321.8,563.8,52.2,40 s63
- button.main "⬆ Upload from my phone" @ 16,613.8,358,52 s60
- div.linkrow @ 16,675.8,358,52 s64
- input @ 16,675.8,273,52 s65
- button.main "Add" @ 296,675.8,78,52 s60
- p.why "Instagram and TikTok links do not play here. Upload the video instead." @ 16,737.8,358,35.1 s66
- p.why "YouTube or Vimeo link, or a short clip up to 50 MB." @ 16,782.9,358,17.5 s12
- p.why "Same every week." @ 16,810.5,358,17.5 s12

## ev-v-video-badlink

- div.sheet @ 0,565.4,390,278.6 s61
- header "Video" @ 16,581.4,358,40 s62
- button.link "Close" @ 321.8,581.4,52.2,40 s63
- button.main "⬆ Upload from my phone" @ 16,631.4,358,52 s60
- div.linkrow @ 16,693.4,358,52 s64
- input @ 16,693.4,273,52 s65
- button.main "Add" @ 296,693.4,78,52 s60
- p.why "Paste a YouTube or Vimeo link." @ 16,755.4,358,17.5 s66
- p.why "YouTube or Vimeo link, or a short clip up to 50 MB." @ 16,782.9,358,17.5 s12
- p.why "Same every week." @ 16,810.5,358,17.5 s12

## ev-v-video-added

- div.scroll @ 0,0,390,771 s15
- div.nav @ 16,10,358,40 s16
- button.link "‹ My events" @ 16,10,85.2,40 s17
- span.live "Live" @ 329.8,17.9,44.2,24.2 s18
- div.date @ 16,52,358,47.2 s19
- button.arrow "‹" @ 16,53.6,44,44 s20
- div @ 68,52,254,47.2 s21
- strong "Fri 11 Dec" @ 68,52,254,31 s22
- small "Bachata Fridays" @ 149.7,83,90.6,15 s23
- button.arrow "›" @ 330,53.6,44,44 s24
- div.note "Video is on every date." @ 16,113.2,358,40.3 s25
- div.slot @ 16,165.5,358,113.8 s26
- time "8pm" @ 16,165.5,46,113.8 s27
- div.cols @ 70,165.5,304,107.8 s28
- div.block @ 70,165.5,304,107.8 s29
- button.open @ 82,175.5,280,39.8 s30
- b "Beginners class" @ 82,175.5,280,21.6 s31
- small "to 9pm · Beginner" @ 82,199.1,280,16.2 s32
- div.pills @ 82,223.3,280,40 s33
- span "Ana" @ 82,223.3,80.3,40 s34
- i.face "A" @ 87,228.3,30,30 s35
- span "Marco" @ 168.3,223.3,142.4,40 s34
- i.face "M" @ 173.3,228.3,30,30 s35
- small "Invited" @ 258.7,235.2,40.1,16.2 s36
- div.slot @ 16,279.3,358,159.8 s26
- time "9pm" @ 16,279.3,46,159.8 s27
- div.cols @ 70,279.3,304,153.8 s28
- div.block @ 70,279.3,304,153.8 s29
- button.open @ 82,289.3,280,39.8 s30
- b "Improvers class" @ 82,289.3,280,21.6 s31
- small "to 10pm · Improver" @ 82,312.9,280,16.2 s32
- div.pills @ 82,337,280,86 s33
- span "Sofia" @ 82,337,164.3,40 s34
- i.face "S" @ 87,342,30,30 s35
- small "Not claimed" @ 164.4,349,69.9,16.2 s36
- span "James" @ 82,383,148.7,40 s34
- i.face "J" @ 87,388,30,30 s35
- small "Expired" @ 174.3,395,44.4,16.2 s36
- div.slot @ 16,439,358,134 s26
- time "10pm" @ 16,439,46,134 s27
- div.cols @ 70,439,304,128 s28
- div.block.party @ 70,439,304,128 s37
- button.open @ 82,449,280,60 s38
- b "Social" @ 82,449,280,21.6 s39
- small "to 2am" @ 82,472.6,280,16.2 s32
- div.pills @ 82,517,280,40 s40
- span "DJ Leo" @ 82,517,99.5,40 s34
- i.face "DL" @ 87,522,30,30 s35
- div.slot.last @ 16,573,358,17.5 s26
- time "2am" @ 16,573,46,17.5 s41
- span @ 70,573,304,17.5 s42
- button.add "+ Add a class or party" @ 16,598.6,358,48 s43
- div.chips.facts @ 16,650.6,358,86 s44
- button "Venue" @ 16,650.6,116.7,40 s45
- button "Tickets" @ 136.7,650.6,116.7,40 s45
- button "Flyer" @ 257.3,650.6,116.7,40 s45
- button.done "✓ Video" @ 16,696.6,177,40 s67
- button "Description" @ 197,696.6,177,40 s45
- button.row @ 16,748.6,358,56 s46
- span @ 32,761.6,308.3,30 s47
- span @ 32,761.6,244.3,30 s48
- i.face "A" @ 32,761.6,30,30 s49
- i.face "B" @ 54,761.6,30,30 s50
- i.face "C" @ 76,761.6,30,30 s50
- i.face "+2" @ 98,761.6,30,30 s50
- b "5 going" @ 286.3,766.5,54,20.3 s51
- i "›" @ 350.3,763.1,7.7,27 s52
- div.tiles.three @ 16,816.6,358,109.9 s53
- button "Sold" @ 16,816.6,114,109.9 s54
- b "12" @ 32,842.7,82,37.4 s55
- button "Guests" @ 138,816.6,114,109.9 s54
- b "4" @ 154,842.7,82,37.4 s55
- button "In the raffle" @ 260,816.6,114,109.9 s54
- b "12" @ 276,832.6,82,37.4 s55
- button.quiet "Cancel Fri 11 Dec" @ 16,936.5,358,44 s56
- div.foot @ 0,771,390,73 s57
- div @ 16,782,358,52 s58
- button.ghost "See it as dancers see it" @ 16,782,175,52 s59
- button.main "Share Fri 11 Dec" @ 199,782,175,52 s60

## ev-v-video-has

- div.sheet @ 0,428.5,390,415.5 s61
- header "Video" @ 16,444.5,358,40 s62
- button.link "Close" @ 321.8,444.5,52.2,40 s63
- div.preview "▶" @ 16,494.5,358,180 s68
- button.main "Upload a different one" @ 16,684.5,358,52 s60
- button.quiet "Remove video" @ 16,756.5,358,44 s56
- p.why "Same every week." @ 16,810.5,358,17.5 s12

## ev-v-video-removed

- div.sheet @ 0,592.9,390,251.1 s61
- header "Video" @ 16,608.9,358,40 s62
- button.link "Close" @ 321.8,608.9,52.2,40 s63
- button.main "⬆ Upload from my phone" @ 16,658.9,358,52 s60
- div.linkrow @ 16,720.9,358,52 s64
- input @ 16,720.9,273,52 s65
- button.main "Add" @ 296,720.9,78,52 s60
- p.why "YouTube or Vimeo link, or a short clip up to 50 MB." @ 16,782.9,358,17.5 s12
- p.why "Same every week." @ 16,810.5,358,17.5 s12
