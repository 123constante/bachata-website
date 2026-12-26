import sys
from PIL import Image, ImageDraw
out,d,nums=sys.argv[1],sys.argv[2],[int(x) for x in sys.argv[3:]]
W=300
ims=[]
for n in nums:
    i=Image.open(f'{d}/{n}.png').convert('RGB'); i=i.resize((W,round(i.height*W/i.width))).crop((0,0,W,700)); ims.append((n,i))
cols=min(5,len(ims)); rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(cols*(W+10),rows*720),'#777')
for k,(n,i) in enumerate(ims):
    x,y=(k%cols)*(W+10),(k//cols)*720
    s.paste(i,(x,y+20)); ImageDraw.Draw(s).text((x+4,y+4),str(n),fill='white')
s.save(out)
