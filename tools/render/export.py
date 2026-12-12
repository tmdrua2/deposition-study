# png -> webp (1600, 960) + hotspot points into the data file
import json, os, re, sys
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE,'out')
# 저장소 위치: 기본은 tools/render 의 두 단계 위, 다른 곳에서 돌리면 SIM_REPO 로 지정
REPO=os.environ.get('SIM_REPO', os.path.abspath(os.path.join(HERE,'..','..')))
dst=f'{REPO}/img/sim/pvd'; os.makedirs(dst, exist_ok=True)
# 편마다 쓰는 장면 (표시 점은 그 편 데이터 파일에만 넣음)
SCEN={
  'vacuum': ['overview','gate','cryo','leak','leak_tip','lid_open','regen','hero'],
  'arc':    ['overview','hero','arc_psu','lid_open','arc_target','arc_shield'],
  'unif':   ['overview','hero','unif_magnet','unif_magnet_ok','lid_open','unif_target'],
  'dechuck': ['overview','hero','lid_open','dechuck_stuck','dechuck_esc','dechuck_esc_clean','dechuck_ok'],
}
names=sorted({n for v in SCEN.values() for n in v if os.path.exists(f'{OUT}/{n}.png')})
pts={}
for n in names:
    im=Image.open(f'{OUT}/{n}.png').convert('RGB')
    im.save(f'{dst}/{n}-1600.webp', 'WEBP', quality=84, method=6)
    im.resize((960,540), Image.LANCZOS).save(f'{dst}/{n}-960.webp', 'WEBP', quality=80, method=6)
    j=json.load(open(f'{OUT}/{n}.json'))
    pts[n]={k:[v[0],v[1]] for k,v in j.items() if v[2]>0 and 0.03<v[0]<0.97 and 0.03<v[1]<0.97}
# 리드에 붙은 부품(타깃·노듈)과 실드 조각은 계산 위치가 어긋나 그림에서 직접 잰 값으로 덮어씀 (0~1, 왼쪽 위 기준)
FIX={
  'arc_target': {'target_face': [0.61, 0.64], 'nodule': [0.67, 0.31]},
  'arc_shield': {'shield_flake': [0.34, 0.38]},
  'unif_target': {'erosion_ring': [0.50, 0.70], 'erosion_deep': [0.67, 0.37]},
  'dechuck_stuck': {'wafer_edge': [0.22, 0.55], 'lift_pin': [0.47, 0.73]},
  'dechuck_ok': {'lift_pin': [0.50, 0.73]},
  'dechuck_esc': {'esc_surface': [0.82, 0.62]},
  'dechuck_esc_clean': {'esc_surface': [0.82, 0.62]},
}
for n, d in FIX.items():
    if n in pts: pts[n].update(d)
for key, use in SCEN.items():
    p=f'{REPO}/js/guide/sim-pvd-{key}-data.js'
    if not os.path.exists(p): continue
    s=open(p).read()
    sub={n:pts[n] for n in use if n in pts}
    s=re.sub(r'points: \{.*?\}\n\};', lambda m: 'points: '+json.dumps(sub, ensure_ascii=False)+'\n};', s, flags=re.S)
    open(p,'w').write(s)
for n in names: print(n, os.path.getsize(f'{dst}/{n}-1600.webp')//1024, 'KB')
