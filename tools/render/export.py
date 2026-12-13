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
  'pecvd-rate': ['pe_overview','pe_hero','pe_rf','pe_match','pe_sh_dirty','pe_sh_clean','pe_rf_ok'],
  'pecvd-particle': ['pe_overview','pe_hero','pe_sh_dirty','pp_rps','pp_wall_dirty','pp_wall_clean','pp_rps_ok'],
  'ald-purge': ['ald_overview','ald_valves_ok','ald_disp_ok','ap_mfc','ap_mfc_ok'],
  'll': ['ll_closed','ll_disp','ll_lid','ll_lid_clean','ll_disp_ok'],
  'cooling': ['cw_disp','cw_panel','cw_open','cw_open_clean','cw_panel_ok','cw_disp_ok'],
  'cryo': ['overview','cr_hot','regen','cr_ror','cr_relief','cr_relief_ok','cr_ror_ok','cr_ok'],
  'target': ['overview','tg_disp','lid_open','tg_worn','tg_new','tg_burn','tg_disp_ok'],
  'he': ['overview','he_disp','he_dirty','he_clean','he_disp_ok','hero'],
    'ald-canister': ['can_low','can_capped','can_new','can_ok'],
    'pecvd-pressure': ['pe_overview','tv_disp','tv_dirty','tv_clean','tv_disp_ok','pe_hero'],
    'pecvd-heater': ['pe_overview','ht_disp','ht_bad','ht_fixed','ht_disp_ok','pe_hero'],
    'pecvd-rfconn': ['pe_overview','rc_disp','rc_bad','rc_ok','rc_disp_ok','pe_hero'],
    'pvd-clamp': ['overview','cl_disp','cl_bad','cl_new','cl_disp_ok','hero'],
    'pvd-shutter': ['overview','sd_disp','sd_bad','sd_new','sd_disp_ok','hero'],
    'pecvd-purgen2': ['pe_overview','pr_disp','pr_bad','pr_new','pr_disp_ok','pe_hero'],
    'ald-showerhead': ['ald_overview','hd_disp','hd_bad','hd_new','hd_disp_ok'],
    'pecvd-bellows': ['pe_overview','bw_disp','bw_bad','bw_new','bw_disp_ok','pe_hero'],
    'pvd-hvconn': ['overview','kc_disp','kc_bad','kc_new','kc_disp_ok','hero'],
    'ald-solenoid': ['ald_overview','sn_disp','sn_bad','sn_new','sn_disp_ok'],
    'pvd-blade': ['overview','eb_disp','eb_bad','eb_new','eb_disp_ok','hero'],
    'pvd-mapsensor': ['ms_ll','ms_disp','ms_bad','ms_new','ms_disp_ok','hero'],
    'pecvd-rpswater': ['pe_overview','wf_disp','wf_bad','wf_new','wf_disp_ok','pe_hero'],
    'pecvd-rfgen': ['pe_overview','rg_disp','rg_bad','rg_new','rg_disp_ok','pe_hero'],
    'ald-valve': ['ald_overview','dv_disp','dv_bad','dv_new','dv_disp_ok'],
    'ald-heatertc': ['ald_overview','tc_disp','tc_bad','tc_new','tc_disp_ok'],
    'pecvd-epd': ['pe_overview','ep_disp','ep_bad','ep_new','ep_disp_ok','pe_hero'],
    'ald-purifier': ['ald_overview','gp_disp','gp_bad','gp_new','gp_disp_ok'],
    'pecvd-tunecap': ['pe_overview','vc_disp','vc_bad','vc_new','vc_disp_ok','pe_hero'],
    'degas': ['overview','dg_disp','dg_bad','dg_new','dg_disp_ok','hero'],
    'ald-ozone': ['ald_overview','oz_disp','oz_bad','oz_new','oz_disp_ok'],
    'pecvd-gndstrap': ['pe_overview','gs_disp','gs_bad','gs_new','gs_disp_ok','pe_hero'],
    'vent': ['overview','vd_disp','vd_bad','vd_new','vd_disp_ok','hero'],
    'ald-cmzero': ['ald_overview','zm_disp','zm_bad','zm_new','zm_disp_ok'],
    'pecvd-mfc': ['pe_overview','mf_disp','mf_bad','mf_new','mf_disp_ok','pe_hero'],
    'gateseal': ['overview','gate','gv_disp','gv_bad','gv_new','gv_disp_ok','hero'],
    'iongauge': ['overview','ig_disp','ig_bad','ig_new','ig_disp_ok','hero'],
    'pecvd-liftpin': ['pe_overview','lp_disp','lp_tilt','lp_pin','lp_ok','lp_disp_ok'],
    'ald-trap': ['ald_overview','tp_disp','tp_trap','tp_dirty','tp_clean','tp_disp_ok'],
    'cda': ['overview','cd_disp','cd_bad','cd_ok','cd_disp_ok','hero'],
    'interlock': ['overview','il_disp','il_bad','il_ok','il_disp_ok','hero'],
    'ald-lineheater': ['ald_overview','lh_disp','lh_gap','lh_fixed','lh_disp_ok'],
  'slit': ['overview','sv_disp','sv_close','sv_close_ok','sv_disp_ok'],
  'ald-gpc': ['ald_overview','ald_valves','ald_disp','ald_canister','ald_valve_off','ald_valves_ok','ald_disp_ok'],
}
# 데이터 파일 이름이 sim-pvd-<편>-data.js 꼴이 아닌 편 (PECVD 편부터)
FILE={'pecvd-rate': 'sim-pecvd-rate-data.js', 'ald-gpc': 'sim-ald-gpc-data.js', 'pecvd-particle': 'sim-pecvd-particle-data.js', 'ald-purge': 'sim-ald-purge-data.js', 'ald-canister': 'sim-ald-canister-data.js', 'pecvd-pressure': 'sim-pecvd-pressure-data.js', 'pecvd-heater': 'sim-pecvd-heater-data.js', 'ald-lineheater': 'sim-ald-lineheater-data.js', 'pecvd-rfconn': 'sim-pecvd-rfconn-data.js', 'ald-trap': 'sim-ald-trap-data.js', 'pecvd-liftpin': 'sim-pecvd-liftpin-data.js', 'pecvd-mfc': 'sim-pecvd-mfc-data.js', 'ald-cmzero': 'sim-ald-cmzero-data.js', 'pecvd-gndstrap': 'sim-pecvd-gndstrap-data.js', 'ald-ozone': 'sim-ald-ozone-data.js', 'pecvd-tunecap': 'sim-pecvd-tunecap-data.js', 'ald-purifier': 'sim-ald-purifier-data.js', 'pecvd-epd': 'sim-pecvd-epd-data.js', 'ald-heatertc': 'sim-ald-heatertc-data.js', 'pecvd-rpswater': 'sim-pecvd-rpswater-data.js', 'pvd-clamp': 'sim-pvd-clamp-data.js', 'ald-valve': 'sim-ald-valve-data.js', 'pecvd-rfgen': 'sim-pecvd-rfgen-data.js', 'pvd-blade': 'sim-pvd-blade-data.js', 'pvd-mapsensor': 'sim-pvd-mapsensor-data.js', 'pvd-shutter': 'sim-pvd-shutter-data.js', 'pecvd-purgen2': 'sim-pecvd-purgen2-data.js', 'ald-showerhead': 'sim-ald-showerhead-data.js', 'pecvd-bellows': 'sim-pecvd-bellows-data.js', 'ald-solenoid': 'sim-ald-solenoid-data.js', 'pvd-hvconn': 'sim-pvd-hvconn-data.js'}
# 그림 폴더(7편 pp_ 장면도 pecvd 폴더): 재생기가 시나리오 id 앞부분(pvd, pecvd, ald)으로 폴더를 고르므로 pe_ 장면은 img/sim/pecvd, ald_ 장면은 img/sim/ald 로
def dir_of(n):
    d=f'{REPO}/img/sim/pecvd' if n.startswith(('pe_', 'pp_', 'tv_', 'ht_', 'rc_', 'lp_', 'mf_', 'gs_', 'vc_', 'ep_', 'wf_', 'rg_', 'pr_', 'bw_')) else f'{REPO}/img/sim/ald' if n.startswith(('ald_', 'ap_', 'can_', 'lh_', 'tp_', 'zm_', 'oz_', 'gp_', 'tc_', 'dv_', 'hd_', 'sn_')) else dst
    os.makedirs(d, exist_ok=True); return d
