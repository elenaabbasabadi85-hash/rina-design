"""Warm material variants of the Rina Design interior.
usage: python3 build_v2.py -- warm|luxe
Geometry follows the original (same fluid ceiling curves, twin columns, wall band, sign);
neon is removed and replaced with wood fins, stone, brass/bronze and warm evening light.
"""
import bpy, math, sys
from mathutils import Vector
sys.path.insert(0, '/home/claude/rina3d')
from build_scene import (srgb, ss, reset, link, curve_obj, to_mesh, shade_smooth, P3, ribbon_mesh, PI)

V = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'warm'


# ------------------------------------------------------------------ material helpers
def principled(name):
    m = bpy.data.materials.new(name)
    nt = m.node_tree if m.node_tree else None
    if nt is None:
        m.use_nodes = True
        nt = m.node_tree
    return m, nt, nt.nodes['Principled BSDF']


def simple(name, color, rough=0.5, metal=0.0, coat=0.0):
    m, nt, b = principled(name)
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.08
    return m


def ramp(nt, stops):
    cr = nt.nodes.new('ShaderNodeValToRGB')
    els = cr.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], srgb(stops[0][1])
    els[1].position, els[1].color = stops[-1][0], srgb(stops[-1][1])
    for p, c in stops[1:-1]:
        e = els.new(p); e.color = srgb(c)
    return cr


