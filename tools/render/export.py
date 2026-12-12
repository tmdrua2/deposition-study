# png -> webp (1600, 960) + hotspot points into the data file
import json, os, re, sys
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE,'out')
# 저장소 위치: 기본은 tools/render 의 두 단계 위, 다른 곳에서 돌리면 SIM_REPO 로 지정
REPO=os.environ.get('SIM_REPO', os.path.abspath(os.path.join(HERE,'..','..')))
dst=f'{REPO}/img/sim/pvd'; os.makedirs(dst, exist_ok=True)
names=[n for n in ['overview','gate','cryo','leak','leak_tip','lid_open','regen','hero'] if os.path.exists(f'{OUT}/{n}.png')]
pts={}
for n in names:
    im=Image.open(f'{OUT}/{n}.png').convert('RGB')
    im.save(f'{dst}/{n}-1600.webp', 'WEBP', quality=84, method=6)
    im.resize((960,540), Image.LANCZOS).save(f'{dst}/{n}-960.webp', 'WEBP', quality=80, method=6)
    j=json.load(open(f'{OUT}/{n}.json'))
    pts[n]={k:[v[0],v[1]] for k,v in j.items() if v[2]>0 and 0.03<v[0]<0.97 and 0.03<v[1]<0.97}
p=f'{REPO}/js/guide/sim-pvd-vacuum-data.js'; s=open(p).read()
s=re.sub(r'points: \{.*?\}\n\};', 'points: '+json.dumps(pts, ensure_ascii=False)+'\n};', s, flags=re.S)
open(p,'w').write(s)
for n in names: print(n, os.path.getsize(f'{dst}/{n}-1600.webp')//1024, 'KB')
