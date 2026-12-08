
from PIL import Image, ImageDraw
def icon(n):
    s=n*4
    im=Image.new("RGBA",(s,s),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.rounded_rectangle((0,0,s-1,s-1),radius=int(s*0.22),fill=(249,248,245,255),outline=(204,209,209,255),width=max(2,s//32))
    pad=s*0.16
    # two timelines: blue (them), rust (you), with a dashed remainder
    y1,y2=s*0.38,s*0.64
    d.line((pad,y1,s-pad,y1),fill=(40,90,130,255),width=int(s*0.07))
    d.line((pad,y2,s*0.58,y2),fill=(176,82,53,255),width=int(s*0.07))
    x=s*0.64
    while x<s-pad:
        d.line((x,y2,x+s*0.05,y2),fill=(176,82,53,200),width=int(s*0.05)); x+=s*0.1
    r=s*0.07
    for cx in (s*0.34,s*0.78): d.ellipse((cx-r,y1-r,cx+r,y1+r),fill=(40,90,130,255))
    cx=s*0.58; d.ellipse((cx-r*1.2,y2-r*1.2,cx+r*1.2,y2+r*1.2),fill=(249,248,245,255),outline=(176,82,53,255),width=max(2,s//28))
    im.resize((n,n),Image.LANCZOS).save(f"icons/icon{n}.png")
import os; os.makedirs("icons",exist_ok=True)
for n in (16,32,48,128): icon(n)
