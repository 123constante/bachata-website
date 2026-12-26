import sys
from PIL import Image, ImageDraw
d=sys.argv[1]
def sheet(out,keys):
    W=300;H=650
    s=Image.new('RGB',(5*(W+10),((len(keys)+4)//5)*(H+20)),'#777')
    for i,k in enumerate(keys):
        im=Image.open(f'{d}/k-{k}.png').convert('RGB').resize((W,H))
        x,y=(i%5)*(W+10),(i//5)*(H+20); s.paste(im,(x,y+20)); ImageDraw.Draw(s).text((x+4,y+4),k,fill='white')
    s.save(f'{d}/{out}')
sheet('n1.png','every all edit settings home events details adddate new create dates history organisers prices raffle'.split())
sheet('n2.png','tickets shtickets door whoin compare you page team teamadd doorinvite handover account help getpaid switch'.split())
sheet('n3.png','addpage oneoff course festival price'.split())