def wood(name, light, mid, dark, rough=0.42, coat=0.35, axis='X', scale=2.2):
    """procedural plank grain: stretched noise + wave rings"""
    m, nt, b = principled(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    # stretch along the grain axis
    s = {'X': (0.08, 1, 1), 'Y': (1, 0.08, 1), 'Z': (1, 1, 0.08)}[axis]
    mp.inputs['Scale'].default_value = (s[0] * scale * 4, s[1] * scale * 4, s[2] * scale * 4)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave')
    wv.wave_type = 'RINGS'
    wv.inputs['Scale'].default_value = 1.6
    wv.inputs['Distortion'].default_value = 6.0
    wv.inputs['Detail'].default_value = 3
    wv.inputs['Detail Scale'].default_value = 1.4
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 9
    nz.inputs['Detail'].default_value = 10
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'
    mx.inputs[1].default_value = 0.65
    nt.links.new(wv.outputs['Fac'], mx.inputs[0])
    nt.links.new(nz.outputs['Fac'], mx.inputs[2])
    mx2 = nt.nodes.new('ShaderNodeMath'); mx2.operation = 'MULTIPLY'; mx2.inputs[1].default_value = 0.75
    nt.links.new(mx.outputs[0], mx2.inputs[0])
    cr = ramp(nt, [(0.15, dark), (0.5, mid), (0.85, light)])
    nt.links.new(mx2.outputs[0], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.15
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.08
    nt.links.new(wv.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def stone(name, base, vein, dark, rough=0.55, coat=0.0, scale=1.0, pits=True):
    """travertine-like: horizontal layered bands + porous pits"""
    m, nt, b = principled(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.1 * scale, 0.1 * scale, 1.0 * scale)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave')
    wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'
    wv.inputs['Scale'].default_value = 1.2
    wv.inputs['Distortion'].default_value = 2.2
    wv.inputs['Detail'].default_value = 6
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; nz.inputs['Detail'].default_value = 12
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs['Factor'].default_value = 0.68
    nt.links.new(wv.outputs['Fac'], mx.inputs['A']); nt.links.new(nz.outputs['Fac'], mx.inputs['B'])
    cr = ramp(nt, [(0.25, vein), (0.45, base), (0.75, base)])
    nt.links.new(mx.outputs['Result'], cr.inputs['Fac'])
    col_out = cr.outputs['Color']
    if pits:
        vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 38 * scale
        nt.links.new(mp.outputs['Vector'], vo.inputs['Vector'])
        th = nt.nodes.new('ShaderNodeMath'); th.operation = 'LESS_THAN'; th.inputs[1].default_value = 0.035
        nt.links.new(vo.outputs['Distance'], th.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        mix.inputs['B'].default_value = srgb(dark)
        nt.links.new(th.outputs[0], mix.inputs['Factor'])
        nt.links.new(cr.outputs['Color'], mix.inputs['A'])
        col_out = mix.outputs['Result']
        bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; bump.invert = True
        nt.links.new(th.outputs[0], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(col_out, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.05
    return m


def terrazzo(name, base, chips, rough=0.18, coat=0.7):
    m, nt, b = principled(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 26
    nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
    th = nt.nodes.new('ShaderNodeMath'); th.operation = 'LESS_THAN'; th.inputs[1].default_value = 0.16
    nt.links.new(vo.outputs['Distance'], th.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.5; nz.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    base_c = ramp(nt, [(0.3, base[0]), (0.7, base[1])])
    nt.links.new(nz.outputs['Fac'], base_c.inputs['Fac'])
    chip_c = ramp(nt, [(0.0, chips[0]), (0.5, chips[1]), (1.0, chips[2])])
    nt.links.new(vo.outputs['Color'], chip_c.inputs['Fac'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    nt.links.new(th.outputs[0], mix.inputs['Factor'])
    nt.links.new(base_c.outputs['Color'], mix.inputs['A'])
    nt.links.new(chip_c.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.04
    return m


def emit(name, color, strength):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = srgb(color); e.inputs['Strength'].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0])
    return m


WARM_LED = '#FFC690'   # ~2700K
reset()

if V == 'warm':
    M = dict(
        floor=terrazzo('Floor', ('#CDBBA4', '#BFAA90'), ('#8A6E55', '#EFE6D8', '#A88F78'), rough=0.2, coat=0.6),
        wall=stone('Wall', '#D9C7AE', '#BFA88A', '#9C8468', rough=0.62),
        ceil=simple('Ceiling', '#E6DCCD', rough=0.9),
        fin=wood('Walnut', '#9A6A45', '#6E4529', '#4A2C18', axis='X'),
        col=simple('Column', '#F2EDE5', rough=0.14, coat=1.0),
        band=simple('Band', '#EFE8DD', rough=0.35, coat=0.4),
        plate=wood('SignWood', '#8A5C3A', '#5E3A22', '#3E2414', axis='X', scale=1.4),
        letter=simple('Brass', '#C8A46A', rough=0.28, metal=1.0),
        accent=simple('BrassTrim', '#C8A46A', rough=0.3, metal=1.0),
        led=emit('WarmLED', WARM_LED, 6.0),
        sky=emit('Skylight', '#F3B47E', 2.4),
        planter=stone('Planter', '#BFAE98', '#A8957C', '#857057', rough=0.7, scale=2.5),
    )
    world = ('#2A2420', 0.2)
    spot_col, spot_e, fill_e = (1.0, 0.84, 0.66), 750, 320
else:  # luxe
    M = dict(
        floor=stone('Floor', '#3A332D', '#2A2420', '#1C1714', rough=0.12, coat=0.9, scale=0.6, pits=False),
        wall=stone('Wall', '#8C7A68', '#6E5E4E', '#4E4237', rough=0.5, scale=1.0),
        ceil=simple('Ceiling', '#2E2722', rough=0.8),
        fin=wood('Walnut', '#7A5236', '#4E301C', '#2C1A0E', axis='X', rough=0.35, coat=0.5),
        col=simple('Column', '#EFE8DE', rough=0.12, coat=1.0),
        band=simple('Band', '#8C6A45', rough=0.32, metal=1.0),
        plate=simple('SignStone', '#2A2420', rough=0.25, coat=0.8),
        letter=simple('Bronze', '#A8835A', rough=0.3, metal=1.0),
        accent=simple('BronzeTrim', '#8C6A45', rough=0.32, metal=1.0),
        led=emit('WarmLED', WARM_LED, 7.0),
        sky=emit('Skylight', '#E89A62', 1.4),
        planter=simple('Planter', '#2A2420', rough=0.4, coat=0.5),
    )
    world = ('#120E0B', 0.15)
    spot_col, spot_e, fill_e = (1.0, 0.8, 0.6), 1100, 160


def build():
    sc = bpy.context.scene
    # shell
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=9, fill_type='NGON')
    f = bpy.context.active_object; f.name = 'Floor'; link(f, M['floor'])
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=8.6, depth=5.2, end_fill_type='NOTHING', location=(0, 0, 2.6))
    w = bpy.context.active_object; w.name = 'Wall'; link(w, M['wall'])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
    shade_smooth(w, 30)
    CY = 5.0
    # ceiling with a round skylight (oculus) in the middle
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=9, fill_type='NGON', location=(0, 0, CY))
    c = bpy.context.active_object; c.name = 'Ceiling'; link(c, M['ceil'])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=1.5, fill_type='NGON', location=(0.6, -0.4, CY - 0.01))
    sk = bpy.context.active_object; sk.name = 'Skylight'; link(sk, M['sky'])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.mesh.primitive_torus_add(major_radius=1.55, minor_radius=0.05, location=(0.6, -0.4, CY - 0.04))
    rim = bpy.context.active_object; link(rim, M['accent'])

    # parametric wood fins following the original fluid ceiling curves (denser)
    cz = lambda x, j: j * 1.05 + 1.5 * ss(x, -2.2, 1.2) - 0.7 * ss(x, 2.6, 4.8)
    k = 0
    for jj in range(-16, 14):
        j = jj * 0.5
        pts = []
        for i in range(0, 141, 2):
            x = -8.6 + i / 140 * 17.2
            z = cz(x, j)
            if x * x + z * z < 8.3 * 8.3 and (x - 0.6) ** 2 + (-z + 0.4) ** 2 > 1.7 ** 2:
                pts.append(Vector((x, -z, CY - 0.17)))
            elif pts:
                if len(pts) > 4:
                    ribbon_mesh(f'Fin{k}', pts, lambda u: 0.3, 0.055, lambda u, p, T: Vector((0, 0, 1)), M['fin']); k += 1
                pts = []
        if len(pts) > 4:
            ribbon_mesh(f'Fin{k}', pts, lambda u: 0.3, 0.055, lambda u, p, T: Vector((0, 0, 1)), M['fin']); k += 1
    # hidden warm cove light around the ceiling edge
    curve_obj('Cove', [P3(8.45, i / 96 * 2 * PI, CY - 0.05) for i in range(96)], 0.03, M['led'], closed=True, res=2)

    # floating band on the wall, with LED washing the wall below it
    shp = []
    for i in range(0, 301):
        th = 0.06 + i / 300 * (2 * PI - 0.12)
        q = th % (PI / 2)
        shp.append(P3(8.32, th, 0.85 + 0.6 * (ss(q, 0.3, 0.7) - ss(q, 1.1, 1.5))))
    ribbon_mesh('WallBand', shp, lambda u: 0.42, 0.07, lambda u, p, T: Vector((p.x, p.y, 0)).normalized(), M['band'])
    curve_obj('BandLED', [p + Vector((p.x, p.y, 0)).normalized() * 0.12 - Vector((0, 0, 0.06)) for p in shp[::3]], 0.012, M['led'], res=2)

    # twin columns (same sculpted form), warm uplights at the feet
    for kk in range(4):
        a = math.radians(45 + kk * 90)
        for sg in (-1, 1):
            ctrl = [P3(5.5, a + sg * 0.05, 0), P3(5.1, a + sg * 0.11, 1.5), P3(5.45, a + sg * 0.21, 3.2),
                    P3(6.1, a + sg * 0.31, 4.5), P3(6.6, a + sg * 0.37, 5.05)]
            N = 14; pts = []; radii = []
            for i in range(N + 1):
                u = i / N; fpos = u * (len(ctrl) - 1); i0 = min(int(fpos), len(ctrl) - 2); t = fpos - i0
                p0, p1, p2, p3 = ctrl[max(0, i0 - 1)], ctrl[i0], ctrl[i0 + 1], ctrl[min(len(ctrl) - 1, i0 + 2)]
                pts.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
                radii.append(0.3 - 0.1 * math.sin(u * PI) + max(0, (u - 0.72) / 0.28) ** 2 * 0.6)
            col = curve_obj(f'Col{kk}{sg}', pts, 1.0, M['col'], radii=radii, res=8)
            shade_smooth(to_mesh(col), 80)
        foot = curve_obj(f'Foot{kk}', [P3(5.5, a - 0.07, 0.02), P3(5.22, a, 0.2), P3(5.5, a + 0.07, 0.02)], 0.3, M['col'], res=8)
        shade_smooth(to_mesh(foot), 80)
        ld = bpy.data.lights.new('up', 'SPOT'); ld.energy = 220; ld.spot_size = math.radians(70); ld.spot_blend = 1.0
        ld.color = (1.0, 0.7, 0.42); ld.shadow_soft_size = 0.2
        o = bpy.data.objects.new('Up', ld); bpy.context.collection.objects.link(o)
        o.location = P3(4.7, a, 0.08); d = P3(5.6, a, 3.0) - o.location
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

    # brand sign
    sy = 8.2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, sy, 3.75))
    pl = bpy.context.active_object; pl.scale = (4.4, 0.1, 1.15); link(pl, M['plate'])
    bv = pl.modifiers.new('bev', 'BEVEL'); bv.width = 0.1; bv.segments = 6
    # halo behind the plate
    rr = []
    for cx, cy2, a0 in ((2.05, 0.4, 0), (-2.05, 0.4, 90), (-2.05, -0.4, 180), (2.05, -0.4, 270)):
        for s in range(7):
            ang = math.radians(a0 + s * 15)
            rr.append(Vector((cx + 0.18 * math.cos(ang), sy + 0.08, 3.75 + cy2 + 0.18 * math.sin(ang))))
    curve_obj('Halo', rr, 0.03, M['led'], closed=True, res=2, smooth=False)
    bpy.ops.object.text_add(location=(0.3, sy - 0.07, 3.72))
    tx = bpy.context.active_object
    tx.data.body = 'RINA DESIGN'; tx.data.align_x = 'CENTER'; tx.data.align_y = 'CENTER'
    tx.data.size = 0.42; tx.data.extrude = 0.025; tx.data.bevel_depth = 0.006; tx.data.space_character = 1.25
    tx.rotation_euler = (PI / 2, 0, 0); tx.data.materials.append(M['letter'])
    curve_obj('Mark', [Vector((-1.85, sy - 0.08, 3.37)), Vector((-1.72, sy - 0.08, 3.6)), Vector((-1.62, sy - 0.08, 3.95)),
                       Vector((-1.48, sy - 0.08, 4.1))], 0.026, M['accent'], res=2)

    # tall ceramic vases with a few dry branches (simple forms render most believably)
    import random
    random.seed(7)
    ceramic = simple('Ceramic', '#B89C7E', rough=0.32, coat=0.5)
    branch = simple('Branch', '#3B2E24', rough=0.85)
    prof = [(0.0, 0.0), (0.26, 0.0), (0.42, 0.25), (0.48, 0.6), (0.4, 0.95), (0.2, 1.15), (0.14, 1.3), (0.17, 1.38)]
    for kk in range(4):
        a = math.radians(kk * 90 + 45 + 24)
        base = P3(7.1, a, 0)
        for vi, (dx, sc_) in enumerate(((0.0, 1.0), (0.75, 0.62))):
            off = Vector((math.cos(a), -math.sin(a), 0)) * dx
            c0 = base + off
            # lathe the profile
            cd = bpy.data.curves.new('vp', 'CURVE'); cd.dimensions = '3D'
            sp = cd.splines.new('BEZIER'); sp.bezier_points.add(len(prof) - 1)
            for i, (r_, z_) in enumerate(prof):
                bp = sp.bezier_points[i]; bp.co = (r_ * sc_, 0, z_ * sc_ * 1.25)
                bp.handle_left_type = bp.handle_right_type = 'AUTO'
            ob = bpy.data.objects.new('Vase', cd); bpy.context.collection.objects.link(ob)
            ob = to_mesh(ob)
            scr = ob.modifiers.new('s', 'SCREW'); scr.steps = 64; scr.render_steps = 64; scr.use_merge_vertices = True
            sol = ob.modifiers.new('t', 'SOLIDIFY'); sol.thickness = 0.02
            ob.location = c0; link(ob, ceramic); shade_smooth(ob, 80)
            if vi == 0:
                top = c0 + Vector((0, 0, 1.38 * 1.25))
                for n in range(5):
                    ang = random.uniform(0, 2 * PI); lean = random.uniform(0.15, 0.45)
                    pts = [top - Vector((0, 0, 0.3))]
                    for s_ in range(1, 6):
                        t = s_ / 5
                        pts.append(top + Vector((math.cos(ang) * lean * t * 1.6, math.sin(ang) * lean * t * 1.6, t * random.uniform(1.4, 1.9))))
                    curve_obj(f'Br{kk}{n}', pts, 0.012, branch, res=2, radii=[1.0, 0.9, 0.75, 0.6, 0.4, 0.2])

    # lights: warm evening
    wd = bpy.data.worlds.new('W'); sc.world = wd
    if not wd.node_tree:
        wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = srgb(world[0]); bg.inputs['Strength'].default_value = world[1]

    def spot(loc, tgt, e, size):
        ld = bpy.data.lights.new('s', 'SPOT'); ld.energy = e; ld.spot_size = size; ld.spot_blend = 0.85
        ld.shadow_soft_size = 0.25; ld.color = spot_col
        o = bpy.data.objects.new('S', ld); bpy.context.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    for a in (0, 90, 180, 270):
        r = math.radians(a)
        spot((3.2 * math.sin(r), 3.2 * math.cos(r), 4.8), (4.2 * math.sin(r), 4.2 * math.cos(r), 0.6), spot_e, math.radians(50))
    spot((0, 6.0, 4.8), (0, 8.2, 3.6), spot_e * 0.5, math.radians(30))  # sign
    ld = bpy.data.lights.new('sky', 'AREA'); ld.energy = fill_e; ld.size = 3.0; ld.shape = 'DISK'; ld.color = (1.0, 0.8, 0.62)
    o = bpy.data.objects.new('SkyL', ld); bpy.context.collection.objects.link(o); o.location = (0.6, -0.4, 4.9)
    return sc


build()
bpy.ops.wm.save_as_mainfile(filepath=f'/home/claude/rina3d/rina_{V}.blend')
print('saved', V)
