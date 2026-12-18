import sys, json, math, os
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from PIL import Image, ImageDraw, ImageFont
import scene as S

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
os.makedirs(OUT, exist_ok=True)
MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
MONOB = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'

def screen_tex(path, w, h, lines, bg=(8, 14, 12), fg=(120, 255, 170), bar=None):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    y = int(h * 0.08)
    for txt, size, col, bold in lines:
        f = ImageFont.truetype(MONOB if bold else MONO, size)
        d.text((int(w * 0.06), y), txt, font=f, fill=col or fg); y += int(size * 1.35)
    if bar is not None:
        bw = int(w * 0.88); x0 = int(w * 0.06); y0 = h - int(h * 0.16)
        d.rectangle([x0, y0, x0 + bw, y0 + int(h * 0.07)], outline=(60, 90, 80), width=2)
        d.rectangle([x0 + 3, y0 + 3, x0 + 3 + int((bw - 6) * bar), y0 + int(h * 0.07) - 3], fill=(255, 170, 40) if bar > 0.5 else fg)
    im.save(path)

SHOTS = {
    # name: state, camera(loc,target,lens,fstop), extras
    'hero':      dict(st={'plasma': True}, cam=((0.55, -3.0, 1.50), (-0.05, 0.0, 1.20), 38, 5.6)),
    'overview':  dict(st={}, cam=((0.55, -3.0, 1.50), (-0.05, 0.0, 1.20), 38, 8.0)),
    'gate':      dict(st={'gate_closed': True}, cam=((0.80, -0.95, 1.50), (0.52, 0.0, 1.32), 50, 4.0)),
    'cryo':      dict(st={'cryo_disp': ('65 K', '13 K', False)}, cam=((1.85, -0.70, 1.22), (1.10, 0.0, 1.07), 55, 5.0)),
    'leak':      dict(st={'gate_closed': True}, room={'leak_detector': True, 'spray': True}, ld=('5.0E-08', 0.78, True),
                      cam=((0.05, -2.45, 1.18), (-0.55, -0.45, 0.66), 30, 8.0)),
    'leak_tip':  dict(st={'gate_closed': True}, room={'leak_detector': True, 'spray': True}, ld=('5.0E-08', 0.78, True),
                      cam=((0.38, -1.30, 1.42), (-0.06, -0.52, 1.36), 42, 5.6)),
    'lid_open':  dict(st={'lid_open': -72}, cam=((-0.65, -1.45, 1.95), (0.0, 0.0, 1.25), 40, 6.0)),
    # ---- 2편: 아킹 ----
    'arc_psu':   dict(st={'plasma': True}, room={'psu': 'arc'}, psu_disp=('12.0', '471', '25.5', '1,284'),
                      cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'arc_target': dict(st={'lid_open': -72, 'nodules': True}, cam=((0.12, -0.72, 1.52), (0.0, 0.30, 1.74), 38, 5.6)),
    'arc_shield': dict(st={'lid_open': -72, 'nodules': True}, cam=((-0.35, -0.85, 1.85), (0.0, 0.02, 1.22), 45, 5.0)),
    'unif_magnet': dict(st={}, mag_disp=('38', '60'), cam=((0.30, -0.72, 1.93), (0.0, -0.04, 1.66), 45, 4.0)),
    'unif_magnet_ok': dict(st={}, mag_disp=('60', '60'), cam=((0.30, -0.72, 1.93), (0.0, -0.04, 1.66), 45, 4.0)),
    'unif_target': dict(st={'lid_open': -72, 'skew': True}, cam=((0.12, -0.72, 1.52), (0.0, 0.30, 1.74), 38, 5.6)),
    # ---- 4편: 디척 실패 ----
    'dechuck_stuck': dict(st={'lid_open': -72, 'wafer': 'stuck'}, cam=((-0.33, -0.17, 1.17), (0.0, 0.03, 1.085), 34, 5.6), exposure=-1.7),
    'dechuck_ok': dict(st={'lid_open': -72, 'wafer': 'lifted'}, cam=((-0.33, -0.17, 1.17), (0.0, 0.03, 1.085), 34, 5.6), exposure=-1.7),
    'dechuck_esc': dict(st={'lid_open': -72, 'wafer': 'empty'}, cam=((-0.20, -0.36, 1.30), (0.0, 0.03, 1.08), 34, 5.6), exposure=-1.7),
    'dechuck_esc_clean': dict(st={'lid_open': -72, 'wafer': 'clean'}, cam=((-0.20, -0.36, 1.30), (0.0, 0.03, 1.08), 34, 5.6), exposure=-1.7),
    # ---- 5편: PECVD 증착 속도 저하 ----
    'pe_overview': dict(st={'pecvd': True}, cam=((0.55, -3.0, 1.50), (-0.05, 0.0, 1.20), 38, 8.0)),
    'pe_hero':     dict(st={'pecvd': True, 'plasma': True}, cam=((0.55, -3.0, 1.50), (-0.05, 0.0, 1.20), 38, 5.6)),
    'pe_match':    dict(st={'pecvd': True, 'match_limit': True}, cam=((0.42, -0.95, 1.72), (0.0, 0.0, 1.50), 42, 4.5)),
    'pe_rf':       dict(st={'pecvd': True, 'plasma': True}, room={'psu': 'rf'}, rf_disp=('1000', '85', '62', '18'),
                        cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'pe_rf_ok':    dict(st={'pecvd': True, 'plasma': True}, room={'psu': 'rf'}, rf_disp=('1000', '4', '47', '35'),
                        cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'pe_sh_dirty': dict(st={'pecvd': True, 'lid_open': -72, 'sh_dirty': True}, cam=((0.12, -0.72, 1.52), (0.0, 0.30, 1.74), 38, 5.6)),
    'pe_sh_clean': dict(st={'pecvd': True, 'lid_open': -72}, cam=((0.12, -0.72, 1.52), (0.0, 0.30, 1.74), 38, 5.6)),
    # ---- 6편: ALD 사이클당 성장 저하 (2번 밸브 응답 느림)
    'ald_overview': dict(st={'ald': True}, cam=((0.55, -3.0, 1.50), (-0.05, 0.0, 1.20), 38, 8.0)),
    'ald_valves':   dict(st={'ald': True, 'valve_slow': 2}, cam=((0.30, -0.62, 1.66), (0.0, -0.06, 1.52), 50, 4.0)),
    'ald_valves_ok': dict(st={'ald': True}, cam=((0.30, -0.62, 1.66), (0.0, -0.06, 1.52), 50, 4.0)),
    'ald_valve_off': dict(st={'ald': True, 'valve_off': 2}, cam=((0.16, -0.42, 1.70), (-0.02, -0.06, 1.52), 50, 4.0)),
    'ald_disp':     dict(st={'ald': True}, room={'psu': 'ald'}, ald_disp=('V2', '41', '0.82'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'ald_disp_ok':  dict(st={'ald': True}, room={'psu': 'ald'}, ald_disp=('V2', '12', '1.02'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'ald_canister': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.36, -1.30, 0.82), (-1.55, 0.0, 0.48), 38, 5.0)),
    # ---- 7편: PECVD 파티클 증가 (원격 플라즈마 세정 출력 저하) ----
    'pp_rps':       dict(st={'pecvd': True}, room={'psu': 'rf'}, rps_disp=('4.1', '6.0', '3'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'pp_rps_ok':    dict(st={'pecvd': True}, room={'psu': 'rf'}, rps_disp=('6.0', '6.0', '0'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'pp_wall_dirty': dict(st={'pecvd': True, 'lid_open': -72, 'pe_flakes': True}, cam=((-0.35, -0.85, 1.85), (0.0, 0.02, 1.22), 45, 5.0)),
    'pp_wall_clean': dict(st={'pecvd': True, 'lid_open': -72}, cam=((-0.35, -0.85, 1.85), (0.0, 0.02, 1.22), 45, 5.0)),
    # ---- 8편: ALD 퍼지 부족 (퍼지 N2 MFC 유량 저하) ----
    'ap_mfc':       dict(st={'ald': True}, room={'psu': 'ald'}, mfc_disp=('186', '500', '1.18'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'ap_mfc_ok':    dict(st={'ald': True}, room={'psu': 'ald'}, mfc_disp=('499', '500', '1.02'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    # ---- 9편: 슬릿 밸브 열림 시간 초과 ----
    'sv_disp':      dict(st={'sv': 'fault'}, room={'psu': True}, sv_disp=('3.0', '2.0', 'OFF', 'ALARM'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'sv_disp_ok':   dict(st={'sv': 'ok'}, room={'psu': True}, sv_disp=('0.9', '2.0', 'ON', 'READY'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'sv_close':     dict(st={'sv': 'fault', 'cda': 0.55}, cam=((-0.33, -1.12, 1.26), (-0.72, -0.34, 1.12), 36, 9.0)),
    'sv_close_ok':  dict(st={'sv': 'ok', 'cda': 0.55}, cam=((-0.33, -1.12, 1.26), (-0.72, -0.34, 1.12), 36, 9.0)),
    # ---- 10편: 로드락 펌프 다운이 느릴 때 ----
    'cr_hot':       dict(st={'cryo_disp': ('78 K', '19 K', True)}, cam=((1.85, -0.70, 1.22), (1.10, 0.0, 1.07), 55, 5.0)),
    'cr_ror':       dict(st={'regen': True, 'gate_closed': True}, cryo_lines=[('ROR  FAIL', 72, (255, 190, 60), True), ('28 um/min', 72, (255, 190, 60), True)], cam=((1.85, -0.70, 1.22), (1.10, 0.0, 1.07), 55, 5.0)),
    'cr_relief':    dict(st={'gate_closed': True, 'relief': 'open_dirty'}, cam=((0.74, -0.38, 1.55), (0.80, 0.0, 1.245), 50, 6.0)),
    'cr_relief_ok': dict(st={'gate_closed': True, 'relief': 'open_clean'}, cam=((0.74, -0.38, 1.55), (0.80, 0.0, 1.245), 50, 6.0)),
    'cr_ror_ok':    dict(st={'regen': True, 'gate_closed': True}, cryo_lines=[('ROR  PASS', 72, (120, 255, 170), True), ('4 um/min', 72, (120, 255, 170), True)], cam=((1.85, -0.70, 1.22), (1.10, 0.0, 1.07), 55, 5.0)),
    'cr_ok':        dict(st={'cryo_disp': ('62 K', '12 K', False)}, cam=((1.85, -0.70, 1.22), (1.10, 0.0, 1.07), 55, 5.0)),
    'tg_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1 DC  TARGET LIFE', 34, (170, 200, 190), False), ('1,176 / 1,200 kWh', 76, (255, 180, 60), True), ('WARN 95%   STOP 100%', 40, (170, 200, 190), False), ('DEP RATE  -6 %', 60, (255, 180, 60), True)]),
    'tg_worn':    dict(st={'lid_open': -72, 'worn': True}, cam=((0.12, -0.72, 1.52), (0.0, 0.30, 1.74), 38, 5.6)),
    'tg_new':     dict(st={'lid_open': -72, 'new_target': True}, cam=((0.12, -0.72, 1.52), (0.0, 0.30, 1.74), 38, 5.6)),
    'tg_burn':    dict(st={'plasma': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('BURN-IN  STEP 3 / 6', 34, (170, 200, 190), False), ('3.0 kW   512 V', 80, (120, 255, 170), True), ('RAMP 0.5 kW / 10 min', 40, (170, 200, 190), False), ('ARC COUNT  37', 60, (255, 180, 60), True)]),
    'tg_disp_ok': dict(st={'plasma': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1 DC  TARGET LIFE', 34, (170, 200, 190), False), ('14 / 1,200 kWh', 76, (120, 255, 170), True), ('BURN-IN DONE', 40, (170, 200, 190), False), ('ARC COUNT  0', 60, (120, 255, 170), True)]),
    'tv_disp':    dict(st={'pecvd': True, 'plasma': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  CHAMBER PRESSURE', 34, (170, 200, 190), False), ('2.00 +/- 0.16 Torr', 62, (255, 180, 60), True), ('THROTTLE 31 - 47 %', 44, (170, 200, 190), False), ('LEARN  FAIL', 60, (255, 180, 60), True)]),
    'tv_dirty':   dict(st={'pecvd': True, 'tv': 'open_dirty'}, cam=((1.20, -0.36, 1.26), (0.74, 0.0, 1.10), 40, 4.5)),
    'tv_clean':   dict(st={'pecvd': True, 'tv': 'open_clean'}, cam=((1.20, -0.36, 1.26), (0.74, 0.0, 1.10), 40, 4.5)),
    'tv_disp_ok': dict(st={'pecvd': True, 'plasma': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  CHAMBER PRESSURE', 34, (170, 200, 190), False), ('2.00 +/- 0.01 Torr', 62, (120, 255, 170), True), ('THROTTLE 36 %', 44, (170, 200, 190), False), ('LEARN  OK', 60, (120, 255, 170), True)]),
    'he_disp':    dict(st={'plasma': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  BACKSIDE He', 34, (170, 200, 190), False), ('FLOW 4.8 sccm', 76, (255, 180, 60), True), ('PRESS 8.0 Torr   NORMAL 1.2', 40, (170, 200, 190), False), ('He LEAK  HIGH', 60, (255, 180, 60), True)]),
    'he_dirty':   dict(st={'lid_open': -72, 'wafer': 'he_dirty'}, cam=((-0.12, -0.42, 1.24), (0.0, -0.08, 1.075), 34, 5.6), exposure=-1.7),
    'he_clean':   dict(st={'lid_open': -72, 'wafer': 'he_clean'}, cam=((-0.12, -0.42, 1.24), (0.0, -0.08, 1.075), 34, 5.6), exposure=-1.7),
    'he_disp_ok': dict(st={'plasma': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  BACKSIDE He', 34, (170, 200, 190), False), ('FLOW 1.1 sccm', 76, (120, 255, 170), True), ('PRESS 8.0 Torr   NORMAL 1.2', 40, (170, 200, 190), False), ('He LEAK  OK', 60, (120, 255, 170), True)]),
    'ht_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  HEATER  SET 400 C', 34, (170, 200, 190), False), ('TC1 391 - 412 C', 70, (255, 180, 60), True), ('TC2 400 C   OUT 38 - 61 %', 40, (170, 200, 190), False), ('TC1 NOISE  WARN', 60, (255, 180, 60), True)]),
    'ht_bad':     dict(st={'pecvd': True, 'htr': 'bad'}, cam=((-0.02, -0.86, 0.68), (-0.27, -0.53, 0.57), 40, 5.6), exposure=-0.8),
    'ht_fixed':   dict(st={'pecvd': True, 'htr': 'fixed'}, cam=((-0.02, -0.86, 0.68), (-0.27, -0.53, 0.57), 40, 5.6), exposure=-0.8),
    'ht_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  HEATER  SET 400 C', 34, (170, 200, 190), False), ('TC1 400 C', 70, (120, 255, 170), True), ('TC2 400 C   OUT 47 %', 40, (170, 200, 190), False), ('TC1 OK', 60, (120, 255, 170), True)]),
    'lh_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  LINE HEATER  SET 90 C', 34, (170, 200, 190), False), ('ZONE 2  61 C', 76, (255, 180, 60), True), ('ZONE 1 90   ZONE 3 91 C', 40, (170, 200, 190), False), ('PARTICLE  +38', 60, (255, 180, 60), True)]),
    'lh_gap':     dict(st={'ald': True}, room={'psu': 'ald', 'lh': 'gap'}, cam=((-1.53, -0.26, 0.76), (-1.69, 0.34, 0.63), 50, 4.0), exposure=-0.7),
    'lh_fixed':   dict(st={'ald': True}, room={'psu': 'ald', 'lh': 'fixed'}, cam=((-1.53, -0.26, 0.76), (-1.69, 0.34, 0.63), 50, 4.0), exposure=-0.7),
    'lh_disp_ok': dict(st={'ald': True}, room={'psu': 'ald', 'lh': 'fixed'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  LINE HEATER  SET 90 C', 34, (170, 200, 190), False), ('ZONE 2  90 C', 76, (120, 255, 170), True), ('ZONE 1 90   ZONE 3 91 C', 40, (170, 200, 190), False), ('PARTICLE  +2', 60, (120, 255, 170), True)]),
    'il_disp':    dict(st={'ilk': 'bad'}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('DC SPUTTER  OUTPUT OFF', 34, (170, 200, 190), False), ('INTERLOCK OPEN', 72, (255, 180, 60), True), ('LID SW  OPEN   WATER OK', 40, (170, 200, 190), False), ('VAC OK   DOOR OK', 56, (120, 255, 170), True)]),
    'il_bad':     dict(st={'ilk': 'bad'}, cam=((-0.66, -0.80, 1.42), (-0.31, -0.37, 1.27), 45, 5.6)),
    'il_ok':      dict(st={'ilk': 'ok'}, cam=((-0.66, -0.80, 1.42), (-0.31, -0.37, 1.27), 45, 5.6)),
    'il_disp_ok': dict(st={'ilk': 'ok', 'plasma': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('DC SPUTTER  OUTPUT ON', 34, (170, 200, 190), False), ('INTERLOCK OK', 72, (120, 255, 170), True), ('LID SW  CLOSED   WATER OK', 40, (170, 200, 190), False), ('VAC OK   DOOR OK', 56, (120, 255, 170), True)]),
    'rc_disp':    dict(st={'pecvd': True, 'plasma': True, 'rfc': 'bad'}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('RF 13.56 MHz  FWD 1000 W', 34, (170, 200, 190), False), ('REF 12 > 58 W', 72, (255, 180, 60), True), ('MATCH C1 47%  C2 35%  OK', 40, (170, 200, 190), False), ('REF RISE  WARN', 60, (255, 180, 60), True)]),
    'rc_bad':     dict(st={'pecvd': True, 'rfc': 'bad'}, cam=((0.52, -0.30, 1.72), (0.245, 0.055, 1.61), 50, 4.5)),
    'rc_ok':      dict(st={'pecvd': True, 'rfc': 'ok'}, cam=((0.52, -0.30, 1.72), (0.245, 0.055, 1.61), 50, 4.5)),
    'rc_disp_ok': dict(st={'pecvd': True, 'plasma': True, 'rfc': 'ok'}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('RF 13.56 MHz  FWD 1000 W', 34, (170, 200, 190), False), ('REF 4 W', 72, (120, 255, 170), True), ('MATCH C1 47%  C2 35%  OK', 40, (170, 200, 190), False), ('REF STABLE  OK', 60, (120, 255, 170), True)]),
    'cd_disp':    dict(st={'cda': 'bad'}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  SLIT VALVE  OPEN', 34, (170, 200, 190), False), ('OPEN TIME 2.8 s', 72, (255, 180, 60), True), ('SPEC < 1.0 s   CDA 0.42 MPa', 40, (170, 200, 190), False), ('CDA LOW  WARN', 60, (255, 180, 60), True)]),
    'cd_bad':     dict(st={'cda': 'bad'}, cam=((0.68, -1.06, 0.76), (0.44, -0.56, 0.58), 45, 5.6), exposure=-0.5),
    'cd_ok':      dict(st={'cda': 'ok'}, cam=((0.68, -1.06, 0.76), (0.44, -0.56, 0.58), 45, 5.6), exposure=-0.5),
    'cd_disp_ok': dict(st={'cda': 'ok'}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  SLIT VALVE  OPEN', 34, (170, 200, 190), False), ('OPEN TIME 0.7 s', 72, (120, 255, 170), True), ('SPEC < 1.0 s   CDA 0.55 MPa', 40, (170, 200, 190), False), ('CDA OK', 60, (120, 255, 170), True)]),
    'tp_disp':    dict(st={'ald': True, 'trap': 'closed'}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  BASE PRESSURE', 34, (170, 200, 190), False), ('0.18 Torr', 80, (255, 180, 60), True), ('SPEC < 0.06   PUMP-DOWN 9 min', 40, (170, 200, 190), False), ('PUMP-DOWN SLOW  WARN', 56, (255, 180, 60), True)]),
    'tp_trap':    dict(st={'ald': True, 'trap': 'closed'}, cam=((1.42, -0.86, 0.86), (0.93, 0.0, 0.55), 40, 5.6)),
    'tp_dirty':   dict(st={'ald': True, 'trap': 'open_dirty'}, cam=((1.40, -0.72, 1.24), (0.895, 0.0, 0.68), 38, 5.6)),
    'tp_clean':   dict(st={'ald': True, 'trap': 'open_clean'}, cam=((1.40, -0.72, 1.24), (0.895, 0.0, 0.68), 38, 5.6)),
    'tp_disp_ok': dict(st={'ald': True, 'trap': 'closed'}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  BASE PRESSURE', 34, (170, 200, 190), False), ('0.04 Torr', 80, (120, 255, 170), True), ('SPEC < 0.06   PUMP-DOWN 3 min', 40, (170, 200, 190), False), ('PUMP-DOWN OK', 56, (120, 255, 170), True)]),
    'lp_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('TM CTRL  PM2 WAFER HANDOFF', 34, (170, 200, 190), False), ('PICK RETRY', 80, (255, 180, 60), True), ('WAFER CENTER OFFSET 1.9 mm', 40, (170, 200, 190), False), ('SPEC < 0.5 mm   RETRY 2', 52, (255, 180, 60), True)]),
    'lp_tilt':    dict(st={'pecvd': True, 'lid_open': -72, 'wafer': 'lp_tilt'}, cam=((-0.04, -0.33, 1.115), (0.0, 0.0, 1.088), 32, 5.6), exposure=-1.7),
    'lp_pin':     dict(st={'pecvd': True, 'lid_open': -72, 'wafer': 'lp_pin'}, cam=((-0.06, -0.34, 1.20), (0.02, -0.07, 1.078), 40, 5.6), exposure=-1.7),
    'lp_ok':      dict(st={'pecvd': True, 'lid_open': -72, 'wafer': 'lp_ok'}, cam=((-0.04, -0.33, 1.115), (0.0, 0.0, 1.088), 32, 5.6), exposure=-1.7),
    'lp_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('TM CTRL  PM2 WAFER HANDOFF', 34, (170, 200, 190), False), ('PICK OK', 80, (120, 255, 170), True), ('WAFER CENTER OFFSET 0.1 mm', 40, (170, 200, 190), False), ('SPEC < 0.5 mm   RETRY 0', 52, (120, 255, 170), True)]),
    'ig_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  BASE PRESSURE CHECK', 34, (170, 200, 190), False), ('IG1  3.2E-6 Torr', 72, (255, 180, 60), True), ('SPEC < 5.0E-7   CRYO 2ND 12 K', 40, (170, 200, 190), False), ('BASE PRESSURE HIGH  WARN', 56, (255, 180, 60), True)]),
    'ig_bad':     dict(st={'ig': 'bad'}, cam=((0.255, -0.52, 0.985), (0.35, -0.40, 0.926), 50, 8.0)),
    'ig_new':     dict(st={'ig': 'new'}, cam=((0.255, -0.52, 0.985), (0.35, -0.40, 0.926), 50, 8.0)),
    'ig_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  BASE PRESSURE CHECK', 34, (170, 200, 190), False), ('IG1  4.3E-8 Torr', 72, (120, 255, 170), True), ('SPEC < 5.0E-7   CRYO 2ND 12 K', 40, (170, 200, 190), False), ('BASE PRESSURE OK', 56, (120, 255, 170), True)]),
    'gv_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  VENT  GATE CLOSED', 34, (170, 200, 190), False), ('CRYO2  41 K', 72, (255, 180, 60), True), ('BEFORE VENT 12 K   CH 760 Torr', 40, (170, 200, 190), False), ('CRYO RISE AT VENT  WARN', 56, (255, 180, 60), True)]),
    'gv_bad':     dict(st={'gv': 'bad', 'gate_closed': True}, cam=((0.60, -0.70, 1.18), (0.41, -0.405, 0.90), 46, 11.0)),
    'gv_new':     dict(st={'gv': 'new', 'gate_closed': True}, cam=((0.60, -0.70, 1.18), (0.41, -0.405, 0.90), 46, 11.0)),
    'gv_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  VENT  GATE CLOSED', 34, (170, 200, 190), False), ('CRYO2  12 K', 72, (120, 255, 170), True), ('BEFORE VENT 12 K   CH 760 Torr', 40, (170, 200, 190), False), ('GATE SEAL OK', 56, (120, 255, 170), True)]),
    'mf_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  SIO2 DEP  STEP 3', 34, (170, 200, 190), False), ('SIH4  172/200', 72, (255, 180, 60), True), ('sccm   VALVE 100 %   RI 1.452', 40, (170, 200, 190), False), ('MFC FLOW LOW  WARN', 56, (255, 180, 60), True)]),
    'mf_bad':     dict(st={'pecvd': True, 'mf': 'bad'}, cam=((0.24, -0.69, 1.03), (0.38, -0.43, 0.928), 40, 9.0), exposure=-1.1),
    'mf_new':     dict(st={'pecvd': True, 'mf': 'new'}, cam=((0.24, -0.69, 1.03), (0.38, -0.43, 0.928), 40, 9.0), exposure=-1.1),
    'mf_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  SIO2 DEP  STEP 3', 34, (170, 200, 190), False), ('SIH4  200/200', 72, (120, 255, 170), True), ('sccm   VALVE 52 %   RI 1.462', 40, (170, 200, 190), False), ('FLOW OK', 56, (120, 255, 170), True)]),
    'zm_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  PUMP TO BASE', 34, (170, 200, 190), False), ('CM1 0.042', 72, (255, 180, 60), True), ('Torr   REF 0.000   LIMIT 0.010', 40, (170, 200, 190), False), ('CM ZERO OFFSET  WARN', 56, (255, 180, 60), True)]),
    'zm_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  PUMP TO BASE', 34, (170, 200, 190), False), ('CM1 0.001', 72, (120, 255, 170), True), ('Torr   REF 0.000   LIMIT 0.010', 40, (170, 200, 190), False), ('ZERO OK', 56, (120, 255, 170), True)]),
    'zm_bad':     dict(st={'ald': True, 'zm': 'bad'}, cam=((0.26, -0.62, 1.00), (0.37, -0.43, 0.925), 40, 9.0), exposure=-1.1),
    'zm_new':     dict(st={'ald': True, 'zm': 'new'}, cam=((0.25, -0.71, 1.03), (0.39, -0.455, 0.925), 40, 9.0), exposure=-1.1),
    'vd_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  N2 VENT TO ATM', 34, (170, 200, 190), False), ('VENT 412 s', 72, (255, 180, 60), True), ('LIMIT 180 s   CH 760 Torr', 40, (170, 200, 190), False), ('VENT SLOW  WARN', 56, (255, 180, 60), True)]),
    'vd_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  N2 VENT TO ATM', 34, (170, 200, 190), False), ('VENT 96 s', 72, (120, 255, 170), True), ('LIMIT 180 s   CH 760 Torr', 40, (170, 200, 190), False), ('VENT OK', 56, (120, 255, 170), True)]),
    'vd_bad':     dict(st={'vd': 'bad'}, cam=((0.27, -0.60, 0.99), (0.38, -0.425, 0.905), 40, 9.0), exposure=-1.1),
    'vd_new':     dict(st={'vd': 'new'}, cam=((0.26, -0.64, 1.0), (0.39, -0.445, 0.905), 40, 9.0), exposure=-1.1),
    'gs_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  SIN DEP  STEP 2', 34, (170, 200, 190), False), ('REFL 18-64 W', 72, (255, 180, 60), True), ('FWD 600 W   MATCH OK   CONN OK', 40, (170, 200, 190), False), ('RF UNSTABLE  WARN', 56, (255, 180, 60), True)]),
    'gs_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  SIN DEP  STEP 2', 34, (170, 200, 190), False), ('REFL 6 W', 72, (120, 255, 170), True), ('FWD 600 W   MATCH OK   CONN OK', 40, (170, 200, 190), False), ('RF STABLE', 56, (120, 255, 170), True)]),
    'gs_bad':     dict(st={'pecvd': True, 'gs': 'bad'}, cam=((0.315, -0.50, 0.965), (0.385, -0.405, 0.893), 40, 9.0), exposure=-1.1),
    'gs_new':     dict(st={'pecvd': True, 'gs': 'new'}, cam=((0.29, -0.62, 1.01), (0.395, -0.44, 0.895), 40, 9.0), exposure=-1.1),
    'oz_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  O3 GENERATOR', 34, (170, 200, 190), False), ('O3 148 g/m3', 72, (255, 180, 60), True), ('SET 220   PCW 1.1 L/min   LIM 2.0', 40, (170, 200, 190), False), ('O3 CONC LOW  WARN', 56, (255, 180, 60), True)]),
    'oz_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  O3 GENERATOR', 34, (170, 200, 190), False), ('O3 221 g/m3', 72, (120, 255, 170), True), ('SET 220   PCW 3.2 L/min   LIM 2.0', 40, (170, 200, 190), False), ('O3 CONC OK', 56, (120, 255, 170), True)]),
    'oz_bad':     dict(st={'ald': True, 'oz': 'bad'}, cam=((0.33, -0.52, 0.99), (0.395, -0.40, 0.905), 40, 9.0), exposure=-1.1),
    'oz_new':     dict(st={'ald': True, 'oz': 'new'}, cam=((0.30, -0.64, 1.03), (0.40, -0.435, 0.905), 40, 9.0), exposure=-1.1),
    'dg_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('DEGAS  LAMP ZONE 1-6', 34, (170, 200, 190), False), ('WAFER 212 C', 72, (255, 180, 60), True), ('SET 350 C   ZONE 3 OPEN', 40, (170, 200, 190), False), ('LAMP FAIL  WARN', 56, (255, 180, 60), True)]),
    'dg_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('DEGAS  LAMP ZONE 1-6', 34, (170, 200, 190), False), ('WAFER 349 C', 72, (120, 255, 170), True), ('SET 350 C   ZONE 1-6 OK', 40, (170, 200, 190), False), ('DEGAS READY', 56, (120, 255, 170), True)]),
    'dg_bad':     dict(st={'dg': 'bad'}, cam=((0.335, -0.515, 0.975), (0.393, -0.396, 0.897), 40, 9.0), exposure=-1.1),
    'dg_new':     dict(st={'dg': 'new'}, cam=((0.30, -0.64, 1.02), (0.40, -0.445, 0.897), 40, 9.0), exposure=-1.1),
    'vc_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  MATCH  TUNE CAP', 34, (170, 200, 190), False), ('REFL 92 W', 72, (255, 180, 60), True), ('CMD 58%   POS 41%   NO MOVE', 40, (170, 200, 190), False), ('MATCH TUNE FAIL', 56, (255, 180, 60), True)]),
    'vc_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  MATCH  TUNE CAP', 34, (170, 200, 190), False), ('REFL 4 W', 72, (120, 255, 170), True), ('CMD 58%   POS 58%   OK', 40, (170, 200, 190), False), ('MATCH TUNED', 56, (120, 255, 170), True)]),
    'vc_bad':     dict(st={'pecvd': True, 'vc': 'bad'}, cam=((0.37, -0.515, 0.985), (0.422, -0.396, 0.900), 40, 9.0), exposure=-1.1),
    'vc_new':     dict(st={'pecvd': True, 'vc': 'new'}, cam=((0.30, -0.64, 1.03), (0.405, -0.44, 0.900), 40, 9.0), exposure=-1.1),
    'rg_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  RF GENERATOR  13.56', 34, (170, 200, 190), False), ('FWD 610 W', 72, (255, 180, 60), True), ('SET 800   TEMP 58 C', 40, (170, 200, 190), False), ('OVERTEMP  FOLDBACK', 56, (255, 180, 60), True)]),
    'rg_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  RF GENERATOR  13.56', 34, (170, 200, 190), False), ('FWD 800 W', 72, (120, 255, 170), True), ('SET 800   TEMP 36 C', 40, (170, 200, 190), False), ('RF GENERATOR OK', 56, (120, 255, 170), True)]),
    'rg_bad':     dict(st={'pecvd': True, 'rg': 'bad'}, cam=((0.37, -0.59, 1.04), (0.395, -0.395, 0.900), 40, 9.0), exposure=-1.8),
    'rg_new':     dict(st={'pecvd': True, 'rg': 'new'}, cam=((0.40, -0.70, 1.10), (0.41, -0.43, 0.900), 40, 9.0), exposure=-1.1),
    'dv_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM2  Al2O3  TMA', 34, (170, 200, 190), False), ('GPC 1.31 A', 72, (255, 180, 60), True), ('REF 1.10   VALVE 24M', 40, (170, 200, 190), False), ('LEAK-BY  WARN', 56, (255, 180, 60), True)]),
    'dv_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM2  Al2O3  TMA', 34, (170, 200, 190), False), ('GPC 1.11 A', 72, (120, 255, 170), True), ('REF 1.10   VALVE 0', 40, (170, 200, 190), False), ('LEAK-BY  OK', 56, (120, 255, 170), True)]),
    'dv_bad':     dict(st={'ald': True, 'dv': 'bad'}, cam=((0.37, -0.59, 1.04), (0.390, -0.400, 0.912), 40, 9.0), exposure=-1.1),
    'dv_new':     dict(st={'ald': True, 'dv': 'new'}, cam=((0.40, -0.74, 1.15), (0.43, -0.445, 0.910), 40, 9.0), exposure=-1.1),
    'ms_ll':      dict(st={'ll': 'closed'}, ll_g=('2.0E-3', False), cam=((-0.55, -1.55, 1.52), (-0.95, -0.74, 1.15), 42, 6.0)),
    'ms_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('LL1  WAFER MAP  25 SLOT', 34, (170, 200, 190), False), ('MAP 21 / 25', 72, (255, 180, 60), True), ('SIGNAL 38 %   LIM 60 %', 40, (170, 200, 190), False), ('MAP ERROR  LOT HOLD', 56, (255, 180, 60), True)]),
    'ms_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('LL1  WAFER MAP  25 SLOT', 34, (170, 200, 190), False), ('MAP 25 / 25', 72, (120, 255, 170), True), ('SIGNAL 92 %   LIM 60 %', 40, (170, 200, 190), False), ('MAP  OK', 56, (120, 255, 170), True)]),
    'ms_bad':     dict(st={'ms': 'bad'}, cam=((0.36, -0.56, 1.00), (0.385, -0.400, 0.910), 40, 9.0), exposure=-1.1),
    'ms_new':     dict(st={'ms': 'new'}, cam=((0.40, -0.70, 1.10), (0.42, -0.43, 0.905), 40, 9.0), exposure=-1.1),
    'eb_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('TM ROBOT  ARM A  BLADE 1', 34, (170, 200, 190), False), ('OFFSET 1.6 mm', 72, (255, 180, 60), True), ('LIM 0.5   GRIP 6/40 LOST', 40, (170, 200, 190), False), ('WAFER SLIP  WARN', 56, (255, 180, 60), True)]),
    'eb_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('TM ROBOT  ARM A  BLADE 1', 34, (170, 200, 190), False), ('OFFSET 0.2 mm', 72, (120, 255, 170), True), ('LIM 0.5   GRIP 40/40 OK', 40, (170, 200, 190), False), ('HANDOFF  OK', 56, (120, 255, 170), True)]),
    'eb_bad':     dict(st={'eb': 'bad'}, cam=((0.36, -0.60, 1.03), (0.390, -0.400, 0.900), 40, 9.0), exposure=-1.1),
    'eb_new':     dict(st={'eb': 'new'}, cam=((0.40, -0.74, 1.15), (0.43, -0.445, 0.900), 40, 9.0), exposure=-1.1),
    'pr_disp':    dict(st={'pecvd': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  DRY PUMP  PURGE N2', 34, (170, 200, 190), False), ('N2 12 slm', 72, (255, 180, 60), True), ('LIM 30   MOTOR 84 C', 40, (170, 200, 190), False), ('PUMP TEMP  WARN', 56, (255, 180, 60), True)]),
    'pr_disp_ok': dict(st={'pecvd': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  DRY PUMP  PURGE N2', 34, (170, 200, 190), False), ('N2 40 slm', 72, (120, 255, 170), True), ('LIM 30   MOTOR 61 C', 40, (170, 200, 190), False), ('PUMP  OK', 56, (120, 255, 170), True)]),
    'pr_bad':     dict(st={'pr': 'bad'}, cam=((0.38, -0.63, 1.07), (0.400, -0.410, 0.905), 40, 9.0), exposure=-1.1),
    'pr_new':     dict(st={'pr': 'new'}, cam=((0.40, -0.68, 1.09), (0.41, -0.43, 0.905), 40, 9.0), exposure=-1.1),
    'kc_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PVD  PM1  DC TARGET', 34, (170, 200, 190), False), ('VOLT 452 +- 14 V', 72, (255, 180, 60), True), ('POWER 9.0 kW   RATE +-4 %', 40, (170, 200, 190), False), ('VOLTAGE RIPPLE  WARN', 56, (255, 180, 60), True)]),
    'kc_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PVD  PM1  DC TARGET', 34, (170, 200, 190), False), ('VOLT 451 +- 2 V', 72, (120, 255, 170), True), ('POWER 9.0 kW   RATE +-0.6 %', 40, (170, 200, 190), False), ('VOLTAGE RIPPLE  OK', 56, (120, 255, 170), True)]),
    'kc_bad':     dict(st={'kc': 'bad'}, cam=((0.36, -0.64, 1.07), (0.385, -0.405, 0.912), 40, 9.0), exposure=-1.1),
    'kc_new':     dict(st={'kc': 'new'}, cam=((0.40, -0.74, 1.15), (0.42, -0.445, 0.912), 40, 9.0), exposure=-1.1),
    'sn_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM1  VALVE RESPONSE', 34, (170, 200, 190), False), ('TMA CLOSE 26 ms', 72, (255, 180, 60), True), ('OPEN 7 ms   REF 8 ms', 40, (170, 200, 190), False), ('VALVE TIMING  WARN', 56, (255, 180, 60), True)]),
    'sn_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM1  VALVE RESPONSE', 34, (170, 200, 190), False), ('TMA CLOSE 8 ms', 72, (120, 255, 170), True), ('OPEN 7 ms   REF 8 ms', 40, (170, 200, 190), False), ('VALVE TIMING  OK', 56, (120, 255, 170), True)]),
    'sn_bad':     dict(st={'ald': True, 'sn': 'bad'}, cam=((0.36, -0.66, 1.08), (0.385, -0.405, 0.915), 40, 9.0), exposure=-1.1),
    'sn_new':     dict(st={'ald': True, 'sn': 'new'}, cam=((0.40, -0.74, 1.15), (0.42, -0.445, 0.915), 40, 9.0), exposure=-1.1),
    'bw_disp':    dict(st={'pecvd': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  CHAMBER  RATE OF RISE', 34, (170, 200, 190), False), ('ROR 12 mT/min', 72, (255, 180, 60), True), ('LIFT UP 12   DOWN 3', 40, (170, 200, 190), False), ('LEAK CHECK  FAIL', 56, (255, 180, 60), True)]),
    'bw_disp_ok': dict(st={'pecvd': True}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  CHAMBER  RATE OF RISE', 34, (170, 200, 190), False), ('ROR 2 mT/min', 72, (120, 255, 170), True), ('LIFT UP 2   DOWN 2', 40, (170, 200, 190), False), ('LEAK CHECK  PASS', 56, (120, 255, 170), True)]),
    'bw_bad':     dict(st={'bw': 'bad'}, cam=((0.37, -0.67, 1.09), (0.392, -0.400, 0.910), 40, 9.0), exposure=-1.1),
    'bw_new':     dict(st={'bw': 'new'}, cam=((0.40, -0.74, 1.15), (0.42, -0.445, 0.910), 40, 9.0), exposure=-1.1),
    'hd_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  Al2O3  THK MAP', 34, (170, 200, 190), False), ('UNIF 4.6 %', 72, (255, 180, 60), True), ('CENTER -6 %   LIM 2.0 %', 40, (170, 200, 190), False), ('THK UNIF  WARN', 56, (255, 180, 60), True)]),
    'hd_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  Al2O3  THK MAP', 34, (170, 200, 190), False), ('UNIF 1.1 %', 72, (120, 255, 170), True), ('CENTER -0.4 %   LIM 2.0 %', 40, (170, 200, 190), False), ('THK UNIF  OK', 56, (120, 255, 170), True)]),
    'hd_bad':     dict(st={'ald': True, 'hd': 'bad'}, cam=((0.36, -0.64, 1.07), (0.392, -0.410, 0.900), 40, 9.0), exposure=-1.1),
    'hd_new':     dict(st={'ald': True, 'hd': 'new'}, cam=((0.42, -0.76, 1.17), (0.44, -0.450, 0.900), 40, 9.0), exposure=-1.1),
    'sd_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  SHUTTER DISK', 34, (170, 200, 190), False), ('HOME TIMEOUT', 72, (255, 180, 60), True), ('TORQUE 142 %   LIM 120 %', 40, (170, 200, 190), False), ('SHUTTER FAULT  HOLD', 56, (255, 180, 60), True)]),
    'sd_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  SHUTTER DISK', 34, (170, 200, 190), False), ('HOME 1.8 s', 72, (120, 255, 170), True), ('TORQUE 96 %   LIM 120 %', 40, (170, 200, 190), False), ('SHUTTER  OK', 56, (120, 255, 170), True)]),
    'sd_bad':     dict(st={'sd': 'bad'}, cam=((0.33, -0.66, 1.08), (0.395, -0.425, 0.900), 40, 9.0), exposure=-1.1),
    'sd_new':     dict(st={'sd': 'new'}, cam=((0.40, -0.74, 1.15), (0.43, -0.445, 0.900), 40, 9.0), exposure=-1.1),
    'cl_disp':    dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  Ti  EDGE THICKNESS', 34, (170, 200, 190), False), ('EDGE -14 %', 72, (255, 180, 60), True), ('LIM -5 %   CLAMP 1840 kWh', 40, (170, 200, 190), False), ('EDGE PROFILE  WARN', 56, (255, 180, 60), True)]),
    'cl_disp_ok': dict(st={}, room={'psu': True}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM1  Ti  EDGE THICKNESS', 34, (170, 200, 190), False), ('EDGE -3 %', 72, (120, 255, 170), True), ('LIM -5 %   CLAMP 0 kWh', 40, (170, 200, 190), False), ('EDGE PROFILE  OK', 56, (120, 255, 170), True)]),
    'cl_bad':     dict(st={'cl': 'bad'}, cam=((0.33, -0.66, 1.08), (0.395, -0.425, 0.900), 40, 9.0), exposure=-1.1),
    'cl_new':     dict(st={'cl': 'new'}, cam=((0.40, -0.74, 1.15), (0.43, -0.445, 0.900), 40, 9.0), exposure=-1.1),
    'wf_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  RPS  COOLING WATER', 34, (170, 200, 190), False), ('PCW 0.9 L/min', 72, (255, 180, 60), True), ('LIM 1.5   RPS 71 C   dP 1.8 bar', 40, (170, 200, 190), False), ('RPS FLOW LOW  TRIP', 56, (255, 180, 60), True)]),
    'wf_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  RPS  COOLING WATER', 34, (170, 200, 190), False), ('PCW 2.6 L/min', 72, (120, 255, 170), True), ('LIM 1.5   RPS 38 C   dP 0.3 bar', 40, (170, 200, 190), False), ('RPS COOLING OK', 56, (120, 255, 170), True)]),
    'wf_bad':     dict(st={'pecvd': True, 'wf': 'bad'}, cam=((0.335, -0.545, 1.005), (0.395, -0.398, 0.900), 40, 9.0), exposure=-1.1),
    'wf_new':     dict(st={'pecvd': True, 'wf': 'new'}, cam=((0.30, -0.64, 1.03), (0.405, -0.44, 0.900), 40, 9.0), exposure=-1.1),
    'tc_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  WAFER HEATER', 34, (170, 200, 190), False), ('TC1 293.6 C', 72, (255, 180, 60), True), ('SET 300   TC2 301.2   SWING +/-6.8', 40, (170, 200, 190), False), ('TC DEVIATION  WARN', 56, (255, 180, 60), True)]),
    'tc_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  WAFER HEATER', 34, (170, 200, 190), False), ('TC1 300.1 C', 72, (120, 255, 170), True), ('SET 300   TC2 300.4   SWING +/-0.4', 40, (170, 200, 190), False), ('HEATER TEMP OK', 56, (120, 255, 170), True)]),
    'tc_bad':     dict(st={'ald': True, 'tc': 'bad'}, cam=((0.335, -0.545, 1.005), (0.395, -0.398, 0.900), 40, 9.0), exposure=-1.1),
    'tc_new':     dict(st={'ald': True, 'tc': 'new'}, cam=((0.30, -0.64, 1.03), (0.405, -0.44, 0.900), 40, 9.0), exposure=-1.1),
    'gp_disp':    dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  N2 PURIFIER', 34, (170, 200, 190), False), ('LIFE 104 %', 72, (255, 180, 60), True), ('FLOW 2.0 slm   INSTALLED 14 MO', 40, (170, 200, 190), False), ('REPLACE PURIFIER', 56, (255, 180, 60), True)]),
    'gp_disp_ok': dict(st={'ald': True}, room={'psu': 'ald'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('ALD  PM3  N2 PURIFIER', 34, (170, 200, 190), False), ('LIFE 0 %', 72, (120, 255, 170), True), ('FLOW 2.0 slm   INSTALLED TODAY', 40, (170, 200, 190), False), ('PURIFIER OK', 56, (120, 255, 170), True)]),
    'gp_bad':     dict(st={'ald': True, 'gp': 'bad'}, cam=((0.335, -0.545, 1.005), (0.395, -0.398, 0.900), 40, 9.0), exposure=-1.1),
    'gp_new':     dict(st={'ald': True, 'gp': 'new'}, cam=((0.30, -0.64, 1.03), (0.405, -0.44, 0.900), 40, 9.0), exposure=-1.1),
    'ep_disp':    dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  NF3 CLEAN  OES 704 nm', 34, (170, 200, 190), False), ('EPD TIMEOUT', 72, (255, 180, 60), True), ('SIGNAL 18 %   CLEAN 600 s MAX', 40, (170, 200, 190), False), ('ENDPOINT NOT FOUND', 56, (255, 180, 60), True)]),
    'ep_disp_ok': dict(st={'pecvd': True}, room={'psu': 'rf'}, cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0), scr_lines=[('PM2  NF3 CLEAN  OES 704 nm', 34, (170, 200, 190), False), ('EPD 214 s', 72, (120, 255, 170), True), ('SIGNAL 96 %   CLEAN 600 s MAX', 40, (170, 200, 190), False), ('ENDPOINT OK', 56, (120, 255, 170), True)]),
    'ep_bad':     dict(st={'pecvd': True, 'ep': 'bad'}, cam=((0.335, -0.53, 0.995), (0.405, -0.398, 0.895), 40, 9.0), exposure=-1.1),
    'ep_new':     dict(st={'pecvd': True, 'ep': 'new'}, cam=((0.30, -0.64, 1.03), (0.405, -0.44, 0.895), 40, 9.0), exposure=-1.1),
    'can_low':      dict(st={'ald': True}, room={'psu': 'ald'}, can_disp=('75.0', '75', '8'), cam=((-1.36, -1.30, 0.82), (-1.55, 0.0, 0.48), 38, 5.0)),
    'can_capped':   dict(st={'ald': True}, room={'psu': 'ald', 'can': 'capped'}, can_disp=('31.0', '75', '8'), cam=((-1.47, -0.62, 0.76), (-1.60, 0.27, 0.53), 36, 5.6)),
    'can_new':      dict(st={'ald': True}, room={'psu': 'ald', 'can': 'new'}, can_disp=('74.8', '75', '98'), cam=((-1.47, -0.62, 0.76), (-1.60, 0.27, 0.53), 36, 5.6)),
    'can_ok':       dict(st={'ald': True}, room={'psu': 'ald', 'can': 'new'}, can_disp=('75.0', '75', '98'), cam=((-1.36, -1.30, 0.82), (-1.55, 0.0, 0.48), 38, 5.0)),
    'cw_disp':      dict(st={'cw': 'low'}, room={'psu': True}, cw_disp=('2.1', '3.5', '38'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'cw_disp_ok':   dict(st={'cw': 'ok'}, room={'psu': True}, cw_disp=('4.6', '3.5', '24'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'cw_panel':     dict(st={'cw': 'low'}, cam=((0.15, -1.62, 0.64), (0.05, -0.53, 0.55), 46, 8.0)),
    'cw_panel_ok':  dict(st={'cw': 'ok'}, cam=((0.15, -1.62, 0.64), (0.05, -0.53, 0.55), 46, 8.0)),
    'cw_open':      dict(st={'cw': 'open_dirty'}, cam=((0.26, -1.12, 0.80), (0.0, -0.57, 0.47), 38, 7.0)),
    'cw_open_clean': dict(st={'cw': 'open_clean'}, cam=((0.26, -1.12, 0.80), (0.0, -0.57, 0.47), 38, 7.0)),
    'll_closed':    dict(st={'ll': 'closed'}, ll_g=('9.8E-2', True), cam=((-0.55, -1.55, 1.52), (-0.95, -0.74, 1.15), 42, 6.0)),
    'll_disp':      dict(st={'ll': 'closed'}, room={'psu': True}, ll_disp=('95', '45', '2.1'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'll_lid':       dict(st={'ll': 'fiber'}, ll_g=('760', False), cam=((-0.78, -1.32, 1.64), (-0.97, -0.80, 1.26), 42, 6.3), exposure=-0.3),
    'll_lid_clean': dict(st={'ll': 'open'}, ll_g=('760', False), cam=((-0.78, -1.32, 1.64), (-0.97, -0.80, 1.26), 42, 6.3), exposure=-0.3),
    'll_disp_ok':   dict(st={'ll': 'closed'}, room={'psu': True}, ll_disp=('44', '45', '0.3'),
                         cam=((-1.66, -1.22, 1.27), (-1.53, -0.37, 1.09), 38, 4.0)),
    'regen':     dict(st={'regen': True, 'gate_closed': True, 'cryo_disp': ('REGEN', '142 K', False)}, cam=((1.85, -0.70, 1.22), (1.10, 0.0, 1.07), 55, 5.0)),
}

def run(name, res=(1600, 900), samples=128):
    cfg = SHOTS[name]; st = cfg['st']
    s = S.reset(); s.cycles.samples = samples
    s.render.resolution_x, s.render.resolution_y = res
    s.view_settings.exposure = cfg.get('exposure', s.view_settings.exposure)
    S.make_materials()
    a, b, warn = st.get('cryo_disp', ('65 K', '14 K', False))
    lines = cfg.get('cryo_lines') or [
        (('MODE ' if a == 'REGEN' else '1ST  ') + a, 72, (120, 255, 170), True),
        ('2ND  ' + b, 72, (255, 190, 60) if warn else (120, 255, 170), True)]
    screen_tex('/tmp/cryo_disp.png', 640, 260, lines, bg=(6, 10, 9))
    S.mat_image('screen_cryo', '/tmp/cryo_disp.png', estr=1.6)
    val, bar, hot = cfg.get('ld', ('1.0E-10', 0.05, False))
    screen_tex('/tmp/ld.png', 900, 540, [
        ('He LEAK RATE', 40, (170, 200, 190), False),
        (val, 120, (255, 180, 60) if hot else (120, 255, 170), True),
        ('mbar l/s       SNIFF OFF  VAC', 34, (170, 200, 190), False)], bar=bar)
    S.mat_image('screen_ld', '/tmp/ld.png', estr=1.4)
    pv = cfg.get('psu_disp', ('12.0', '486', '24.7', '0'))
    hotp = int(pv[3].replace(',', '')) > 100
    gv, ghot = cfg.get('ll_g', ('5.0E-2', False))
    screen_tex('/tmp/llg.png', 480, 260, [(gv, 110, (255, 180, 60) if ghot else (120, 255, 170), True), ('Torr', 50, (170, 200, 190), False)], bg=(6, 10, 9))
    S.mat_image('screen_ll', '/tmp/llg.png', estr=1.6)
    if cfg.get('scr_lines'):
        # 14편부터: 장면마다 화면 글자를 통째로 지정
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, cfg['scr_lines'], bg=(6, 10, 9))
    elif cfg.get('cw_disp'):
        # 11편: 마그네트론 냉각수 유량, 하한, 타깃 뒤 온도
        fl, lim, tt = cfg['cw_disp']; hot = float(fl) < float(lim)
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('PM1  MAGNETRON COOLING', 34, (170, 200, 190), False),
            (f'FLOW {fl} L/min', 84, (255, 180, 60) if hot else (120, 255, 170), True),
            (f'LOW LIMIT {lim} L/min', 40, (170, 200, 190), False),
            (f'RETURN {tt} C', 60, (255, 180, 60) if int(tt) > 30 else (120, 255, 170), True)], bg=(6, 10, 9))
    elif cfg.get('ll_disp'):
        # 10편: 반송 모듈 제어기의 로드락 펌프 다운 화면
        t, spec, ror = cfg['ll_disp']; hot = int(t) > int(spec) * 1.2
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('TM CTRL  LL1 PUMP DOWN', 34, (170, 200, 190), False),
            (f'TIME {t} s', 84, (255, 180, 60) if hot else (120, 255, 170), True),
            (f'SPEC <= {spec} s   760 > 0.1 Torr', 36, (170, 200, 190), False),
            (f'ROR {ror} mT/min', 60, (255, 180, 60) if float(ror) > 1 else (120, 255, 170), True)], bg=(6, 10, 9))
    elif cfg.get('sv_disp'):
        # 9편: 반송 모듈 제어기 화면 (슬릿 밸브 열림 시간, 열림 센서)
        t, lim, sen, stt = cfg['sv_disp']; hot = float(t) > float(lim)
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('TM CTRL  PM1 SLIT VALVE', 34, (170, 200, 190), False),
            (stt if stt != 'ALARM' else 'OPEN TIMEOUT', 76, (255, 180, 60) if hot else (120, 255, 170), True),
            (f'OPEN {t} s  LIMIT {lim} s', 44, (170, 200, 190), False),
            (f'OPEN SENSOR {sen}', 60, (255, 180, 60) if sen == 'OFF' else (120, 255, 170), True)], bg=(6, 10, 9))
    elif cfg.get('mfc_disp'):
        # 8편: ALD 제어기의 퍼지 N2 유량계(MFC) 화면
        act, setp, gpc = cfg['mfc_disp']; hot = float(act) < float(setp) * 0.9
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('ALD CTRL  PURGE N2  MFC 3', 34, (170, 200, 190), False),
            (f'FLOW {act} sccm', 84, (255, 180, 60) if hot else (120, 255, 170), True),
            (f'SET {setp} sccm', 40, (170, 200, 190), False),
            (f'GPC {gpc} A/cyc', 60, (255, 180, 60) if hot else (120, 255, 170), True)], bg=(6, 10, 9))
    elif cfg.get('rps_disp'):
        # 7편: 원격 플라즈마(RPS) 세정 장치 화면 (NF3 세정 출력, 점화 재시도)
        pw, setp, rt = cfg['rps_disp']; hot = float(pw) < float(setp) * 0.9
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('RPS  NF3 CHAMBER CLEAN', 36, (170, 200, 190), False),
            (f'POWER {pw} kW', 84, (255, 180, 60) if hot else (120, 255, 170), True),
            (f'SET {setp} kW', 40, (170, 200, 190), False),
            (f'IGNITION RETRY {rt}', 56, (255, 180, 60) if int(rt) > 0 else (120, 255, 170), True)], bg=(6, 10, 9))
    elif cfg.get('ald_disp'):
        # 6편: ALD 제어기 화면 (밸브 응답 시간, 사이클당 성장)
        v, t, gpc = cfg['ald_disp']; hot = int(t) > 20
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('ALD CTRL  HfO2  CYCLE 214/400', 34, (170, 200, 190), False),
            (f'{v} RESP {t} ms', 84, (255, 180, 60) if hot else (120, 255, 170), True),
            ('SET <= 15 ms', 40, (170, 200, 190), False),
            (f'GPC {gpc} A/cyc', 60, (255, 180, 60) if hot else (120, 255, 170), True)], bg=(6, 10, 9))
    elif cfg.get('rf_disp'):
        # 5편: RF 발생기 화면 (정방향/반사 전력, 정합기 위치)
        fw, rf, c1, c2 = cfg['rf_disp']; hot = int(rf) > 30
        screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
            ('RF 13.56 MHz  OUTPUT ON', 36, (170, 200, 190), False),
            (f'FWD {fw} W', 84, (120, 255, 170), True),
            (f'REF {rf} W', 84, (255, 180, 60) if hot else (120, 255, 170), True),
            (f'MATCH  C1 {c1}%  C2 {c2}%', 44, (170, 200, 190), False)], bg=(6, 10, 9))
    else:
      screen_tex(f'/tmp/psu_{name}.png', 900, 450, [
        ('DC SPUTTER  OUTPUT ON', 36, (170, 200, 190), False),
        (f'{pv[0]} kW   {pv[1]} V', 92, (120, 255, 170), True),
        (f'{pv[2]} A', 60, (120, 255, 170), True),
        (f'ARC COUNT  {pv[3]}', 56, (255, 180, 60) if hotp else (120, 255, 170), True)], bg=(6, 10, 9))
    S.mat_image('screen_psu', f'/tmp/psu_{name}.png', estr=1.5)
    ct, cs, lv = cfg.get('can_disp', ('75.0', '75', '61'))
    low = int(lv) < 15; cold = float(ct) < float(cs) - 5
    screen_tex('/tmp/can.png', 640, 320, [
        ('TEMAHf SOURCE' + ('   LOW' if low else ''), 38, (255, 180, 60) if low else (170, 200, 190), False),
        (f'{ct} C', 104, (255, 180, 60) if cold else (120, 255, 170), True),
        (f'SET {cs}   LEVEL {lv}%', 40, (255, 180, 60) if low else (170, 200, 190), False)], bg=(6, 10, 9))
    S.mat_image('screen_can', '/tmp/can.png', estr=1.5)
    mg = cfg.get('mag_disp', ('60', '60'))
    slow = int(mg[0]) < int(mg[1]) * 0.9
    screen_tex('/tmp/mag.png', 640, 320, [
        ('MAG ROTATION', 40, (170, 200, 190), False),
        (f'{mg[0]} rpm', 110, (255, 180, 60) if slow else (120, 255, 170), True),
        (f'SET {mg[1]} rpm', 40, (170, 200, 190), False)], bg=(6, 10, 9))
    S.mat_image('screen_mag', '/tmp/mag.png', estr=1.5)
    S.build_tool(st)
    S.build_room(plasma=st.get('plasma', False), **cfg.get('room', {}))
    S.lights()
    loc, tgt, lens, fs = cfg['cam']
    cam = S.camera(loc, tgt, lens, fs)
    clip = os.environ.get('CLIP')
    if clip:
        # 13차: 영상 컷. 마지막 프레임이 사진(스틸)과 똑같은 구도가 되도록,
        # 조금 뒤·옆에서 출발해 천천히 다가오며 멈춤 (이징 아웃). 표시 점 좌표는 마지막 프레임 기준 그대로
        from mathutils import Vector
        nf = int(os.environ.get('CLIP_FRAMES', '72'))
        back = float(os.environ.get('CLIP_BACK', '0.22'))
        side = float(os.environ.get('CLIP_SIDE', '0.06'))
        L, T = Vector(loc), Vector(tgt); d = T - L
        right = d.cross(Vector((0, 0, 1))).normalized()
        s.frame_start, s.frame_end = 1, nf
        s.render.fps = 24
        for f in range(1, nf + 1):
            u = (f - 1) / (nf - 1); e = 1 - (1 - u) ** 3   # ease-out cubic
            k = 1 - e
            p = L - d * (back * k) + right * (side * k * d.length) + Vector((0, 0, 0.03 * k * d.length))
            cam.location = p
            cam.rotation_euler = (T - p).to_track_quat('-Z', 'Y').to_euler()
            if fs: cam.data.dof.focus_distance = (T - p).length
            cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
            if fs: cam.data.dof.keyframe_insert('focus_distance', frame=f)
        os.makedirs(f'{OUT}/clip_{name}', exist_ok=True)
        s.render.filepath = f'{OUT}/clip_{name}/f_'
        s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92
        a0 = int(os.environ.get('CLIP_FROM', '1')); a1 = int(os.environ.get('CLIP_TO', str(nf)))
        s.frame_start, s.frame_end = a0, a1
        s.render.use_persistent_data = True   # 카메라만 움직이므로 장면 데이터를 프레임마다 다시 만들지 않음
        s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03
        bpy.ops.render.render(animation=True)
        s.frame_set(nf)
    else:
        s.render.filepath = f'{OUT}/{name}.png'
        bpy.ops.render.render(write_still=True)
    # hotspot coordinates for the web player
    pts = {
        'viewport': (math.cos(math.radians(-112)) * (S.R_CH + 0.14), math.sin(math.radians(-112)) * (S.R_CH + 0.14), S.H0 + 0.17),
        'gate': (S.R_CH + 0.145, -0.18, S.H0 + 0.15),
        'gate_led': (S.R_CH + 0.145, -0.06, S.H0 + 0.48),
        'cryo': (S.R_CH + 0.40, -0.135, S.H0 + 0.15),
        'cryo_disp': (S.R_CH + 0.195 + 0.674, 0, S.H0 + 0.105),
        'ion_gauge': (math.cos(math.radians(-60)) * (S.R_CH + 0.16), math.sin(math.radians(-60)) * (S.R_CH + 0.16), S.H0 + 0.24),
        'leak_port': (math.cos(math.radians(-150)) * (S.R_CH + 0.125), math.sin(math.radians(-150)) * (S.R_CH + 0.125), S.H0 + 0.08),
        'lid_oring': (0, -(S.R_CH + 0.012), S.H0 + S.HB),
        'lid_seam': (0.06, -(S.R_CH + 0.06), S.H0 + S.HB),
        'spray_gun': (-0.02, -0.73, S.H0 + S.HB + 0.12),
        'cathode': (0, -0.29, S.H0 + S.HB + 0.18),
        'ld_screen': (-0.93, -1.16, 0.52),
        'psu_screen': (-1.63, 0.35 - 0.3675, 1.13),
        'psu_arc_led': (-1.37, 0.35 - 0.368, 1.02),
        'target_face': S.lid_point((0.0, -0.15, S.H0 + S.HB - 0.011), st.get('lid_open', 0)),
        'tg_groove': S.lid_point((0.0, -0.15, S.H0 + S.HB - 0.013), st.get('lid_open', 0)),
        'tg_center': S.lid_point((0.0, 0.0, S.H0 + S.HB - 0.011), st.get('lid_open', 0)),
        'nodule': S.lid_point((-0.12, -0.09, S.H0 + S.HB - 0.011), st.get('lid_open', 0)),
        'mag_disp': (0, -0.106, S.H0 + S.HB + 0.37),
        'wafer_edge': (0, 0.14, S.H0 + 0.125 + 0.017),
        'wafer_front': (0, -0.14, S.H0 + 0.126),
        'lift_pin': (0.08 * math.cos(math.radians(210)), 0.08 * math.sin(math.radians(210)), S.H0 + 0.128),
        'esc_surface': (0.06, -0.06, S.H0 + 0.126),
        'rf_match': (0.0, -0.13, S.H0 + S.HB + 0.27),
        'match_led': (-0.10, -0.131, S.H0 + S.HB + 0.215),
        'rps': (-0.22, 0.094, S.H0 + S.HB + 0.27),
        'tv_flap': (S.R_CH + 0.195 + 0.10, 0.0, S.H0 + 0.15 + 0.02),
        'tv_bore': (S.R_CH + 0.195 + 0.135, 0.0, S.H0 + 0.15 - 0.058),
        'tv_oring': (S.R_CH + 0.195 + 0.158, -0.075, S.H0 + 0.15),
        'he_seal': (0.144 * math.cos(math.radians(-92)), 0.144 * math.sin(math.radians(-92)), S.H0 + 0.127),
        'he_hole': (0.11 * math.cos(math.radians(-45)), 0.11 * math.sin(math.radians(-45)), S.H0 + 0.127),
        'ht_tc': (-0.24, -0.544, 0.60),
        'ht_pwr': (-0.36, -0.55, 0.63),
        'lh_gap': (-1.70, 0.34, 0.627),
        'lh_end': (-1.70, 0.34, 0.585),
        'lh_dep': (-1.70, 0.335, 0.655),
        'lh_boot': (-1.70, 0.34, 0.627),
        'lh_tag': (-1.70, 0.3265, 0.72),
        'il_sw': S.ilk_point(0.478, 0.0, -0.092),
        'il_tongue': S.ilk_point(0.481, 0.006, -0.03),
        'il_brk': S.ilk_point(0.455, 0.004, 0.047),
        'il_led': S.ilk_point(0.4935, 0.012, -0.075),
        'rc_nut': (0.226, 0.06, S.H0 + S.HB + 0.30),
        'rc_jack': (0.205, 0.06, S.H0 + S.HB + 0.322),
        'rc_boot': (0.29, 0.06, S.H0 + S.HB + 0.30),
        'cd_gauge': S.cda_point('gauge'),
        'cd_bowl': S.cda_point('bowl'),
        'cd_drain': S.cda_point('drain'),
        'cd_elem': S.cda_point('elem'),
        'cd_sw': S.cda_point('sw'),
        'cd_knob': S.cda_point('knob'),
        'tp_body': ((S.R_CH + 0.495), -0.088, 0.53),
        'tp_lbl': ((S.R_CH + 0.495), -0.090, 0.50),
        'tp_disc': ((S.R_CH + 0.495) - 0.03, -0.03, 0.885),
        'tp_rim': ((S.R_CH + 0.495) - 0.05, -0.065, 0.65),
        'tp_floor': ((S.R_CH + 0.495), -0.04, 0.43),
        'tp_cap': ((S.R_CH + 0.495), 0.24, 0.78),
        'tp_out': ((S.R_CH + 0.495) + 0.17, 0, 0.44),
        'lp_pin_low': S.lp_point('pin_low'), 'lp_pin_hi': S.lp_point('pin_hi'), 'lp_edge': S.lp_point('edge_low'),
        'lp_hole': S.lp_point('hole'), 'lp_old': S.lp_point('old'), 'lp_new': S.lp_point('new'), 'lp_wafer': S.lp_point('wafer'),
        'ig_bore': S.ig_point('bore'), 'ig_grid': S.ig_point('grid'), 'ig_fil': S.ig_point('fil'), 'ig_body': S.ig_point('body'),
        'ig_blank': S.ig_point('blank'), 'ig_conn': S.ig_point('conn'),
        'gv_seal': S.gv_point('seal'), 'gv_crack': S.gv_point('crack'), 'gv_plate': S.gv_point('plate'), 'gv_film': S.gv_point('film'), 'gv_tag': S.gv_point('tag'),
        'mf_body': S.mf_point('body'), 'mf_inlet': S.mf_point('inlet'), 'mf_old': S.mf_point('old'), 'mf_new': S.mf_point('new'), 'mf_conn': S.mf_point('conn'),
        'zm_body': S.zm_point('body'), 'zm_port': S.zm_point('port'), 'zm_film': S.zm_point('film'), 'zm_new': S.zm_point('new'), 'zm_conn': S.zm_point('conn'), 'zm_cap': S.zm_point('cap'),
        'vd_old': S.vd_point('old'), 'vd_flange': S.vd_point('flange'), 'vd_new': S.vd_point('new'), 'vd_tag': S.vd_point('tag'),
        'gs_old': S.gs_point('old'), 'gs_fray': S.gs_point('fray'), 'gs_lug': S.gs_point('lug'), 'gs_new': S.gs_point('new'), 'gs_burn': S.gs_point('burn'),
        'oz_screen': S.oz_point('screen'), 'oz_scale': S.oz_point('scale'), 'oz_cap': S.oz_point('cap'), 'oz_new': S.oz_point('new'), 'oz_gasket': S.oz_point('gasket'),
        'dg_old': S.dg_point('old'), 'dg_break': S.dg_point('break'), 'dg_end': S.dg_point('end'), 'dg_new': S.dg_point('new'), 'dg_glove': S.dg_point('glove'),
        'vc_cap': S.vc_point('cap'), 'vc_shaft': S.vc_point('shaft'), 'vc_crack': S.vc_point('crack'), 'vc_old': S.vc_point('old'), 'vc_new': S.vc_point('new'), 'vc_screw': S.vc_point('screw'),
        'gp_old': S.gp_point('old'), 'gp_ind': S.gp_point('ind'), 'gp_vcr': S.gp_point('vcr'), 'gp_new': S.gp_point('new'), 'gp_gasket': S.gp_point('gasket'),
        'rg_fan': S.rg_point('fan'), 'rg_dust': S.rg_point('dust'), 'rg_filter': S.rg_point('filter'), 'rg_hub': S.rg_point('hub'), 'rg_new': S.rg_point('new'),
        'dv_act': S.dv_point('act'), 'dv_body': S.dv_point('body'), 'dv_dep': S.dv_point('dep'), 'dv_port': S.dv_point('port'), 'dv_gasket': S.dv_point('gasket'), 'dv_new': S.dv_point('new'),
        'ms_lens': S.ms_point('lens'), 'ms_lens2': S.ms_point('lens2'), 'ms_body': S.ms_point('body'), 'ms_cable': S.ms_point('cable'), 'ms_wipe': S.ms_point('wipe'), 'ms_bottle': S.ms_point('bottle'),
        'eb_blade': S.eb_point('blade'), 'eb_pad': S.eb_point('pad'), 'eb_hole': S.eb_point('hole'), 'eb_root': S.eb_point('root'), 'eb_old': S.eb_point('old'), 'eb_new': S.eb_point('new'),
        'pr_tube': S.pr_point('tube'), 'pr_float': S.pr_point('float'), 'pr_dep': S.pr_point('dep'), 'pr_valve': S.pr_point('valve'), 'pr_new': S.pr_point('new'), 'pr_brush': S.pr_point('brush'),
        'kc_cable': S.kc_point('cable'), 'kc_shell': S.kc_point('shell'), 'kc_pin': S.kc_point('pin'), 'kc_burn': S.kc_point('burn'), 'kc_ring': S.kc_point('ring'), 'kc_new': S.kc_point('new'), 'kc_socket': S.kc_point('socket'),
        'sn_manifold': S.sn_point('manifold'), 'sn_coil': S.sn_point('coil'), 'sn_silencer': S.sn_point('silencer'), 'sn_clog': S.sn_point('clog'), 'sn_led': S.sn_point('led'), 'sn_new': S.sn_point('new'), 'sn_newsil': S.sn_point('newsil'),
        'bw_bellows': S.bw_point('bellows'), 'bw_crack': S.bw_point('crack'), 'bw_flange': S.bw_point('flange'), 'bw_oring': S.bw_point('oring'), 'bw_new': S.bw_point('new'), 'bw_helium': S.bw_point('helium'),
        'hd_plate': S.hd_point('plate'), 'hd_dep': S.hd_point('dep'), 'hd_clog': S.hd_point('clog'), 'hd_edge': S.hd_point('edge'), 'hd_new': S.hd_point('new'), 'hd_gauge': S.hd_point('gauge'),
        'sd_disk': S.sd_point('disk'), 'sd_dep': S.sd_point('dep'), 'sd_edge': S.sd_point('edge'), 'sd_arm': S.sd_point('arm'), 'sd_flake': S.sd_point('flake'), 'sd_new': S.sd_point('new'),
        'cl_ring': S.cl_point('ring'), 'cl_dep': S.cl_point('dep'), 'cl_lip': S.cl_point('lip'), 'cl_flake': S.cl_point('flake'), 'cl_new': S.cl_point('new'),
        'wf_screen': S.wf_point('screen'), 'wf_scale': S.wf_point('scale'), 'wf_cap': S.wf_point('cap'), 'wf_gasket': S.wf_point('gasket'), 'wf_new': S.wf_point('new'),
        'tc_tip': S.tc_point('tip'), 'tc_bend': S.tc_point('bend'), 'tc_plug': S.tc_point('plug'), 'tc_pin': S.tc_point('pin'), 'tc_new': S.tc_point('new'),
        'ep_film': S.ep_point('film'), 'ep_old': S.ep_point('old'), 'ep_oring': S.ep_point('oring'), 'ep_flange': S.ep_point('flange'), 'ep_new': S.ep_point('new'),
        'throttle': (S.R_CH + 0.28, -0.19, S.H0 + 0.17),
        'foreline': (S.R_CH + 0.495, 0, S.H0 - 0.25),
        'sh_face': S.lid_point((0.0, -0.05, S.H0 + S.HB - 0.011), st.get('lid_open', 0)),
        'sh_edge': S.lid_point((0.10, -0.19, S.H0 + S.HB - 0.011), st.get('lid_open', 0)),
        'ald_valve2': (-0.035, -0.0822, S.H0 + S.HB + 0.258),
        'ald_seat': (-0.035, -0.06, S.H0 + S.HB + 0.193),
        'ald_mani': (0.07, -0.105, S.H0 + S.HB + 0.172),
        'ald_jacket': (-0.30, 0.0, S.H0 + S.HB + 0.30),
        'canister': (-1.60, 0.285, 0.30),
        'can_disp': (-1.40, 0.0145, 0.78),
        'cr_seat': (S.R_CH + 0.195 + 0.24, 0, S.H0 + 0.15 + 0.152),
        'cr_parts': (S.R_CH + 0.195 + 0.165, -0.01, S.H0 + 0.15 + 0.145),
        'cr_relief': (S.R_CH + 0.195 + 0.24, -0.02, S.H0 + 0.15 + 0.19),
        'can_vcr': (-1.60 - 0.045, 0.285 - 0.03, 0.51),
        'can_lcap': (-1.60 - 0.09, 0.285 - 0.07, 0.596),
        'can_valves': (-1.60, 0.285, 0.548),
        'cw_flow': (-0.045, -0.546, 0.42),
        'cw_switch': (-0.045 + 0.055, -0.558, 0.43),
        'cw_strainer': (-0.085, -0.55, 0.544),
        'cw_valve': (-0.045, -0.58, 0.69),
        'cw_loto': (0.015, -0.596, 0.648),
        'cw_screen': (0.05, -0.60, 0.315),
        'll_lid': (-0.95, -0.74 - 0.17, S.H0 + 0.35),
        'll_oring': (-0.95 - 0.035, -0.74 - 0.148, S.H0 + 0.324),
        'll_gauge': (-0.95 + 0.27, -0.74 - 0.086, S.H0 + 0.235),
        'll_vent': (-0.95 - 0.23, -0.74 - 0.06, S.H0 + 0.315),
        'sv_cyl': (-(S.R_CH + 0.17), -0.317, S.H0 + 0.15),
        'sv_sensor': (-(S.R_CH + 0.17) + 0.010, -0.326, S.H0 + (0.245 if st.get('sv') == 'ok' else 0.205)),
        'sv_door': (-(S.R_CH + 0.17), -0.28, S.H0 + 0.24),
        'cda_gauge': (-(S.R_CH + 0.40), -0.572, S.H0 + 0.22),
        'shield_flake': (-(S.R_CH - 0.045) * 0.3, -(S.R_CH - 0.045) * 0.95, S.H0 + S.HB - 0.10),
    }
    with open(f'{OUT}/{name}.json', 'w') as f:
        json.dump(S.project(cam, pts), f, indent=1)

if __name__ == '__main__':
    name = sys.argv[1]
    res = tuple(int(x) for x in sys.argv[2].split('x')) if len(sys.argv) > 2 else (1600, 900)
    smp = int(sys.argv[3]) if len(sys.argv) > 3 else 128
    run(name, res, smp)