names=sorted({n for v in SCEN.values() for n in v if os.path.exists(f'{OUT}/{n}.png')})
pts={}
for n in names:
    im=Image.open(f'{OUT}/{n}.png').convert('RGB')
    d=dir_of(n)
    im.save(f'{d}/{n}-1600.webp', 'WEBP', quality=84, method=6)
    im.resize((960,540), Image.LANCZOS).save(f'{d}/{n}-960.webp', 'WEBP', quality=80, method=6)
    j=json.load(open(f'{OUT}/{n}.json'))
    pts[n]={k:[v[0],v[1]] for k,v in j.items() if v[2]>0 and 0.03<v[0]<0.97 and 0.03<v[1]<0.97}
# 리드에 붙은 부품(타깃·노듈)과 실드 조각은 계산 위치가 어긋나 그림에서 직접 잰 값으로 덮어씀 (0~1, 왼쪽 위 기준)
FIX={
  'ep_bad': {'ep_oring': [0.845, 0.60]},
  'arc_target': {'target_face': [0.61, 0.64], 'nodule': [0.67, 0.31]},
  'arc_shield': {'shield_flake': [0.34, 0.38]},
  'unif_target': {'erosion_ring': [0.50, 0.70], 'erosion_deep': [0.67, 0.37]},
  'dechuck_stuck': {'wafer_edge': [0.22, 0.55], 'lift_pin': [0.47, 0.73]},
  'dechuck_ok': {'lift_pin': [0.50, 0.73]},
  'dechuck_esc': {'esc_surface': [0.82, 0.62]},
  'dechuck_esc_clean': {'esc_surface': [0.82, 0.62]},
  'pe_sh_dirty': {'sh_edge': [0.66, 0.32], 'sh_face': [0.46, 0.50]},
  'pe_sh_clean': {'sh_face': [0.46, 0.50]},
  'pp_wall_dirty': {'shield_flake': [0.27, 0.45]},
  'pp_wall_clean': {'shield_flake': [0.27, 0.45]},
}
for n, d in FIX.items():
    if n in pts: pts[n].update(d)
for key, use in SCEN.items():
    p=f"{REPO}/js/guide/{FILE.get(key, f'sim-pvd-{key}-data.js')}"
    if not os.path.exists(p): continue
    s=open(p).read()
    sub={n:pts[n] for n in use if n in pts}
    s=re.sub(r'points: \{.*?\}\n\};', lambda m: 'points: '+json.dumps(sub, ensure_ascii=False)+'\n};', s, flags=re.S)
    open(p,'w').write(s)
for n in names: print(n, os.path.getsize(f'{dir_of(n)}/{n}-1600.webp')//1024, 'KB')
