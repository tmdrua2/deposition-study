# 정비 시뮬레이션 장면 만들기 (선택 도우미)

사이트를 보는 데는 필요 없습니다. `img/sim/` 장면 사진을 다시 만들 때만 씁니다.

- 무엇: Blender(파이썬 모듈 `bpy` 4.2)로 일반적인 PVD 스퍼터 챔버와 클린룸을 (상태 `pecvd`를 켜면 샤워헤드·RF 정합기를 단 PECVD 챔버로, `ald`를 켜면 리드 위 ALD 밸브 묶음을 단 ALD 챔버로) 만들고, Cycles로 실사형 CG 장면을 렌더합니다. 특정 회사 장비가 아닙니다.
- 준비: `pip install bpy==4.2.0 pillow` (파이썬 3.11)
- 렌더: `python render.py 장면이름 1600x900 96` → `out/장면이름.png`와 표시점 좌표 `out/장면이름.json`
  - 장면 이름: hero, overview, gate, cryo, leak, leak_tip, lid_open, regen (1편) · arc_psu, arc_target, arc_shield (2편) · unif_magnet, unif_magnet_ok, unif_target (3편) · dechuck_stuck, dechuck_esc, dechuck_esc_clean, dechuck_ok (4편) · pe_overview, pe_hero, pe_rf, pe_match, pe_sh_dirty, pe_sh_clean, pe_rf_ok (5편, PECVD) · ald_overview, ald_valves, ald_valves_ok, ald_valve_off, ald_disp, ald_disp_ok, ald_canister (6편, ALD) · pp_rps, pp_rps_ok, pp_wall_dirty, pp_wall_clean (7편, PECVD 파티클; pe_ 장면 일부를 다시 씀) · ap_mfc, ap_mfc_ok (8편, ALD 퍼지; ald_ 장면 일부를 다시 씀)
  - 1장에 CPU로 몇 분 걸립니다. 확인용은 `640x360 16`
- 사이트에 넣기: `python export.py` → `img/sim/pvd/*-1600.webp`, `*-960.webp`를 만들고 편마다 `js/guide/sim-pvd-<편>-data.js`의 `points`를 채웁니다. `pe_`, `pp_` 장면은 `img/sim/pecvd/`로, `ald_`, `ap_` 장면은 `img/sim/ald/`로, 이름이 다른 데이터 파일은 `FILE`에 적습니다. 편과 그 편이 쓰는 장면은 `export.py`의 `SCEN`에 적습니다.
- 파일: `scene.py`(장비·방 모델), `render.py`(카메라·장면 목록·화면 글자), `export.py`(변환)
