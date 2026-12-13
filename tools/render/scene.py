# PVD sputter process module, procedural, for photoreal Cycles renders.
# Units: meters. Chamber axis = Z at origin. Front of tool faces -Y.
import bpy, math, bmesh
from mathutils import Vector, Euler, Matrix

PI = math.pi

# ------------------------------------------------------------------ reset
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = -0.9
    s.render.image_settings.file_format = 'PNG'
    s.cycles.max_bounces = 8
    s.cycles.glossy_bounces = 6
    s.cycles.transmission_bounces = 6
    return s

# ------------------------------------------------------------------ materials
MATS = {}
def node_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    return m, nt, b

def mat_steel(name='steel', rough=0.16, aniso=0.3, tint=(0.78, 0.78, 0.77)):
    m, nt, b = node_mat(name)
    b.inputs['Base Color'].default_value = (*tint, 1)
    b.inputs['Metallic'].default_value = 1.0
    b.inputs['Anisotropic'].default_value = aniso
    # roughness variation (fingerprints / grain) so it never reads as CG-perfect
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 8
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = rough * 0.92; mr.inputs['To Max'].default_value = rough * 1.12
    nt.links.new(n.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], b.inputs['Roughness'])
    # fine brushed bump
    w = nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 400; w.inputs['Distortion'].default_value = 6
    w.inputs['Detail'].default_value = 4
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.02
    nt.links.new(w.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    MATS[name] = m; return m

def mat_plain(name, color, rough=0.5, metal=0.0, coat=0.0, emis=None, estr=0.0, trans=0.0, ior=1.45, alpha=1.0, spec=0.5):
    m, nt, b = node_mat(name)
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    b.inputs['Specular IOR Level'].default_value = spec
    if emis:
        b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = estr
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    MATS[name] = m; return m

def mat_image(name, path, rough=0.25, estr=1.0):
    m, nt, b = node_mat(name)
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(path)
    nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(tex.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = estr
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = 1.0
    MATS[name] = m; return m

def mat_floor():
    # perforated raised-floor tiles, 600 mm grid
    m, nt, b = node_mat('floor')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    def mathn(op, a=None, b_=None, v=None):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op
        if a is not None: nt.links.new(a, n.inputs[0])
        if b_ is not None:
            if isinstance(b_, float) or isinstance(b_, int): n.inputs[1].default_value = b_
            else: nt.links.new(b_, n.inputs[1])
        return n.outputs[0]
    k = 1 / 0.6
    fx = mathn('FRACT', mathn('MULTIPLY', sep.outputs['X'], k)); fy = mathn('FRACT', mathn('MULTIPLY', sep.outputs['Y'], k))
    ex = mathn('MINIMUM', fx, mathn('SUBTRACT', 1.0, fx)) if False else None
    # seam: distance to tile edge
    sx = mathn('ABSOLUTE', mathn('SUBTRACT', fx, 0.5)); sy = mathn('ABSOLUTE', mathn('SUBTRACT', fy, 0.5))
    edge = mathn('MAXIMUM', sx, sy)
    seam = mathn('GREATER_THAN', edge, 0.493)
    # perforation dots
    kd = 1 / 0.02
    dx = mathn('SUBTRACT', mathn('FRACT', mathn('MULTIPLY', sep.outputs['X'], kd)), 0.5)
    dy = mathn('SUBTRACT', mathn('FRACT', mathn('MULTIPLY', sep.outputs['Y'], kd)), 0.5)
    r = mathn('SQRT', mathn('ADD', mathn('MULTIPLY', dx, dx), mathn('MULTIPLY', dy, dy)))
    hole = mathn('LESS_THAN', r, 0.2)
    inner = mathn('LESS_THAN', edge, 0.46)
    hole = mathn('MULTIPLY', hole, inner)
    dark = mathn('MAXIMUM', seam, hole)
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (0.62, 0.63, 0.64, 1); mix.inputs[7].default_value = (0.08, 0.085, 0.09, 1)
    nt.links.new(dark, mix.inputs[0]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.32; rr.inputs['To Max'].default_value = 0.9
    nt.links.new(dark, rr.inputs['Value']); nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
    b.inputs['Metallic'].default_value = 0.6
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.5; bump.inputs['Distance'].default_value = 0.002
    nt.links.new(dark, bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    # invert bump so holes go in
    bump.invert = True
    MATS['floor'] = m; return m

def mat_braid(name='braid'):
    m, nt, b = node_mat(name)
    b.inputs['Base Color'].default_value = (0.7, 0.7, 0.7, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = 0.35
    tc = nt.nodes.new('ShaderNodeTexCoord')
    w1 = nt.nodes.new('ShaderNodeTexWave'); w1.wave_type = 'BANDS'; w1.inputs['Scale'].default_value = 60
    w2 = nt.nodes.new('ShaderNodeTexWave'); w2.wave_type = 'BANDS'; w2.inputs['Scale'].default_value = 60; w2.bands_direction = 'Y'
    nt.links.new(tc.outputs['Object'], w1.inputs['Vector']); nt.links.new(tc.outputs['Object'], w2.inputs['Vector'])
    mm = nt.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'
    nt.links.new(w1.outputs['Fac'], mm.inputs[0]); nt.links.new(w2.outputs['Fac'], mm.inputs[1])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.6
    nt.links.new(mm.outputs[0], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    MATS[name] = m; return m

def make_materials():
    mat_steel('steel')
    mat_steel('steel_dull', rough=0.30, aniso=0.1, tint=(0.70, 0.70, 0.70))
    mat_steel('alu', rough=0.42, aniso=0.0, tint=(0.83, 0.84, 0.86))
    mat_plain('panel', (0.86, 0.87, 0.87), rough=0.42, coat=0.15)
    mat_plain('panel_grey', (0.42, 0.44, 0.46), rough=0.5)
    mat_plain('wall', (0.90, 0.91, 0.92), rough=0.55)
    mat_plain('ceil', (0.18, 0.19, 0.2), rough=0.6)
    mat_plain('dark_struct', (0.06, 0.065, 0.07), rough=0.45, metal=0.3)
    mat_plain('black_rubber', (0.02, 0.02, 0.02), rough=0.6)
    mat_plain('cable', (0.03, 0.03, 0.035), rough=0.45, coat=0.3)
    mat_plain('blue_tube', (0.02, 0.18, 0.62), rough=0.3, coat=0.5)
    mat_plain('red_tube', (0.62, 0.03, 0.03), rough=0.3, coat=0.5)
    mat_plain('yellow', (0.85, 0.62, 0.02), rough=0.4, coat=0.3)
    mat_plain('valve_blue', (0.05, 0.22, 0.55), rough=0.35, coat=0.4)
    mat_plain('glass', (0.95, 0.97, 0.98), rough=0.02, trans=1.0, ior=1.47)
    mat_plain('screen_off', (0.01, 0.012, 0.015), rough=0.08, coat=1.0)
    mat_plain('led_green', (0.1, 1.0, 0.3), emis=(0.1, 1.0, 0.3), estr=6)
    mat_plain('led_red', (1.0, 0.08, 0.05), emis=(1.0, 0.08, 0.05), estr=8)
    mat_plain('led_amber', (1.0, 0.55, 0.05), emis=(1.0, 0.55, 0.05), estr=6)
    mat_plain('led_off', (0.08, 0.08, 0.08), rough=0.2)
    mat_plain('chamber_dark', (0.0, 0.0, 0.0), rough=0.9)
    mat_plain('plasma', (0.62, 0.42, 1.0), emis=(0.70, 0.48, 1.0), estr=140)
    mat_plain('plasma_pe', (1.0, 0.45, 0.78), emis=(1.0, 0.42, 0.75), estr=140)   # PECVD (SiH4/N2O 등) 플라즈마: 분홍빛 [예시]
    mat_plain('aln', (0.80, 0.80, 0.78), rough=0.42)                  # 세라믹 히터(AlN) 윗면
    mat_plain('sh_face', (0.66, 0.67, 0.69), metal=1, rough=0.38)     # 샤워헤드 아랫면(알루미늄)
    mat_plain('sh_hole', (0.01, 0.01, 0.012), rough=0.9)
    mat_plain('powder', (0.86, 0.85, 0.80), rough=0.9)               # 샤워헤드에 쌓인 흰 증착물(분말)
    mat_plain('orange_ring', (0.85, 0.30, 0.04), rough=0.5)
    mat_plain('oring', (0.05, 0.05, 0.05), rough=0.55, coat=0.2)
    mat_plain('nodule', (0.03, 0.03, 0.035), rough=0.7)
    mat_plain('erosion', (0.07, 0.07, 0.075), metal=0.2, rough=0.6)   # 침식 띠: 빛을 덜 반사하는 짙은 회색
    mat_plain('ti_target', (0.50, 0.50, 0.52), metal=1, rough=0.34)   # Ti 타깃: 알루미늄보다 어둡고 거친 회색
    mat_plain('flake', (0.62, 0.60, 0.56), metal=1, rough=0.32)      # 들뜬 막: 뒤집혀 밝은 면이 보임
    mat_plain('shield_dep', (0.27, 0.27, 0.29), metal=1, rough=0.62)  # 막이 두껍게 쌓인 실드 (짙은 무광 회색)
    mat_plain('ffu', (1, 1, 1), emis=(1.0, 0.98, 0.95), estr=4)
    mat_plain('brass', (0.78, 0.6, 0.3), metal=1, rough=0.3)
    mat_plain('nitrile', (0.18, 0.32, 0.75), rough=0.55)
    mat_plain('label', (0.95, 0.95, 0.93), rough=0.6)
    mat_floor(); mat_braid()

# ------------------------------------------------------------------ geometry helpers
def finish(o, mat, bevel=0.002, seg=3, smooth=True):
    if mat: o.data.materials.append(MATS[mat] if isinstance(mat, str) else mat)
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = seg
        bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(35); bv.harden_normals = True
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    return o

def cyl(name, r, depth, loc, rot=(0, 0, 0), mat='steel', verts=96, bevel=0.002, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    return finish(o, mat, bevel)

def tube(name, r_out, r_in, depth, loc, rot=(0, 0, 0), mat='steel', verts=96, bevel=0.0015):
    o = cyl(name, r_out, depth, loc, rot, mat, verts, bevel=0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r_in, depth=depth * 1.2, location=loc, rotation=rot)
    cut = bpy.context.object
    bo = o.modifiers.new('cut', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; bo.solver = 'EXACT'
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='cut')
    bpy.data.objects.remove(cut)
    return finish(o, None, bevel)

def box(name, size, loc, mat='panel', bevel=0.003, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, mat, bevel, smooth=True)

def screen(name, w, h, loc, rot, mat):
    # 화면 글자용 평면: UV가 0~1 전체라서 그림이 한 장 그대로 붙음
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, mat, bevel=0)

def lid_point(p, deg):
    # 리드에 붙은 점이 리드를 deg만큼 열었을 때 가는 자리 (경첩 축 X)
    zl = H0 + HB; hy, hz = R_CH + 0.07, zl + 0.02
    if not deg: return p
    a = math.radians(deg); y, z = p[1] - hy, p[2] - hz
    return (p[0], hy + y * math.cos(a) - z * math.sin(a), hz + y * math.sin(a) + z * math.cos(a))

def torus(name, R, r, loc, rot=(0, 0, 0), mat='oring'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=128, minor_segments=24)
    o = bpy.context.object; o.name = name
    return finish(o, mat, bevel=0)

def sphere(name, r, loc, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=32, ring_count=16)
    o = bpy.context.object; o.name = name; return finish(o, mat, bevel=0)

def axis_rot(axis):
    return {'Z': (0, 0, 0), 'X': (0, PI / 2, 0), 'Y': (PI / 2, 0, 0)}[axis]

def bolt_ring(prefix, center, axis, R, n, mat='steel_dull', head=0.0085, h=0.007, phase=0.0, out=1):
    c = Vector(center)
    for i in range(n):
        a = phase + 2 * PI * i / n
        if axis == 'Z': p = c + Vector((R * math.cos(a), R * math.sin(a), out * h / 2))
        elif axis == 'Y': p = c + Vector((R * math.cos(a), out * h / 2, R * math.sin(a)))
        else: p = c + Vector((out * h / 2, R * math.cos(a), R * math.sin(a)))
        cyl(f'{prefix}_{i}', head, h, p, axis_rot(axis), mat, verts=6, bevel=0.0008)

def pipe(name, pts, r, mat='steel', res=12):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    cu.bevel_depth = r; cu.bevel_resolution = 6; cu.resolution_u = res; cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    o.data.materials.append(MATS[mat])
    return o

def poly_pipe(name, pts, r, mat='steel', bend=0.03):
    # rigid tubing: straight runs with rounded bends
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('POLY')
    out = []
    P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        if 0 < i < len(P) - 1:
            a = (P[i - 1] - p).normalized(); b = (P[i + 1] - p).normalized()
            for t in range(0, 7):
                u = t / 6
                q0 = p + a * bend; q2 = p + b * bend
                out.append((1 - u) ** 2 * q0 + 2 * (1 - u) * u * p + u * u * q2)
        else:
            out.append(p)
    sp.points.add(len(out) - 1)
    for sp_pt, q in zip(sp.points, out): sp_pt.co = (*q, 1)
    cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    o.data.materials.append(MATS[mat]); return o

# ------------------------------------------------------------------ the tool
H0 = 0.95          # chamber bottom
HB = 0.36          # chamber body height
R_CH = 0.40

def ilk_point(r, tt, dz):
    # 19편 리드 안전 스위치 근처 점 (build_tool의 ilk 좌표와 같은 계산)
    ia = math.radians(-40)
    return (r * math.sin(ia) + tt * math.cos(ia), -r * math.cos(ia) + tt * math.sin(ia), H0 + HB + dz)

def cda_point(name):
    px, py = 0.45, -0.512
    ly = py - 0.045; zl_ = 0.62
    x0, x1, x2 = px - 0.065, px + 0.005, px + 0.07
    return {'gauge': (x1, ly - 0.045, zl_), 'bowl': (x0, ly - 0.02, zl_ - 0.09), 'drain': (x0, ly, zl_ - 0.13),
            'elem': (x0, ly - 0.02, zl_ - 0.06), 'sw': (x2, ly - 0.022, zl_ + 0.012), 'knob': (x1, ly, zl_ + 0.07)}[name]

def lp_point(name):
    # 23편 리프트 핀 장면의 표시 점
    top = H0 + 0.125
    a = math.radians(330); px, py = 0.08 * math.cos(a), 0.08 * math.sin(a)
    b = math.radians(90); qx, qy = 0.08 * math.cos(b), 0.08 * math.sin(b)
    return {'pin_low': (px, py, top + 0.006), 'pin_hi': (qx, qy, top + 0.017),
            'edge_low': (0.15 * math.cos(math.radians(-45)), 0.15 * math.sin(math.radians(-45)), top + 0.006),
            'hole': (px, py, top + 0.0015), 'old': (-0.005 + 0.012, -0.118 + 0.012, top + 0.005),
            'new': (-0.005, -0.118 - 0.012, top + 0.005), 'wafer': (0.0, 0.0, top + 0.016)}[name]

MF_POS = (0.40, -0.40)

def mf_point(name):
    # 26편 MFC 장면의 표시 점
    mx, my = MF_POS; base = 0.89 + 0.0012
    return {'body': (mx + 0.005, my - 0.016, base + 0.067), 'inlet': (mx - 0.091, my, base + 0.011), 'old': (mx - 0.062, my - 0.058, base + 0.003),
            'new': (mx - 0.016, my - 0.058, base + 0.003), 'conn': (mx + 0.02, my, base + 0.098)}[name]

ZM_POS = (0.40, -0.40)

def zm_point(name):
    # 27편 떼어 낸 압력계(커패시턴스 마노미터) 장면의 표시 점 (압력계 축을 30도 돌려 놓음)
    mx, my = ZM_POS; base = 0.89 + 0.0012; zc = base + 0.032; th = math.radians(30)
    P = lambda dx, yy, ox=0.0: (mx + ox + dx * math.cos(th), yy + dx * math.sin(th), zc)
    return {'body': P(0.03, my), 'port': P(-0.066, my), 'film': P(-0.070, my), 'new': P(-0.070, my - 0.080, 0.03),
            'conn': P(0.085, my), 'cap': (mx - 0.10, my - 0.035, base + 0.008)}[name]

VD_POS = (0.40, -0.40)

def vd_point(name):
    # 28편 떼어 낸 벤트 디퓨저 장면의 표시 점
    mx, my = VD_POS; base = 0.89 + 0.0012; th = math.radians(30)
    P = lambda dx, yy, ox=0.0, z=base + 0.016: (mx + ox + dx * math.cos(th), yy + dx * math.sin(th), z)
    return {'old': P(-0.035, my), 'flange': P(0.012, my), 'new': P(-0.035, my - 0.075, 0.03), 'valve': (mx + 0.10, my + 0.06, base + 0.03),
            'tag': P(0.012, my, 0.0, base + 0.034)}[name]

GS_POS = (0.40, -0.40)

def gs_point(name):
    # 29편 떼어 낸 RF 접지 스트랩 장면의 표시 점
    mx, my = GS_POS; base = 0.89 + 0.0012
    return {'old': (mx - 0.005, my + 0.002, base + 0.003), 'fray': (mx - 0.046, my + 0.002, base + 0.003), 'lug': (mx + 0.072, my + 0.004, base + 0.004),
            'new': (mx - 0.005, my - 0.060, base + 0.003), 'burn': (mx - 0.040, my + 0.002, base + 0.003)}[name]

OZ_POS = (0.40, -0.40)

def oz_point(name):
    # 30편 오존 발생기 냉각수 스트레이너 망 장면의 표시 점
    mx, my = OZ_POS; base = 0.89 + 0.0012
    return {'screen': (mx - 0.010, my + 0.004, base + 0.022), 'scale': (mx - 0.030, my + 0.002, base + 0.024), 'cap': (mx + 0.060, my + 0.010, base + 0.030),
            'new': (mx - 0.010, my - 0.066, base + 0.022), 'gasket': (mx + 0.062, my - 0.050, base + 0.003)}[name]

DG_POS = (0.40, -0.40)

def dg_point(name):
    # 31편 디개스 챔버에서 뺀 할로겐 램프 장면의 표시 점
    mx, my = DG_POS; base = 0.89 + 0.0012
    return {'old': (mx - 0.020, my + 0.004, base + 0.012), 'break': (mx - 0.004, my + 0.004, base + 0.008), 'end': (mx + 0.048, my + 0.004, base + 0.010),
            'new': (mx - 0.010, my - 0.058, base + 0.012), 'glove': (mx + 0.050, my - 0.098, base + 0.004)}[name]

VC_POS = (0.40, -0.40)

def vc_point(name):
    # 32편 정합기에서 뺀 진공 가변 커패시터와 축 커플링 장면의 표시 점
    mx, my = VC_POS; base = 0.89 + 0.0012
    return {'cap': (mx - 0.024, my + 0.004, base + 0.020), 'shaft': (mx + 0.010, my + 0.004, base + 0.016), 'crack': (mx + 0.052, my + 0.006, base + 0.012),
            'old': (mx + 0.046, my + 0.006, base + 0.012), 'new': (mx + 0.016, my - 0.058, base + 0.012), 'screw': (mx + 0.040, my + 0.006, base + 0.0175)}[name]

GP_POS = (0.40, -0.40)

def gp_point(name):
    # 33편 퍼지 N2 정제기 카트리지 장면의 표시 점
    mx, my = GP_POS; base = 0.89 + 0.0012
    return {'old': (mx - 0.030, my + 0.004, base + 0.026), 'ind': (mx - 0.008, my + 0.004 - 0.0151 * 0.755, base + 0.0150 + 0.0151 * 0.656), 'vcr': (mx + 0.052, my + 0.004, base + 0.016),
            'new': (mx - 0.020, my - 0.062, base + 0.026), 'gasket': (mx + 0.070, my - 0.070, base + 0.003)}[name]

MS_POS = (0.40, -0.40)

def ms_point(name):
    # 41편 로드락 웨이퍼 매핑 센서 장면의 표시 점
    mx, my = MS_POS; base = 0.89 + 0.0012
    return {'lens': (mx - 0.034, my - 0.0045, base + 0.017), 'lens2': (mx + 0.010, my - 0.0045, base + 0.017), 'body': (mx - 0.034, my - 0.0035, base + 0.0275),
            'cable': (mx - 0.034, my + 0.040, base + 0.003), 'wipe': (mx + 0.070, my - 0.050, base + 0.002), 'bottle': (mx + 0.090, my + 0.010, base + 0.025)}[name]

EB_POS = (0.40, -0.40)

def eb_point(name):
    # 40편 반송 로봇 블레이드 패드 장면의 표시 점
    mx, my = EB_POS; base = 0.89 + 0.0012
    a = math.radians(-20); ca, sa = math.cos(a), math.sin(a)
    L = lambda u, v: (mx - 0.020 + u * ca - v * sa, my + 0.010 + u * sa + v * ca)
    d = {'blade': L(0.000, 0.000) + (base + 0.004,), 'pad': L(0.072, 0.016) + (base + 0.005,), 'hole': L(0.072, -0.016) + (base + 0.005,),
         'root': L(-0.014, 0.000) + (base + 0.005,), 'old': (mx + 0.070, my - 0.060, base + 0.002), 'new': L(0.072, -0.016) + (base + 0.005,)}
    return d[name]

RG_POS = (0.40, -0.40)

def rg_point(name):
    # 39편 RF 발생기 냉각 팬과 거름 필터 장면의 표시 점
    mx, my = RG_POS; base = 0.89 + 0.0012
    return {'fan': (mx - 0.040, my - 0.018, base + 0.010), 'dust': (mx - 0.052, my + 0.022, base + 0.013), 'filter': (mx + 0.045, my + 0.015, base + 0.007),
            'hub': (mx - 0.040, my + 0.010, base + 0.014), 'new': (mx + 0.010, my - 0.070, base + 0.007)}[name]

DV_POS = (0.40, -0.40)

def dv_point(name):
    # 38편 ALD 원료 밸브(다이어프램 밸브) 장면의 표시 점
    mx, my = DV_POS; base = 0.89 + 0.0012
    vx, vy = mx - 0.020, my + 0.010
    return {'act': (vx, vy - 0.010, base + 0.046), 'body': (vx - 0.008, vy - 0.012, base + 0.012), 'dep': (vx + 0.0219, vy - 0.0262, base + 0.0105),
            'port': (vx - 0.0219, vy + 0.0262, base + 0.0105), 'gasket': (mx - 0.021, my - 0.075, base + 0.002), 'new': (mx + 0.080, my - 0.072, base + 0.040)}[name]

PR_POS = (0.40, -0.40)

def pr_point(name):
    # 43편 드라이 펌프 퍼지 N2 유량계 장면의 표시 점
    mx, my = PR_POS; base = 0.89 + 0.0012; zb = base + 0.0010
    return {'tube': (mx + 0.020, my, zb + 0.016), 'float': (mx - 0.012, my, zb + 0.016), 'dep': (mx - 0.032, my - 0.004, zb + 0.016),
            'valve': (mx + 0.064, my - 0.016, zb + 0.016), 'new': (mx + 0.004, my, zb + 0.016), 'brush': (mx + 0.010, my - 0.060, zb + 0.003)}[name]

KC_POS = (0.40, -0.40)

def kc_point(name):
    # 47편 PVD 타깃 DC 전원 케이블 커넥터 장면의 표시 점
    mx, my = KC_POS; base = 0.89 + 0.0012; zc = base + 0.0010 + 0.016
    cx, cy = mx - 0.020, my + 0.010
    return {'cable': (cx - 0.090, cy + 0.004, zc), 'shell': (cx + 0.012, cy, zc + 0.012), 'pin': (cx + 0.046, cy, zc + 0.002),
            'burn': (cx + 0.041, cy - 0.004, zc + 0.006), 'ring': (cx + 0.024, cy, zc + 0.016), 'new': (mx + 0.070, my - 0.085, base + 0.016),
            'socket': (mx - 0.060, my - 0.085, base + 0.010)}[name]

SN_POS = (0.40, -0.40)

def sn_point(name):
    # 46편 ALD 공압 솔레노이드 밸브 매니폴드 장면의 표시 점
    mx, my = SN_POS; base = 0.89 + 0.0012
    bx, by = mx - 0.020, my + 0.010; zt = base + 0.0010 + 0.020
    return {'manifold': (bx - 0.040, by - 0.020, base + 0.012), 'coil': (bx - 0.027, by, zt + 0.030), 'silencer': (bx - 0.027, by - 0.036, zt - 0.006),
            'clog': (bx - 0.027, by - 0.044, zt - 0.006), 'led': (bx - 0.027, by - 0.014, zt + 0.058), 'new': (mx + 0.090, my - 0.085, base + 0.010),
            'newsil': (mx + 0.010, my - 0.095, base + 0.006)}[name]

BW_POS = (0.40, -0.40)

def bw_point(name):
    # 45편 받침대 승강 벨로우즈 장면의 표시 점
    mx, my = BW_POS; base = 0.89 + 0.0012; zc = base + 0.0010 + 0.034
    cx, cy = mx - 0.010, my + 0.010
    return {'bellows': (cx - 0.035, cy - 0.030, zc + 0.012), 'crack': (cx - 0.0027, cy - 0.0226, zc + 0.0226), 'flange': (cx - 0.068, cy - 0.020, zc + 0.010),
            'oring': (cx + 0.074, cy - 0.020, zc + 0.020), 'new': (mx + 0.060, my - 0.100, base + 0.030), 'helium': (mx - 0.085, my - 0.095, base + 0.010)}[name]

HD_POS = (0.40, -0.40)

def hd_point(name):
    # 44편 ALD 샤워헤드 면판 장면의 표시 점
    mx, my = HD_POS; base = 0.89 + 0.0012
    cx, cy = mx - 0.010, my + 0.004; zt = base + 0.0010 + 0.0060
    return {'plate': (cx + 0.050, cy - 0.030, zt), 'dep': (cx, cy, zt + 0.0006), 'clog': (cx + 0.011, cy + 0.000, zt + 0.0006),
            'edge': (cx - 0.055, cy - 0.022, zt), 'new': (mx + 0.100, my - 0.085, base + 0.006), 'gauge': (mx - 0.030, my - 0.095, base + 0.002)}[name]

SD_POS = (0.40, -0.40)

def sd_point(name):
    # 42편 셔터 디스크 장면의 표시 점
    mx, my = SD_POS; base = 0.89 + 0.0012
    cx, cy = mx - 0.010, my + 0.004
    return {'disk': (cx + 0.030, cy - 0.020, base + 0.006), 'dep': (cx - 0.018, cy + 0.016, base + 0.008), 'edge': (cx - 0.052, cy - 0.020, base + 0.007),
            'arm': (cx + 0.082, cy + 0.004, base + 0.006), 'flake': (mx - 0.040, my - 0.088, base + 0.002), 'new': (mx + 0.090, my - 0.080, base + 0.005)}[name]

CL_POS = (0.40, -0.40)

def cl_point(name):
    # 37편 클램프 링 장면의 표시 점
    mx, my = CL_POS; base = 0.89 + 0.0012
    cx, cy = mx - 0.010, my + 0.004
    return {'ring': (cx + 0.050, cy - 0.012, base + 0.004), 'dep': (cx - 0.020, cy + 0.030, base + 0.006), 'lip': (cx + 0.024, cy - 0.018, base + 0.005),
            'flake': (mx - 0.035, my - 0.085, base + 0.002), 'new': (mx + 0.136, my - 0.080, base + 0.004)}[name]

WF_POS = (0.40, -0.40)

def wf_point(name):
    # 36편 원격 플라즈마 냉각수 거름망 장면의 표시 점
    mx, my = WF_POS; base = 0.89 + 0.0012
    return {'screen': (mx - 0.026, my + 0.006, base + 0.012), 'scale': (mx - 0.044, my + 0.006, base + 0.016), 'cap': (mx + 0.040, my + 0.008, base + 0.010),
            'gasket': (mx + 0.068, my - 0.036, base + 0.002), 'new': (mx - 0.020, my - 0.060, base + 0.012)}[name]

TC_POS = (0.40, -0.40)

def tc_point(name):
    # 35편 ALD 히터 열전대 장면의 표시 점
    mx, my = TC_POS; base = 0.89 + 0.0012
    return {'tip': (mx - 0.064, my + 0.030, base + 0.004), 'bend': (mx - 0.020, my + 0.010, base + 0.003), 'plug': (mx + 0.060, my + 0.004, base + 0.008),
            'pin': (mx + 0.074, my + 0.004, base + 0.008), 'new': (mx - 0.010, my - 0.060, base + 0.004)}[name]

EP_POS = (0.40, -0.40)

def ep_point(name):
    # 34편 세정 끝점 검출 창(OES 뷰포트)에서 뺀 석영 창 장면의 표시 점
    mx, my = EP_POS; base = 0.89 + 0.0012
    return {'film': (mx - 0.034, my + 0.008, base + 0.0075), 'old': (mx - 0.020, my + 0.004, base + 0.0075), 'oring': (mx + 0.047, my - 0.040, base + 0.003),
            'flange': (mx + 0.046, my + 0.010, base + 0.006), 'new': (mx - 0.010, my - 0.062, base + 0.0075)}[name]

GV_PLATE = (0.41, -0.405, 0.89 + 0.0012 + 0.008)

def gv_point(name):
    # 25편 게이트 밸브 판 장면의 표시 점
    px, py, pz = GV_PLATE; top = pz + 0.008
    return {'seal': (px + 0.090, py, top + 0.003), 'crack': (px - 0.03, py - 0.058, top + 0.003), 'plate': (px, py, top),
            'film': (px + 0.05, py + 0.072, top), 'tag': (R_CH + 0.096, -0.12, H0 + 0.15 + 0.12)}[name]

def ig_point(name):
    # 24편 이온 게이지 장면의 표시 점
    wx, wy = 0.43, -0.40; cz = 0.89 + 0.0012 + 0.035; fx = wx + 0.02 - 0.055
    g = math.radians(-60); r = R_CH + 0.109; z1 = H0 + 0.24
    ex = fx - 0.034
    return {'bore': (ex + 0.002, wy - 0.012, cz - 0.012), 'grid': (ex - 0.03, wy, cz + 0.0085), 'fil': (ex - 0.036, wy - 0.0125, cz),
            'body': (wx + 0.02, wy - 0.036, cz + 0.02), 'blank': (math.cos(g) * r, math.sin(g) * r, z1), 'conn': (wx + 0.09, wy, cz + 0.016)}[name]

def build_tool(state):
    plasma = state.get('plasma', False)
    gate_closed = state.get('gate_closed', False)
    lid = state.get('lid_open', 0.0)      # degrees
    regen = state.get('regen', False)
    ald = state.get('ald', False)           # 6편: 열 ALD 챔버 (PECVD 몸체 + 리드 위 ALD 밸브 묶음, RF 없음)
    pe = state.get('pecvd', False) or ald   # 5편: PECVD 챔버(샤워헤드 리드, RF 정합기, 세라믹 히터)

    # ---- lower cabinet / frame
    box('cab_body', (1.30, 1.05, 0.86), (0.05, 0.02, 0.43), 'panel', bevel=0.006)
    for i, x in enumerate((-0.36, 0.05, 0.46)):
        box(f'cab_seam_{i}', (0.004, 1.06, 0.80), (x + 0.2, 0.02, 0.43), 'panel_grey', bevel=0)
    box('cab_top', (1.34, 1.09, 0.03), (0.05, 0.02, 0.875), 'alu', bevel=0.004)
    box('cab_kick', (1.28, 1.03, 0.07), (0.05, 0.02, 0.035), 'panel_grey', bevel=0.003)
    # louvres on front panel
    for i in range(8):
        box(f'louvre_{i}', (0.32, 0.006, 0.012), (0.44, -0.508, 0.20 + i * 0.03), 'panel_grey', bevel=0.002)
    # warning label (yellow) + EMO style
    box('cab_label', (0.10, 0.003, 0.07), (-0.38, -0.507, 0.70), 'yellow', bevel=0.001)
    box('cab_label2', (0.14, 0.003, 0.05), (-0.22, -0.507, 0.70), 'label', bevel=0.001)
    htr = state.get('htr')   # 17편: None | 'bad' | 'fixed' — 캐비닛 앞면 왼쪽 히터 접속 패널 (전원 + 열전대 2채널)
    if htr:
        if 'tc_yellow' not in MATS:
            mat_plain('tc_yellow', (0.80, 0.52, 0.03), rough=0.45)
            mat_plain('ox_pin', (0.32, 0.18, 0.08), metal=0.6, rough=0.6)
            mat_plain('burn', (0.20, 0.14, 0.09), rough=0.9)
            mat_plain('copper', (0.85, 0.55, 0.35), metal=1, rough=0.25)
        hx, py = -0.30, -0.512
        box('ht_plate', (0.26, 0.010, 0.36), (hx, py, 0.58), 'panel_grey', bevel=0.004)
        for k, (xx, zz) in enumerate(((hx - 0.11, 0.74), (hx + 0.11, 0.74), (hx - 0.11, 0.42), (hx + 0.11, 0.42))):
            cyl(f'ht_screw_{k}', 0.006, 0.004, (xx, py - 0.007, zz), axis_rot('Y'), mat='steel_dull', verts=16, bevel=0.0008)
        box('ht_tag', (0.12, 0.002, 0.024), (hx, py - 0.0055, 0.725), 'label', bevel=0.0004)
        # 히터 전원 커넥터(원형, 잠금 링) + 굵은 케이블이 위로
        cyl('ht_pwr', 0.032, 0.04, (hx - 0.06, py - 0.025, 0.63), axis_rot('Y'), mat='dark_struct', verts=48, bevel=0.003)
        cyl('ht_pwr_ring', 0.036, 0.012, (hx - 0.06, py - 0.035, 0.63), axis_rot('Y'), mat='steel_dull', verts=48, bevel=0.002)
        pipe('ht_pwr_cable', [(hx - 0.06, py - 0.05, 0.63), (hx - 0.06, py - 0.08, 0.66), (hx - 0.07, py - 0.09, 0.80), (hx - 0.05, py - 0.03, 0.87)], 0.011, 'black_rubber', res=16)
        # 열전대 소켓 2개(노란 미니 커넥터)
        for k, zz in enumerate((0.60, 0.50)):
            xx = hx + 0.06
            box(f'tc_sock_{k}', (0.034, 0.016, 0.026), (xx, py - 0.012, zz), 'tc_yellow', bevel=0.002)
            box(f'tc_lbl_{k}', (0.03, 0.002, 0.008), (xx, py - 0.0055, zz + 0.024), 'label', bevel=0.0003)
            loose = (htr == 'bad' and k == 0)
            gap = 0.016 if loose else 0.0
            yb = py - 0.020 - 0.012 - gap
            box(f'tc_plug_{k}', (0.032, 0.024, 0.024), (xx, yb, zz - (0.003 if loose else 0)), 'tc_yellow', bevel=0.002, rot=((math.radians(-7), 0, math.radians(6)) if loose else (0, 0, 0)))
            if loose:   # 빠진 틈으로 갈색으로 산화된 핀 두 개가 보임 + 소켓 둘레 그을음
                for j, dx in enumerate((-0.006, 0.006)):
                    cyl(f'tc_pin_{k}_{j}', 0.0022 if j == 0 else 0.0030, gap + 0.004, (xx + dx, py - 0.020 - gap / 2, zz), axis_rot('Y'), mat='ox_pin', verts=12)
                box('tc_burn', (0.044, 0.0006, 0.034), (xx, py - 0.0056, zz), 'burn', bevel=0)
            # 열전대 선: 플러그 앞에서 아래로 늘어졌다가 캐비닛 안으로
            pipe(f'tc_wire_{k}', [(xx + 0.017, yb, zz), (xx + 0.035, yb - 0.004, zz - 0.004), (xx + 0.06, yb + 0.002, zz - 0.04), (xx + 0.075, py - 0.012, zz - 0.07)], 0.0024, 'tc_yellow', res=12)
    cda = state.get('cda')   # 21편: None | 'bad' | 'ok' — 캐비닛 앞면 오른쪽 CDA(압축 공기) 필터·레귤레이터 패널
    if cda:
        MATS.setdefault('cda_glass', mat_plain('cda_glass', (0.95, 0.97, 1.0), rough=0.04, trans=1.0, ior=1.08))
        MATS.setdefault('cda_water', mat_plain('cda_water', (0.62, 0.50, 0.30) if cda == 'bad' else (0.7, 0.8, 0.9), rough=0.05, trans=0.7, ior=1.33))
        MATS.setdefault('cda_elem_bad', mat_plain('cda_elem_bad', (0.24, 0.15, 0.07), rough=0.95))
        MATS.setdefault('cda_elem_ok', mat_plain('cda_elem_ok', (0.93, 0.93, 0.90), rough=0.9))
        MATS.setdefault('gauge_face', mat_plain('gauge_face', (0.94, 0.94, 0.91), rough=0.35))
        MATS.setdefault('gauge_red', mat_plain('gauge_red', (0.80, 0.08, 0.06), rough=0.4))
        MATS.setdefault('gauge_green', mat_plain('gauge_green', (0.10, 0.55, 0.25), rough=0.4))
        MATS.setdefault('knob_orange', mat_plain('knob_orange', (0.85, 0.40, 0.08), rough=0.4))
        px, py = 0.45, -0.512
        ly = py - 0.045
        box('cda_plate', (0.26, 0.010, 0.46), (px, py, 0.56), 'panel_grey', bevel=0.004)
        for k, (xx, zz) in enumerate(((px - 0.11, 0.77), (px + 0.11, 0.77), (px - 0.11, 0.35), (px + 0.11, 0.35))):
            cyl(f'cda_screw_{k}', 0.006, 0.004, (xx, py - 0.007, zz), axis_rot('Y'), mat='steel_dull', verts=16, bevel=0.0008)
        box('cda_tag', (0.12, 0.002, 0.024), (px, py - 0.0055, 0.755), 'label', bevel=0.0004)
        box('cda_band', (0.03, 0.002, 0.012), (px - 0.08, py - 0.0055, 0.725), 'valve_blue', bevel=0.0003)
        zl_ = 0.62
        x0, x1, x2 = px - 0.065, px + 0.005, px + 0.07
        # 받침 브래킷
        box('cda_bkt', (0.20, 0.03, 0.006), (px, py - 0.02, zl_ - 0.028), 'steel_dull', bevel=0.001)
        # 입구 배관: 아래에서 올라와 필터 왼쪽으로
        poly_pipe('cda_in', [(px - 0.115, ly, 0.30), (px - 0.115, ly, zl_), (x0 - 0.02, ly, zl_)], 0.006, 'steel', bend=0.02)
        tube('cda_in_nut', 0.010, 0.006, 0.014, (x0 - 0.028, ly, zl_), axis_rot('X'), mat='brass')
        # 필터: 머리 + 투명 보울 + 필터 요소 + 고인 물 + 배수 밸브
        box('cda_f_head', (0.046, 0.046, 0.040), (x0, ly, zl_), 'alu', bevel=0.004)
        cyl('cda_f_ring', 0.024, 0.010, (x0, ly, zl_ - 0.026), mat='dark_struct', verts=48, bevel=0.002)
        cyl('cda_bowl', 0.020, 0.090, (x0, ly, zl_ - 0.076), mat='cda_glass', verts=64, bevel=0.004)
        cyl('cda_elem', 0.010, 0.062, (x0, ly, zl_ - 0.064), mat='cda_elem_bad' if cda == 'bad' else 'cda_elem_ok', verts=32, bevel=0.002)
        wl = 0.040 if cda == 'bad' else 0.004
        cyl('cda_water_c', 0.0185, wl, (x0, ly, zl_ - 0.120 + wl / 2), mat='cda_water', verts=48, bevel=0.0005)
        cyl('cda_drain', 0.006, 0.014, (x0, ly, zl_ - 0.128), mat='black_rubber', verts=24, bevel=0.001)
        # 이음
        cyl('cda_nip1', 0.008, 0.024, ((x0 + x1) / 2, ly, zl_), axis_rot('X'), mat='alu', verts=24)
        # 레귤레이터: 머리 + 위 손잡이 + 앞 압력계
        box('cda_r_head', (0.046, 0.046, 0.046), (x1, ly, zl_), 'alu', bevel=0.004)
        cyl('cda_r_bonnet', 0.020, 0.030, (x1, ly, zl_ + 0.038), mat='dark_struct', verts=48, bevel=0.002)
        cyl('cda_knob', 0.019, 0.022, (x1, ly, zl_ + 0.064), mat='knob_orange' if cda == 'ok' else 'dark_struct', verts=48, bevel=0.003)
        for k in range(16):
            a = 2 * PI * k / 16
            box(f'cda_knob_r_{k}', (0.0025, 0.0025, 0.020), (x1 + 0.0195 * math.cos(a), ly + 0.0195 * math.sin(a), zl_ + 0.064), 'dark_struct', bevel=0.0004)
        gy_ = ly - 0.023 - 0.012
        cyl('cda_g_stem', 0.005, 0.016, (x1, ly - 0.029, zl_), axis_rot('Y'), mat='brass', verts=16)
        cyl('cda_g_case', 0.026, 0.014, (x1, gy_, zl_), axis_rot('Y'), mat='steel', verts=64, bevel=0.002)
        cyl('cda_g_face', 0.0225, 0.002, (x1, gy_ - 0.0065, zl_), axis_rot('Y'), mat='gauge_face', verts=64, bevel=0)
        fy = gy_ - 0.0078
        def g_ang(v):
            return math.radians(-135 + 270 * v)
        for k in range(11):   # 0~1 MPa 눈금
            a = g_ang(k / 10); rr = 0.0175; ll = 0.005 if k % 5 == 0 else 0.003
            box(f'cda_tick_{k}', (0.0009, 0.0004, ll), (x1 + rr * math.sin(a), fy, zl_ + rr * math.cos(a)), 'dark_struct', bevel=0, rot=(0, a, 0))
        for k in range(9):   # 0.5~0.7 MPa 초록 띠
            a = g_ang(0.5 + 0.2 * k / 8); rr = 0.0195
            box(f'cda_band_g_{k}', (0.0028, 0.0004, 0.0018), (x1 + rr * math.sin(a), fy, zl_ + rr * math.cos(a)), 'gauge_green', bevel=0, rot=(0, a + PI / 2, 0))
        v = 0.42 if cda == 'bad' else 0.55
        a = g_ang(v)
        box('cda_needle', (0.0013, 0.0005, 0.018), (x1 + 0.006 * math.sin(a), fy - 0.0008, zl_ + 0.006 * math.cos(a)), 'gauge_red', bevel=0, rot=(0, a, 0))
        cyl('cda_hub', 0.0022, 0.002, (x1, fy - 0.0012, zl_), axis_rot('Y'), mat='dark_struct', verts=16, bevel=0)
        cyl('cda_g_glass', 0.0228, 0.001, (x1, gy_ - 0.0092, zl_), axis_rot('Y'), mat='cda_glass', verts=64, bevel=0)
        cyl('cda_nip2', 0.008, 0.024, ((x1 + x2) / 2, ly, zl_), axis_rot('X'), mat='alu', verts=24)
        # 압력 스위치 + 표시등
        box('cda_sw', (0.036, 0.040, 0.050), (x2, ly, zl_), 'panel_grey', bevel=0.004)
        cyl('cda_sw_led', 0.0045, 0.003, (x2, ly - 0.021, zl_ + 0.012), axis_rot('Y'), mat='led_amber' if cda == 'bad' else 'led_green', verts=24, bevel=0)
        box('cda_sw_lbl', (0.026, 0.002, 0.010), (x2, ly - 0.0205, zl_ - 0.010), 'label', bevel=0.0002)
        pipe('cda_sw_cable', [(x2, ly + 0.01, zl_ - 0.025), (x2 + 0.01, ly + 0.02, zl_ - 0.06), (x2 + 0.03, py - 0.012, zl_ - 0.10)], 0.0025, 'cable', res=12)
        # 출구: 파란 공기관이 위로 (밸브 구동부로)
        poly_pipe('cda_out', [(x2 + 0.018, ly, zl_), (px + 0.115, ly, zl_), (px + 0.115, ly, 0.86)], 0.005, 'blue_tube', bend=0.02)
        tube('cda_out_nut', 0.009, 0.005, 0.012, (x2 + 0.024, ly, zl_), axis_rot('X'), mat='brass')
        if cda == 'bad':
            box('cda_ytag', (0.030, 0.0015, 0.044), (x0 - 0.050, ly - 0.012, zl_ - 0.075), 'yellow', bevel=0.0004, rot=(0, math.radians(6), 0))
            pipe('cda_ytag_wire', [(x0 - 0.050, ly - 0.012, zl_ - 0.053), (x0 - 0.050, ly - 0.008, zl_ - 0.03), (x0 - 0.050, ly - 0.004, zl_ - 0.008)], 0.0007, 'steel_dull', res=8)
        else:
            box('cda_btag', (0.034, 0.0015, 0.022), (x0, ly - 0.0235, zl_ + 0.003), 'valve_blue', bevel=0.0004)

    cw = state.get('cw')
    if cw:
        # 11편: 마그네트론 냉각수 분배 패널 (캐비닛 앞면 가운데 칸)
        # 공급(파랑, 왼쪽): 볼 밸브 → Y 스트레이너 → 유량계(로터미터) + 유량 스위치 / 회수(빨강, 오른쪽): 볼 밸브
        if 'scale' not in MATS:
            mat_plain('scale', (0.34, 0.17, 0.06), rough=0.92)
            mat_plain('cw_glass', (0.95, 0.98, 1.0), rough=0.03, trans=1.0, ior=1.05)
            mat_plain('cw_water', (0.55, 0.75, 0.9), rough=0.05, trans=0.85, ior=1.33)
        py = -0.512; ly_ = py - 0.034           # 판 앞면, 배관 중심
        sx_, rx_ = -0.045, 0.145
        box('cw_plate', (0.32, 0.010, 0.50), (0.05, py, 0.56), 'panel_grey', bevel=0.004)
        for k, (xx, zz) in enumerate(((-0.095, 0.79), (0.195, 0.79), (-0.095, 0.33), (0.195, 0.33))):
            cyl(f'cw_screw_{k}', 0.006, 0.004, (xx, py - 0.007, zz), axis_rot('Y'), mat='steel_dull', verts=16, bevel=0.0008)
        box('cw_tag', (0.12, 0.002, 0.026), (0.05, py - 0.0055, 0.775), 'label', bevel=0.0004)
        for k, (xx, mm) in enumerate(((sx_, 'blue_tube'), (rx_, 'red_tube'))):
            box(f'cw_band_{k}', (0.03, 0.002, 0.012), (xx, py - 0.0055, 0.745), mm, bevel=0.0003)
        # 배관: 위로 올라가 캐비닛 윗판 아래로 들어감, 아래는 캐비닛 바닥 쪽으로
        for k, xx in enumerate((sx_, rx_)):
            pipe(f'cw_up_{k}', [(xx, ly_, 0.70), (xx, ly_, 0.84), (xx, ly_ + 0.03, 0.865)], 0.0095, 'steel', res=16)
            for zz in (0.72, 0.335):
                box(f'cw_clamp_{k}_{int(zz*100)}', (0.03, 0.03, 0.012), (xx, ly_ + 0.012, zz), 'dark_struct', bevel=0.002)
        # 볼 밸브 2개 (손잡이가 배관과 나란하면 열림)
        for k, xx in enumerate((sx_, rx_)):
            cyl(f'cw_bv_{k}', 0.019, 0.05, (xx, ly_, 0.675), mat='brass', verts=6, bevel=0.002)
            cyl(f'cw_bv_stem_{k}', 0.005, 0.02, (xx, ly_ - 0.025, 0.675), axis_rot('Y'), mat='steel', verts=16)
            shut = cw in ('open_dirty', 'open_clean')
            if shut:
                box(f'cw_lever_{k}', (0.065, 0.008, 0.014), (xx + 0.03, ly_ - 0.037, 0.675), 'red_tube', bevel=0.003)
                box(f'cw_loto_{k}', (0.022, 0.012, 0.03), (xx + 0.06, ly_ - 0.045, 0.648), 'yellow', bevel=0.003)
                torus(f'cw_loto_sh_{k}', 0.007, 0.0016, (xx + 0.06, ly_ - 0.045, 0.668), axis_rot('Y'), 'steel')
            else:
                box(f'cw_lever_{k}', (0.014, 0.008, 0.065), (xx, ly_ - 0.037, 0.70), 'red_tube', bevel=0.003)
        # 공급 쪽 Y 스트레이너
        cyl('cw_ys_body', 0.017, 0.07, (sx_, ly_, 0.585), mat='brass', verts=48, bevel=0.002)
        leg = (0, math.radians(45), 0)
        lc = (sx_ - 0.022, ly_ - 0.004, 0.562)
        cyl('cw_ys_leg', 0.014, 0.05, lc, leg, mat='brass', verts=48, bevel=0.002)
        cap_c = (sx_ - 0.040, ly_ - 0.004, 0.544)
        if cw in ('low', 'ok'):
            cyl('cw_ys_cap', 0.016, 0.014, cap_c, leg, mat='brass', verts=6, bevel=0.0015)
        else:
            tube('cw_ys_mouth', 0.0145, 0.011, 0.004, (sx_ - 0.039, ly_ - 0.004, 0.545), leg, mat='brass')
            # 꺼낸 거름망과 마개: 패널 아래 받침 쟁반 위
            box('cw_tray', (0.20, 0.10, 0.008), (0.03, -0.60, 0.30), 'steel_dull', bevel=0.004)
            for k, (xx, yy, ww, dd) in enumerate(((0.03, -0.649, 0.20, 0.004), (0.03, -0.551, 0.20, 0.004), (-0.069, -0.60, 0.004, 0.10), (0.129, -0.60, 0.004, 0.10))):
                box(f'cw_tray_lip_{k}', (ww, dd, 0.018), (xx, yy, 0.31), 'steel_dull', bevel=0.001)
            box('cw_tray_leg', (0.02, 0.06, 0.29), (0.03, -0.575, 0.15), 'dark_struct', bevel=0.003)
            cyl('cw_ys_cap', 0.016, 0.014, (-0.03, -0.60, 0.311), mat='brass', verts=6, bevel=0.0015)
            tube('cw_screen', 0.0105, 0.0092, 0.048, (0.05, -0.60, 0.315), axis_rot('X'), mat='steel_dull', verts=48, bevel=0.0005)
            for i in range(8):
                torus(f'cw_screen_r{i}', 0.0106, 0.0004, (0.05, -0.60 - 0.021 + i * 0.006, 0.315), axis_rot('X'), 'steel')
            if cw == 'open_dirty':
                import random
                rnd = random.Random(11)
                for i in range(70):
                    a = rnd.uniform(0, 2 * math.pi); yy = rnd.uniform(-0.02, 0.02)
                    sphere(f'cw_flake_{i}', rnd.uniform(0.0012, 0.0028), (0.05 + 0.0108 * math.cos(a), -0.60 + yy, 0.315 + 0.0108 * math.sin(a)), 'scale')
                for i in range(9):
                    sphere(f'cw_crumb_{i}', rnd.uniform(0.0015, 0.003), (0.05 + rnd.uniform(-0.04, 0.04), -0.60 + rnd.uniform(-0.035, 0.035), 0.305), 'scale')
            box('cw_wipe', (0.07, 0.05, 0.002), (0.105, -0.615, 0.306), 'label', bevel=0.0005, rot=(0, 0, 0.3))
        # 유량계(로터미터): 유리관 안 붉은 뜨개가 유량만큼 올라감
        fz0, fh = 0.40, 0.11
        cyl('cw_fm_top', 0.016, 0.014, (sx_, ly_, fz0 + fh / 2 + 0.007), mat='steel', verts=6, bevel=0.0015)
        cyl('cw_fm_bot', 0.016, 0.014, (sx_, ly_, fz0 - fh / 2 - 0.007), mat='steel', verts=6, bevel=0.0015)
        cyl('cw_fm_glass', 0.0115, fh, (sx_, ly_, fz0), mat='cw_glass', verts=48, bevel=0)
        for t in range(6):
            box(f'cw_fm_tick_{t}', (0.006 if t % 5 == 0 else 0.004, 0.0008, 0.0012), (sx_ + 0.016, ly_ - 0.006, fz0 - fh / 2 + 0.01 + t * 0.018), 'dark_struct', bevel=0)
        box('cw_fm_scale', (0.003, 0.012, fh - 0.01), (sx_ + 0.0145, ly_ + 0.002, fz0), 'label', bevel=0.0005)
        lvl = 0.30 if cw == 'low' else 0.80
        fzz = fz0 - fh / 2 + 0.01 + lvl * (fh - 0.03)
        cyl('cw_float', 0.008, 0.008, (sx_, ly_, fzz), mat='red_tube', verts=32, bevel=0.002, r2=0.004)
        cyl('cw_float_lim', 0.0118, 0.0015, (sx_, ly_, fz0 - fh / 2 + 0.01 + 0.62 * (fh - 0.03)), mat='led_amber', verts=48, bevel=0)
        # 유량 스위치(옆에 붙은 상자, 표시등)
        box('cw_fs', (0.04, 0.03, 0.05), (sx_ + 0.055, ly_ + 0.004, fz0 + 0.02), 'dark_struct', bevel=0.004)
        sphere('cw_fs_led', 0.0035, (sx_ + 0.055, ly_ - 0.012, fz0 + 0.03), 'led_red' if cw == 'low' else ('led_off' if cw.startswith('open') else 'led_green'))
        box('cw_fs_label', (0.026, 0.001, 0.008), (sx_ + 0.055, ly_ - 0.0115, fz0 + 0.012), 'label', bevel=0)
        pipe('cw_fs_cable', [(sx_ + 0.075, ly_ + 0.004, fz0 + 0.02), (sx_ + 0.10, ly_ + 0.012, fz0 - 0.03), (sx_ + 0.11, ly_ + 0.024, 0.32)], 0.0022, 'cable')
        # 아래쪽 배관(유량계 아래 → 캐비닛 안)
        for k, xx in enumerate((sx_, rx_)):
            zt_ = fz0 - fh / 2 - 0.014 if k == 0 else 0.65
            pipe(f'cw_dn_{k}', [(xx, ly_, zt_), (xx, ly_, 0.33), (xx, ly_ + 0.03, 0.30)], 0.0095, 'steel', res=16)
        pipe('cw_mid_s', [(sx_, ly_, 0.62), (sx_, ly_, 0.65)], 0.0095, 'steel', res=8)
        pipe('cw_mid_s2', [(sx_, ly_, 0.549), (sx_, ly_, fz0 + fh / 2 + 0.014)], 0.0095, 'steel', res=8)
    # pedestal under chamber
    cyl('pedestal', 0.30, 0.06, (0, 0, 0.92), mat='alu', bevel=0.004)

    # ---- chamber body
    tube('ch_body', R_CH, R_CH - 0.02, HB, (0, 0, H0 + HB / 2), mat='steel', bevel=0.0015)
    cyl('ch_floor', R_CH, 0.03, (0, 0, H0 + 0.015), mat='steel', bevel=0.002)
    cyl('ch_bot_flange', R_CH + 0.045, 0.035, (0, 0, H0 + 0.0175), mat='steel', bevel=0.003)
    tube('ch_top_flange', R_CH + 0.055, R_CH - 0.02, 0.04, (0, 0, H0 + HB - 0.02), mat='steel', bevel=0.003)
    bolt_ring('b_top', (0, 0, H0 + HB), 'Z', R_CH + 0.035, 24, phase=0.13)
    bolt_ring('b_bot', (0, 0, H0 + 0.035), 'Z', R_CH + 0.03, 24, phase=0.05)
    # asset tag and chamber label
    box('pm_tag', (0.09, 0.002, 0.035), (0.03, -(R_CH + 0.002), H0 + 0.30), 'label', bevel=0.0005)
    # ground strap (braided copper)
    MATS.setdefault('copper', mat_plain('copper', (0.85, 0.45, 0.28), metal=1, rough=0.35))


    # ---- lid + cathode, hinged at back (+Y). lid group pivots about hinge axis X at y=R+0.05
    lid_objs = []
    zl = H0 + HB
    lid_objs.append(cyl('lid_plate', R_CH + 0.055, 0.045, (0, 0, zl + 0.0225), mat='steel', bevel=0.003))
    if ald:
        # ALD: 가스 분배 상판 위에 빠른 공압 다이어프램 밸브 4개(전구체·퍼지·산화제)를 묶은 블록
        MATS.setdefault('jacket', mat_plain('jacket', (0.83, 0.80, 0.72), rough=0.85))
        MATS.setdefault('residue', mat_plain('residue', (0.30, 0.22, 0.14), rough=0.7))
        lid_objs.append(cyl('gas_box', 0.30, 0.06, (0, 0, zl + 0.075), mat='steel', bevel=0.003))
        lid_objs.append(cyl('ald_feed', 0.045, 0.05, (0, -0.02, zl + 0.13), mat='steel', bevel=0.002))
        lid_objs.append(box('ald_mani', (0.30, 0.09, 0.035), (0, -0.06, zl + 0.172), 'steel', bevel=0.004))
        lid_objs.append(box('ald_mani_lbl', (0.07, 0.002, 0.02), (-0.09, -0.1055, zl + 0.172), 'label', bevel=0.0004))
        off = state.get('valve_off'); slow = state.get('valve_slow')
        for i, vx in enumerate((-0.105, -0.035, 0.035, 0.105)):
            vz = zl + 0.19
            if off == i + 1:
                # 밸브를 떼어 낸 자리: 금속 시트 둘레에 갈색 분해물 고리
                lid_objs.append(cyl(f'v_seat_{i}', 0.021, 0.004, (vx, -0.06, vz + 0.001), mat='steel_dull', verts=48))
                lid_objs.append(cyl(f'v_port_{i}', 0.004, 0.002, (vx, -0.06, vz + 0.003), mat='chamber_dark', verts=16, bevel=0))
                r1 = torus(f'v_res_{i}', 0.010, 0.0035, (vx, -0.06, vz + 0.0032), mat='residue'); r1.scale = (1, 1, 0.3); lid_objs.append(r1)
                r2 = torus(f'v_res2_{i}', 0.016, 0.002, (vx + 0.001, -0.06, vz + 0.0031), mat='residue'); r2.scale = (1, 1, 0.3); lid_objs.append(r2)
                lid_objs.append(torus(f'v_oring_{i}', 0.019, 0.0016, (vx, -0.06, vz + 0.0035), mat='oring'))
                for b in range(4):
                    a = b * PI / 2 + PI / 4
                    lid_objs.append(cyl(f'v_hole_{i}_{b}', 0.0025, 0.002, (vx + 0.025 * math.cos(a), -0.06 + 0.025 * math.sin(a), vz + 0.0025), mat='chamber_dark', verts=12, bevel=0))
                continue
            lid_objs.append(box(f'v_body_{i}', (0.05, 0.05, 0.03), (vx, -0.06, vz + 0.015), 'steel', bevel=0.003))
            lid_objs.append(cyl(f'v_bonnet_{i}', 0.019, 0.02, (vx, -0.06, vz + 0.04), mat='steel', verts=48))
            lid_objs.append(cyl(f'v_act_{i}', 0.022, 0.07, (vx, -0.06, vz + 0.085), mat='panel', verts=48, bevel=0.003))
            lid_objs.append(cyl(f'v_cap_{i}', 0.016, 0.012, (vx, -0.06, vz + 0.126), mat='valve_blue', verts=32))
            lid_objs.append(box(f'v_tag_{i}', (0.022, 0.002, 0.012), (vx, -0.0825, vz + 0.095), 'label', bevel=0.0003))
            led = 'led_amber' if slow == i + 1 else 'led_green'
            lid_objs.append(sphere(f'v_led_{i}', 0.0035, (vx, -0.0822, vz + 0.068), led))
            lid_objs.append(pipe(f'v_air_{i}', [(vx, -0.06, vz + 0.132), (vx, -0.04, vz + 0.16), (vx * 0.5 + 0.02, 0.15, zl + 0.30), (0.05, 0.45, zl + 0.9)], 0.0022, 'valve_blue' if i % 2 == 0 else 'black_rubber'))
        # 퍼지 N2와 산화제 배관(뒤쪽), 히터 자켓 감은 전구체 배관은 아래 hoses 쪽
        lid_objs.append(box('ald_ht_ctrl', (0.10, 0.06, 0.05), (0.21, 0.08, zl + 0.13), 'panel_grey', bevel=0.004))
        lid_objs.append(box('ald_ht_lbl', (0.05, 0.002, 0.02), (0.21, 0.049, zl + 0.135), 'yellow', bevel=0.0004))
        for i, (zz, mm) in enumerate(((zl + 0.07, 'blue_tube'), (zl + 0.09, 'red_tube'))):
            lid_objs.append(cyl(f'wfit_{i}', 0.014, 0.05, (0.31, -0.06, zz), axis_rot('X'), mat='brass', verts=6, bevel=0.001))
    elif pe:
        # 가스 분배 상판 + RF 정합기(매처) + 원격 플라즈마 세정원(RPS) — 일반적인 배치 예시
        lid_objs.append(cyl('gas_box', 0.30, 0.06, (0, 0, zl + 0.075), mat='steel', bevel=0.003))
        lid_objs.append(cyl('rf_feed', 0.05, 0.05, (0, 0, zl + 0.13), mat='alu', bevel=0.002))
        lid_objs.append(box('rf_match', (0.38, 0.30, 0.20), (0.0, 0.02, zl + 0.255), 'panel_grey', bevel=0.008))
        lid_objs.append(box('rf_match_lbl', (0.12, 0.002, 0.05), (-0.08, -0.131, zl + 0.29), 'label', bevel=0.0005))
        lid_objs.append(box('rf_match_warn', (0.06, 0.002, 0.045), (0.10, -0.131, zl + 0.29), 'yellow', bevel=0.0005))
        # 정합기 앞면 상태 표시등: 전원(초록), 튜닝 한계(주황, match_limit 상태일 때만 켜짐)
        lid_objs.append(sphere('mt_led_pwr', 0.006, (-0.13, -0.131, zl + 0.215), 'led_green'))
        lid_objs.append(sphere('mt_led_lim', 0.006, (-0.10, -0.131, zl + 0.215), 'led_amber' if state.get('match_limit') else 'led_off'))
        for sx in (-1, 1):
            for sz in (-1, 1):
                lid_objs.append(cyl(f'mt_screw_{sx}{sz}', 0.005, 0.004, (sx * 0.17, -0.131, zl + 0.255 + sz * 0.08), axis_rot('Y'), mat='steel_dull', verts=12))
        lid_objs.append(cyl('rf_conn', 0.022, 0.05, (0.19, 0.06, zl + 0.30), axis_rot('X'), mat='alu', verts=32))
        rfc = state.get('rfc')
        if rfc:
            # 20편: 정합기 입력 RF 케이블 커넥터. rfc = 'bad'(결합 너트 풀림, 열 변색, 피복 녹음) | 'ok'(새 커넥터, 조임 표시)
            MATS.setdefault('burn', mat_plain('burn', (0.20, 0.14, 0.09), rough=0.9))
            MATS.setdefault('heat_tint', mat_plain('heat_tint', (0.55, 0.38, 0.22), metal=1, rough=0.35))
            bad = rfc == 'bad'; gx = 0.007 if bad else 0.0
            cz = zl + 0.30; cy0 = 0.06
            lid_objs.append(cyl('rfc_jack_ring', 0.0235, 0.006, (0.212, cy0, cz), axis_rot('X'), mat='heat_tint' if bad else 'alu', verts=48))
            if bad:
                # 너트가 풀려 드러난 나사산(가는 고리 여러 개)
                for k in range(4):
                    lid_objs.append(torus(f'rfc_thread_{k}', 0.0165, 0.0011, (0.217 + k * 0.0016, cy0, cz), axis_rot('X'), mat='brass'))
            lid_objs.append(cyl('rfc_nut', 0.026, 0.016, (0.225 + gx, cy0, cz), axis_rot('X'), mat='heat_tint' if bad else 'steel', verts=6, bevel=0.0015))
            lid_objs.append(cyl('rfc_body', 0.021, 0.034, (0.250 + gx, cy0, cz), axis_rot('X'), mat='steel_dull', verts=48, bevel=0.002))
            lid_objs.append(cyl('rfc_boot', 0.017, 0.03, (0.280 + gx, cy0, cz), axis_rot('X'), mat='black_rubber', verts=48, bevel=0.004))
            if bad:
                b1 = sphere('rfc_melt', 0.0125, (0.293 + gx, cy0 - 0.008, cz + 0.004), 'black_rubber'); b1.scale = (1.5, 0.8, 0.9); lid_objs.append(b1)
                lid_objs.append(cyl('rfc_soot', 0.036, 0.0012, (0.1915, cy0, cz), axis_rot('X'), mat='burn', verts=48))
            else:
                # 조임 표시: 너트와 몸체를 가로지르는 노란 줄
                lid_objs.append(box('rfc_torque', (0.03, 0.002, 0.003), (0.236, cy0 - 0.0215, cz + 0.012), 'yellow', bevel=0))
                lid_objs.append(box('rfc_tag', (0.02, 0.002, 0.012), (0.272, cy0 - 0.0175, cz), 'blue_tube', bevel=0.0003))
            lid_objs.append(pipe('rfc_cable', [(0.29 + gx, cy0, cz), (0.36, cy0, cz - 0.01), (0.42, cy0 + 0.05, cz - 0.12), (0.45, cy0 + 0.25, cz + 0.30)], 0.0135, 'black_rubber'))
        for k in range(6):
            lid_objs.append(box(f'rf_vent_{k}', (0.004, 0.18, 0.012), (0.191, 0.02, zl + 0.20 + k * 0.02), 'dark_struct', bevel=0))
        lid_objs.append(box('rps', (0.15, 0.15, 0.24), (-0.22, 0.17, zl + 0.225), 'panel', bevel=0.008))
        lid_objs.append(box('rps_lbl', (0.08, 0.002, 0.04), (-0.22, 0.094, zl + 0.28), 'label', bevel=0.0005))
        lid_objs.append(cyl('rps_neck', 0.03, 0.06, (-0.22, 0.17, zl + 0.08), mat='steel', verts=48))
        for i, (zz, mm) in enumerate(((zl + 0.07, 'blue_tube'), (zl + 0.09, 'red_tube'))):
            lid_objs.append(cyl(f'wfit_{i}', 0.014, 0.05, (0.31, -0.06, zz), axis_rot('X'), mat='brass', verts=6, bevel=0.001))
    else:
        lid_objs.append(cyl('cath_ins', 0.31, 0.03, (0, 0, zl + 0.06), mat='steel_dull', bevel=0.002))
        lid_objs.append(cyl('cath_body', 0.29, 0.20, (0, 0, zl + 0.175), mat='steel', bevel=0.004))
        lid_objs.append(cyl('cath_cap', 0.30, 0.025, (0, 0, zl + 0.2875), mat='steel_dull', bevel=0.003))
        lid_objs.append(cyl('mag_motor', 0.10, 0.13, (0, 0, zl + 0.365), mat='panel_grey', bevel=0.005))
        lid_objs.append(cyl('mag_motor_cap', 0.104, 0.02, (0, 0, zl + 0.44), mat='alu', bevel=0.003))
        # 마그네트론 회전 표시창 (3편: 회전 속도 확인)
        lid_objs.append(box('mag_disp_frame', (0.11, 0.008, 0.062), (0, -0.101, zl + 0.37), 'dark_struct', bevel=0.003))
        lid_objs.append(screen('mag_disp', 0.094, 0.046, (0, -0.1055, zl + 0.37), (math.radians(90), 0, 0), 'screen_mag'))
        lid_objs.append(box('mag_conn', (0.06, 0.04, 0.05), (0.10, -0.02, zl + 0.37), 'black_rubber', bevel=0.004))
        # power connector block + cable
        lid_objs.append(box('hv_box', (0.16, 0.12, 0.09), (-0.18, 0.12, zl + 0.335), 'panel_grey', bevel=0.006))
        lid_objs.append(box('hv_warn', (0.06, 0.002, 0.04), (-0.18, 0.059, zl + 0.335), 'yellow', bevel=0.0005))
        # water fittings on cathode side
        for i, (zz, mm) in enumerate(((zl + 0.13, 'blue_tube'), (zl + 0.21, 'red_tube'))):
            lid_objs.append(cyl(f'wfit_{i}', 0.014, 0.05, (0.31, -0.06, zz), axis_rot('X'), mat='brass', verts=6, bevel=0.001))
    bolt_ring('b_lid', (0, 0, zl + 0.045), 'Z', 0.27, 16, phase=0.2)
    for o in bpy.data.objects:
        if o.name.startswith('b_lid_'): lid_objs.append(o)
    # lid lift handles
    for sx in (-1, 1):
        lid_objs.append(box(f'lid_handle_{sx}', (0.03, 0.12, 0.02), (sx * 0.40, -0.12, zl + 0.06), 'alu', bevel=0.006))
    # hoses from lid (flexible)
    hz1, hz2 = (zl + 0.07, zl + 0.09) if pe else (zl + 0.13, zl + 0.21)
    lid_objs.append(pipe('hose_blue', [(0.335, -0.06, hz1), (0.45, -0.02, hz1 + 0.02), (0.52, 0.25, zl + 0.45), (0.45, 0.55, zl + 0.95)], 0.009, 'blue_tube'))
    lid_objs.append(pipe('hose_red', [(0.335, -0.06, hz2), (0.43, 0.0, hz2 + 0.05), (0.48, 0.25, zl + 0.52), (0.40, 0.55, zl + 0.98)], 0.009, 'red_tube'))
    if ald:
        # 히터 자켓을 감은 전구체 배관: 밸브 묶음 왼쪽 끝 → 전구체 캐비닛 쪽으로
        lid_objs.append(pipe('hose_prec', [(-0.15, -0.06, zl + 0.172), (-0.24, -0.05, zl + 0.20), (-0.34, 0.10, zl + 0.40), (-0.45, 0.45, zl + 1.0)], 0.016, 'jacket'))
        lid_objs.append(pipe('hose_purge', [(0.15, -0.06, zl + 0.172), (0.22, -0.02, zl + 0.22), (0.26, 0.25, zl + 0.55), (0.20, 0.55, zl + 1.1)], 0.0064, 'steel'))
    elif pe and lid:
        pass   # 리드를 열 때는 RF 케이블과 NF3 배관을 먼저 분리한 상태로 둔다
    elif pe:
        lid_objs.append(pipe('hv_cable', [(0.215, 0.06, zl + 0.30), (0.32, 0.20, zl + 0.40), (0.10, 0.55, zl + 0.85), (-0.25, 0.62, zl + 1.4)], 0.02, 'cable'))
        lid_objs.append(pipe('hose_nf3', [(-0.22, 0.17, zl + 0.345), (-0.22, 0.30, zl + 0.50), (-0.30, 0.60, zl + 1.2)], 0.0064, 'steel'))
    else:
        lid_objs.append(pipe('hv_cable', [(-0.18, 0.18, zl + 0.335), (-0.20, 0.35, zl + 0.42), (-0.25, 0.55, zl + 0.85), (-0.25, 0.62, zl + 1.4)], 0.018, 'cable'))

    # 타깃 면(리드 아랫면): 리드와 함께 돌도록 lid_objs에 넣음
    if pe:
        # 샤워헤드 아랫면: 가스 구멍 격자, 더러우면 가장자리부터 흰 분말이 쌓이고 구멍 일부가 막힘
        lid_objs.append(cyl('target', 0.24, 0.012, (0, 0, zl - 0.004), mat='sh_face', bevel=0.001))
        import random
        rnd = random.Random(5); dirty = state.get('sh_dirty'); g = 0.021
        n = int(0.22 / g)
        for ix in range(-n, n + 1):
            for iy in range(-n, n + 1):
                x, y = ix * g + (g / 2 if iy % 2 else 0), iy * g * 0.87
                r = math.hypot(x, y)
                if r > 0.22: continue
                if dirty and (r > 0.15 or rnd.random() < 0.12) and rnd.random() < (0.55 if r > 0.15 else 0.4):
                    continue   # 막힌 구멍(분말에 덮임)
                lid_objs.append(cyl(f'sh_h_{ix}_{iy}', 0.0028, 0.0008, (x, y, zl - 0.0102), mat='sh_hole', verts=12, bevel=0))
        if dirty:
            for i in range(90):
                ang = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.13, 0.235) if i < 70 else rnd.uniform(0.0, 0.13)
                rs = rnd.uniform(0.004, 0.013) if i < 70 else rnd.uniform(0.002, 0.006)
                d = cyl(f'pw_{i}', rs, 0.0012, (math.cos(ang) * rr, math.sin(ang) * rr, zl - 0.0108), mat='powder', verts=20, bevel=0.0005)
                d.scale = (1, rnd.uniform(0.6, 1.0), 1); lid_objs.append(d)
            pr = torus('pw_ring', 0.226, 0.012, (0, 0, zl - 0.0106), mat='powder'); pr.scale = (1, 1, 0.04); lid_objs.append(pr)
    else:
        lid_objs.append(cyl('target', 0.24, 0.012, (0, 0, zl - 0.004), mat='ti_target', bevel=0.001))
    if not state.get('skew') and not pe and not state.get('new_target') and not state.get('worn'):   # 쏠린 침식 장면·새 타깃엔 고른 띠 없음
        rt = torus('racetrack', 0.15, 0.025, (0, 0, zl - 0.011), mat='steel_dull')
        rt.scale = (1, 1, 0.12); lid_objs.append(rt)
    if state.get('nodules'):
        # 타깃 침식 띠 둘레의 검은 노듈(아킹 원인 후보) — 리드와 함께 돈다
        import random
        rnd = random.Random(7)
        for i in range(70):
            ang = rnd.uniform(0, 2 * PI); rr = 0.15 + rnd.uniform(-0.035, 0.035)
            rs = rnd.uniform(0.0025, 0.006)
            lid_objs.append(sphere(f'nod_{i}', rs, (math.cos(ang) * rr, math.sin(ang) * rr, zl - 0.011), 'nodule'))
        # 침식 띠를 더 어둡게 보이게 하는 얇은 고리
        er = torus('erosion', 0.15, 0.03, (0, 0, zl - 0.0105), mat='erosion')
        er.scale = (1, 1, 0.05); lid_objs.append(er)
    if state.get('worn'):
        # 14편: 수명 끝 타깃 — 침식 띠가 깊고 넓게 파여 어둡고, 띠 바닥이 반짝임
        if 'erosion_deep' not in MATS:
            mat_plain('erosion_deep', (0.04, 0.04, 0.045), metal=0.0, rough=0.8)
        er = torus('erosion', 0.15, 0.038, (0, 0, zl - 0.0114), mat='erosion_deep')
        er.scale = (1, 1, 0.16); lid_objs.append(er)
        er2 = torus('erosion2', 0.15, 0.024, (0, 0, zl - 0.0118), mat='nodule')
        er2.scale = (1, 1, 0.12); lid_objs.append(er2)
        gb = torus('groove_bot', 0.15, 0.010, (0, 0, zl - 0.0126), mat='steel')
        gb.scale = (1, 1, 0.25); lid_objs.append(gb)
    if state.get('new_target'):
        # 새 타깃 가장자리 보호 라벨 띠 (떼기 전)
        lb = torus('new_tape', 0.236, 0.004, (0, 0, zl - 0.0105), mat='valve_blue')
        lb.scale = (1, 1, 0.3); lid_objs.append(lb)
    if state.get('skew'):
        # 한쪽으로 쏠려 깊게 파인 침식 띠 (마그넷 회전이 느려졌을 때의 예시)
        er = torus('erosion', 0.15, 0.028, (0.018, -0.010, zl - 0.0112), mat='erosion')
        er.scale = (1, 1, 0.05); lid_objs.append(er)
        dp = torus('erosion_deep', 0.152, 0.012, (0.034, -0.02, zl - 0.0118), mat='nodule')
        dp.scale = (1, 1, 0.05); lid_objs.append(dp)
    ilk = state.get('ilk')
    if ilk:
        # 19편: 리드 안전 스위치(인터록). ilk = 'bad'(액추에이터 브래킷이 틀어져 혀가 구멍에 안 들어감) | 'ok'
        ia = math.radians(-40); ux, uy = math.sin(ia), -math.cos(ia); tx, ty = math.cos(ia), math.sin(ia)
        IP = lambda r, tt, z: (r * ux + tt * tx, r * uy + tt * ty, z)
        IR = (0, 0, ia)
        box('ilk_mount', (0.06, 0.08, 0.008), IP(0.44, 0.0, zl - 0.125), 'steel_dull', bevel=0.001, rot=IR)
        box('ilk_body', (0.040, 0.030, 0.062), IP(0.478, 0.0, zl - 0.092), 'yellow', bevel=0.003, rot=IR)
        box('ilk_head', (0.040, 0.030, 0.016), IP(0.478, 0.0, zl - 0.053), 'dark_struct', bevel=0.002, rot=IR)
        box('ilk_slot', (0.010, 0.006, 0.004), IP(0.478, 0.0, zl - 0.0445), 'chamber_dark', bevel=0, rot=IR)
        box('ilk_lbl', (0.026, 0.002, 0.014), IP(0.4935, 0.0, zl - 0.095), 'label', bevel=0.0003, rot=IR)
        sphere('ilk_led', 0.0035, IP(0.4935, 0.012, zl - 0.075), 'led_green' if ilk == 'ok' else 'led_red')
        pipe('ilk_cable', [IP(0.478, 0.0, zl - 0.123), IP(0.47, 0.0, zl - 0.16), IP(0.43, 0.05, zl - 0.22), IP(0.41, 0.10, zl - 0.30)], 0.0035, 'black_rubber')
        for k in (-1, 1):
            cyl(f'ilk_scr_{k}', 0.003, 0.003, IP(0.4935, k * 0.014, zl - 0.112), (math.radians(90), 0, ia), mat='steel', verts=12)
        # 리드 쪽 브래킷: 리드 윗면 가장자리에 나사 두 개로 붙고, 바깥에서 아래로 혀가 내려옴
        sh = 0.0 if ilk == 'ok' else 0.013      # 틀어진 만큼 옆으로
        up = 0.0 if ilk == 'ok' else 0.010      # 휘어서 덜 내려옴
        box('ilk_brk', (0.034, 0.055, 0.004), IP(0.455, sh * 0.5, zl + 0.047), 'steel_dull', bevel=0.0008, rot=(0, 0, ia + (0 if ilk == 'ok' else math.radians(9))))
        box('ilk_tongue_v', (0.012, 0.004, 0.090), IP(0.481, sh, zl + 0.004 + up), 'steel', bevel=0.0008, rot=IR)
        box('ilk_tongue_t', (0.008, 0.003, 0.012), IP(0.479, sh, zl - 0.040 + up), 'steel', bevel=0.0008, rot=IR)
        for k, tt in enumerate((-0.010, 0.010)):
            if ilk != 'ok' and k == 1:
                # 빠진 나사 자리와 하나는 덜 조여 떠 있음
                cyl('ilk_bscr_hole', 0.0022, 0.002, IP(0.44, tt + sh * 0.5, zl + 0.0485), mat='chamber_dark', verts=12)
                continue
            cyl(f'ilk_bscr_{k}', 0.0042, 0.004, IP(0.44, tt + sh * 0.5, zl + 0.051 + (0.004 if ilk != 'ok' else 0)), mat='steel', verts=6, bevel=0.0006)
    hinge_y, hinge_z = R_CH + 0.07, zl + 0.02
    global LID_HINGE; LID_HINGE = (hinge_y, hinge_z)
    cyl('hinge', 0.022, 0.24, (0, hinge_y, hinge_z), axis_rot('X'), mat='steel_dull')
    if lid:
        piv = bpy.data.objects.new('lid_pivot', None); bpy.context.collection.objects.link(piv)
        piv.location = (0, hinge_y, hinge_z)
        bpy.context.view_layer.update()  # 부모 위치를 먼저 반영해야 자식이 제자리에 붙음
        for o in lid_objs:
            if o.name.startswith('hose') or o.name == 'hv_cable': continue
            mw = o.matrix_world.copy(); o.parent = piv; o.matrix_world = mw
        piv.rotation_euler = (math.radians(lid), 0, 0)
        # chamber interior visible: shield + oring + platen
        torus('lid_oring', R_CH + 0.012, 0.0045, (0, 0, zl + 0.001), mat='oring')
        tube('shield', R_CH - 0.035, R_CH - 0.04, HB - 0.06, (0, 0, H0 + HB / 2 + 0.02),
             mat='shield_dep' if (state.get('nodules') or state.get('pe_flakes')) else 'steel_dull')
        cyl('platen', 0.17, 0.05, (0, 0, H0 + 0.10), mat='aln' if pe else 'steel_dull')
        if state.get('nodules'):
            # 실드 윗단에 들뜬 막 조각(플레이크)
            import random
            rnd = random.Random(11)
            for i in range(34):
                ang = rnd.uniform(0, 2 * PI); rr = R_CH - 0.048
                box(f'flake_{i}', (rnd.uniform(0.014, 0.04), 0.0012, rnd.uniform(0.010, 0.028)),
                    (math.cos(ang) * rr, math.sin(ang) * rr, H0 + HB - 0.05 - rnd.uniform(0, 0.16)), 'flake', bevel=0,
                    rot=(rnd.uniform(-0.6, 0.6), rnd.uniform(-0.5, 0.5), ang + PI / 2 + rnd.uniform(-0.5, 0.5)))
        if state.get('pe_flakes'):
            # 7편: 세정이 덜 돼 실드에 쌓인 막이 흰 조각으로 들뜨고, 히터 가장자리에 가루가 떨어짐
            import random
            rnd = random.Random(23)
            for i in range(150):
                ang = rnd.uniform(0, 2 * PI); rr = R_CH - 0.047
                box(f'pflake_{i}', (rnd.uniform(0.005, 0.022), 0.0010, rnd.uniform(0.004, 0.016)),
                    (math.cos(ang) * rr, math.sin(ang) * rr, H0 + HB - 0.04 - rnd.uniform(0, 0.20)), 'powder', bevel=0,
                    rot=(rnd.uniform(-0.7, 0.7), rnd.uniform(-0.6, 0.6), ang + PI / 2 + rnd.uniform(-0.6, 0.6)))
            for i in range(160):
                ang = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.150, 0.172)
                sphere(f'pdust_{i}', rnd.uniform(0.0008, 0.0022), (math.cos(ang) * rr, math.sin(ang) * rr, H0 + 0.126), 'powder')
        wf = state.get('wafer')   # None | 'stuck' | 'lifted'
        top = H0 + 0.125          # 척(플래튼) 윗면
        if not wf:
            cyl('platen_wafer', 0.15, 0.002, (0, 0, H0 + 0.126), mat='screen_off', bevel=0)
        else:
            MATS.setdefault('wafer_ti', mat_plain('wafer_ti', (0.55, 0.56, 0.58), metal=1, rough=0.28))
            MATS.setdefault('esc_ceramic', mat_plain('esc_ceramic', (0.05, 0.05, 0.055), rough=0.35))
            if not wf.startswith('lp_'):
                cyl('esc_top', 0.152, 0.002, (0, 0, top + 0.0005), mat='esc_ceramic', bevel=0.0005)
                # 척 표면의 가스 홈(헬륨 그루브)
                torus('esc_groove', 0.11, 0.0012, (0, 0, top + 0.0012), mat='steel_dull')
            pins = [(0.08 * math.cos(math.radians(a)), 0.08 * math.sin(math.radians(a))) for a in (90, 210, 330)]
            if wf in ('he_dirty', 'he_clean'):
                # 16편: 후면 헬륨 누설 — 바깥 실링 띠, 헬륨 구멍, (dirty) 띠 위 파티클과 긁힌 자국
                MATS.setdefault('esc_seal', mat_plain('esc_seal', (0.13, 0.13, 0.14), rough=0.22))
                tube('esc_sealband', 0.150, 0.138, 0.0008, (0, 0, top + 0.0016), mat='esc_seal', bevel=0)
                torus('esc_groove2', 0.06, 0.0010, (0, 0, top + 0.0012), mat='steel_dull')
                for k in range(16):
                    a = 2 * PI * k / 16
                    cyl(f'he_hole_{k}', 0.0016, 0.0006, (0.11 * math.cos(a), 0.11 * math.sin(a), top + 0.0018), mat='screen_off', bevel=0, verts=16)
                for i, (px, py) in enumerate(pins):
                    cyl(f'lift_hole_{i}', 0.006, 0.0008, (px, py, top + 0.0016), mat='screen_off', bevel=0)
                if wf == 'he_dirty':
                    import random
                    rnd = random.Random(16)
                    MATS.setdefault('chip', mat_plain('chip', (0.62, 0.62, 0.64), metal=1, rough=0.3))
                    for i in range(28):   # 실링 띠 앞쪽(-Y)에 몰린 금속 조각
                        a = math.radians(rnd.uniform(-130, -50)); rr = rnd.uniform(0.137, 0.150)
                        b = box(f'he_chip_{i}', (rnd.uniform(0.0015, 0.004), rnd.uniform(0.001, 0.003), 0.0008),
                                (rr * math.cos(a), rr * math.sin(a), top + 0.0024), 'chip', bevel=0, rot=(0, 0, rnd.uniform(0, PI)))
                    # 실링 띠를 가로지르는 긁힌 자국
                    MATS.setdefault('scratch', mat_plain('scratch', (0.55, 0.55, 0.57), rough=0.5))
                    a = math.radians(-92)
                    box('he_scratch', (0.020, 0.0010, 0.0003), (0.144 * math.cos(a), 0.144 * math.sin(a), top + 0.00205), 'scratch', bevel=0, rot=(0, 0, a))
            elif wf in ('empty', 'clean'):
                # 웨이퍼를 꺼낸 척 표면: 가장자리 쪽에 얇은 증착물 얼룩, 핀은 내려가 있음
                MATS.setdefault('esc_residue', mat_plain('esc_residue', (0.30, 0.27, 0.23), metal=0.4, rough=0.45))
                if wf == 'empty':
                    tube('esc_residue', 0.151, 0.128, 0.0006, (0, 0, top + 0.0016), mat='esc_residue', bevel=0)
                for i, (px, py) in enumerate(pins):
                    cyl(f'lift_hole_{i}', 0.006, 0.0008, (px, py, top + 0.0016), mat='screen_off', bevel=0)
            elif wf == 'stuck':
                ang = math.radians(5.5)          # 앞쪽(-Y) 가장자리는 척에 붙고 뒤쪽이 들림
                slope = math.tan(ang); zc = top + 0.0028 + 0.15 * slope
                cyl('platen_wafer', 0.15, 0.0016, (0, 0, zc), rot=(ang, 0, 0), mat='wafer_ti', bevel=0)
                for i, (px, py) in enumerate(pins):
                    zt = zc + py * slope - 0.0012
                    cyl(f'lift_pin_{i}', 0.0035, zt - (H0 + 0.07), (px, py, (zt + H0 + 0.07) / 2), mat='steel', bevel=0.0008)
            elif wf.startswith('lp_'):
                # 23편: PECVD 히터 리프트 핀. lp_tilt 한 핀이 증착물에 걸려 덜 올라와 웨이퍼가 기움,
                # lp_pin 웨이퍼 없이 걸린 핀을 뽑아 새 핀과 나란히 놓음, lp_ok 세 핀이 같은 높이
                MATS.setdefault('wafer_si', mat_plain('wafer_si', (0.17, 0.18, 0.22), metal=0.9, rough=0.10))
                MATS.setdefault('pin_cer', mat_plain('pin_cer', (0.90, 0.89, 0.85), rough=0.35))
                MATS.setdefault('pin_dep', mat_plain('pin_dep', (0.74, 0.68, 0.55), rough=0.95))
                MATS.setdefault('wipe', mat_plain('wipe', (0.97, 0.97, 0.96), rough=0.95))
                bad = 2          # 330도(앞 오른쪽) 핀
                for i, (px, py) in enumerate(pins):
                    cyl(f'lift_hole_{i}', 0.0062, 0.0008, (px, py, top + 0.0012), mat='screen_off', bevel=0)
                if wf in ('lp_tilt', 'lp_pin'):
                    px, py = pins[bad]   # 걸린 핀 구멍 둘레의 흰 증착물 테
                    tube('lp_dep_ring', 0.0125, 0.0064, 0.0010, (px, py, top + 0.0013), mat='pin_dep', bevel=0)
                    import random
                    rnd = random.Random(23)
                    for k in range(26):
                        a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.0068, 0.0135)
                        sphere(f'lp_dep_{k}', rnd.uniform(0.0007, 0.0016), (px + rr * math.cos(a), py + rr * math.sin(a), top + 0.0016), 'pin_dep')
                def pin(name, px, py, ztip, dep=False):
                    zb = H0 + 0.07
                    cyl(name, 0.0032, ztip - zb, (px, py, (ztip + zb) / 2), mat='pin_cer', bevel=0.0006, verts=32)
                    cyl(name + '_head', 0.0046, 0.0024, (px, py, ztip - 0.0012), mat='pin_cer', bevel=0.0008, verts=32)
                    if dep:   # 핀 몸통에 붙은 흰 증착물 띠 (구멍 안에서 걸리는 부분)
                        tube(name + '_dep', 0.0041, 0.0031, 0.010, (px, py, top - 0.002), mat='pin_dep', bevel=0.0005)
                if wf == 'lp_pin':
                    # 웨이퍼 없음, 핀 두 개는 내려가 있고 걸린 핀은 뽑아 와이퍼 위에 새 핀과 나란히
                    wx, wy = -0.005, -0.118
                    box('lp_wipe', (0.105, 0.052, 0.0012), (wx, wy, top + 0.0012), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(4)))
                    for k, (yy, dep) in enumerate(((wy + 0.012, True), (wy - 0.012, False))):
                        zz = top + 0.0018 + 0.0032
                        cyl(f'lp_lay_{k}', 0.0032, 0.070, (wx, yy, zz), axis_rot('X'), mat='pin_cer', bevel=0.0006, verts=32)
                        cyl(f'lp_lay_head_{k}', 0.0046, 0.0024, (wx + 0.0352, yy, zz), axis_rot('X'), mat='pin_cer', bevel=0.0008, verts=32)
                        if dep:
                            tube(f'lp_lay_dep_{k}', 0.0042, 0.0031, 0.014, (wx + 0.012, yy, zz), axis_rot('X'), mat='pin_dep', bevel=0.0005)
                            for j in range(14):
                                a = 2 * PI * j / 14
                                sphere(f'lp_lay_grain_{j}', 0.0011, (wx + 0.006 + 0.0012 * j, yy + 0.0041 * math.cos(a), zz + 0.0041 * math.sin(a)), 'pin_dep')
                else:
                    hi = top + 0.016
                    lo = hi - (0.013 if wf == 'lp_tilt' else 0.0)
                    tips = [(px, py, (lo if (i == bad) else hi)) for i, (px, py) in enumerate(pins)]
                    # 세 핀 끝을 지나는 평면 z = a x + b y + c
                    (x1, y1, z1), (x2, y2, z2), (x3, y3, z3) = tips
                    det = x1 * (y2 - y3) - y1 * (x2 - x3) + (x2 * y3 - x3 * y2)
                    a = (z1 * (y2 - y3) - y1 * (z2 - z3) + (z2 * y3 - z3 * y2)) / det
                    b = (x1 * (z2 - z3) - z1 * (x2 - x3) + (x2 * z3 - x3 * z2)) / det
                    c = (x1 * (y2 * z3 - y3 * z2) - y1 * (x2 * z3 - x3 * z2) + z1 * (x2 * y3 - x3 * y2)) / det
                    cyl('platen_wafer', 0.15, 0.0008, (0, 0, c + 0.0004), rot=(math.atan(b), -math.atan(a), 0), mat='wafer_si', bevel=0)
                    for i, (px, py, zt) in enumerate(tips):
                        pin(f'lift_pin_{i}', px, py, zt, dep=(wf == 'lp_tilt' and i == bad))
            else:
                zc = top + 0.014
                cyl('platen_wafer', 0.15, 0.0016, (0, 0, zc), mat='wafer_ti', bevel=0)
                for i, (px, py) in enumerate(pins):
                    zt = zc - 0.0009
                    cyl(f'lift_pin_{i}', 0.0035, zt - (H0 + 0.07), (px, py, (zt + H0 + 0.07) / 2), mat='steel', bevel=0.0008)
        cyl('ch_inner_floor', R_CH - 0.02, 0.005, (0, 0, H0 + 0.032), mat='steel_dull', bevel=0)

    # ---- viewport on front (-Y), slightly to the left
    vp_ang = math.radians(-112)  # angle around Z, 0 = +X
    vx, vy, vz = math.cos(vp_ang), math.sin(vp_ang), H0 + 0.17
    vp_rot = (PI / 2, 0, vp_ang + PI / 2)
    def at(d):
        return (vx * d, vy * d, vz)
    tube('vp_neck', 0.075, 0.06, 0.12, at(R_CH + 0.04), vp_rot, mat='steel')
    tube('vp_flange', 0.105, 0.064, 0.025, at(R_CH + 0.105), vp_rot, mat='steel')
    tube('vp_clamp', 0.105, 0.064, 0.016, at(R_CH + 0.130), vp_rot, mat='steel_dull')
    cyl('vp_glass', 0.062, 0.012, at(R_CH + 0.128), vp_rot, mat='glass', bevel=0.001)
    cyl('vp_inside', 0.059, 0.01, at(R_CH + 0.07), vp_rot, mat=('plasma_pe' if pe else 'plasma') if plasma else 'chamber_dark', bevel=0)
    if plasma:
        bpy.ops.object.light_add(type='POINT', location=at(R_CH + 0.10)); pl = bpy.context.object
        pl.data.energy = 25; pl.data.color = (1.0, 0.45, 0.75) if pe else (0.66, 0.45, 1.0); pl.data.shadow_soft_size = 0.06
    # shutter cover hinge plate (viewports usually have a shutter)
    for i in range(8):
        a = 2 * PI * i / 8 + 0.2
        loc = Vector(at(R_CH + 0.142)) + Matrix.Rotation(vp_ang + PI / 2, 3, 'Z') @ Vector((0.085 * math.cos(a), 0, 0.085 * math.sin(a)))
        cyl(f'vp_bolt_{i}', 0.0075, 0.01, loc, vp_rot, mat='steel_dull', verts=6, bevel=0.0007)

    # ---- gauges on front-right
    g_ang = math.radians(-60)
    gx, gy = math.cos(g_ang), math.sin(g_ang)
    g_rot = (PI / 2, 0, g_ang + PI / 2)
    z1 = H0 + 0.24
    tube('ig_neck', 0.022, 0.017, 0.10, (gx * (R_CH + 0.05), gy * (R_CH + 0.05), z1), g_rot, mat='steel')
    cyl('ig_kf', 0.030, 0.012, (gx * (R_CH + 0.10), gy * (R_CH + 0.10), z1), g_rot, mat='alu')
    igs = state.get('ig')   # 24편: None | 'bad' | 'new' — 이온 게이지 머리를 떼어 캐비닛 위 와이퍼에 놓음, 포트는 막음 마개
    if not igs:
        cyl('ig_body', 0.035, 0.11, (gx * (R_CH + 0.16), gy * (R_CH + 0.16), z1), g_rot, mat='panel_grey', bevel=0.004)
        cyl('ig_conn', 0.016, 0.03, (gx * (R_CH + 0.23), gy * (R_CH + 0.23), z1), g_rot, mat='black_rubber')
    else:
        MATS.setdefault('wipe', mat_plain('wipe', (0.97, 0.97, 0.96), rough=0.95))
        MATS.setdefault('ig_coat', mat_plain('ig_coat', (0.045, 0.038, 0.032), metal=0.3, rough=0.75))
        MATS.setdefault('ig_wire', mat_plain('ig_wire', (0.86, 0.84, 0.80), metal=1, rough=0.18))
        MATS.setdefault('ig_wire_bad', mat_plain('ig_wire_bad', (0.14, 0.12, 0.10), metal=0.4, rough=0.7))
        MATS.setdefault('ig_glass', mat_plain('ig_glass', (0.93, 0.94, 0.96), rough=0.25, metal=0.0))
        # 포트에 파란 막음 마개(블랭크)와 클램프
        cyl('ig_blank', 0.031, 0.006, (gx * (R_CH + 0.109), gy * (R_CH + 0.109), z1), g_rot, mat='valve_blue', bevel=0.0015)
        tube('ig_clamp', 0.036, 0.029, 0.012, (gx * (R_CH + 0.104), gy * (R_CH + 0.104), z1), g_rot, mat='steel_dull')
        # 캐비닛 위 와이퍼와 게이지 머리 (축이 X 방향, 플랜지가 -X 쪽)
        wx, wy, wz = 0.43, -0.40, 0.89
        box('ig_wipe', (0.20, 0.13, 0.0012), (wx, wy, wz + 0.0006), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(-5)))
        cz = wz + 0.0012 + 0.035
        cyl('ig_h_body', 0.035, 0.11, (wx + 0.02, wy, cz), axis_rot('X'), mat='panel_grey', bevel=0.004)
        cyl('ig_h_conn', 0.016, 0.03, (wx + 0.09, wy, cz), axis_rot('X'), mat='black_rubber')
        fx = wx + 0.02 - 0.055   # 몸통 -X 끝
        tube('ig_h_neck', 0.022, 0.017, 0.03, (fx - 0.015, wy, cz), axis_rot('X'), mat='steel')
        tube('ig_h_kf', 0.030, 0.017, 0.010, (fx - 0.030, wy, cz), axis_rot('X'), mat='alu')
        # 점검용 손전등 빛 (입구 앞에서 안쪽으로)
        tl = bpy.data.lights.new('ig_torch', 'SPOT'); tl.energy = 1.6; tl.spot_size = math.radians(28); tl.shadow_soft_size = 0.004; tl.color = (1.0, 0.97, 0.92)
        to = bpy.data.objects.new('ig_torch', tl); bpy.context.collection.objects.link(to)
        to.location = (fx - 0.12, wy - 0.06, cz + 0.06)
        d = Vector((fx - 0.055, wy, cz)) - Vector(to.location)
        to.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        bad = igs == 'bad'
        # 몸통 안쪽 벽 (오염되면 어두운 금속막)
        tube('ig_h_inner', 0.0172, 0.0160, 0.060, (fx - 0.005, wy, cz), axis_rot('X'), mat='ig_coat' if bad else 'steel')
        cyl('ig_h_floor', 0.016, 0.002, (fx + 0.024, wy, cz), axis_rot('X'), mat='ig_coat' if bad else 'ig_glass', bevel=0)
        # 누드형 전극: 플랜지 면 밖으로 튀어나온 나선 그리드, 가운데 컬렉터, 옆 필라멘트 두 가닥
        ex = fx - 0.034   # 플랜지 면
        MATS.setdefault('ig_cer', mat_plain('ig_cer', (0.93, 0.92, 0.88), rough=0.5))
        cyl('ig_h_feed', 0.0165, 0.003, (ex + 0.001, wy, cz), axis_rot('X'), mat='ig_coat' if bad else 'ig_cer', bevel=0.0005)
        gm = 'ig_wire_bad' if bad else 'ig_wire'
        pts = []
        for k in range(161):
            s_ = k / 160; a = 2 * PI * 9 * s_
            pts.append((ex - 0.006 - 0.036 * s_, wy + 0.0085 * math.cos(a), cz + 0.0085 * math.sin(a)))
        pipe('ig_grid', pts, 0.00045, gm, res=6)
        for k, a in enumerate((0.0, PI / 2, PI, 1.5 * PI)):
            cyl(f'ig_post_{k}', 0.0004, 0.044, (ex - 0.022, wy + 0.0085 * math.cos(a), cz + 0.0085 * math.sin(a)), axis_rot('X'), mat=gm, verts=8, bevel=0)
        cyl('ig_coll', 0.0005, 0.046, (ex - 0.023, wy, cz), axis_rot('X'), mat=gm, verts=8, bevel=0)
        for k, dy in enumerate((-0.0125, 0.0125)):
            fil = [(ex, wy + dy, cz - 0.004), (ex - 0.024, wy + dy * 1.02, cz - 0.0045), (ex - 0.036, wy + dy, cz), (ex - 0.024, wy + dy * 1.02, cz + 0.0045), (ex, wy + dy, cz + 0.004)]
            pipe(f'ig_fil_{k}', fil, 0.0003, 'ig_wire_bad' if bad else 'tungsten' if 'tungsten' in MATS else gm, res=6)
            if bad:
                pipe(f'ig_fil_c{k}', fil, 0.00055, 'ig_coat', res=6)
        if bad:
            pipe('ig_grid_c', pts, 0.0008, 'ig_coat', res=6)   # 그리드를 덮은 금속막
        if bad:
            import random
            rnd = random.Random(24)
            for k in range(40):   # 입구 쪽 안벽과 플랜지 면에 들뜬 막 조각
                a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.0150, 0.0168)
                box(f'ig_flk_{k}', (rnd.uniform(0.002, 0.006), 0.0004, rnd.uniform(0.0015, 0.004)), (fx - rnd.uniform(0.0, 0.03), wy + rr * math.cos(a), cz + rr * math.sin(a)), 'ig_coat', bevel=0, rot=(a, 0, 0))
            tube('ig_h_ring', 0.0215, 0.0172, 0.0008, (fx - 0.0352, wy, cz), axis_rot('X'), mat='ig_coat')
            box('ig_ytag', (0.0015, 0.030, 0.044), (wx + 0.02, wy - 0.036, cz + 0.005), 'yellow', bevel=0.0004)
        else:
            box('ig_btag', (0.040, 0.0015, 0.020), (wx + 0.02, wy - 0.0355, cz + 0.008), 'valve_blue', bevel=0.0004)
    # gauge controller small display on cabinet top front-right (lit readout)
    z2 = H0 + 0.10
    tube('cm_neck', 0.02, 0.015, 0.08, (gx * (R_CH + 0.04), gy * (R_CH + 0.04), z2), g_rot, mat='steel')
    cyl('cm_body', 0.048, 0.13, (gx * (R_CH + 0.14), gy * (R_CH + 0.14), z2), g_rot, mat='alu', bevel=0.004)
    cyl('cm_band', 0.0485, 0.02, (gx * (R_CH + 0.10), gy * (R_CH + 0.10), z2), g_rot, mat='valve_blue', bevel=0.001)
    pipe('ig_cable', [(gx * (R_CH + 0.245), gy * (R_CH + 0.245), z1), (gx * 0.70, gy * 0.70, z1 - 0.10), (gx * 0.72, gy * 0.72, 0.95), (0.62, -0.30, 0.895), (0.62, 0.10, 0.895)], 0.006, 'cable')

    # ---- leak-check port (KF25 with blank) on front-left lower
    lp_ang = math.radians(-150)
    lx, ly = math.cos(lp_ang), math.sin(lp_ang)
    lp_rot = (PI / 2, 0, lp_ang + PI / 2)
    tube('lp_neck', 0.016, 0.012, 0.09, (lx * (R_CH + 0.04), ly * (R_CH + 0.04), H0 + 0.08), lp_rot, mat='steel')
    cyl('lp_kf', 0.024, 0.01, (lx * (R_CH + 0.09), ly * (R_CH + 0.09), H0 + 0.08), lp_rot, mat='alu')
    cyl('lp_valve', 0.022, 0.05, (lx * (R_CH + 0.125), ly * (R_CH + 0.125), H0 + 0.08), lp_rot, mat='steel')
    cyl('lp_knob', 0.018, 0.03, (lx * (R_CH + 0.125), ly * (R_CH + 0.125), H0 + 0.115), mat='black_rubber', verts=12)

    # ---- transfer port / slit valve on -X
    box('slit_neck', (0.14, 0.42, 0.11), (-(R_CH + 0.05), 0, H0 + 0.15), 'steel', bevel=0.006)
    box('slit_valve', (0.12, 0.56, 0.22), (-(R_CH + 0.17), 0, H0 + 0.15), 'steel_dull', bevel=0.008)
    cyl('slit_act', 0.04, 0.12, (-(R_CH + 0.17), 0, H0 - 0.02), mat='alu')
    sv = state.get('sv')
    if sv:
        # 9편: 슬릿 밸브 문 구동 공압 실린더(앞면) + 위치 센서 2개 + CDA 조절기 압력계
        sx_ = -(R_CH + 0.17); fy = -0.30
        box('sv_cyl', (0.034, 0.034, 0.22), (sx_, fy, H0 + 0.15), 'alu', bevel=0.004)
        box('sv_track', (0.006, 0.004, 0.20), (sx_ + 0.010, fy - 0.0185, H0 + 0.15), 'steel_dull', bevel=0.0008)
        box('sv_cap_t', (0.04, 0.04, 0.02), (sx_, fy, H0 + 0.27), 'steel_dull', bevel=0.003)
        box('sv_cap_b', (0.04, 0.04, 0.02), (sx_, fy, H0 + 0.03), 'steel_dull', bevel=0.003)
        box('sv_bracket', (0.05, 0.03, 0.06), (sx_, fy + 0.03, H0 + 0.15), 'steel', bevel=0.003)
        for k, (zz, tub) in enumerate(((H0 + 0.27, 'valve_blue'), (H0 + 0.03, 'black_rubber'))):
            cyl(f'sv_fit_{k}', 0.007, 0.016, (sx_ - 0.024, fy, zz), axis_rot('X'), mat='steel', verts=6, bevel=0.0006)
            pipe(f'sv_air_{k}', [(sx_ - 0.032, fy, zz), (sx_ - 0.07, fy - 0.01, zz + (0.02 if k == 0 else -0.03)), (sx_ - 0.10, fy + 0.15, H0 - 0.05)], 0.0028, tub)
        open_z = H0 + 0.245 if sv == 'ok' else H0 + 0.205
        for k, (zz, lit) in enumerate(((open_z, sv == 'ok'), (H0 + 0.055, False))):
            box(f'sv_sensor_{k}', (0.008, 0.007, 0.026), (sx_ + 0.010, fy - 0.0225, zz), 'black_rubber', bevel=0.0012)
            sphere(f'sv_led_{k}', 0.0022, (sx_ + 0.010, fy - 0.0262, zz + 0.009), 'led_red' if lit else 'led_off')
            pipe(f'sv_wire_{k}', [(sx_ + 0.010, fy - 0.022, zz - 0.013), (sx_ + 0.03, fy - 0.03, zz - 0.04), (sx_ + 0.05, fy + 0.05, H0 - 0.05)], 0.0012, 'black_rubber')
        box('sv_tag', (0.045, 0.002, 0.016), (sx_ - 0.004, fy - 0.0175, H0 + 0.105), 'label', bevel=0.0003)
        # CDA 조절기와 압력계 (반송 모듈 앞벽)
        gx, gy, gzz = -(R_CH + 0.40), -0.556, H0 + 0.22
        box('cda_reg', (0.045, 0.04, 0.07), (gx, gy + 0.02, gzz - 0.06), 'panel_grey', bevel=0.004)
        cyl('cda_knob', 0.016, 0.03, (gx, gy + 0.02, gzz - 0.11), mat='black_rubber', verts=24)
        cyl('cda_gauge', 0.032, 0.018, (gx, gy - 0.005, gzz), axis_rot('Y'), mat='steel', verts=48, bevel=0.002)
        cyl('cda_face', 0.028, 0.002, (gx, gy - 0.0145, gzz), axis_rot('Y'), mat='label', verts=48, bevel=0)
        ang = math.radians(225 - 270 * state.get('cda', 0.55) / 1.0)
        for t in range(11):
            a = math.radians(225 - 27 * t)
            box(f'cda_tick_{t}', (0.0012, 0.0006, 0.005), (gx + math.cos(a) * 0.023, gy - 0.016, gzz + math.sin(a) * 0.023), 'dark_struct', bevel=0, rot=(0, -(a - math.pi / 2), 0))
        nd = box('cda_needle', (0.0016, 0.0008, 0.02), (gx + math.cos(ang) * 0.009, gy - 0.017, gzz + math.sin(ang) * 0.009), 'led_red', bevel=0, rot=(0, -(ang - math.pi / 2), 0))
        pipe('cda_line', [(gx, gy + 0.02, gzz - 0.095), (gx + 0.02, gy + 0.03, gzz - 0.20), (gx + 0.15, gy + 0.2, H0 - 0.05)], 0.004, 'valve_blue')
    box('tm_wall', (0.6, 1.2, 0.55), (-(R_CH + 0.53), 0.05, H0 + 0.18), 'steel_dull', bevel=0.012)
    cyl('tm_lid', 0.42, 0.05, (-(R_CH + 0.53), 0.05, H0 + 0.48), mat='steel', bevel=0.005)

    ll = state.get('ll')
    if ll:
        # 10편: 반송 모듈 앞쪽 로드락(LL) — 위 뚜껑, 리드 오링, 진공 게이지와 표시창, 벤트 밸브, 거친 배기 배관
        lx0, ly0, lz0 = -0.95, -0.74, H0 + 0.10      # 몸체 바닥 중심
        W, D, Hh = 0.40, 0.34, 0.22
        zt = lz0 + Hh
        box('ll_floor', (W, D, 0.03), (lx0, ly0, lz0 + 0.015), 'steel_dull', bevel=0.004)
        for k, (sz, loc) in enumerate((((W, 0.03, Hh), (lx0, ly0 - D / 2 + 0.015, lz0 + Hh / 2)),
                                        ((W, 0.03, Hh), (lx0, ly0 + D / 2 - 0.015, lz0 + Hh / 2)),
                                        ((0.03, D - 0.062, Hh), (lx0 - W / 2 + 0.015, ly0, lz0 + Hh / 2)),
                                        ((0.03, D - 0.062, Hh), (lx0 + W / 2 - 0.015, ly0, lz0 + Hh / 2)))):
            box(f'll_wall_{k}', sz, loc, 'steel_dull', bevel=0.004)
        # 옆면 외피 한 장: 벽과 바닥 모서리 틈이 검게 보이지 않도록 덮음
        for k in (-1, 1):
            box(f'll_skin_{k}', (0.004, D + 0.004, Hh - 0.006), (lx0 + k * (W / 2 + 0.002), ly0, lz0 + Hh / 2 - 0.003), 'steel_dull', bevel=0.0015)
        box('ll_in', (W - 0.06, D - 0.06, 0.004), (lx0, ly0, lz0 + 0.032), 'chamber_dark', bevel=0)
        # 웨이퍼 받침과 웨이퍼 한 장
        for k in range(3):
            a = math.radians(90 + 120 * k)
            cyl(f'll_pin_{k}', 0.006, 0.05, (lx0 + 0.09 * math.cos(a), ly0 + 0.09 * math.sin(a), lz0 + 0.055), mat='alu', verts=16)
        MATS.setdefault('wafer_ti', mat_plain('wafer_ti', (0.55, 0.56, 0.58), metal=1, rough=0.28))
        cyl('ll_wafer', 0.15, 0.0008, (lx0, ly0, lz0 + 0.081), mat='wafer_ti', verts=96, bevel=0)
        # 리드 오링 (둥근 사각 고리)
        r_ = 0.022; hw, hd = W / 2 - r_, D / 2 - r_
        pts = [(lx0 - hw, ly0 - hd, zt + 0.001), (lx0 + hw, ly0 - hd, zt + 0.001), (lx0 + hw, ly0 + hd, zt + 0.001), (lx0 - hw, ly0 + hd, zt + 0.001)]
        m0 = (lx0, ly0 - hd, zt + 0.001)
        poly_pipe('ll_oring', [m0] + pts[1:] + [pts[0], m0], 0.0035, 'black_rubber', bend=0.02)
        box('ll_stand', (W - 0.02, D - 0.02, lz0 - 0.02), (lx0, ly0 + 0.02, (lz0 - 0.02) / 2), 'panel_grey', bevel=0.006)
        if ll in ('open', 'fiber'):
            # 뚜껑을 뒤로 젖혀 세움(경첩은 뒤쪽 위 모서리)
            box('ll_lid', (W + 0.02, 0.028, D + 0.02), (lx0, ly0 + D / 2 + 0.024, zt + D / 2 + 0.01), 'steel', bevel=0.004)
            box('ll_lid_seal', (W - 0.02, 0.002, D - 0.02), (lx0, ly0 + D / 2 + 0.009, zt + D / 2 + 0.01), 'steel_dull', bevel=0)
            if ll == 'fiber':
                MATS.setdefault('fiber', mat_plain('fiber', (0.86, 0.86, 0.84), rough=0.8))
                pipe('ll_fiber', [(lx0 - 0.05, ly0 - hd - 0.035, zt + 0.0035), (lx0 - 0.035, ly0 - hd - 0.003, zt + 0.0046), (lx0 - 0.015, ly0 - hd + 0.006, zt + 0.0042), (lx0 + 0.01, ly0 - hd + 0.03, zt + 0.0012)], 0.0006, 'fiber', res=16)
                MATS.setdefault('residue', mat_plain('residue', (0.30, 0.22, 0.14), rough=0.7))
                sphere('ll_dust', 0.0018, (lx0 + 0.06, ly0 - hd + 0.001, zt + 0.0045), 'fiber')
        else:
            box('ll_lid', (W + 0.02, D + 0.02, 0.028), (lx0, ly0, zt + 0.014), 'steel', bevel=0.004)
            cyl('ll_view', 0.07, 0.006, (lx0, ly0, zt + 0.031), mat='glass' if 'glass' in MATS else 'chamber_dark', verts=64, bevel=0.001)
            tube('ll_view_ring', 0.085, 0.068, 0.012, (lx0, ly0, zt + 0.033), mat='steel', bevel=0.001)
            for k in (-1, 1):
                box(f'll_handle_{k}', (0.012, 0.012, 0.04), (lx0 + k * 0.12, ly0 - D / 2 + 0.02, zt + 0.045), 'alu', bevel=0.003)
            box('ll_handle_bar', (0.26, 0.012, 0.012), (lx0, ly0 - D / 2 + 0.02, zt + 0.066), 'alu', bevel=0.004)
        for k in (-1, 1):
            cyl(f'll_hinge_{k}', 0.012, 0.05, (lx0 + k * 0.13, ly0 + D / 2 + 0.012, zt + 0.012), axis_rot('X'), mat='alu', verts=24)
        # 진공 게이지와 작은 표시창 (오른쪽 옆면)
        gx_ = lx0 + W / 2
        cyl('ll_gauge_port', 0.012, 0.05, (gx_ + 0.025, ly0 - 0.05, lz0 + 0.12), axis_rot('X'), mat='steel', verts=32)
        box('ll_gauge', (0.05, 0.07, 0.09), (gx_ + 0.07, ly0 - 0.05, lz0 + 0.12), 'dark_struct', bevel=0.005)
        screen('ll_gauge_disp', 0.045, 0.025, (gx_ + 0.07, ly0 - 0.0855, lz0 + 0.135), (math.radians(90), 0, 0), 'screen_ll')
        # 벤트 밸브와 N2 배관 (왼쪽 옆면)
        vx2 = lx0 - W / 2
        box('ll_vent', (0.04, 0.04, 0.05), (vx2 - 0.03, ly0 - 0.06, lz0 + 0.16), 'steel', bevel=0.004)
        cyl('ll_vent_act', 0.018, 0.04, (vx2 - 0.03, ly0 - 0.06, lz0 + 0.205), mat='valve_blue', verts=32)
        pipe('ll_n2', [(vx2 - 0.05, ly0 - 0.06, lz0 + 0.16), (vx2 - 0.10, ly0 - 0.02, lz0 + 0.10), (vx2 - 0.12, ly0 + 0.25, lz0 - 0.10)], 0.004, 'steel')
        # 거친 배기 배관 (아래)
        tube('ll_rough', 0.025, 0.02, 0.15, (lx0 + 0.08, ly0 + 0.06, lz0 - 0.075), mat='steel')
        pipe('ll_rough_line', [(lx0 + 0.08, ly0 + 0.06, lz0 - 0.15), (lx0 + 0.10, ly0 + 0.15, lz0 - 0.35), (lx0 + 0.3, ly0 + 0.5, 0.2)], 0.022, 'braid' if 'braid' in MATS else 'steel')
        box('ll_tag', (0.07, 0.002, 0.025), (lx0 - 0.08, ly0 - D / 2 - 0.001, lz0 + 0.17), 'label', bevel=0.0004)

    # ---- gate valve + cryo pump on +X (side mount)
    gz = H0 + 0.15
    tube('gv_neck', 0.11, 0.095, 0.10, (R_CH + 0.03, 0, gz), axis_rot('X'), mat='steel')
    cyl('gv_neck_fl', 0.14, 0.022, (R_CH + 0.085, 0, gz), axis_rot('X'), mat='steel', bevel=0.003)
    box('gv_body', (0.10, 0.36, 0.34), (R_CH + 0.145, 0, gz), 'steel', bevel=0.012)
    box('gv_bonnet', (0.11, 0.30, 0.05), (R_CH + 0.145, 0, gz + 0.195), 'steel_dull', bevel=0.008)
    # pneumatic actuator: rod position shows state
    act_h = 0.16
    cyl('gv_act', 0.055, act_h, (R_CH + 0.145, 0, gz + 0.22 + act_h / 2), mat='alu', bevel=0.004)
    cyl('gv_act_cap', 0.058, 0.02, (R_CH + 0.145, 0, gz + 0.22 + act_h + 0.01), mat='panel_grey')
    rod_len = 0.02 if gate_closed else 0.09
    cyl('gv_rod', 0.012, rod_len, (R_CH + 0.145, 0, gz + 0.22 + act_h + 0.02 + rod_len / 2), mat='steel', verts=24)
    cyl('gv_ind', 0.03, 0.025, (R_CH + 0.145, 0, gz + 0.22 + act_h + 0.02 + rod_len + 0.0125), mat='red_tube' if gate_closed else 'valve_blue', verts=24)
    # position sensors (LEDs) on the actuator, facing -Y
    sphere('gv_led_open', 0.0065, (R_CH + 0.125, -0.071, gz + 0.33), 'led_off' if gate_closed else 'led_green')
    sphere('gv_led_close', 0.0065, (R_CH + 0.165, -0.071, gz + 0.33), 'led_red' if gate_closed else 'led_off')
    box('gv_sensor_blk', (0.08, 0.02, 0.035), (R_CH + 0.145, -0.058, gz + 0.33), 'black_rubber', bevel=0.003)
    # air lines (blue polyurethane) to actuator
    pipe('gv_air1', [(R_CH + 0.20, 0.03, gz + 0.30), (R_CH + 0.32, 0.10, gz + 0.38), (R_CH + 0.40, 0.40, gz + 0.1), (R_CH + 0.40, 0.45, 0.88)], 0.0045, 'valve_blue')
    pipe('gv_air2', [(R_CH + 0.20, -0.03, gz + 0.27), (R_CH + 0.30, 0.06, gz + 0.32), (R_CH + 0.36, 0.40, gz + 0.05), (R_CH + 0.36, 0.45, 0.88)], 0.0045, 'black_rubber')
    bolt_ring('b_gv1', (R_CH + 0.096, 0, gz), 'X', 0.125, 12, out=1)
    gvs = state.get('gv')   # 25편: None | 'bad' | 'new' — 게이트 밸브에서 뺀 게이트 판을 캐비닛 위 와이퍼에 놓음
    if gvs:
        MATS.setdefault('wipe', mat_plain('wipe', (0.97, 0.97, 0.96), rough=0.95))
        MATS.setdefault('gv_seal_bad', mat_plain('gv_seal_bad', (0.075, 0.052, 0.035), rough=0.88))
        MATS.setdefault('gv_crack', mat_plain('gv_crack', (0.012, 0.010, 0.008), rough=0.95))
        MATS.setdefault('gv_film', mat_plain('gv_film', (0.36, 0.33, 0.29), metal=0.6, rough=0.5))
        box('gv_tag', (0.002, 0.05, 0.07), (R_CH + 0.096, -0.12, gz + 0.12), 'yellow', bevel=0.0006)
        px, py, pz = GV_PLATE
        box('gv_wipe', (0.30, 0.22, 0.0012), (px, py, 0.89 + 0.0006), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(3)))
        box('gv_plate', (0.22, 0.16, 0.016), (px, py, pz), 'steel_dull', bevel=0.004)
        top = pz + 0.008
        if gvs == 'bad':   # 판 가장자리에 회색 증착막
            box('gv_film_a', (0.215, 0.012, 0.0003), (px, py - 0.072, top + 0.00015), 'gv_film', bevel=0)
            box('gv_film_b', (0.215, 0.012, 0.0003), (px, py + 0.072, top + 0.00015), 'gv_film', bevel=0)
        a, b, rc = 0.090, 0.058, 0.022
        pts = []
        for k in range(200):
            t = k / 200 * 2 * PI
            cx = a - rc if math.cos(t) >= 0 else -(a - rc); cy = b - rc if math.sin(t) >= 0 else -(b - rc)
            pts.append((px + cx + rc * math.cos(t), py + cy + rc * math.sin(t), top))
        r = 0.0042
        cu = bpy.data.curves.new('gv_seal', 'CURVE'); cu.dimensions = '3D'
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for pt, q in zip(sp.points, pts):
            pt.co = (*q, 1)
        sp.use_cyclic_u = True; cu.bevel_depth = r; cu.bevel_resolution = 6
        o = bpy.data.objects.new('gv_seal', cu); bpy.context.collection.objects.link(o)
        MATS.setdefault('gv_seal_new', mat_plain('gv_seal_new', (0.018, 0.018, 0.018), rough=0.42))
        o.data.materials.append(MATS['gv_seal_bad' if gvs == 'bad' else 'gv_seal_new'])
        o.location = (0, 0, 0)
        if gvs == 'bad':   # 납작하게 눌린 채 굳음, 갈라진 금
            o.scale = (1, 1, 0.55); o.location = (0, 0, top * (1 - 0.55) + 0.0008)
            import random
            rnd = random.Random(25)
            for k in range(44):
                q = pts[rnd.randrange(len(pts))]
                ang = math.atan2((q[1] - py) / b, (q[0] - px) / a)
                box(f'gv_crk_{k}', (0.0009, rnd.uniform(0.006, 0.010), 0.0016), (q[0], q[1], top + 0.0030), 'gv_crack', bevel=0, rot=(0, 0, ang))
        else:
            o.location = (0, 0, r * 0.6)
    mfs = state.get('mf')   # 26편: None | 'bad' | 'new' — 떼어 낸 실레인 MFC와 입구 필터 가스켓을 캐비닛 위 와이퍼에 놓음
    if mfs:
        MATS.setdefault('wipe', mat_plain('wipe', (0.97, 0.97, 0.96), rough=0.95))
        MATS.setdefault('mf_powder', mat_plain('mf_powder', (0.40, 0.27, 0.11), rough=0.95))
        MATS.setdefault('mf_mesh', mat_plain('mf_mesh', (0.30, 0.31, 0.33), metal=1, rough=0.55))
        MATS.setdefault('mf_cover', mat_plain('mf_cover', (0.80, 0.81, 0.83), rough=0.35))
        MATS.setdefault('mf_label', mat_plain('mf_label', (0.15, 0.32, 0.62), rough=0.4))
        mx, my = MF_POS[0], MF_POS[1]; base = 0.89 + 0.0012
        box('mf_wipe', (0.30, 0.20, 0.0012), (mx + 0.02, my, 0.89 + 0.0006), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(-4)))
        # 몸체: 바닥 블록, 위 덮개, 라벨, 커넥터
        box('mf_block', (0.13, 0.032, 0.022), (mx, my, base + 0.011), 'steel', bevel=0.0015)
        box('mf_cover', (0.10, 0.030, 0.070), (mx + 0.005, my, base + 0.022 + 0.035), 'mf_cover', bevel=0.003)
        box('mf_lab', (0.06, 0.0006, 0.022), (mx + 0.005, my - 0.0153, base + 0.022 + 0.045), 'mf_label', bevel=0.0002)
        box('mf_conn', (0.032, 0.020, 0.012), (mx + 0.02, my, base + 0.022 + 0.070 + 0.006), 'black_rubber', bevel=0.001)
        # 양 끝 VCR 이음쇠와 육각 너트 (입구는 -X 쪽)
        for side, sx in (('in', -1), ('out', 1)):
            ex = mx + sx * 0.065
            cyl(f'mf_stub_{side}', 0.0060, 0.018, (ex + sx * 0.009, my, base + 0.011), axis_rot('X'), mat='steel', verts=32, bevel=0.0005)
            cyl(f'mf_nut_{side}', 0.0095, 0.012, (ex + sx * 0.020, my, base + 0.011), axis_rot('X'), mat='steel_dull', verts=6, bevel=0.0008)
        fx = mx - 0.065 - 0.026   # 입구 면
        tube('mf_in_face', 0.0062, 0.0032, 0.0012, (fx, my, base + 0.011), axis_rot('X'), mat='steel', bevel=0)
        cyl('mf_in_bore', 0.0032, 0.0006, (fx + 0.0004, my, base + 0.011), axis_rot('X'), mat='mf_powder' if mfs == 'bad' else 'black_rubber', bevel=0)
        # 입구에서 빼낸 필터 가스켓 (와이퍼 위에 눕힘)
        def gasket(name, gx_, gy_, dirty):
            tube(name + '_ring', 0.0150, 0.0088, 0.0024, (gx_, gy_, base + 0.0021), mat='steel', bevel=0.0003)
            cyl(name + '_mesh', 0.0088, 0.0012, (gx_, gy_, base + 0.0018), mat='mf_powder' if dirty else 'mf_mesh', bevel=0)
            if dirty:
                import random
                rnd = random.Random(26)
                for k in range(40):
                    a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0, 0.0080)
                    sphere(f'{name}_pw{k}', rnd.uniform(0.0009, 0.0018), (gx_ + rr * math.cos(a), gy_ + rr * math.sin(a), base + 0.0016), 'mf_powder')
        box('mf_mat', (0.095, 0.045, 0.0010), (mx - 0.038, my - 0.058, base + 0.0005), 'black_rubber', bevel=0.0003)
        gasket('mf_gk_old', mx - 0.062, my - 0.058, True)
        if mfs == 'bad':
            import random
            rnd = random.Random(126)
            for k in range(14):   # 입구 면에 묻어 나온 흰 가루
                a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.0033, 0.0060)
                sphere(f'mf_ipw{k}', rnd.uniform(0.0004, 0.0009), (fx - 0.0006, my + rr * math.cos(a), base + 0.011 + rr * math.sin(a)), 'mf_powder')
            box('mf_ytag', (0.040, 0.0012, 0.020), (mx + 0.005, my - 0.0156, base + 0.022 + 0.018), 'yellow', bevel=0.0003)
        else:
            gasket('mf_gk_new', mx - 0.016, my - 0.058, False)
    mss = state.get('ms')   # 41편: None | 'bad' | 'new' — 로드락 웨이퍼 매핑 광센서 한 쌍(투광·수광)을 떼어 검은 매트 위에 세워 둠
    if mss:
        MATS.setdefault('ms_body', mat_plain('ms_body', (0.04, 0.04, 0.045), rough=0.5))
        MATS.setdefault('ms_fog', mat_plain('ms_fog', (0.55, 0.47, 0.36), rough=0.7))
        MATS.setdefault('ms_red', mat_plain('ms_red', (0.9, 0.08, 0.05), rough=0.3, emis=(1.0, 0.1, 0.05), estr=3.0))
        MATS.setdefault('ms_wipe', mat_plain('ms_wipe', (0.92, 0.92, 0.90), rough=0.95))
        MATS.setdefault('ms_bottle', mat_plain('ms_bottle', (0.85, 0.88, 0.90), rough=0.25, coat=0.4))
        mx, my = MS_POS; base = 0.89 + 0.0012; zb = base + 0.0010
        box('ms_mat', (0.24, 0.20, 0.0010), (mx + 0.020, my - 0.020, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-3)))
        Ry = (PI / 2, 0, 0)
        for k, sx in enumerate((mx - 0.034, mx + 0.010)):
            box(f'ms_body{k}', (0.026, 0.014, 0.030), (sx, my + 0.004, zb + 0.015), 'ms_body', bevel=0.0012)
            box(f'ms_brk{k}', (0.034, 0.020, 0.0025), (sx, my + 0.004, zb + 0.00125), 'steel_dull', bevel=0.0006)
            tube(f'ms_bezel{k}', 0.0070, 0.0052, 0.0016, (sx, my - 0.0033, zb + 0.016), Ry, mat='steel', verts=48, bevel=0.0002)
            if mss == 'bad':   # 렌즈 겉에 누렇게 앉은 막
                cyl(f'ms_lens{k}', 0.0053, 0.0010, (sx, my - 0.0034, zb + 0.016), Ry, mat='ms_fog' if k == 0 else 'glass', verts=48, bevel=0.0002)
                if k == 1:
                    cyl(f'ms_fogb{k}', 0.0030, 0.0004, (sx + 0.0012, my - 0.0040, zb + 0.0168), Ry, mat='ms_fog', verts=32, bevel=0.0001)
            else:
                cyl(f'ms_lens{k}', 0.0053, 0.0010, (sx, my - 0.0034, zb + 0.016), Ry, mat='glass', verts=48, bevel=0.0002)
            cyl(f'ms_lensback{k}', 0.0050, 0.0004, (sx, my - 0.0020, zb + 0.016), Ry, mat='chamber_dark' if 'chamber_dark' in MATS else 'ms_body', verts=48, bevel=0.0001)
            cyl(f'ms_led{k}', 0.0012, 0.0010, (sx + 0.009, my - 0.0033, zb + 0.026), Ry, mat='ms_red', verts=16, bevel=0.0001)
            cyl(f'ms_cable{k}', 0.0022, 0.060, (sx, my + 0.040, zb + 0.0022), Ry, mat='black_rubber', verts=24, bevel=0.0003)
        if mss == 'bad':
            box('ms_ytag', (0.022, 0.014, 0.0012), (mx + 0.075, my + 0.045, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:   # 닦은 무진 천(누런 얼룩)과 알코올 병
            box('ms_wipe', (0.040, 0.034, 0.0008), (mx + 0.070, my - 0.050, base + 0.0014), 'ms_wipe', bevel=0.0003, rot=(0, 0, math.radians(14)))
            cyl('ms_wipe_spot', 0.006, 0.0004, (mx + 0.064, my - 0.046, base + 0.0020), mat='ms_fog', verts=32, bevel=0.0001)
            cyl('ms_bottle', 0.011, 0.044, (mx + 0.090, my + 0.010, base + 0.023), mat='ms_bottle', verts=48, bevel=0.0015)
            cyl('ms_cap', 0.006, 0.010, (mx + 0.090, my + 0.010, base + 0.050), mat='ms_body', verts=32, bevel=0.0008)
    ebs = state.get('eb')   # 40편: None | 'bad' | 'new' — 반송 로봇 블레이드(세라믹 포크)를 떼어 검은 매트 위에 놓음
    if ebs:
        MATS.setdefault('eb_cer', mat_plain('eb_cer', (0.86, 0.85, 0.82), rough=0.35, coat=0.2))
        MATS.setdefault('eb_pad', mat_plain('eb_pad', (0.03, 0.03, 0.035), rough=0.85))
        MATS.setdefault('eb_pad_old', mat_plain('eb_pad_old', (0.30, 0.22, 0.14), rough=0.15, coat=0.6))
        MATS.setdefault('eb_dark', mat_plain('eb_dark', (0.10, 0.09, 0.08), rough=0.8))
        mx, my = EB_POS; base = 0.89 + 0.0012; zb = base + 0.0010
        a = math.radians(-20); ca, sa = math.cos(a), math.sin(a)
        L = lambda u, v: (mx - 0.020 + u * ca - v * sa, my + 0.010 + u * sa + v * ca)
        box('eb_mat', (0.26, 0.21, 0.0010), (mx + 0.015, my - 0.025, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-3)))
        # 뿌리(로봇 팔에 물리는 쪽)와 두 갈래 포크
        x, y = L(-0.005, 0.0); box('eb_root', (0.100, 0.046, 0.0030), (x, y, zb + 0.0015), 'eb_cer', bevel=0.0008, rot=(0, 0, a))
        x, y = L(-0.050, 0.0); box('eb_clamp', (0.016, 0.050, 0.0050), (x, y, zb + 0.0025), 'steel_dull', bevel=0.0008, rot=(0, 0, a))
        for k, v in enumerate((-0.012, 0.012)):
            x, y = L(-0.050, v); cyl(f'eb_bolt{k}', 0.0028, 0.0058, (x, y, zb + 0.0029), mat='steel', verts=24, bevel=0.0003)
        for k, v in enumerate((-0.016, 0.016)):
            x, y = L(0.060, v); box(f'eb_prong{k}', (0.050, 0.013, 0.0027), (x, y, zb + 0.00135), 'eb_cer', bevel=0.0006, rot=(0, 0, a))
        x, y = L(0.010, 0.0); cyl('eb_vhole', 0.0016, 0.0004, (x, y, zb + 0.0029), mat='eb_dark', verts=24, bevel=0.0001)
        pads = {'tipL': (0.072, 0.016), 'tipR': (0.072, -0.016), 'root': (-0.030 + 0.016, 0.0)}
        for k, (u, v) in pads.items():
            x, y = L(u, v)
            if ebs == 'bad' and k == 'tipR':   # 떨어져 나간 패드 자리: 홈만 남음
                tube('eb_seat', 0.0052, 0.0038, 0.0004, (x, y, zb + 0.0029), mat='eb_dark', verts=48, bevel=0.0001)
            elif ebs == 'bad':                  # 닳아 얇고 번들번들한 패드
                cyl(f'eb_pad_{k}', 0.0050, 0.0006, (x, y, zb + 0.0031), mat='eb_pad_old', verts=48, bevel=0.0002)
            else:
                cyl(f'eb_pad_{k}', 0.0050, 0.0016, (x, y, zb + 0.0036), mat='eb_pad', verts=48, bevel=0.0004)
        if ebs == 'bad':
            box('eb_ytag', (0.022, 0.014, 0.0012), (mx + 0.075, my + 0.040, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:   # 떼어 낸 옛 패드 세 개를 옆에 둠
            for k, (dx, dy) in enumerate(((0.0, 0.0), (0.012, 0.004), (0.006, -0.010))):
                cyl(f'eb_oldpad{k}', 0.0050, 0.0006, (mx + 0.070 + dx * 1.2, my - 0.060 + dy * 1.2, base + 0.0014), mat='eb_pad_old', verts=48, bevel=0.0002)
    rgs = state.get('rg')   # 39편: None | 'bad' | 'new' — RF 발생기 뒤판에서 뺀 냉각 팬과 거름 필터를 검은 매트 위에 놓음
    if rgs:
        MATS.setdefault('rg_frame', mat_plain('rg_frame', (0.06, 0.06, 0.065), rough=0.55))
        MATS.setdefault('rg_blade', mat_plain('rg_blade', (0.20, 0.20, 0.21), rough=0.45))
        MATS.setdefault('rg_dust', mat_plain('rg_dust', (0.30, 0.27, 0.23), rough=1.0))
        MATS.setdefault('rg_foam_old', mat_plain('rg_foam_old', (0.14, 0.12, 0.10), rough=1.0))
        MATS.setdefault('rg_foam', mat_plain('rg_foam', (0.55, 0.56, 0.58), rough=1.0))
        mx, my = RG_POS; base = 0.89 + 0.0012
        box('rg_mat', (0.24, 0.20, 0.0010), (mx + 0.010, my - 0.025, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-3)))
        fx, fy = mx - 0.040, my + 0.010; zb = base + 0.0010
        for k, (dx, dy, w, h) in enumerate(((0, 0.0275, 0.060, 0.005), (0, -0.0275, 0.060, 0.005), (0.0275, 0, 0.005, 0.060), (-0.0275, 0, 0.005, 0.060))):
            box(f'rg_fan_side{k}', (w, h, 0.012), (fx + dx, fy + dy, zb + 0.006), 'rg_frame', bevel=0.0010)
        for k, (dx, dy) in enumerate(((-1, -1), (-1, 1), (1, -1), (1, 1))):   # 모서리 살
            box(f'rg_fan_cnr{k}', (0.010, 0.010, 0.0118), (fx + dx * 0.0215, fy + dy * 0.0215, zb + 0.006), 'rg_frame', bevel=0.0008, rot=(0, 0, PI / 4))
        tube('rg_fan_ring', 0.0285, 0.0270, 0.0122, (fx, fy, zb + 0.006), mat='rg_frame', verts=96, bevel=0.0003)
        cyl('rg_fan_hole', 0.0270, 0.0010, (fx, fy, zb + 0.0012), mat='black_rubber', verts=96, bevel=0.0002)
        cyl('rg_fan_hub', 0.0100, 0.0110, (fx, fy, zb + 0.0062), mat='rg_blade', verts=64, bevel=0.0008)
        cyl('rg_fan_lbl', 0.0070, 0.0004, (fx, fy, zb + 0.0119), mat='panel', verts=48, bevel=0.0001)
        for k in range(7):
            a = k * 2 * PI / 7
            box(f'rg_blade{k}', (0.016, 0.009, 0.0012), (fx + 0.018 * math.cos(a), fy + 0.018 * math.sin(a), zb + 0.0070), 'rg_blade', bevel=0.0003, rot=(math.radians(28), 0, a + PI / 2))
        for k, (dx, dy) in enumerate(((-1, -1), (-1, 1), (1, -1), (1, 1))):
            cyl(f'rg_fan_screw{k}', 0.0022, 0.0124, (fx + dx * 0.025, fy + dy * 0.025, zb + 0.006), mat='steel', verts=24, bevel=0.0002)
        import random
        rnd = random.Random(39)
        if rgs == 'bad':   # 날개와 테에 엉겨 붙은 먼지
            for k in range(7):
                a = k * 2 * PI / 7
                box(f'rg_bdust{k}', (0.014, 0.004, 0.0010), (fx + 0.019 * math.cos(a) + 0.002 * math.cos(a + PI / 2), fy + 0.019 * math.sin(a) + 0.002 * math.sin(a + PI / 2), zb + 0.0086), 'rg_dust', bevel=0.0003, rot=(0, 0, a + PI / 2))
            for k in range(26):
                a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.010, 0.029)
                box(f'rg_dk{k}', (rnd.uniform(0.0015, 0.0035), rnd.uniform(0.0010, 0.0025), rnd.uniform(0.0004, 0.0008)), (fx + rr * math.cos(a), fy + rr * math.sin(a), zb + 0.0092), 'rg_dust', bevel=0.0003, rot=(0, 0, rnd.uniform(0, PI)))
        # 거름 필터(스펀지): 옛것은 먼지로 누렇게 막힘
        box('rg_filt_old', (0.062, 0.062, 0.006), (mx + 0.045, my + 0.015, zb + 0.003), 'rg_foam_old', bevel=0.0012, rot=(0, 0, math.radians(6)))
        box('rg_fd0', (0.044, 0.040, 0.0006), (mx + 0.045, my + 0.017, zb + 0.0063), 'rg_dust', bevel=0.0004, rot=(0, 0, math.radians(6)))
        if rgs == 'bad':
            box('rg_ytag', (0.022, 0.014, 0.0012), (mx + 0.090, my - 0.040, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            box('rg_filt_new', (0.062, 0.062, 0.006), (mx + 0.010, my - 0.070, zb + 0.003), 'rg_foam', bevel=0.0012, rot=(0, 0, math.radians(-4)))
    dvs = state.get('dv')   # 38편: None | 'bad' | 'new' — ALD 원료(TMA) 다이어프램 밸브를 빼서 검은 매트 위에 세워 둠
    if dvs:
        MATS.setdefault('dv_act', mat_plain('dv_act', (0.80, 0.81, 0.82), rough=0.35, metal=0.1, coat=0.3))
        MATS.setdefault('dv_act_old', mat_plain('dv_act_old', (0.70, 0.67, 0.60), rough=0.55, metal=0.1))
        MATS.setdefault('dv_dep', mat_plain('dv_dep', (0.86, 0.84, 0.78), rough=0.95))
        MATS.setdefault('dv_dark', mat_plain('dv_dark', (0.12, 0.10, 0.09), rough=0.8))
        mx, my = DV_POS; base = 0.89 + 0.0012; R = (0, PI / 2, 0)
        box('dv_mat', (0.24, 0.20, 0.0010), (mx + 0.030, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-3)))
        def dv_valve(tag, vx, vy, old, a=0.0):
            st = 'steel_dull' if old else 'steel'
            zb = base + 0.0010; ca, sa = math.cos(a), math.sin(a)
            box(f'dv_{tag}_body', (0.034, 0.024, 0.020), (vx, vy, zb + 0.010), st, bevel=0.0012, rot=(0, 0, a))
            cyl(f'dv_{tag}_bon', 0.0105, 0.006, (vx, vy, zb + 0.023), mat=st, verts=48, bevel=0.0006)
            cyl(f'dv_{tag}_act', 0.0145, 0.036, (vx, vy, zb + 0.044), mat='dv_act_old' if old else 'dv_act', verts=64, bevel=0.0015)
            cyl(f'dv_{tag}_band', 0.0148, 0.004, (vx, vy, zb + 0.054), mat='dv_dark', verts=64, bevel=0.0004)
            cyl(f'dv_{tag}_fit', 0.0030, 0.008, (vx, vy, zb + 0.066), mat='steel', verts=24, bevel=0.0004)
            Ra = (0, PI / 2, a)
            P = lambda d: (vx + d * ca, vy + d * sa, zb + 0.0095)
            for side, sx in (('in', -1), ('out', 1)):
                cyl(f'dv_{tag}_{side}_stub', 0.0045, 0.016, P(sx * 0.025), Ra, mat=st, verts=32, bevel=0.0004)
                cyl(f'dv_{tag}_{side}_gl', 0.0060, 0.004, P(sx * 0.0315), Ra, mat=st, verts=32, bevel=0.0004)
                cyl(f'dv_{tag}_{side}_bore', 0.0022, 0.0008, P(sx * 0.0336), Ra, mat='dv_dark', verts=24, bevel=0.0001)
            if old:   # 출구 쪽 구멍 둘레에 하얗게 굳은 원료 찌꺼기(산화알루미늄 가루)
                cyl(f'dv_{tag}_dep', 0.0052, 0.0010, P(0.0339), Ra, mat='dv_dep', verts=32, bevel=0.0002)
                cyl(f'dv_{tag}_dep2', 0.0018, 0.0012, P(0.0342), Ra, mat='dv_dark', verts=24, bevel=0.0001)
        dv_valve('old', mx - 0.020, my + 0.010, True, math.radians(-50))
        import random
        rnd = random.Random(38)
        for k in range(12):   # 매트에 떨어진 흰 가루
            box(f'dv_pw{k}', (rnd.uniform(0.0008, 0.0022), rnd.uniform(0.0008, 0.0020), 0.0004), (mx + 0.006 + rnd.uniform(-0.006, 0.008), my - 0.024 + rnd.uniform(-0.008, 0.006), base + 0.0012), 'dv_dep', bevel=0.0001, rot=(0, 0, rnd.uniform(0, PI)))
        if dvs == 'bad':
            box('dv_ytag', (0.022, 0.014, 0.0012), (mx + 0.060, my + 0.036, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            dv_valve('new', mx + 0.080, my - 0.070, False, math.radians(-20))
            for k, gx in enumerate((-0.030, -0.012)):   # 새 VCR 개스킷 두 개
                tube(f'dv_gk{k}', 0.0056, 0.0034, 0.0012, (mx + gx, my - 0.075, base + 0.0016), mat='steel', verts=48, bevel=0.0002)
    cls = state.get('cl')   # 37편: None | 'bad' | 'new' — 웨이퍼 가장자리를 누르는 클램프 링을 빼서 검은 매트 위에 놓음
    if cls:
        MATS.setdefault('cl_dep', mat_plain('cl_dep', (0.17, 0.15, 0.14), metal=0.85, rough=0.6))
        MATS.setdefault('cl_flake', mat_plain('cl_flake', (0.62, 0.48, 0.34), metal=0.9, rough=0.35))
        mx, my = CL_POS; base = 0.89 + 0.0012
        box('cl_mat', (0.27, 0.22, 0.0010), (mx + 0.035, my - 0.040, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-2)))
        def cl_ring(tag, cx, cy, old):
            tube(f'cl_{tag}_body', 0.056, 0.036, 0.0040, (cx, cy, base + 0.0010 + 0.0020), mat='steel_dull' if old else 'steel', verts=128, bevel=0.0006)
            tube(f'cl_{tag}_lip', 0.038, 0.032, 0.0016, (cx, cy, base + 0.0010 + 0.0008), mat='steel_dull' if old else 'steel', verts=128, bevel=0.0003)
            for k in range(6):   # 누름 발
                a = k * 2 * PI / 6 + 0.2
                box(f'cl_{tag}_tab{k}', (0.006, 0.004, 0.0012), (cx + 0.034 * math.cos(a), cy + 0.034 * math.sin(a), base + 0.0010 + 0.0006), 'steel_dull' if old else 'steel', bevel=0.0002, rot=(0, 0, a))
            if old:   # 윗면과 안쪽 테에 두껍게 쌓인 막, 들뜬 조각
                tube(f'cl_{tag}_dep', 0.054, 0.034, 0.0014, (cx, cy, base + 0.0010 + 0.0047), mat='cl_dep', verts=128, bevel=0.0004)
                import random
                rnd = random.Random(37)
                for k in range(26):
                    a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.036, 0.052)
                    box(f'cl_{tag}_fk{k}', (rnd.uniform(0.002, 0.005), rnd.uniform(0.0015, 0.004), 0.0004), (cx + rr * math.cos(a), cy + rr * math.sin(a), base + 0.0010 + 0.0056), 'cl_flake', bevel=0.0001, rot=(rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0, PI)))
        cl_ring('old', mx - 0.010, my + 0.004, True)
        import random
        rnd = random.Random(73)
        for k in range(14):   # 매트에 떨어진 조각
            box(f'cl_fall{k}', (rnd.uniform(0.002, 0.005), rnd.uniform(0.0015, 0.004), 0.0004), (mx - 0.035 + rnd.uniform(-0.014, 0.014), my - 0.085 + rnd.uniform(-0.008, 0.008), base + 0.0012), 'cl_flake', bevel=0.0001, rot=(0, 0, rnd.uniform(0, PI)))
        if cls == 'bad':
            box('cl_ytag', (0.022, 0.014, 0.0012), (mx + 0.070, my + 0.030, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            cl_ring('new', mx + 0.090, my - 0.080, False)
    prs = state.get('pr')   # 43편: None | 'bad' | 'new' — 드라이 펌프 퍼지 N2 유량계(면적식, 유리관과 뜨개)를 떼어 검은 매트 위에 눕혀 놓음
    if prs:
        MATS.setdefault('pr_dep', mat_plain('pr_dep', (0.80, 0.78, 0.74), rough=0.95, alpha=0.55))
        MATS.setdefault('pr_float', mat_plain('pr_float', (0.75, 0.10, 0.08), rough=0.35))
        MATS.setdefault('pr_tick', mat_plain('pr_tick', (0.06, 0.06, 0.06), rough=0.6))
        MATS.setdefault('pr_bristle', mat_plain('pr_bristle', (0.85, 0.85, 0.82), rough=0.8))
        mx, my = PR_POS; base = 0.89 + 0.0012; zb = base + 0.0010; Rx = (0, PI / 2, 0); zc = zb + 0.016
        box('pr_mat', (0.24, 0.18, 0.0010), (mx + 0.010, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-3)))
        box('pr_back', (0.140, 0.040, 0.0040), (mx, my + 0.010, zb + 0.0020), 'steel_dull', bevel=0.0008)
        for k, dx in enumerate((-0.050, 0.050)):   # 유리관을 잡는 위아래 몸통
            box(f'pr_blk{k}', (0.016, 0.030, 0.026), (mx + dx, my + 0.004, zb + 0.013), 'steel', bevel=0.0012)
            cyl(f'pr_fit{k}', 0.0042, 0.016, (mx + dx * 1.30, my + 0.004, zc), Rx, mat='steel', verts=32, bevel=0.0004)
            cyl(f'pr_nut{k}', 0.0062, 0.006, (mx + dx * 1.22, my + 0.004, zc), Rx, mat='steel_dull', verts=6, bevel=0.0004)
        cyl('pr_glass', 0.0070, 0.084, (mx, my, zc), Rx, mat='glass', verts=64, bevel=0.0006)
        for k in range(10):   # 눈금
            x = mx - 0.036 + k * 0.008
            box(f'pr_tick{k}', (0.0007, 0.010 if k % 2 == 0 else 0.006, 0.0003), (x, my + 0.014, zb + 0.0042), 'pr_tick', bevel=0)
        cyl('pr_knob', 0.0065, 0.010, (mx + 0.064, my - 0.016, zc), (PI / 2, 0, 0), mat='black_rubber', verts=48, bevel=0.0008)
        cyl('pr_stem', 0.0025, 0.010, (mx + 0.064, my - 0.008, zc), (PI / 2, 0, 0), mat='steel', verts=24, bevel=0.0002)
        fx = mx - 0.012 if prs == 'bad' else mx + 0.004
        sphere('pr_ball', 0.0040, (fx, my, zc), 'pr_float')
        if prs == 'bad':   # 관 안쪽 벽에 앉은 갈색 막과 뜨개 아래 덩어리
            tube('pr_film', 0.0064, 0.0058, 0.026, (mx - 0.029, my, zc), Rx, mat='pr_dep', verts=64, bevel=0)
            import random
            rnd = random.Random(43)
            for k in range(22):
                a = rnd.uniform(0, 2 * PI); x = mx - 0.044 + rnd.uniform(0, 0.012)
                sphere(f'pr_gk{k}', rnd.uniform(0.0010, 0.0020), (x, my + 0.0055 * math.cos(a), zc + 0.0055 * math.sin(a)), 'pr_dep')
            box('pr_ytag', (0.022, 0.014, 0.0012), (mx + 0.045, my - 0.040, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:   # 닦는 데 쓴 가는 솔
            cyl('pr_brush_w', 0.0007, 0.090, (mx + 0.010, my - 0.060, base + 0.0020), Rx, mat='steel', verts=12, bevel=0)
            cyl('pr_brush_h', 0.0032, 0.030, (mx + 0.055, my - 0.060, base + 0.0042), Rx, mat='pr_bristle', verts=24, bevel=0.0012)
    kcs = state.get('kc')   # 47편: None | 'bad' | 'new' — PVD 타깃 DC 전원 케이블 끝 커넥터를 빼서 검은 매트 위에 눕혀 놓음
    if kcs:
        MATS.setdefault('kc_ptfe', mat_plain('kc_ptfe', (0.86, 0.85, 0.80), rough=0.55))
        MATS.setdefault('kc_char', mat_plain('kc_char', (0.012, 0.009, 0.006), rough=0.9))
        MATS.setdefault('kc_tan', mat_plain('kc_tan', (0.42, 0.28, 0.13), rough=0.6))
        MATS.setdefault('kc_brass', mat_plain('kc_brass', (0.80, 0.62, 0.30), rough=0.25, metal=1.0))
        MATS.setdefault('kc_jacket', mat_plain('kc_jacket', (0.025, 0.025, 0.028), rough=0.55, coat=0.1))
        MATS.setdefault('kc_red', mat_plain('kc_red', (0.62, 0.05, 0.04), rough=0.45))
        mx, my = KC_POS; base = 0.89 + 0.0012; Rx = (0, PI / 2, 0)
        box('kc_mat', (0.30, 0.24, 0.0010), (mx + 0.020, my - 0.045, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-2)))
        def plug(tag, cx, cy, old, rz=0.0):
            zc = base + 0.0010 + 0.016
            ca, sa = math.cos(rz), math.sin(rz)
            P = lambda dx, dz=0.0: (cx + dx * ca, cy + dx * sa, zc + dz)
            R = (0, PI / 2, rz)
            pipe(f'kc_{tag}_cab', [P(-0.160, -0.010), P(-0.100, -0.002), P(-0.040, 0.0)], 0.0085, mat='kc_jacket')
            cyl(f'kc_{tag}_boot', 0.0105, 0.030, P(-0.025), R, mat='kc_jacket', verts=64, bevel=0.002)
            cyl(f'kc_{tag}_band', 0.0108, 0.004, P(-0.034), R, mat='kc_red', verts=64, bevel=0.0008)
            cyl(f'kc_{tag}_shell', 0.0140, 0.032, P(0.006), R, mat=('steel_dull' if old else 'steel'), verts=96, bevel=0.0012)
            tube(f'kc_{tag}_ring', 0.0165, 0.0140, 0.010, P(0.016), R, mat='steel', verts=96, bevel=0.0010)
            for k in range(24):   # 너트 손잡이 홈
                a = 2 * PI * k / 24
                box(f'kc_{tag}_kn{k}', (0.010, 0.0012, 0.0012), (P(0.016)[0] - 0.0167 * math.sin(a) * sa, P(0.016)[1] + 0.0167 * math.sin(a) * ca, zc + 0.0167 * math.cos(a)), 'steel', bevel=0.0002, rot=(a, 0, rz))
            cyl(f'kc_{tag}_ins', 0.0100, 0.016, P(0.030), R, mat=('kc_tan' if old else 'kc_ptfe'), verts=64, bevel=0.0010)
            cyl(f'kc_{tag}_pin', 0.0030, 0.018, P(0.044), R, mat=('kc_char' if old else 'kc_brass'), verts=32, bevel=0.0008)
            if old:   # 핀 둘레 그을음과 녹은 자국
                cyl(f'kc_{tag}_soot', 0.0099, 0.0016, P(0.0382), R, mat='kc_char', verts=48, bevel=0.0003)
                box(f'kc_{tag}_streak', (0.014, 0.0050, 0.0012), (P(0.031)[0], P(0.031)[1] - 0.0010, zc + 0.0103), 'kc_char', bevel=0.0002, rot=(0, 0, rz))
        plug('old', mx - 0.020, my + 0.010, True)
        if kcs == 'bad':
            box('kc_ytag', (0.022, 0.014, 0.0012), (mx + 0.060, my - 0.040, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            plug('new', mx + 0.060, my - 0.085, False, rz=math.radians(-8))
    sns = state.get('sn')   # 46편: None | 'bad' | 'new' — ALD 원료 밸브를 여닫는 공압 솔레노이드 밸브 매니폴드를 떼어 검은 매트 위에 놓음
    if sns:
        MATS.setdefault('sn_al', mat_plain('sn_al', (0.62, 0.63, 0.64), rough=0.38, metal=1.0))
        MATS.setdefault('sn_coil', mat_plain('sn_coil', (0.035, 0.035, 0.038), rough=0.45, coat=0.2))
        MATS.setdefault('sn_bronze', mat_plain('sn_bronze', (0.50, 0.30, 0.13), rough=0.62, metal=0.9))
        MATS.setdefault('sn_oil', mat_plain('sn_oil', (0.035, 0.024, 0.012), rough=0.18, metal=0.1, coat=0.9))
        MATS.setdefault('sn_led', mat_plain('sn_led', (1.0, 0.55, 0.1), emis=(1.0, 0.5, 0.08), estr=14.0))
        MATS.setdefault('sn_ledg', mat_plain('sn_ledg', (0.2, 1.0, 0.4), emis=(0.2, 1.0, 0.4), estr=5.0))
        mx, my = SN_POS; base = 0.89 + 0.0012; Rx = (PI / 2, 0, 0)
        box('sn_mat', (0.30, 0.24, 0.0010), (mx + 0.030, my - 0.045, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-2)))
        def manifold(tag, bx, by, n, bad_i, new=False):
            zb = base + 0.0010
            w = 0.018 * n + 0.008
            box(f'sn_{tag}_blk', (w, 0.050, 0.020), (bx, by, zb + 0.010), 'sn_al', bevel=0.0012)
            for k in range(2):   # 양 끝 공급 포트
                cyl(f'sn_{tag}_port{k}', 0.0045, 0.006, (bx + (k * 2 - 1) * (w / 2 + 0.003), by + 0.010, zb + 0.010), (0, PI / 2, 0), mat='steel', verts=32, bevel=0.0006)
            for i in range(n):
                x = bx - w / 2 + 0.008 + 0.018 * i + 0.005
                zt = zb + 0.020
                box(f'sn_{tag}_base{i}', (0.016, 0.044, 0.010), (x, by, zt + 0.005), 'sn_al', bevel=0.0008)
                box(f'sn_{tag}_coil{i}', (0.015, 0.026, 0.034), (x, by + 0.004, zt + 0.027), 'sn_coil', bevel=0.0015)
                box(f'sn_{tag}_conn{i}', (0.012, 0.012, 0.010), (x, by - 0.014, zt + 0.050), 'sn_coil', bevel=0.0010)
                cyl(f'sn_{tag}_led{i}', 0.0014, 0.0010, (x, by - 0.014, zt + 0.0555), mat=('sn_led' if (i == bad_i and not new) else 'sn_ledg'), verts=16, bevel=0)
                # 배기 소음기(소결 청동)
                sil = 'sn_oil' if (i == bad_i and not new) else 'sn_bronze'
                cyl(f'sn_{tag}_sil{i}', 0.0040, 0.012, (x, by - 0.028, zt - 0.006), Rx, mat='steel', verts=32, bevel=0.0005)
                cyl(f'sn_{tag}_silb{i}', 0.0048, 0.010, (x, by - 0.038, zt - 0.006), Rx, mat=sil, verts=32, bevel=0.0018)
                if i == bad_i and not new:   # 기름과 먼지가 흘러내린 자국
                    box(f'sn_{tag}_drip{i}', (0.009, 0.016, 0.0008), (x, by - 0.040, zb + 0.0004), 'sn_oil', bevel=0.0002)
            # 전선 묶음
            pipe(f'sn_{tag}_cab', [(bx - w / 2 + 0.010, by - 0.014, zb + 0.072), (bx, by - 0.010, zb + 0.080), (bx + w / 2 + 0.040, by + 0.050, zb + 0.004)], 0.0028, mat='black_rubber')
        manifold('m', mx - 0.020, my + 0.010, 4, 0)
        if sns == 'bad':
            box('sn_ytag', (0.022, 0.014, 0.0012), (mx + 0.100, my - 0.055, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            # 새 솔레노이드 밸브 한 개와 새 소음기
            nx, ny = mx + 0.090, my - 0.085; zb = base + 0.0010
            box('sn_n_base', (0.016, 0.044, 0.010), (nx, ny, zb + 0.005), 'sn_al', bevel=0.0008)
            box('sn_n_coil', (0.015, 0.026, 0.034), (nx, ny + 0.004, zb + 0.027), 'sn_coil', bevel=0.0015)
            box('sn_n_conn', (0.012, 0.012, 0.010), (nx, ny - 0.014, zb + 0.050), 'sn_coil', bevel=0.0010)
            cyl('sn_n_sil', 0.0048, 0.010, (mx + 0.010, my - 0.095, zb + 0.0048), (0, PI / 2, 0.3), mat='sn_bronze', verts=32, bevel=0.0018)
            cyl('sn_n_sil2', 0.0040, 0.008, (mx + 0.020, my - 0.098, zb + 0.0040), (0, PI / 2, 0.3), mat='steel', verts=32, bevel=0.0005)
    bws = state.get('bw')   # 45편: None | 'bad' | 'new' — PECVD 받침대 승강축에서 뗀 금속 벨로우즈를 검은 매트 위에 눕혀 놓음
    if bws:
        MATS.setdefault('bw_burn', mat_plain('bw_burn', (0.46, 0.36, 0.22), rough=0.35, metal=0.9))
        MATS.setdefault('bw_crack', mat_plain('bw_crack', (0.01, 0.01, 0.01), rough=0.9))
        MATS.setdefault('bw_oring', mat_plain('bw_oring', (0.04, 0.04, 0.045), rough=0.6))
        mx, my = BW_POS; base = 0.89 + 0.0012; Rx = (0, PI / 2, 0)
        box('bw_mat', (0.30, 0.25, 0.0010), (mx + 0.020, my - 0.045, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-2)))
        def bellows(tag, cx, cy, old, R=0.032, L=0.120, n=22):
            m = 'steel_dull' if old else 'steel'
            zc = base + 0.0010 + R + 0.002
            # 양쪽 플랜지
            for k, sx in enumerate((-1, 1)):
                tube(f'bw_{tag}_fl{k}', R + 0.010, R - 0.008, 0.007, (cx + sx * (L / 2 + 0.0035), cy, zc), Rx, mat='steel', verts=96, bevel=0.0008)
                for b in range(6):
                    a = b * PI / 3
                    cyl(f'bw_{tag}_fb{k}{b}', 0.0018, 0.0075, (cx + sx * (L / 2 + 0.0035), cy + (R + 0.006) * math.cos(a), zc + (R + 0.006) * math.sin(a)), Rx, mat='hd_hole' if 'hd_hole' in MATS else 'black_rubber', verts=16, bevel=0)
            # 주름: 굵고 가는 고리를 번갈아
            pitch = L / n
            for i in range(n):
                x = cx - L / 2 + pitch * (i + 0.5)
                big = (i % 2 == 0)
                mm = m
                if old and 10 <= i <= 11:
                    mm = 'bw_burn'
                tube(f'bw_{tag}_c{i}', R if big else R - 0.004, R - 0.010, pitch * 1.02, (x, cy, zc), Rx, mat=mm, verts=96, bevel=pitch * 0.45)
            if old:
                # 주름 꼭대기에 난 가는 금
                xc = cx - L / 2 + pitch * 10.5
                box(f'bw_{tag}_crack', (0.0010, 0.014, 0.0008), (xc, cy - R * 0.707, zc + R * 0.707), 'bw_crack', bevel=0, rot=(math.radians(45), 0, 0))
            # 플랜지 O링(새것 쪽에만 따로 놓음)
        MATS.setdefault('hd_hole', mat_plain('hd_hole', (0.015, 0.015, 0.016), rough=0.9))
        bellows('old', mx - 0.010, my + 0.010, True)
        if bws == 'bad':
            box('bw_ytag', (0.022, 0.014, 0.0012), (mx + 0.110, my - 0.050, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            bellows('new', mx + 0.060, my - 0.100, False, R=0.026, L=0.100, n=20)
            tube('bw_oring_new', 0.030, 0.027, 0.003, (mx - 0.085, my - 0.095, base + 0.0025), mat='bw_oring', verts=96, bevel=0.0012)
    hds = state.get('hd')   # 44편: None | 'bad' | 'new' — ALD 챔버에서 뗀 샤워헤드 면판을 검은 매트 위에 눕혀 놓음
    if hds:
        MATS.setdefault('hd_hole', mat_plain('hd_hole', (0.015, 0.015, 0.016), rough=0.9))
        MATS.setdefault('hd_dep', mat_plain('hd_dep', (0.86, 0.85, 0.82), rough=0.75))
        MATS.setdefault('hd_haze', mat_plain('hd_haze', (0.48, 0.47, 0.44), rough=0.7, metal=0.3))
        mx, my = HD_POS; base = 0.89 + 0.0012
        box('hd_mat', (0.30, 0.24, 0.0010), (mx + 0.035, my - 0.040, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-2)))
        import random
        def hd_plate(tag, cx, cy, old, R=0.072):
            m = 'steel_dull' if old else 'steel'
            zb = base + 0.0010; zt = zb + 0.0060
            cyl(f'hd_{tag}_body', R, 0.0060, (cx, cy, zb + 0.0030), mat=m, verts=160, bevel=0.0008)
            tube(f'hd_{tag}_rim', R + 0.006, R - 0.001, 0.0090, (cx, cy, zb + 0.0045), mat=m, verts=160, bevel=0.0008)
            for k in range(8):   # 가장자리 볼트 구멍
                a = k * PI / 4 + PI / 8
                cyl(f'hd_{tag}_bh{k}', 0.0026, 0.0004, (cx + (R + 0.0030) * math.cos(a), cy + (R + 0.0030) * math.sin(a), zb + 0.0091), mat='hd_hole', verts=20, bevel=0)
            if old:
                cyl(f'hd_{tag}_haze', 0.030, 0.0003, (cx, cy, zt + 0.0002), mat='hd_haze', verts=96, bevel=0)
            rnd = random.Random(7)
            n = 0
            for ring in range(0, 7):
                rr = ring * 0.0100
                cnt = 1 if ring == 0 else ring * 6
                for j in range(cnt):
                    a = 2 * PI * j / cnt + ring * 0.21
                    x, y = cx + rr * math.cos(a), cy + rr * math.sin(a)
                    plug = old and (rr < 0.032) and rnd.random() < (0.85 if rr < 0.022 else 0.5)
                    if plug:   # 구멍을 덮은 흰 산화막 덩이
                        s = rnd.uniform(0.0016, 0.0024)
                        cyl(f'hd_{tag}_p{n}', s, 0.0009, (x, y, zt + 0.0005), mat='hd_dep', verts=16, bevel=0.0003)
                    else:
                        cyl(f'hd_{tag}_h{n}', 0.0011, 0.0004, (x, y, zt + 0.0001), mat='hd_hole', verts=14, bevel=0)
                    n += 1
        hd_plate('old', mx - 0.010, my + 0.004, True)
        if hds == 'bad':
            box('hd_ytag', (0.022, 0.014, 0.0012), (mx + 0.115, my - 0.045, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            hd_plate('new', mx + 0.100, my - 0.085, False, R=0.060)
        # 구멍 지름을 재는 핀 게이지
        cyl('hd_gauge', 0.0006, 0.050, (mx - 0.030, my - 0.095, base + 0.0016), (0, PI / 2, 0.15), mat='steel', verts=12, bevel=0)
        cyl('hd_gauge_h', 0.0024, 0.020, (mx + 0.004, my - 0.090, base + 0.0034), (0, PI / 2, 0.15), mat='black_rubber', verts=24, bevel=0.0006)
    sds = state.get('sd')   # 42편: None | 'bad' | 'new' — 챔버에서 꺼낸 셔터 디스크를 검은 매트 위에 놓음
    if sds:
        MATS.setdefault('sd_dep', mat_plain('sd_dep', (0.075, 0.07, 0.065), metal=0.6, rough=0.55))
        MATS.setdefault('sd_flake', mat_plain('sd_flake', (0.11, 0.10, 0.095), metal=0.6, rough=0.5))
        mx, my = SD_POS; base = 0.89 + 0.0012
        box('sd_mat', (0.27, 0.22, 0.0010), (mx + 0.035, my - 0.040, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-2)))
        def sd_disk(tag, cx, cy, old):
            m = 'steel_dull' if old else 'steel'
            cyl(f'sd_{tag}_body', 0.058, 0.0030, (cx, cy, base + 0.0010 + 0.0015), mat=m, verts=128, bevel=0.0006)
            # 팔에 물리는 목: 디스크 가장자리에서 바깥으로
            box(f'sd_{tag}_neck', (0.034, 0.018, 0.0040), (cx + 0.070, cy, base + 0.0010 + 0.0020), m, bevel=0.0006)
            cyl(f'sd_{tag}_hub', 0.0085, 0.0060, (cx + 0.084, cy, base + 0.0010 + 0.0030), mat='steel', verts=48, bevel=0.0006)
            tube(f'sd_{tag}_bush', 0.0062, 0.0040, 0.0064, (cx + 0.084, cy, base + 0.0010 + 0.0032), mat='steel_dull', verts=48, bevel=0.0003)
            for k, dy in enumerate((-0.006, 0.006)):
                cyl(f'sd_{tag}_bolt{k}', 0.0022, 0.0050, (cx + 0.064, cy + dy, base + 0.0010 + 0.0042), mat='steel', verts=24, bevel=0.0003)
            if old:   # 윗면에 두껍게 쌓인 막, 가장자리로 갈수록 두꺼운 턱과 들뜬 조각
                cyl(f'sd_{tag}_dep', 0.054, 0.0016, (cx, cy, base + 0.0010 + 0.0038), mat='sd_dep', verts=128, bevel=0.0005)
                tube(f'sd_{tag}_ridge', 0.0585, 0.050, 0.0034, (cx, cy, base + 0.0010 + 0.0040), mat='sd_dep', verts=128, bevel=0.0008)
                import random
                rnd = random.Random(42)
                for k in range(16):
                    a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.046, 0.057)
                    box(f'sd_{tag}_fk{k}', (rnd.uniform(0.002, 0.005), rnd.uniform(0.0015, 0.004), 0.0004), (cx + rr * math.cos(a), cy + rr * math.sin(a), base + 0.0010 + 0.0058), 'sd_flake', bevel=0.0001, rot=(rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0, PI)))
        sd_disk('old', mx - 0.010, my + 0.004, True)
        import random
        rnd = random.Random(84)
        for k in range(14):   # 매트에 떨어진 조각
            box(f'sd_fall{k}', (rnd.uniform(0.002, 0.005), rnd.uniform(0.0015, 0.004), 0.0004), (mx - 0.040 + rnd.uniform(-0.014, 0.014), my - 0.088 + rnd.uniform(-0.008, 0.008), base + 0.0012), 'sd_flake', bevel=0.0001, rot=(0, 0, rnd.uniform(0, PI)))
        if sds == 'bad':
            box('sd_ytag', (0.022, 0.014, 0.0012), (mx + 0.110, my - 0.035, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            sd_disk('new', mx + 0.090, my - 0.080, False)
    wfs = state.get('wf')   # 36편: None | 'bad' | 'new' — 원격 플라즈마 냉각수 줄 Y형 스트레이너에서 뺀 거름망과 마개를 검은 매트 위에 놓음
    if wfs:
        MATS.setdefault('wf_scale', mat_plain('wf_scale', (0.36, 0.22, 0.10), rough=0.85))
        MATS.setdefault('wf_scale2', mat_plain('wf_scale2', (0.70, 0.62, 0.48), rough=0.9))
        MATS.setdefault('wf_mesh', mat_plain('wf_mesh', (0.80, 0.80, 0.80), rough=0.25, metal=1.0))
        MATS.setdefault('wf_mesh_old', mat_plain('wf_mesh_old', (0.26, 0.20, 0.14), rough=0.7, metal=0.5))
        mx, my = WF_POS; base = 0.89 + 0.0012; R = (0, PI / 2, 0)
        box('wf_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def wf_scr(tag, cx, yy, old):
            r = 0.0105; L = 0.058; zc = base + 0.0010 + r
            tube(f'wf_{tag}_mesh', r, r - 0.0008, L, (cx, yy, zc), R, mat='wf_mesh_old' if old else 'wf_mesh', verts=64, bevel=0)
            for k in range(14):   # 거름망 세로 살
                a = k * 2 * PI / 14
                cyl(f'wf_{tag}_rib{k}', 0.00045, L, (cx, yy + (r + 0.0002) * math.cos(a), zc + (r + 0.0002) * math.sin(a)), R, mat='wf_mesh_old' if old else 'steel', verts=8, bevel=0)
            for side in (-1, 1):
                tube(f'wf_{tag}_ring{side}', r + 0.0010, r - 0.0012, 0.0030, (cx + side * L / 2, yy, zc), R, mat='steel_dull' if old else 'steel', verts=64, bevel=0.0003)
            if old:   # 겉에 붙은 갈색 물때와 하얀 스케일 덩어리
                import random
                rnd = random.Random(36)
                for k in range(170):
                    a = rnd.uniform(-0.3, PI + 0.3); x = cx + rnd.uniform(-L / 2 + 0.004, L / 2 - 0.004)
                    sphere(f'wf_{tag}_sc{k}', rnd.uniform(0.0006, 0.0016), (x, yy + r * math.cos(a), zc + r * math.sin(a)), 'wf_scale' if k % 3 else 'wf_scale2')
        wf_scr('old', mx - 0.026, my + 0.006, True)
        # 스트레이너 마개(육각 머리)
        cx2 = mx + 0.040
        cyl('wf_cap_hex', 0.0110, 0.0090, (cx2, my + 0.008, base + 0.0055), mat='steel_dull' if wfs == 'bad' else 'steel', verts=6, bevel=0.0008)
        cyl('wf_cap_thr', 0.0085, 0.0100, (cx2, my + 0.008, base + 0.0055 + 0.0095), mat='steel', verts=48, bevel=0.0004)
        tube('wf_gasket', 0.0105, 0.0080, 0.0015, (mx + 0.068, my - 0.036, base + 0.0008), mat='ep_oring_old' if ('ep_oring_old' in MATS and wfs == 'bad') else 'oring', verts=48, bevel=0.0002)
        if wfs == 'bad':
            box('wf_ytag', (0.022, 0.014, 0.0012), (mx + 0.012, my + 0.042, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            wf_scr('new', mx - 0.020, my - 0.060, False)
            tube('wf_gasket_new', 0.0105, 0.0080, 0.0015, (mx + 0.068, my - 0.080, base + 0.0008), mat='oring', verts=48, bevel=0.0002)
    tcs = state.get('tc')   # 35편: None | 'bad' | 'new' — ALD 히터에서 뺀 열전대(금속 피복 K형)와 미니 커넥터를 검은 매트 위에 놓음
    if tcs:
        MATS.setdefault('tc_burnt', mat_plain('tc_burnt', (0.16, 0.10, 0.08), rough=0.45, metal=0.6))
        MATS.setdefault('tc_plug', mat_plain('tc_plug', (0.85, 0.66, 0.08), rough=0.45))
        MATS.setdefault('tc_plug_old', mat_plain('tc_plug_old', (0.55, 0.40, 0.10), rough=0.7))
        mx, my = TC_POS; base = 0.89 + 0.0012; R = (0, PI / 2, 0)
        box('tc_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def probe(tag, yy, old):
            r = 0.0016; zc = base + 0.0010 + r
            if old:   # 끝이 휘고 검게 탄 피복
                cyl(f'tc_{tag}_s1', r, 0.070, (mx + 0.000, yy, zc), R, mat='steel_dull', verts=24, bevel=0.0003)
                a = math.radians(24); L2 = 0.046
                cyl(f'tc_{tag}_s2', r, L2, (mx - 0.035 - L2 / 2 * math.cos(a), yy + L2 / 2 * math.sin(a), zc), (0, PI / 2, -a), mat='tc_burnt', verts=24, bevel=0.0003)
                sphere(f'tc_{tag}_tip', r * 1.05, (mx - 0.035 - L2 * math.cos(a), yy + L2 * math.sin(a), zc), 'tc_burnt')
            else:
                cyl(f'tc_{tag}_s1', r, 0.114, (mx - 0.022, yy, zc), R, mat='steel', verts=24, bevel=0.0003)
                sphere(f'tc_{tag}_tip', r * 1.05, (mx - 0.079, yy, zc), 'steel')
            # 피복 끝 전이부와 미니 커넥터(노란 K형)
            cyl(f'tc_{tag}_tr', 0.0034, 0.012, (mx + 0.041, yy, zc + 0.0018), R, mat='steel_dull' if old else 'steel', verts=32, bevel=0.0005)
            box(f'tc_{tag}_plug', (0.024, 0.016, 0.009), (mx + 0.060, yy, base + 0.0055), 'tc_plug_old' if old else 'tc_plug', bevel=0.0012)
            for k, dy in enumerate((-0.0035, 0.0035)):
                ln = 0.010 if (not old or k == 0) else 0.0075   # 헐거워져 덜 나온 핀 하나
                box(f'tc_{tag}_pin{k}', (ln, 0.0016, 0.0010), (mx + 0.072 + ln / 2 - 0.0005, yy + dy + (0.0008 if old and k == 1 else 0), base + 0.0055), 'steel', bevel=0.0002,
                    rot=(0, 0, math.radians(9) if old and k == 1 else 0))
        probe('old', my + 0.004, True)
        if tcs == 'bad':
            box('tc_ytag', (0.022, 0.014, 0.0012), (mx + 0.020, my + 0.040, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            probe('new', my - 0.060, False)
    eps = state.get('ep')   # 34편: None | 'bad' | 'new' — 세정 끝점 검출용 뷰포트에서 뺀 석영 창과 누름 고리, 오링을 검은 매트 위에 놓음
    if eps:
        MATS.setdefault('glass', mat_plain('glass', (0.95, 0.97, 0.98), rough=0.02, trans=1.0, ior=1.47))
        MATS.setdefault('ep_film', mat_plain('ep_film', (0.28, 0.17, 0.07), rough=0.55, trans=0.0, alpha=0.82))
        MATS.setdefault('ep_film2', mat_plain('ep_film2', (0.80, 0.78, 0.72), rough=0.8, alpha=0.70))
        MATS.setdefault('ep_oring_old', mat_plain('ep_oring_old', (0.030, 0.026, 0.024), rough=0.95))
        mx, my = EP_POS; base = 0.89 + 0.0012
        box('ep_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.032, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def window(tag, cx, cy, old):
            r = 0.026; t = 0.006; zc = base + 0.0010 + t / 2
            cyl(f'ep_{tag}_qz', r, t, (cx, cy, zc), mat='glass', verts=96, bevel=0.0010)
            if old:   # 챔버 쪽 면에 앉은 막: 가운데는 갈색, 가장자리는 오링이 가려 맑음
                cyl(f'ep_{tag}_film', r - 0.0035, 0.0004, (cx, cy, zc + t / 2 + 0.0002), mat='ep_film', verts=96, bevel=0)
                tube(f'ep_{tag}_film2', r - 0.0035, r - 0.0075, 0.0005, (cx, cy, zc + t / 2 + 0.0004), mat='ep_film2', verts=96, bevel=0)
                import random
                rnd = random.Random(34)
                for k in range(70):   # 군데군데 하얀 플루오린화물 얼룩
                    a = rnd.uniform(0, 2 * PI); d = rnd.uniform(0.0, r - 0.006)
                    cyl(f'ep_{tag}_sp{k}', rnd.uniform(0.0006, 0.0018), 0.0003, (cx + d * math.cos(a), cy + d * math.sin(a), zc + t / 2 + 0.0006), mat='ep_film2', verts=16, bevel=0)
        window('old', mx - 0.020, my + 0.004, True)
        # 누름 고리(창 플랜지)와 오링
        fx, fy = mx + 0.046, my + 0.010
        tube('ep_flange', 0.024, 0.016, 0.0045, (fx, fy, base + 0.0033), mat='steel', verts=96, bevel=0.0006)
        for k in range(6):
            a = k * PI / 3
            cyl(f'ep_fh{k}', 0.0018, 0.0050, (fx + 0.020 * math.cos(a), fy + 0.020 * math.sin(a), base + 0.0034), mat='vc_slot' if 'vc_slot' in MATS else 'black_rubber', verts=16, bevel=0)
        torus('ep_oring', 0.0200, 0.0016, (mx + 0.066, my - 0.040, base + 0.0016), mat='ep_oring_old' if eps == 'bad' else 'oring')
        if eps == 'bad':
            box('ep_ytag', (0.022, 0.014, 0.0012), (mx + 0.012, my + 0.042, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            window('new', mx - 0.010, my - 0.062, False)
            torus('ep_oring_new', 0.0200, 0.0016, (mx + 0.068, my - 0.086, base + 0.0016), mat='oring')
    gps = state.get('gp')   # 33편: None | 'bad' | 'new' — 퍼지 N2 줄에서 뺀 정제기 카트리지를 검은 매트 위에 놓음
    if gps:
        MATS.setdefault('gp_lbl', mat_plain('gp_lbl', (0.90, 0.90, 0.88), rough=0.7))
        MATS.setdefault('gp_ind_old', mat_plain('gp_ind_old', (0.16, 0.07, 0.02), rough=0.35, coat=0.6))
        MATS.setdefault('gp_ind_new', mat_plain('gp_ind_new', (0.85, 0.78, 0.30), rough=0.30, coat=0.6))
        MATS.setdefault('gp_lbl_old', mat_plain('gp_lbl_old', (0.62, 0.58, 0.48), rough=0.8))
        MATS.setdefault('gp_band', mat_plain('gp_band', (0.05, 0.20, 0.45), rough=0.6))
        mx, my = GP_POS; base = 0.89 + 0.0012; R = (0, PI / 2, 0)
        box('gp_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def cart(tag, cx, yy, old):
            r = 0.0140; L = 0.070; zc = base + 0.0010 + r
            cyl(f'gp_{tag}_body', r, L, (cx, yy, zc), R, mat='steel' if not old else 'steel_dull', verts=64, bevel=0.0012)
            tube(f'gp_{tag}_lbl', r + 0.0002, r - 0.0010, 0.034, (cx - 0.006, yy, zc), R, mat='gp_lbl_old' if old else 'gp_lbl', verts=64, bevel=0)
            tube(f'gp_{tag}_band', r + 0.0003, r - 0.0010, 0.004, (cx - 0.019, yy, zc), R, mat='gp_band', verts=64, bevel=0)
            # 수명 표시창: 라벨 가운데 앞쪽(카메라 쪽)
            ca, sa = math.cos(math.radians(49)), math.sin(math.radians(49))
            cyl(f'gp_{tag}_ind', 0.0060, 0.0016, (cx + 0.002, yy - (r + 0.0003) * sa, zc + (r + 0.0003) * ca), (math.radians(49), 0, 0), mat='gp_ind_old' if old else 'gp_ind_new', verts=48, bevel=0.0004)
            tube(f'gp_{tag}_indr', 0.0070, 0.0060, 0.0018, (cx + 0.002, yy - (r + 0.0002) * sa, zc + (r + 0.0002) * ca), (math.radians(49), 0, 0), mat='steel', verts=48, bevel=0.0002)
            for side in (-1, 1):   # 끝 원뿔, 관, VCR 너트
                x = cx + side * (L / 2)
                cyl(f'gp_{tag}_cone{side}', r * 0.85, 0.006, (x + side * 0.003, yy, zc), R, mat='steel', verts=48, bevel=0.0006, r2=0.0035) if side > 0 else cyl(f'gp_{tag}_cone{side}', 0.0035, 0.006, (x + side * 0.003, yy, zc), R, mat='steel', verts=48, bevel=0.0006, r2=r * 0.85)
                cyl(f'gp_{tag}_tub{side}', 0.0032, 0.010, (x + side * 0.011, yy, zc), R, mat='steel', verts=32, bevel=0.0002)
                cyl(f'gp_{tag}_nut{side}', 0.0068, 0.0080, (x + side * 0.019, yy, zc), R, mat='steel' if not old else 'steel_dull', verts=6, bevel=0.0006)
                cyl(f'gp_{tag}_cap{side}', 0.0052, 0.0020, (x + side * 0.024, yy, zc), R, mat='red_cap' if 'red_cap' in MATS else 'yellow', verts=32, bevel=0.0004) if not old else None
        if 'red_cap' not in MATS:
            MATS.setdefault('red_cap', mat_plain('red_cap', (0.55, 0.04, 0.03), rough=0.5))
        cart('old', mx - 0.010, my + 0.004, True)
        if gps == 'bad':
            box('gp_ytag', (0.022, 0.014, 0.0012), (mx + 0.020, my + 0.040, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            cart('new', mx - 0.010, my - 0.062, False)
            for k in range(2):   # 새 VCR 가스켓
                tube(f'gp_gk{k}', 0.0048, 0.0026, 0.0012, (mx + 0.066 + k * 0.012, my - 0.072, base + 0.0008), mat='steel', verts=48, bevel=0.0002)
    vcs = state.get('vc')   # 32편: None | 'bad' | 'new' — 정합기에서 뺀 진공 가변 커패시터와 모터 축 커플링을 검은 매트 위에 놓음
    if vcs:
        MATS.setdefault('vc_cu', mat_plain('vc_cu', (0.80, 0.45, 0.28), metal=1, rough=0.32))
        MATS.setdefault('vc_cer', mat_plain('vc_cer', (0.90, 0.88, 0.83), rough=0.55))
        MATS.setdefault('vc_al', mat_plain('vc_al', (0.78, 0.79, 0.81), metal=1, rough=0.28))
        MATS.setdefault('vc_al_old', mat_plain('vc_al_old', (0.10, 0.10, 0.105), metal=0.2, rough=0.7))
        MATS.setdefault('vc_slot', mat_plain('vc_slot', (0.012, 0.012, 0.013), rough=0.9))
        MATS.setdefault('vc_scuff', mat_plain('vc_scuff', (0.95, 0.95, 0.96), metal=1, rough=0.12))
        mx, my = VC_POS; base = 0.89 + 0.0012; R = (0, PI / 2, 0)
        box('vc_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        # 진공 가변 커패시터: 세라믹 몸통 양쪽에 구리 끝판, 오른쪽으로 조정 축
        cx, cy, cz = mx - 0.024, my + 0.004, base + 0.016
        cyl('vc_body', 0.0125, 0.034, (cx, cy, cz), R, mat='vc_cer', verts=64, bevel=0.0010)
        for k in range(5):   # 세라믹 몸통의 골
            torus(f'vc_rib{k}', 0.0127, 0.0006, (cx - 0.012 + k * 0.006, cy, cz), rot=R, mat='vc_cer')
        for side in (-1, 1):
            cyl(f'vc_fl{side}', 0.0160, 0.0030, (cx + side * 0.0185, cy, cz), R, mat='vc_cu', verts=64, bevel=0.0006)
            cyl(f'vc_hub{side}', 0.0080, 0.0040, (cx + side * 0.0215, cy, cz), R, mat='vc_cu', verts=48, bevel=0.0006)
        cyl('vc_shaft', 0.0030, 0.020, (cx + 0.033, cy, cz), R, mat='steel', verts=32, bevel=0.0003)
        if True:   # 커플링 고정 나사가 헛돌며 축을 긁은 밝은 띠
            tube('vc_scuff', 0.00305, 0.0028, 0.0045, (cx + 0.038, cy, cz), R, mat='vc_scuff' if vcs else 'steel', verts=32, bevel=0)
        def coupling(tag, x, yy, old):
            r = 0.0085; L = 0.026; zc = base + 0.0010 + r
            m = 'vc_al_old' if old else 'vc_al'
            if old:   # 가운데 홈을 따라 갈라져 두 토막이 살짝 벌어짐
                cyl(f'vc_{tag}_a', r, L / 2 - 0.0006, (x - L / 4 - 0.0022, yy, zc), R, mat=m, verts=64, bevel=0.0006)
                cyl(f'vc_{tag}_b', r, L / 2 - 0.0006, (x + L / 4 + 0.0024, yy + 0.0012, zc), (0, PI / 2, math.radians(9)), mat=m, verts=64, bevel=0.0006)
                pipe(f'vc_{tag}_crk', [(x - 0.0004, yy - r * 0.9, zc + 0.0030), (x + 0.0008, yy - r * 0.3, zc + r * 0.98), (x - 0.0006, yy + r * 0.4, zc + r * 0.95), (x + 0.0004, yy + r * 0.9, zc + 0.0030)], 0.00055, 'vc_slot', res=4)
            else:
                cyl(f'vc_{tag}_body', r, L, (x, yy, zc), R, mat=m, verts=64, bevel=0.0006)
            for k in range(5):   # 빔 커플링의 나선 홈
                if old and k == 2:
                    continue
                torus(f'vc_{tag}_slot{k}', r + 0.00005, 0.00045, (x - 0.006 + k * 0.003, yy, zc), rot=(math.radians(8), PI / 2, 0), mat='vc_slot')
            for side in (-1, 1):   # 양 끝 축 구멍과 고정 나사
                cyl(f'vc_{tag}_bore{side}', 0.0031, 0.0006, (x + side * (L / 2 + 0.0002), yy, zc), R, mat='vc_slot', verts=32, bevel=0)
                cyl(f'vc_{tag}_set{side}', 0.0018, 0.0016, (x + side * 0.009, yy, zc + r + 0.0001), mat='vc_slot', verts=6, bevel=0.0002)
            if old:
                import random
                rnd = random.Random(32)
                for k in range(170):   # 갈린 알루미늄 가루
                    a = rnd.uniform(0, 2 * PI); d = rnd.uniform(0.010, 0.020)
                    sphere(f'vc_{tag}_dust{k}', rnd.uniform(0.00025, 0.0005), (x + d * math.cos(a) * 0.6, yy + d * math.sin(a) * 0.5 - 0.004, base + 0.0012), 'vc_al_old' if k % 3 else 'steel_dull')
        coupling('old', mx + 0.052, my + 0.006, True)
        if vcs == 'bad':
            box('vc_ytag', (0.022, 0.014, 0.0012), (mx + 0.066, my + 0.034, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            coupling('new', mx + 0.016, my - 0.058, False)
            for k in range(2):   # 새 고정 나사
                cyl(f'vc_newscrew{k}', 0.0018, 0.0040, (mx + 0.042 + k * 0.008, my - 0.060, base + 0.0022), (PI / 2, 0, 0), mat='steel', verts=24, bevel=0.0002)
    dgs = state.get('dg')   # 31편: None | 'bad' | 'new' — 디개스 챔버에서 뺀 할로겐 램프를 검은 매트 위에 놓음
    if dgs:
        MATS.setdefault('glass', mat_plain('glass', (0.95, 0.97, 0.98), rough=0.02, trans=1.0, ior=1.47))
        MATS.setdefault('dg_qz_old', mat_plain('dg_qz_old', (0.42, 0.40, 0.38), rough=0.25, trans=0.55, ior=1.47))
        MATS.setdefault('dg_soot', mat_plain('dg_soot', (0.05, 0.045, 0.04), rough=0.8))
        MATS.setdefault('dg_w', mat_plain('dg_w', (0.55, 0.52, 0.48), metal=1, rough=0.35))
        MATS.setdefault('dg_cer', mat_plain('dg_cer', (0.92, 0.90, 0.85), rough=0.6))
        MATS.setdefault('dg_glove', mat_plain('dg_glove', (0.93, 0.94, 0.96), rough=0.85))
        mx, my = DG_POS; base = 0.89 + 0.0012
        box('dg_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def lamp(tag, yy, old, ox=0.0):
            r = 0.0055; L = 0.080; zc = base + 0.0010 + r; x0 = mx - 0.012 + ox
            R = (0, PI / 2, 0)
            tube(f'dg_{tag}_qz', r, r - 0.0008, L, (x0, yy, zc), R, mat='glass', verts=48, bevel=0.0006)
            for side in (-1, 1):   # 양 끝 눌러 막은 석영과 세라믹 캡, 리드선
                xe = x0 + side * (L / 2 + 0.004)
                box(f'dg_{tag}_pinch{side}', (0.008, 0.0090, 0.0030), (xe, yy, zc), 'glass', bevel=0.0008)
                cyl(f'dg_{tag}_cap{side}', 0.0045, 0.010, (xe + side * 0.008, yy, zc), R, mat='dg_cer', verts=32, bevel=0.0008)
                pipe(f'dg_{tag}_lead{side}', [(xe + side * 0.013, yy, zc), (xe + side * 0.020, yy, zc - 0.002), (xe + side * 0.026, yy + 0.002, base + 0.0012)], 0.0006, 'steel', res=4)
            # 텅스텐 필라멘트 코일 (낡은 것은 가운데가 끊김)
            n = 260; pts = []; segs = []
            for i in range(n + 1):
                t = i / n; x = x0 - L / 2 + 0.004 + t * (L - 0.008); a = t * 2 * PI * 70
                sag = 0.0
                if old and abs(x - (x0 + 0.008)) < 0.0035:
                    if pts:
                        segs.append(pts); pts = []
                    continue
                if old and x > x0 + 0.008:
                    sag = -0.0020 * math.sin(min(1.0, (x - x0 - 0.008) / 0.010) * PI / 2)
                pts.append((x, yy + 0.0011 * math.cos(a), zc + sag + 0.0011 * math.sin(a)))
            segs.append(pts)
            for k, sg in enumerate(segs):
                if len(sg) > 2:
                    pipe(f'dg_{tag}_fil{k}', sg, 0.00022, 'dg_w', res=3)
            if old:   # 안쪽 벽에 낀 검은 막
                MATS.setdefault('dg_haze', mat_plain('dg_haze', (0.06, 0.055, 0.05), rough=0.6, trans=0.0, alpha=0.55))
                tube(f'dg_{tag}_soot', r - 0.0009, r - 0.0012, 0.022, (x0 + 0.008, yy, zc), R, mat='dg_haze', verts=48, bevel=0)
        lamp('old', my + 0.004, True)
        if dgs == 'bad':
            box('dg_ytag', (0.022, 0.014, 0.0012), (mx + 0.026, my + 0.032, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            lamp('new', my - 0.058, False, ox=0.002)
            box('dg_glove', (0.050, 0.030, 0.0020), (mx + 0.050, my - 0.098, base + 0.0012), 'dg_glove', bevel=0.0008, rot=(0, 0, math.radians(-12)))
    ozs = state.get('oz')   # 30편: None | 'bad' | 'new' — 오존 발생기 냉각수 Y 스트레이너에서 뺀 망과 뚜껑을 검은 매트 위에 놓음
    if ozs:
        MATS.setdefault('oz_scale', mat_plain('oz_scale', (0.050, 0.022, 0.008), metal=0.0, rough=0.95))
        MATS.setdefault('oz_mesh_old', mat_plain('oz_mesh_old', (0.30, 0.22, 0.16), metal=0.5, rough=0.75))
        MATS.setdefault('oz_scale2', mat_plain('oz_scale2', (0.028, 0.018, 0.010), metal=0.0, rough=0.95))
        MATS.setdefault('oz_cu', mat_plain('oz_cu', (0.80, 0.45, 0.26), metal=1, rough=0.35))
        mx, my = OZ_POS; base = 0.89 + 0.0012
        box('oz_mat', (0.20, 0.16, 0.0010), (mx + 0.005, my - 0.032, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def oz_mesh(tag, yy, dirty):
            r = 0.0105; L = 0.070; zc = base + 0.0010 + r
            R = (0, PI / 2, 0)
            m = 'oz_mesh_old' if dirty else 'steel'
            nr = 44   # 가는 고리를 촘촘히 쌓아 철망처럼 보이게 함
            for i in range(nr):
                x = mx - 0.010 - L / 2 + 0.003 + i * (L - 0.006) / (nr - 1)
                torus(f'oz_{tag}_r{i}', r, 0.00034, (x, yy, zc), rot=R, mat=m)
            for k in range(12):   # 세로 살
                a = k * 2 * PI / 12
                pipe(f'oz_{tag}_s{k}', [(mx - 0.010 - L / 2, yy + r * math.cos(a), zc + r * math.sin(a)), (mx - 0.010 + L / 2, yy + r * math.cos(a), zc + r * math.sin(a))], 0.00040, m, res=2)
            tube(f'oz_{tag}_end1', r + 0.0012, r - 0.0012, 0.004, (mx - 0.010 - L / 2, yy, zc), R, mat='steel', verts=48, bevel=0.0004)
            tube(f'oz_{tag}_end2', r + 0.0012, r - 0.0012, 0.004, (mx - 0.010 + L / 2, yy, zc), R, mat='steel', verts=48, bevel=0.0004)
            if dirty:
                import random
                rnd = random.Random(30)
                cyl(f'oz_{tag}_core', r - 0.0006, L - 0.010, (mx - 0.010, yy, zc), R, mat='oz_scale2', verts=48, bevel=0.0005)   # 안쪽까지 앙금으로 막힘
                for k in range(420):   # 망 겉면을 덮은 녹 앙금 조각
                    a = rnd.uniform(-0.4, PI + 0.4); x = mx - 0.010 + rnd.uniform(-L / 2 + 0.005, L / 2 - 0.005)
                    if x > mx + 0.012 and rnd.random() < 0.55:
                        continue
                    rr = r + rnd.uniform(-0.0002, 0.0004)
                    sphere(f'oz_{tag}_sc{k}', rnd.uniform(0.0005, 0.0011), (x, yy + rr * math.cos(a), zc + rr * math.sin(a)), 'oz_scale' if k % 3 else 'oz_scale2')
        oz_mesh('old', my + 0.004, True)
        # 스트레이너 뚜껑(육각 머리와 나사)
        cx, cy = mx + 0.060, my + 0.010
        cyl('oz_cap_hex', 0.012, 0.010, (cx, cy, base + 0.006), mat='steel', verts=6, bevel=0.0006)
        cyl('oz_cap_thr', 0.0085, 0.012, (cx, cy, base + 0.017), mat='steel_dull', verts=48, bevel=0.0004)
        for k in range(6):
            torus(f'oz_cap_th{k}', 0.0085, 0.00045, (cx, cy, base + 0.0125 + k * 0.0017), mat='steel_dull')
        if ozs == 'bad':
            box('oz_ytag', (0.022, 0.014, 0.0012), (mx + 0.030, my + 0.042, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            oz_mesh('new', my - 0.066, False)
            torus('oz_gasket', 0.0095, 0.0014, (mx + 0.062, my - 0.050, base + 0.0015), mat='oz_cu')
    gss = state.get('gs')   # 29편: None | 'bad' | 'new' — 히터 아래에서 떼어 낸 구리 편조 접지 스트랩을 검은 매트 위에 놓음
    if gss:
        MATS.setdefault('gs_cu', mat_plain('gs_cu', (0.80, 0.42, 0.24), metal=1, rough=0.38))
        MATS.setdefault('gs_cu_old', mat_plain('gs_cu_old', (0.030, 0.022, 0.018), metal=0.0, rough=0.9))
        MATS.setdefault('gs_burn', mat_plain('gs_burn', (0.035, 0.028, 0.024), metal=0.1, rough=0.9))
        mx, my = GS_POS; base = 0.89 + 0.0012
        box('gs_wipe', (0.30, 0.22, 0.0012), (mx + 0.0, my - 0.03, 0.89 + 0.0006), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(-4))) if 'wipe' in MATS else None
        box('gs_mat', (0.20, 0.15, 0.0010), (mx + 0.005, my - 0.030, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        def strap(tag, yy, old):
            m = 'gs_cu_old' if old else 'gs_cu'
            L = 0.12; W = 0.016; T = 0.0022
            nx = 46   # 편조 무늬: 비스듬한 가는 가닥 묶음을 위아래로 엇갈려 깖
            for i in range(nx):
                for j in range(2):
                    ang = math.radians(32 if j == 0 else -32)
                    x0 = mx - L / 2 + 0.013 + i * (L - 0.026) / (nx - 1)
                    if old and mx - 0.056 < x0 < mx - 0.036 and (i * 2 + j) % 3 != 1:   # 왼쪽 끝 가닥이 끊겨 빠짐
                        continue
                    up = ((i + j) % 2) * 0.0007
                    box(f'gs_{tag}_b{i}_{j}', (0.0024, W / math.cos(math.radians(32)) * 0.98, 0.0009), (x0, yy, base + 0.0012 + up), m, bevel=0.00035, rot=(0, 0, ang))
            for e in (-1, 1):   # 가장자리 접힌 가닥
                pipe(f'gs_{tag}_edge{e}', [(mx - L / 2 + 0.011, yy + e * W * 0.5, base + 0.0016), (mx, yy + e * W * 0.5, base + 0.0017), (mx + L / 2 - 0.011, yy + e * W * 0.5, base + 0.0016)], 0.0011, m, res=3)
            for side, sx in (('l', -1), ('r', 1)):   # 양 끝 압착 단자와 볼트 구멍
                cx_ = mx + sx * (L / 2 - 0.002)
                box(f'gs_{tag}_lug{side}', (0.022, W * 1.12, 0.0030), (cx_, yy, base + 0.0016), 'steel' if not old else 'steel_dull', bevel=0.0008)
                cyl(f'gs_{tag}_hole{side}', 0.0034, 0.0034, (cx_ + sx * 0.004, yy, base + 0.0017), mat='black_rubber', verts=24, bevel=0)
            if old:
                import random
                rnd = random.Random(29)
                for k in range(20):   # 끊어져 삐져나온 가닥
                    a = rnd.uniform(-1.2, 1.2) + (PI if k % 2 else 0)
                    ln = rnd.uniform(0.005, 0.012)
                    x0 = mx - 0.044 + rnd.uniform(-0.008, 0.008); y0 = yy + rnd.uniform(-0.006, 0.006)
                    pipe(f'gs_{tag}_w{k}', [(x0, y0, base + 0.0022), (x0 + ln * math.cos(a) * 0.5, y0 + ln * math.sin(a) * 0.5, base + 0.0030), (x0 + ln * math.cos(a), y0 + ln * math.sin(a), base + 0.0020)], 0.00028, m, res=2)
        strap('old', my + 0.002, True)
        if gss == 'bad':
            box('gs_ytag', (0.022, 0.014, 0.0012), (mx + 0.030, my + 0.030, base + 0.0012), 'yellow', bevel=0.0003, rot=(0, 0, math.radians(8)))
        else:
            strap('new', my - 0.060, False)
    vds = state.get('vd')   # 28편: None | 'bad' | 'new' — 챔버 벤트 라인에서 뺀 소결 금속 디퓨저를 캐비닛 위 와이퍼에 눕힘
    if vds:
        MATS.setdefault('wipe', mat_plain('wipe', (0.97, 0.97, 0.96), rough=0.95))
        MATS.setdefault('vd_sinter', mat_plain('vd_sinter', (0.40, 0.39, 0.37), metal=1, rough=0.72))
        MATS.setdefault('vd_dirty', mat_plain('vd_dirty', (0.035, 0.032, 0.030), metal=0.2, rough=0.9))
        mx, my = VD_POS; base = 0.89 + 0.0012; TH = math.radians(30)
        box('vd_wipe', (0.30, 0.22, 0.0012), (mx + 0.0, my - 0.03, 0.89 + 0.0006), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(-4)))
        def diffuser(tag, yy, dirty, ox=0.0):
            zc = base + 0.0165
            def P(dx, dy=0.0, z=zc):
                return (mx + ox + dx * math.cos(TH) - dy * math.sin(TH), yy + dx * math.sin(TH) + dy * math.cos(TH), z)
            R = (0, PI / 2, TH)
            # KF 플랜지와 짧은 관, 그 끝에 소결 금속 통 (끝은 둥글게 막힘)
            tube(f'vd_{tag}_kf', 0.0155, 0.0085, 0.006, P(0.030), R, mat='steel', verts=64, bevel=0.0006)
            tube(f'vd_{tag}_pipe', 0.0095, 0.0080, 0.026, P(0.014), R, mat='steel', verts=48, bevel=0.0004)
            tube(f'vd_{tag}_ring', 0.0112, 0.0080, 0.004, P(0.0005), R, mat='steel_dull', verts=48, bevel=0.0004)
            cyl(f'vd_{tag}_body', 0.0105, 0.040, P(-0.0215), R, mat='vd_dirty' if dirty else 'vd_sinter', verts=64, bevel=0.0035)
            if dirty:
                import random
                rnd = random.Random(28)
                for k in range(36):   # 표면 구멍을 막은 검은 가루와 막 조각
                    a_ = rnd.uniform(0, 2 * PI); dx = rnd.uniform(-0.040, -0.004)
                    sphere(f'vd_{tag}_pw{k}', rnd.uniform(0.0005, 0.0012), P(dx, 0.0106 * math.cos(a_), zc + 0.0106 * math.sin(a_)), 'vd_dirty')
            return P
        box('vd_mat', (0.19, 0.15, 0.0010), (mx + 0.005, my - 0.035, base + 0.0005), 'black_rubber', bevel=0.0003, rot=(0, 0, math.radians(-4)))
        Pold = diffuser('old', my, True)
        if vds == 'bad':
            box('vd_ytag', (0.014, 0.020, 0.0012), Pold(0.014, 0.0, base + 0.016 + 0.0098), 'yellow', bevel=0.0003, rot=(0, 0, TH))
        else:
            diffuser('new', my - 0.075, False, ox=0.03)
            torus('vd_oring', 0.0110, 0.0022, (mx - 0.065, my - 0.030, base + 0.0032), mat='oring')
    zms = state.get('zm')   # 27편: None | 'bad' | 'new' — 떼어 낸 압력계와 새 압력계를 캐비닛 위 와이퍼에 눕힘
    if zms:
        MATS.setdefault('wipe', mat_plain('wipe', (0.97, 0.97, 0.96), rough=0.95))
        MATS.setdefault('zm_film', mat_plain('zm_film', (0.30, 0.19, 0.08), metal=0.2, rough=0.6, coat=0.3))
        MATS.setdefault('zm_diaph', mat_plain('zm_diaph', (0.80, 0.80, 0.82), metal=1, rough=0.18))
        MATS.setdefault('zm_cap', mat_plain('zm_cap', (0.75, 0.06, 0.05), rough=0.45))
        mx, my = ZM_POS; base = 0.89 + 0.0012
        box('zm_wipe', (0.30, 0.22, 0.0012), (mx + 0.0, my - 0.03, 0.89 + 0.0006), 'wipe', bevel=0.0005, rot=(0, 0, math.radians(-4)))
        TH = math.radians(30)
        def gauge(tag, yy, dirty, ox=0.0):
            zc = base + 0.032
            def P(dx, dy=0.0, z=zc):   # 압력계 축(로컬 X)을 Z축으로 TH만큼 돌린 자리
                return (mx + ox + dx * math.cos(TH) - dy * math.sin(TH), yy + dx * math.sin(TH) + dy * math.cos(TH), z)
            R = (0, PI / 2, TH)
            cyl(f'zm_{tag}_body', 0.030, 0.10, P(0.02), R, mat='alu', verts=64, bevel=0.003)
            cyl(f'zm_{tag}_band', 0.0303, 0.016, P(-0.012), R, mat='valve_blue', verts=64, bevel=0.0008)
            cyl(f'zm_{tag}_conn', 0.012, 0.018, P(0.079), R, mat='black_rubber', verts=32, bevel=0.001)
            cyl(f'zm_{tag}_neck', 0.0075, 0.022, P(-0.041), R, mat='steel', verts=32, bevel=0.0005)
            cyl(f'zm_{tag}_nut', 0.0115, 0.010, P(-0.055), R, mat='steel_dull', verts=6, bevel=0.0008)
            tube(f'zm_{tag}_face', 0.0085, 0.0050, 0.008, P(-0.0655), R, mat='steel', bevel=0.0004)
            cyl(f'zm_{tag}_dia', 0.0050, 0.0008, P(-0.0640), R, mat='zm_film' if dirty else 'zm_diaph', verts=32, bevel=0)
            for k in range(2):
                box(f'zm_{tag}_lbl{k}', (0.040, 0.010, 0.0006), P(0.030, -0.006 + k * 0.013, zc + 0.0300 - abs(-0.006 + k * 0.013) * 0.12), 'label', bevel=0.0002, rot=(0, 0, TH))
            if dirty:
                import random
                rnd = random.Random(27)
                tube(f'zm_{tag}_ring', 0.0085, 0.0050, 0.0006, P(-0.0698), R, mat='zm_film')
                for k in range(30):   # 포트 안쪽과 면에 붙은 갈색 부산물
                    a_ = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.0, 0.0078)
                    sphere(f'zm_{tag}_pw{k}', rnd.uniform(0.0004, 0.0010), P(-0.0700, rr * math.cos(a_), zc + rr * math.sin(a_)), 'zm_film')
            return P
        Pold = gauge('old', my, True)
        if zms == 'bad':
            box('zm_ytag', (0.014, 0.022, 0.0012), Pold(-0.004, -0.002, base + 0.032 + 0.0306), 'yellow', bevel=0.0003, rot=(0, 0, TH))
        else:
            gauge('new', my - 0.080, False, ox=0.03)
            # 새 압력계에서 뺀 빨간 보호 캡
            cyl('zm_cap', 0.0095, 0.012, (mx - 0.10, my - 0.035, base + 0.006), mat='zm_cap', verts=32, bevel=0.0015)
    if pe:
        # PECVD: 크라이오 대신 스로틀 밸브 + 배기관(포어라인) → 바닥 아래 건식 펌프
        cx0 = R_CH + 0.195
        cyl('tv_fl', 0.12, 0.025, (cx0 + 0.0125, 0, gz), axis_rot('X'), mat='steel', bevel=0.003)
        tv = state.get('tv')   # 15편: None | 'open_dirty' | 'open_clean' (배기관을 떼고 스로틀 출구를 들여다봄)
        box('tv_motor', (0.09, 0.10, 0.10), (cx0 + 0.085, -0.14, gz + 0.02), 'panel_grey', bevel=0.008)
        box('tv_lbl', (0.05, 0.002, 0.03), (cx0 + 0.085, -0.191, gz + 0.04), 'label', bevel=0.0005)
        trap = state.get('trap')   # 22편: None | 'closed' | 'open_dirty' | 'open_clean' — 배기관 중간 트랩
        if not tv and trap:
            cyl('tv_body', 0.10, 0.12, (cx0 + 0.085, 0, gz), axis_rot('X'), mat='steel', bevel=0.004)
            tx = cx0 + 0.30
            if 'powder' not in MATS:
                mat_plain('powder', (0.86, 0.84, 0.78), rough=0.95)
            MATS.setdefault('trap_lbl', mat_plain('trap_lbl', (0.85, 0.62, 0.05), rough=0.5))
            MATS.setdefault('tp_cake', mat_plain('tp_cake', (0.80, 0.77, 0.68), rough=0.97))
            opened = trap != 'closed'
            if not opened:
                poly_pipe('foreline', [(cx0 + 0.145, 0, gz), (tx, 0, gz), (tx, 0, 0.70)], 0.05, 'steel', bend=0.07)
                cyl('tp_lid', 0.105, 0.020, (tx, 0, 0.650), mat='steel_dull', verts=96, bevel=0.003)
                cyl('tp_inlet', 0.05, 0.05, (tx, 0, 0.684), mat='steel', verts=64)
                torus('tp_inclamp', 0.056, 0.008, (tx, 0, 0.700), mat='steel_dull')
                cyl('tp_body', 0.088, 0.24, (tx, 0, 0.52), mat='steel', verts=96, bevel=0.004)
            else:
                # 배기관을 떼어 옆으로 비켜 세우고 끝을 막음
                poly_pipe('foreline', [(cx0 + 0.145, 0, gz), (tx, 0, gz), (tx, 0.24, gz - 0.06), (tx, 0.24, 0.78)], 0.05, 'steel', bend=0.07)
                cyl('fl_cap', 0.06, 0.01, (tx, 0.24, 0.775), mat='valve_blue', verts=48)
                tube('tp_body', 0.088, 0.080, 0.24, (tx, 0, 0.52), mat='steel', verts=96, bevel=0.002)
                cyl('tp_floor', 0.081, 0.004, (tx, 0, 0.405), mat='steel_dull', verts=64, bevel=0)
                tube('tp_rim', 0.105, 0.080, 0.012, (tx, 0, 0.646), mat='steel_dull', verts=96, bevel=0.002)
                torus('tp_oring', 0.090, 0.0035, (tx, 0, 0.653), mat='oring')
                # 뚜껑은 바닥에 뒤집어 둠
                cyl('tp_lid', 0.105, 0.020, (tx - 0.02, -0.30, 0.012), mat='steel_dull', verts=96, bevel=0.003)
                cyl('tp_lid_neck', 0.05, 0.05, (tx - 0.02, -0.30, 0.045), mat='steel', verts=64)
                # 배플 묶음: 반쯤 들어 올림
                z0, z1 = 0.47, 0.88
                cyl('tp_rod', 0.008, z1 - z0 + 0.04, (tx, 0, (z0 + z1) / 2 + 0.02), mat='steel_dull', verts=24)
                torus('tp_handle', 0.025, 0.004, (tx, 0, z1 + 0.06), axis_rot('X'), mat='steel_dull')
                discs = [z0 + (z1 - z0) * k / 7 for k in range(8)]
                import random
                rnd = random.Random(22)
                for k, zz in enumerate(discs):
                    if k % 2 == 0:
                        cyl(f'tp_disc_{k}', 0.074, 0.004, (tx, 0, zz), mat='steel', verts=96, bevel=0.0008)
                    else:
                        tube(f'tp_disc_{k}', 0.074, 0.035, 0.004, (tx, 0, zz), mat='steel', verts=96, bevel=0.0008)
                    if trap == 'open_dirty':
                        rin = 0.0 if k % 2 == 0 else 0.037
                        for i in range(150):
                            rr = 0.072 - abs(rnd.gauss(0, 0.016)) if rnd.random() < 0.75 else math.sqrt(rnd.uniform((rin / 0.072) ** 2, 1)) * 0.072
                            if rr < 0.010: continue
                            a = rnd.uniform(0, 2 * PI)
                            d = sphere(f'tp_pw_{k}_{i}', rnd.uniform(0.0022, 0.0055), (tx + rr * math.cos(a), rr * math.sin(a), zz + 0.003), 'powder')
                            d.scale = (1, 1, 0.55)
                        tube(f'tp_cake_{k}', 0.073, 0.050, 0.0025, (tx, 0, zz + 0.003), mat='tp_cake', verts=96, bevel=0.0008)
                if trap == 'open_dirty':
                    for i in range(140):
                        a = rnd.uniform(0, 2 * PI); zz = rnd.uniform(0.42, 0.63)
                        sphere(f'tp_wall_{i}', rnd.uniform(0.002, 0.005), (tx + 0.078 * math.cos(a), 0.078 * math.sin(a), zz), 'powder')
                    cyl('tp_floor_pw', 0.079, 0.018, (tx, 0, 0.415), mat='powder', verts=64, bevel=0.003)
                    torus('tp_rim_pw', 0.082, 0.004, (tx, 0, 0.648), mat='powder')
                else:
                    box('tp_btag', (0.040, 0.0015, 0.024), (tx, -0.0895, 0.56), 'valve_blue', bevel=0.0004)
            # 바깥: 노란 표, 출구 배관은 옆으로 나가 바닥으로
            box('tp_lbl', (0.05, 0.0015, 0.024), (tx, -0.0893, 0.50), 'trap_lbl', bevel=0.0004)
            cyl('tp_outnip', 0.04, 0.06, (tx + 0.10, 0, 0.44), axis_rot('X'), mat='steel', verts=48)
            torus('tp_outclamp', 0.046, 0.007, (tx + 0.13, 0, 0.44), (0, math.radians(90), 0), mat='steel_dull')
            poly_pipe('tp_out', [(tx + 0.13, 0, 0.44), (tx + 0.20, 0, 0.44), (tx + 0.20, 0, 0.02)], 0.04, 'steel', bend=0.05)
            for k in range(3):
                box(f'tp_leg_{k}', (0.012, 0.012, 0.40), (tx + 0.07 * math.cos(2 * PI * k / 3 + 0.5), 0.07 * math.sin(2 * PI * k / 3 + 0.5), 0.20), 'dark_struct', bevel=0.002)
        elif not tv:
            cyl('tv_body', 0.10, 0.12, (cx0 + 0.085, 0, gz), axis_rot('X'), mat='steel', bevel=0.004)
            poly_pipe('foreline', [(cx0 + 0.145, 0, gz), (cx0 + 0.30, 0, gz), (cx0 + 0.30, 0, 0.02)], 0.05, 'steel', bend=0.07)
        else:
            if 'powder' not in MATS:
                mat_plain('powder', (0.86, 0.84, 0.78), rough=0.95)
            tube('tv_body', 0.10, 0.062, 0.12, (cx0 + 0.085, 0, gz), axis_rot('X'), mat='steel', bevel=0.003)
            cyl('tv_back', 0.063, 0.004, (cx0 + 0.03, 0, gz), axis_rot('X'), mat='black_rubber', verts=64)
            # 출구 플랜지 면과 오링 홈
            tube('tv_outfl', 0.11, 0.062, 0.012, (cx0 + 0.151, 0, gz), axis_rot('X'), mat='steel_dull', bevel=0.002)
            torus('tv_oring', 0.075, 0.003, (cx0 + 0.158, 0, gz), (0, math.radians(90), 0), mat='oring')
            # 버터플라이 판: 축은 Y 방향, 조금 열린 각도
            fl = cyl('tv_flap', 0.060, 0.005, (cx0 + 0.085, 0, gz), (0, math.radians(90 - 28), 0), mat='steel', verts=64, bevel=0.001)
            cyl('tv_shaft', 0.006, 0.13, (cx0 + 0.085, 0, gz), axis_rot('Y'), mat='steel_dull', verts=24)
            if tv == 'open_dirty':
                import random
                rnd = random.Random(15)
                # 판 앞면과 안쪽 벽에 흰 가루(SiO2 계열 부산물)
                fa = math.radians(90 - 28)
                for i in range(140):
                    rr = math.sqrt(rnd.uniform(0, 1)) * 0.055; a = rnd.uniform(0, 6.283)
                    u, v = rr * math.cos(a), rr * math.sin(a)
                    # 판 평면 위 점: 판 법선은 X축을 Y축 둘레로 -(90-28)도 돌린 방향
                    px = cx0 + 0.085 + u * math.cos(fa) + 0.004 * math.sin(fa)
                    pz = gz - u * math.sin(fa) + 0.004 * math.cos(fa)
                    d = sphere(f'tv_pw_{i}', rnd.uniform(0.0015, 0.0035), (px + 0.002, v, pz), 'powder')
                    d.scale = (0.45, 1, 1)
                for i in range(160):
                    a = rnd.uniform(0, 6.283); xx = rnd.uniform(cx0 + 0.10, cx0 + 0.145)
                    sphere(f'tv_pwb_{i}', rnd.uniform(0.0015, 0.0032), (xx, 0.060 * math.cos(a), gz + 0.060 * math.sin(a)), 'powder')
                rg = torus('tv_pw_ring', 0.058, 0.006, (cx0 + 0.13, 0, gz), (0, math.radians(90), 0), mat='powder')
            # 떼어 낸 배기관: 옆으로 비켜 세움 + 끝 마개
            poly_pipe('foreline', [(cx0 + 0.30, 0.22, gz - 0.02), (cx0 + 0.30, 0.22, 0.02)], 0.05, 'steel', bend=0.07)
            cyl('fl_cap', 0.06, 0.01, (cx0 + 0.30, 0.22, gz - 0.015), mat='valve_blue', verts=48)
        fy_ = 0.22 if tv else (0.24 if trap and trap != 'closed' else 0.0)
        jz = 0.55 if not trap else (0.72 if trap == 'closed' else 0.80)
        for zz in ((gz - 0.18, 0.45) if not trap else (gz - 0.18,)):
            torus(f'kf_clamp_{zz:.2f}', 0.056, 0.008, (cx0 + 0.30, fy_, zz), mat='steel_dull')
        if not (trap and trap != 'closed'):
            pipe('heat_jacket', [(cx0 + 0.30, fy_, gz - 0.25), (cx0 + 0.30, fy_, jz)], 0.058, 'panel')
        else:
            pipe('heat_jacket', [(cx0 + 0.30, fy_, gz - 0.30), (cx0 + 0.30, fy_, jz)], 0.058, 'panel')
    else:
        # cryo pump
        cx0 = R_CH + 0.195
        cyl('cp_fl', 0.155, 0.025, (cx0 + 0.0125, 0, gz), axis_rot('X'), mat='steel', bevel=0.003)
        bolt_ring('b_gv2', (cx0 + 0.025, 0, gz), 'X', 0.135, 12, out=1)
        cyl('cp_body', 0.135, 0.36, (cx0 + 0.205, 0, gz), axis_rot('X'), mat='steel', bevel=0.004)
        cyl('cp_ring', 0.138, 0.03, (cx0 + 0.11, 0, gz), axis_rot('X'), mat='steel_dull', bevel=0.003)
        # cold head
        cyl('ch_head', 0.075, 0.16, (cx0 + 0.465, 0, gz), axis_rot('X'), mat='steel_dull', bevel=0.005)
        box('ch_motor', (0.14, 0.15, 0.17), (cx0 + 0.60, 0, gz), 'panel_grey', bevel=0.012)
        box('ch_motor_lbl', (0.002, 0.09, 0.05), (cx0 + 0.671, 0, gz + 0.03), 'label', bevel=0.0005)
        # temp readout module on motor (display)
        box('ch_disp_frame', (0.002, 0.104, 0.05), (cx0 + 0.672, 0.0, gz - 0.045), 'black_rubber', bevel=0.0005)
        screen('ch_disp', 0.094, 0.038, (cx0 + 0.6746, 0.0, gz - 0.045), (math.radians(90), 0, math.radians(90)), 'screen_cryo')
        # he flex lines (braided) down to compressor out of frame
        for i, yy in enumerate((-0.04, 0.04)):
            cyl(f'he_fit_{i}', 0.016, 0.04, (cx0 + 0.60, yy, gz - 0.105), mat='brass', verts=6)
            pipe(f'he_line_{i}', [(cx0 + 0.60, yy, gz - 0.12), (cx0 + 0.62, yy, gz - 0.35), (cx0 + 0.55, yy + 0.25, 0.25), (cx0 + 0.30, yy + 0.7, 0.03)], 0.016, 'braid')
        # regen purge / relief valve on body
        # 13편: relief = None | 'open_dirty' | 'open_clean' (릴리프 밸브를 떼어 낸 상태)
        relief = state.get('relief')
        if not relief:
            cyl('cp_relief', 0.018, 0.05, (cx0 + 0.24, 0, gz + 0.155), mat='steel', verts=24)
            cyl('cp_relief_cap', 0.022, 0.02, (cx0 + 0.24, 0, gz + 0.19), mat='orange_ring' if regen else 'panel_grey', verts=24)
        else:
            if 'debris' not in MATS:
                mat_plain('debris', (0.62, 0.60, 0.55), rough=0.6)
            rx_ = cx0 + 0.24
            # 남은 밸브 자리(시트): 짧은 관 + 안쪽 구멍
            cyl('cp_relief_seat', 0.018, 0.022, (rx_, 0, gz + 0.141), mat='steel', verts=32, bevel=0.0015)
            cyl('cp_relief_hole', 0.0105, 0.002, (rx_, 0, gz + 0.1515), mat='black_rubber', verts=32)
            # 떼어 낸 부품: 몸통 위 무진 와이퍼에 놓음
            wx_ = cx0 + 0.165
            box('cp_wipe', (0.075, 0.06, 0.0015), (wx_, 0, gz + 0.1358), 'label', bevel=0.0004)
            cyl('cp_rel_cap_off', 0.022, 0.02, (wx_ - 0.02, -0.012, gz + 0.147), mat='orange_ring', verts=24)
            cyl('cp_rel_body_off', 0.018, 0.03, (wx_ + 0.022, 0.012, gz + 0.152), mat='steel', verts=24)
            torus('cp_rel_oring', 0.012, 0.0018, (wx_ + 0.012, -0.018, gz + 0.1385), mat='oring')
            if relief == 'open_dirty':
                import random
                rnd = random.Random(13)
                for i in range(9):
                    a = rnd.uniform(0, 6.283); rr = rnd.uniform(0.0115, 0.016)
                    sphere(f'cp_deb_{i}', rnd.uniform(0.0008, 0.0016), (rx_ + rr * math.cos(a), rr * math.sin(a), gz + 0.152), 'debris')
                for i in range(4):
                    a = rnd.uniform(0, 6.283)
                    sphere(f'cp_deb_o{i}', rnd.uniform(0.0007, 0.0012), (wx_ + 0.012 + 0.012 * math.cos(a), -0.018 + 0.012 * math.sin(a), gz + 0.1405), 'debris')
        # support bracket
        box('cp_bracket', (0.30, 0.20, 0.03), (cx0 + 0.25, 0, gz - 0.21), 'alu', bevel=0.004)
        box('cp_leg', (0.04, 0.04, gz - 0.21 - 0.875), (cx0 + 0.25, 0, (gz - 0.21 + 0.89) / 2), 'alu', bevel=0.003)

    # ---- gas line from back-left, over to a gas inlet on the chamber wall
    gang = math.radians(150)
    gix, giy = math.cos(gang) * (R_CH + 0.02), math.sin(gang) * (R_CH + 0.02)
    gz2 = H0 + 0.28
    pts = [(gix, giy, gz2), (gix * 1.35, giy * 1.35, gz2), (gix * 1.35, giy * 1.35 + 0.02, gz2 + 0.35), (gix * 1.35, 0.75, gz2 + 0.35), (gix * 1.35, 0.75, 2.2)]
    poly_pipe('gas_tube', pts, 0.0064, 'steel', bend=0.04)
    # pneumatic valves + VCR nuts along the vertical run
    vx_ = gix * 1.35
    for i, zz in enumerate((gz2 + 0.55, gz2 + 0.75)):
        box(f'gas_vbody_{i}', (0.04, 0.04, 0.04), (vx_, 0.75, zz), 'steel', bevel=0.004)
        cyl(f'gas_vact_{i}', 0.022, 0.05, (vx_ + 0.045, 0.75, zz), axis_rot('X'), mat='valve_blue', verts=48)
        for d in (-0.035, 0.035):
            cyl(f'gas_vcr_{i}_{d}', 0.013, 0.02, (vx_, 0.75, zz + d), mat='steel', verts=6, bevel=0.0008)
    for d in (0.06, 0.15):
        cyl(f'gas_vcr_h_{d}', 0.013, 0.02, (gix * (1.0 + d * 2.2), giy * (1.0 + d * 2.2), gz2), (0, PI / 2, gang), mat='steel', verts=6, bevel=0.0008)

    # ---- facility: exhaust duct + utility stand behind
    cyl('exh_duct', 0.075, 1.8, (0.55, 0.70, 2.0), mat='steel_dull', verts=64)
    box('util_panel', (1.6, 0.08, 1.9), (0.0, 0.92, 0.95), 'panel_grey', bevel=0.006)
    for i in range(4):
        box(f'util_breaker_{i}', (0.18, 0.02, 0.24), (-0.55 + i * 0.24, 0.875, 1.55), 'panel_grey', bevel=0.004)

# ------------------------------------------------------------------ room
def build_room(leak_detector=False, spray=False, plasma=False, psu=False, can=None, lh=None):
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); fl = bpy.context.object; fl.name = 'floor'
    fl.data.materials.append(MATS['floor'])
    # back wall with panel seams
    box('wall_back', (14, 0.05, 3.2), (0, 2.4, 1.6), 'wall', bevel=0)
    for i in range(-6, 7):
        box(f'wall_seam_{i}', (0.006, 0.01, 3.2), (i * 1.2, 2.37, 1.6), 'panel_grey', bevel=0)
    box('wall_side', (0.05, 14, 3.2), (-4.5, 0, 1.6), 'wall', bevel=0)
    # ceiling with FFUs
    box('ceiling', (16, 16, 0.05), (0, 0, 3.2), 'ceil', bevel=0)
    for ix in range(-3, 4):
        for iy in range(-3, 3):
            box(f'ffu_{ix}_{iy}', (1.0, 0.5, 0.01), (ix * 1.2, iy * 1.2 + 0.3, 3.17), 'ffu', bevel=0)
    # dark structure for reflections: cable trays and columns
    for x in (-3.0, -1.6, 1.6, 4.2):
        box(f'col_{x}', (0.25, 0.25, 3.2), (x, 2.2, 1.6), 'dark_struct', bevel=0.01)
    box('tray', (12, 0.35, 0.08), (0, 1.9, 2.75), 'dark_struct', bevel=0.01)
    # neighbour tools (soft background)
    box('nb_tool1', (1.6, 1.2, 1.9), (3.3, 1.0, 0.95), 'panel', bevel=0.02)
    box('nb_tool1_win', (0.6, 0.01, 0.4), (3.3, 0.395, 1.3), 'screen_off', bevel=0.004)
    box('nb_tool2', (1.4, 1.2, 1.7), (-2.6, 1.4, 0.85), 'panel', bevel=0.02)
    # light tower on cabinet (status lamp)
    for i, m in enumerate(('led_red' if plasma is None else 'led_off', 'led_amber' if False else 'led_off', 'led_green')):
        cyl(f'tower_{i}', 0.03, 0.05, (-0.55, 0.45, 2.25 + i * 0.052), mat=m, verts=32, bevel=0.002)
    cyl('tower_pole', 0.012, 1.0, (-0.55, 0.45, 1.75), mat='alu', verts=24)

    if psu == 'ald':
        # 6편: 장비 왼쪽 뒤 ALD 제어·전구체 캐비닛 — 위 제어 화면, 아래 유리문 너머 가열 용기
        rx, ry = -1.55, 0.35
        MATS.setdefault('jacket', mat_plain('jacket', (0.83, 0.80, 0.72), rough=0.85))
        MATS.setdefault('glass', mat_plain('glass', (0.9, 0.95, 0.95), rough=0.03, trans=1.0, ior=1.45))
        box('rack', (0.60, 0.70, 0.90), (rx, ry, 1.35), 'panel_grey', bevel=0.01)
        for sx in (-1, 1):
            box(f'rack_side_{sx}', (0.03, 0.70, 0.92), (rx + sx * 0.285, ry, 0.46), 'panel_grey', bevel=0.004)
        box('rack_back', (0.60, 0.03, 0.92), (rx, ry + 0.335, 0.46), 'panel_grey', bevel=0.004)
        box('rack_face', (0.56, 0.01, 0.80), (rx, ry - 0.351, 1.40), 'panel', bevel=0.004)
        box('psu_body', (0.52, 0.012, 0.30), (rx, ry - 0.360, 1.10), 'dark_struct', bevel=0.004)
        screen('psu_screen', 0.26, 0.13, (rx - 0.08, ry - 0.3675, 1.13), (math.radians(90), 0, 0), 'screen_psu')
        for k in range(3):
            cyl(f'psu_knob_{k}', 0.014, 0.012, (rx + 0.13 + (k % 2) * 0.05, ry - 0.372, 1.16 - (k // 2) * 0.06), axis_rot('X'), mat='alu', verts=32)
        box('psu_led_arc', (0.012, 0.004, 0.012), (rx + 0.18, ry - 0.368, 1.02), 'led_green', bevel=0)
        box('psu_tag', (0.10, 0.003, 0.03), (rx - 0.16, ry - 0.368, 1.01), 'label', bevel=0)
        # 아래 칸: 어두운 안쪽, 유리문, 문틀
        box('cab_in', (0.54, 0.02, 0.82), (rx, ry + 0.31, 0.48), 'panel_grey', bevel=0)
        box('cab_floor', (0.54, 0.60, 0.02), (rx, ry + 0.02, 0.08), 'steel_dull', bevel=0)
        for i, (sx, sz, w, h) in enumerate(((0, 0.90, 0.56, 0.03), (0, 0.07, 0.56, 0.03), (-0.265, 0.485, 0.03, 0.83), (0.265, 0.485, 0.03, 0.83))):
            box(f'cab_frame_{i}', (w, 0.02, h), (rx + sx, ry - 0.345, sz), 'panel', bevel=0.003)
        # 점검 중이라 유리문을 활짝 연 상태(문은 화면 밖)
        box('cab_hinge', (0.012, 0.02, 0.06), (rx - 0.285, ry - 0.35, 0.75), 'alu', bevel=0.002)
        box('cab_hinge2', (0.012, 0.02, 0.06), (rx - 0.285, ry - 0.35, 0.20), 'alu', bevel=0.002)
        cab_l = bpy.data.lights.new('cab_led', 'AREA'); cab_l.energy = 18; cab_l.size = 0.4; cab_l.color = (1.0, 0.97, 0.92)
        lo = bpy.data.objects.new('cab_led', cab_l); bpy.context.collection.objects.link(lo); lo.location = (rx, ry - 0.15, 0.86)
        # 가열 용기(앰플): 히터 자켓 + 위 수동·공압 밸브 3개 + VCR + 라벨
        cx_, cy_ = rx - 0.05, ry + 0.02
        cyl('can_jacket', 0.085, 0.30, (cx_, cy_, 0.26), mat='jacket', verts=64, bevel=0.01)
        for k, zz in enumerate((0.16, 0.26, 0.36)):
            torus(f'can_strap_{k}', 0.087, 0.004, (cx_, cy_, zz), mat='black_rubber')
        cyl('can_top', 0.075, 0.03, (cx_, cy_, 0.425), mat='steel', verts=64)
        box('can_lbl', (0.07, 0.002, 0.05), (cx_, cy_ - 0.087, 0.30), 'label', bevel=0.0005)
        box('can_lbl2', (0.035, 0.002, 0.03), (cx_ + 0.045, cy_ - 0.086, 0.21), 'yellow', bevel=0.0004)
        for k, vx in enumerate((-0.045, 0.0, 0.045)):
            cyl(f'can_vstem_{k}', 0.009, 0.06, (cx_ + vx, cy_, 0.47), mat='steel', verts=24)
            box(f'can_vbody_{k}', (0.03, 0.03, 0.03), (cx_ + vx, cy_, 0.51), 'steel', bevel=0.003)
            cyl(f'can_vact_{k}', 0.016, 0.045, (cx_ + vx, cy_, 0.548), mat='panel' if k != 1 else 'valve_blue', verts=32)
        # 12편: can = None(평소) | 'capped'(배관 분리 후 마개) | 'new'(새 용기 연결)
        for k, vx in ((0, -0.045), (2, 0.045)):
            # 용기 밸브 위 VCR 이음 (육각 너트)
            cyl(f'can_vcr_{k}', 0.011, 0.014, (cx_ + vx, cy_ - 0.022, 0.51), axis_rot('X'), mat='steel', verts=6, bevel=0.001)
        if can == 'capped':
            for k, vx in ((0, -0.045), (2, 0.045)):
                cyl(f'can_vcap_{k}', 0.0095, 0.012, (cx_ + vx, cy_ - 0.035, 0.51), axis_rot('X'), mat='valve_blue', verts=32, bevel=0.0015)
            # 떼어 낸 장비 쪽 배관: 위로 들어 올려 끝에 마개
            pipe('can_line', [(cx_ - 0.09, cy_ - 0.05, 0.60), (cx_ - 0.10, cy_, 0.68), (cx_ - 0.10, cy_ + 0.1, 0.85)], 0.012, 'jacket')
            pipe('can_line2', [(cx_ + 0.10, cy_ - 0.05, 0.59), (cx_ + 0.12, cy_, 0.66), (cx_ + 0.12, cy_ + 0.15, 0.85)], 0.006, 'steel')
            for k, (lx_, lz_) in enumerate(((cx_ - 0.09, 0.60), (cx_ + 0.10, 0.59))):
                cyl(f'can_lnut_{k}', 0.011, 0.014, (lx_, cy_ - 0.058, lz_ - 0.004), axis_rot('X'), mat='steel', verts=6, bevel=0.001)
                cyl(f'can_lcap_{k}', 0.0095, 0.012, (lx_, cy_ - 0.07, lz_ - 0.004), axis_rot('X'), mat='valve_blue', verts=32, bevel=0.0015)
            # 꼬리표: 분리된 배관 끝 "LOTO"
            box('can_loto_tag', (0.03, 0.002, 0.045), (cx_ - 0.13, cy_ - 0.06, 0.565), 'yellow', bevel=0.0004)
            pipe('can_loto_tie', [(cx_ - 0.13, cy_ - 0.06, 0.588), (cx_ - 0.10, cy_ - 0.058, 0.60)], 0.0012, 'black_rubber')
        elif lh:
            # 18편: lh = 'gap'(배관 히터 자켓이 이음부에서 벌어짐) | 'fixed'(이음부 덮개 다시 감음)
            lx = cx_ - 0.10; ly = cy_ - 0.03; gz0, gz1 = 0.585, 0.668
            # 속 배관(1/4인치 스테인리스)과 이음부 VCR 너트 두 개
            pipe('can_line_core', [(cx_ - 0.045, ly, 0.51), (lx, ly, 0.56), (lx, ly, 0.59), (lx, ly, 0.63), (lx, ly, 0.67), (lx, ly, 0.70), (lx, cy_ + 0.08, 0.85)], 0.0048, 'steel_dull')
            for k, zz in enumerate((0.617, 0.636)):
                cyl(f'lh_vcr_{k}', 0.0105, 0.016, (lx, ly, zz), mat='steel_dull', verts=6, bevel=0.0012)
            cyl('lh_vcr_gland', 0.0072, 0.006, (lx, ly, 0.6265), mat='steel_dull', verts=32)
            pipe('can_line_up', [(lx, ly, gz1 + 0.012) if lh == 'gap' else (lx, ly, 0.56), (lx, ly, 0.685), (lx, ly, 0.70), (lx, cy_ + 0.08, 0.85)], 0.012, 'jacket')
            if lh == 'gap':
                pipe('can_line', [(cx_ - 0.045, ly, 0.51), (lx, ly, 0.56), (lx, ly, 0.572), (lx, ly, gz0)], 0.012, 'jacket')
                # 벌어진 자켓 끝: 여밈 날개가 풀려 아래로 처짐, 검은 찍찍이 띠
                box('lh_flap', (0.028, 0.002, 0.036), (lx + 0.004, ly - 0.024, gz0 - 0.004), 'jacket', bevel=0.001, rot=(math.radians(-38), 0, math.radians(8)))
                box('lh_velcro', (0.024, 0.0015, 0.012), (lx + 0.004, ly - 0.0335, gz0 - 0.010), 'black_rubber', bevel=0.0004, rot=(math.radians(-38), 0, math.radians(8)))
                torus('lh_end_a', 0.0118, 0.0016, (lx, ly, gz0 + 0.0005), mat='steel_dull')
                torus('lh_end_b', 0.0118, 0.0016, (lx, ly, gz1 + 0.0115), mat='steel_dull')
                # 식은 구간에 맺힌 전구체 응축·분해물: 너트 아래와 위 배관에 흰·갈색 딱지
                import random
                rnd = random.Random(18)
                for k in range(260):
                    zz = rnd.uniform(0.596, 0.664); a = rnd.uniform(-3.0, 1.2)
                    if 0.609 < zz < 0.645:
                        continue
                    rr = 0.0049
                    d = sphere(f'lh_dep_{k}', rnd.uniform(0.0009, 0.0019), (lx + rr * math.cos(a), ly + rr * math.sin(a), zz), 'residue' if k % 4 else 'label')
                    d.scale = (1, 1, 0.6)
                for k, zz in enumerate((0.605, 0.651)):
                    r1 = torus(f'lh_crust_{k}', 0.0058, 0.0022, (lx, ly, zz), mat='residue'); r1.scale = (1, 1, 2.2)
                box('lh_tag', (0.024, 0.002, 0.016), (lx, ly - 0.0135, 0.72), 'yellow', bevel=0.0003)
            else:
                pipe('can_line', [(cx_ - 0.045, ly, 0.51), (lx, ly, 0.56)], 0.012, 'jacket')
                # 이음부 덮개(부트): 조금 굵은 자켓 토막과 찍찍이 띠 둘
                cyl('lh_boot', 0.0175, 0.078, (lx, ly, 0.6265), mat='jacket', verts=48, bevel=0.004)
                for k, zz in enumerate((0.600, 0.653)):
                    torus(f'lh_strap_{k}', 0.0178, 0.0022, (lx, ly, zz), mat='black_rubber')
                box('lh_tag', (0.024, 0.002, 0.016), (lx, ly - 0.0135, 0.72), 'yellow', bevel=0.0003)
                box('lh_new_tag', (0.018, 0.002, 0.012), (lx, ly - 0.0182, 0.6265), 'blue_tube', bevel=0.0003)
            pipe('can_line2', [(cx_ + 0.045, cy_ - 0.03, 0.51), (cx_ + 0.12, cy_ - 0.03, 0.55), (cx_ + 0.12, cy_, 0.62), (cx_ + 0.12, cy_ + 0.15, 0.85)], 0.006, 'steel')
        else:
            pipe('can_line', [(cx_ - 0.045, cy_ - 0.03, 0.51), (cx_ - 0.10, cy_ - 0.03, 0.56), (cx_ - 0.10, cy_, 0.66), (cx_ - 0.10, cy_ + 0.1, 0.85)], 0.012, 'jacket')
            pipe('can_line2', [(cx_ + 0.045, cy_ - 0.03, 0.51), (cx_ + 0.12, cy_ - 0.03, 0.55), (cx_ + 0.12, cy_, 0.62), (cx_ + 0.12, cy_ + 0.15, 0.85)], 0.006, 'steel')
        if can == 'new':
            box('can_new_tag', (0.045, 0.002, 0.022), (cx_ - 0.03, cy_ - 0.0865, 0.235), 'blue_tube', bevel=0.0004)
            box('can_new_lbl', (0.07, 0.0022, 0.05), (cx_, cy_ - 0.0868, 0.30), 'label', bevel=0.0005)
        # 용기 온도·잔량 표시 (아래 칸 오른쪽 위)
        box('can_disp_frame', (0.15, 0.01, 0.08), (rx + 0.15, ry - 0.335, 0.78), 'dark_struct', bevel=0.003)
        screen('can_disp', 0.13, 0.065, (rx + 0.15, ry - 0.3405, 0.78), (math.radians(90), 0, 0), 'screen_can')
        # 히터 자켓 배관이 장비 쪽으로
        pipe('psu_cable', [(rx + 0.24, ry - 0.20, 1.6), (rx + 0.5, ry - 0.1, 1.9), (-0.45, 0.45, 2.2)], 0.016, 'jacket')
    elif psu:
        # DC 스퍼터 전원 랙 (장비 왼쪽 뒤)
        rx, ry = -1.55, 0.35
        box('rack', (0.60, 0.70, 1.80), (rx, ry, 0.90), 'panel_grey', bevel=0.01)
        box('rack_face', (0.56, 0.01, 1.70), (rx, ry - 0.351, 0.90), 'panel', bevel=0.004)
        for i, zz in enumerate((0.35, 0.62, 1.45, 1.62)):
            box(f'rack_blank_{i}', (0.52, 0.006, 0.10), (rx, ry - 0.358, zz), 'panel_grey', bevel=0.002)
        box('psu_body', (0.52, 0.012, 0.30), (rx, ry - 0.360, 1.10), 'dark_struct', bevel=0.004)
        screen('psu_screen', 0.26, 0.13, (rx - 0.08, ry - 0.3675, 1.13), (math.radians(90), 0, 0), 'screen_psu')
        for k in range(3):
            cyl(f'psu_knob_{k}', 0.014, 0.012, (rx + 0.13 + (k % 2) * 0.05, ry - 0.372, 1.16 - (k // 2) * 0.06), axis_rot('X'), mat='alu', verts=32)
        box('psu_led_arc', (0.012, 0.004, 0.012), (rx + 0.18, ry - 0.368, 1.02), 'led_amber' if psu == 'arc' else 'led_green', bevel=0)
        box('psu_tag', (0.10, 0.003, 0.03), (rx - 0.16, ry - 0.368, 1.01), 'label', bevel=0)
        pipe('psu_cable', [(rx + 0.24, ry - 0.30, 1.0), (rx + 0.5, ry - 0.2, 1.3), (-0.25, 0.62, 1.4)], 0.016, 'cable')
    if leak_detector:
        # helium leak detector cart on the floor, front-left
        bx, by = -0.95, -0.85
        box('ld_body', (0.46, 0.62, 0.56), (bx, by, 0.36), 'panel', bevel=0.02)
        box('ld_base', (0.50, 0.66, 0.06), (bx, by, 0.06), 'panel_grey', bevel=0.01)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cyl(f'ld_wheel_{sx}{sy}', 0.035, 0.025, (bx + sx * 0.2, by + sy * 0.27, 0.035), axis_rot('X'), mat='black_rubber', verts=32)
        box('ld_top', (0.48, 0.64, 0.02), (bx, by, 0.65), 'panel_grey', bevel=0.006)
        # angled display panel facing camera (-Y, slightly +X)
        box('ld_screen_bezel', (0.30, 0.02, 0.19), (bx + 0.02, by - 0.33, 0.52), 'black_rubber', bevel=0.006, rot=(math.radians(-12), 0, 0))
        screen('ld_screen', 0.27, 0.16, (bx + 0.02, by - 0.342, 0.522), (math.radians(78), 0, 0), 'screen_ld')
        box('ld_handle', (0.40, 0.02, 0.02), (bx, by + 0.33, 0.78), 'alu', bevel=0.008)
        for sx in (-1, 1):
            box(f'ld_handle_post_{sx}', (0.02, 0.02, 0.14), (bx + sx * 0.19, by + 0.33, 0.71), 'alu', bevel=0.006)
        cyl('ld_inlet', 0.03, 0.05, (bx + 0.15, by - 0.1, 0.685), mat='alu', verts=48)
        # hose to the leak-check port
        lp_ang = math.radians(-150)
        px, py = math.cos(lp_ang) * (R_CH + 0.135), math.sin(lp_ang) * (R_CH + 0.135)
        pipe('ld_hose', [(bx + 0.15, by - 0.1, 0.70), (bx + 0.25, by - 0.05, 0.90), (px - 0.10, py - 0.06, H0 + 0.02), (px, py, H0 + 0.08)], 0.016, 'braid')
        # helium bottle with regulator
        cyl('he_bottle', 0.09, 0.9, (-1.45, -0.55, 0.45), mat='nitrile' if False else 'panel_grey', verts=64, bevel=0.02)
        sphere('he_bottle_top', 0.09, (-1.45, -0.55, 0.9), 'panel_grey')
        cyl('he_reg', 0.03, 0.08, (-1.45, -0.55, 1.03), mat='brass', verts=32)
    if spray:
        # spray gun pointed at the viewport clamp
        # aimed at the lid / top-flange seam (lid O-ring), front of chamber
        tgt = Vector((0.06, -(R_CH + 0.062), H0 + HB + 0.002))
        d = Vector((-0.62, -0.55, 0.40)).normalized()
        tip = tgt + d * 0.035
        grip = tgt + d * 0.26
        # nozzle (thin tube)
        poly_pipe('spray_nozzle', [tip, tgt + d * 0.16], 0.003, 'brass', bend=0.01)
        body_c = tgt + d * 0.20
        # box()가 위치까지 메시에 굳히므로 회전은 만들 때 같이 넘긴다
        box('spray_body', (0.04, 0.11, 0.04), body_c, 'black_rubber', bevel=0.008, rot=tuple(d.to_track_quat('Y', 'Z').to_euler()))
        box('spray_grip', (0.032, 0.032, 0.11), grip + Vector((0, 0, -0.06)), 'black_rubber', bevel=0.008, rot=(math.radians(-15), 0, math.radians(-25)))
        pipe('spray_hose', [grip + Vector((0, 0, -0.11)), grip + Vector((-0.15, -0.1, -0.4)), Vector((-1.45, -0.55, 1.05))], 0.005, 'blue_tube')

# ------------------------------------------------------------------ lights / camera
def lights(key=1.0):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.75, 0.77, 0.80, 1); bg.inputs['Strength'].default_value = 0.22
    bpy.ops.object.light_add(type='AREA', location=(-1.2, -2.4, 2.9)); l = bpy.context.object
    l.data.size = 2.4; l.data.energy = 900 * key; l.rotation_euler = (math.radians(45), 0, math.radians(-25))
    bpy.ops.object.light_add(type='AREA', location=(2.2, -1.0, 2.6)); l2 = bpy.context.object
    l2.data.size = 1.6; l2.data.energy = 300 * key; l2.rotation_euler = (math.radians(55), 0, math.radians(60))
    l2.data.color = (0.92, 0.96, 1.0)

def camera(loc, target, lens=50, fstop=None, focus=None, shift=(0, 0)):
    bpy.ops.object.camera_add(location=loc); cam = bpy.context.object
    d = Vector(target) - Vector(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens; cam.data.sensor_width = 36
    cam.data.shift_x, cam.data.shift_y = shift
    if fstop:
        cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = fstop
        cam.data.dof.focus_distance = focus if focus else d.length
    bpy.context.scene.camera = cam
    return cam

def project(cam, pts):
    from bpy_extras.object_utils import world_to_camera_view
    s = bpy.context.scene; out = {}
    for k, p in pts.items():
        v = world_to_camera_view(s, cam, Vector(p))
        out[k] = (round(v.x, 4), round(1 - v.y, 4), round(v.z, 3))
    return out
