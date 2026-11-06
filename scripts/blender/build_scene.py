"""Rina Design interior — procedural Blender scene.
Coordinates: Blender Z-up. Mapping from the three.js prototype: bx = x, by = -z, bz = y.
"""
import bpy, math, bmesh
from mathutils import Vector

PI = math.pi
LIME = (0.77, 0.89, 0.15)  # #C4E326 (approx linear handled by Blender as sRGB->lin below)


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)


def ss(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.5, metal=0.0, coat=0.0, emit=None, strength=0.0, noise=None, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.05
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = srgb(emit)
        b.inputs['Emission Strength'].default_value = strength
    if noise:  # subtle surface variation: (scale, amount)
        sc, amt = noise
        tex = nt.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = sc
        tex.inputs['Detail'].default_value = 8
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['To Min'].default_value = 1 - amt
        mr.inputs['To Max'].default_value = 1 + amt
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs['A'].default_value = srgb(color)
        nt.links.new(tex.outputs['Fac'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
        # roughness variation too
        mr2 = nt.nodes.new('ShaderNodeMapRange')
        mr2.inputs['To Min'].default_value = rough * 0.7
        mr2.inputs['To Max'].default_value = min(1, rough * 1.4)
        nt.links.new(tex.outputs['Fac'], mr2.inputs['Value'])
        nt.links.new(mr2.outputs['Result'], b.inputs['Roughness'])
    return m


def emission_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = srgb(color)
    e.inputs['Strength'].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def link(obj, m):
    obj.data.materials.clear()
    obj.data.materials.append(m)


# ---------------------------------------------------------------- geometry helpers
def curve_obj(name, pts, radius, m, closed=False, radii=None, res=6, extrude=0.0, smooth=True):
    cd = bpy.data.curves.new(name, 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = radius
    cd.bevel_resolution = res
    cd.extrude = extrude
    cd.use_fill_caps = True
    cd.resolution_u = 6
    sp = cd.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        sp.bezier_points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            bp = sp.bezier_points[i]
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
            if radii:
                bp.radius = radii[i]
    else:
        sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            sp.points[i].co = (*p, 1)
            if radii:
                sp.points[i].radius = radii[i]
    sp.use_cyclic_u = closed
    ob = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(ob)
    cd.materials.append(m)
    return ob


def to_mesh(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    return bpy.context.view_layer.objects.active


def shade_smooth(ob, angle=60):
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    try:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        bpy.ops.object.shade_smooth()
    ob.select_set(False)


def P3(r, a, y):
    """prototype polar helper -> blender coords"""
    return Vector((math.sin(a) * r, math.cos(a) * r, y))


def ribbon_mesh(name, pts, width_fn, thick, side_fn, m):
    """thick ribbon along polyline pts (Vectors). side_fn(u,p,T)->Vector (width dir)."""
    n = len(pts)
    bm = bmesh.new()
    rows = []
    for i, p in enumerate(pts):
        u = i / (n - 1)
        a = pts[max(0, i - 1)]
        b = pts[min(n - 1, i + 1)]
        T = (b - a).normalized()
        s = side_fn(u, p, T)
        s = (s - T * s.dot(T)).normalized()
        nn = T.cross(s).normalized()
        w = width_fn(u) / 2
        c0 = p + s * w
        c1 = p - s * w
        rows.append([bm.verts.new(c0), bm.verts.new(c1), bm.verts.new(c1 + nn * thick), bm.verts.new(c0 + nn * thick)])
    for i in range(n - 1):
        r0, r1 = rows[i], rows[i + 1]
        for k in range(4):
            k2 = (k + 1) % 4
            bm.faces.new((r0[k], r0[k2], r1[k2], r1[k]))
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(m)
    return ob


# ---------------------------------------------------------------- build
def build():
    reset()
    sc = bpy.context.scene
    M = dict(
        floor=mat('Floor', '#4A4B4E', rough=0.22, coat=0.6, noise=(3.0, 0.18)),
        wall=mat('Wall', '#BFC2C6', rough=0.75, noise=(9.0, 0.06)),
        ceil=mat('Ceiling', '#C9CBCE', rough=0.85, noise=(6.0, 0.05)),
        col=mat('Column', '#F0F1F2', rough=0.12, coat=1.0),
        bench=mat('WhiteGloss', '#EDEDE9', rough=0.18, coat=0.8),
        plinth=mat('Plinth', '#232323', rough=0.6),
        plate=mat('SignPlate', '#3D3D3D', rough=0.3, coat=0.8),
        letter=mat('SignLetters', '#F4F5F6', rough=0.15, metal=0.2, coat=1.0),
        lime=emission_mat('NeonLime', '#C4E326', 7.0),
        lime_soft=emission_mat('NeonLimeSoft', '#C4E326', 3.5),
        ivory=emission_mat('NeonIvory', '#F2F5EA', 3.0),
        panel=emission_mat('CeilingPanel', '#F2F5EA', 2.2),
    )

    # floor / wall / ceiling -------------------------------------------------
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=9, fill_type='NGON', location=(0, 0, 0))
    floor = bpy.context.active_object; floor.name = 'Floor'; link(floor, M['floor'])
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=8.6, depth=5.2, end_fill_type='NOTHING', location=(0, 0, 2.6))
    wall = bpy.context.active_object; wall.name = 'Wall'; link(wall, M['wall'])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
    shade_smooth(wall, 30)
    CY = 5.0
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=9, fill_type='NGON', location=(0, 0, CY))
    ceil = bpy.context.active_object; ceil.name = 'Ceiling'; link(ceil, M['ceil'])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')

    # ceiling neon lines ------------------------------------------------------
    cz = lambda x, j: j * 1.05 + 1.5 * ss(x, -2.2, 1.2) - 0.7 * ss(x, 2.6, 4.8)
    curves = {}
    for j in range(-4, 4):
        pts = []
        for i in range(0, 141, 2):
            x = -8.6 + i / 140 * 17.2
            z = cz(x, j)
            if x * x + z * z < 8.25 * 8.25:
                pts.append(Vector((x, -z, CY - 0.06)))
        if len(pts) > 6:
            curves[j] = pts
            acc = j % 2 == 0
            curve_obj(f'CeilLine{j}', pts, 0.05 if acc else 0.028, M['lime'] if acc else M['ivory'], res=3)
    # hanging white blades under some lines
    for j in (-3, -1, 1):
        if j not in curves:
            continue
        p2 = [Vector((p.x, p.y - 0.52, CY - 0.32)) for p in curves[j]]
        ribbon_mesh(f'Blade{j}', p2, lambda u: 0.5 * math.sin(PI * min(1, u * 1.15 + 0.03)) + 0.02, 0.05,
                    lambda u, p, T: Vector((0, 0, 1)), M['bench'])
        lp = [Vector((p.x, p.y, CY - 0.36)) for i, p in enumerate(p2) if len(p2) * 0.1 < i < len(p2) * 0.9]
        curve_obj(f'BladeLine{j}', lp, 0.018, M['lime_soft'], res=2)

    # wall wave lines --------------------------------------------------------
    for L in range(7):
        pts = []
        for i in range(0, 360, 3):
            th = i / 360 * 2 * PI
            q = th % (PI / 2)
            y = 0.95 + L * 0.27 + 0.95 * (ss(q, 0.33 + L * 0.04, 0.72 + L * 0.04) - ss(q, 1.02 + L * 0.03, 1.42 + L * 0.03))
            pts.append(P3(8.5, th, y))
        acc = L % 3 == 0
        curve_obj(f'WallLine{L}', pts, 0.02 if acc else 0.011, M['lime'] if acc else M['ivory'], closed=True, res=2)

    # floating white band on wall -------------------------------------------
    shp = []
    for i in range(0, 301):
        th = 0.06 + i / 300 * (2 * PI - 0.12)
        q = th % (PI / 2)
        shp.append(P3(8.35, th, 0.75 + 0.6 * (ss(q, 0.3, 0.7) - ss(q, 1.1, 1.5))))
    ribbon_mesh('WallBand', shp, lambda u: 0.4, 0.06, lambda u, p, T: Vector((p.x, p.y, 0)).normalized(), M['bench'])
    curve_obj('WallBandLine', [p - Vector((p.x, p.y, 0)).normalized() * 0.12 - Vector((0, 0, 0.05)) for p in shp[::3]],
              0.012, M['lime'], res=2)

    # sculpted twin columns ---------------------------------------------------
    for k in range(4):
        a = math.radians(45 + k * 90)
        for sg in (-1, 1):
            ctrl = [P3(5.5, a + sg * 0.05, 0), P3(5.1, a + sg * 0.11, 1.5), P3(5.45, a + sg * 0.21, 3.2),
                    P3(6.1, a + sg * 0.31, 4.5), P3(6.6, a + sg * 0.37, 5.05)]
            # resample to get radius profile along the column
            N = 14
            from mathutils.geometry import interpolate_bezier  # noqa
            pts, radii = [], []
            for i in range(N + 1):
                u = i / N
                f = u * (len(ctrl) - 1)
                i0 = min(int(f), len(ctrl) - 2)
                t = f - i0
                p0, p1 = ctrl[max(0, i0 - 1)], ctrl[i0]
                p2, p3 = ctrl[i0 + 1], ctrl[min(len(ctrl) - 1, i0 + 2)]
                # catmull-rom
                pt = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
                pts.append(pt)
                radii.append(0.3 - 0.1 * math.sin(u * PI) + max(0, (u - 0.72) / 0.28) ** 2 * 0.6)
            c = curve_obj(f'Col{k}{sg}', pts, 1.0, M['col'], radii=radii, res=8)
            c.data.use_fill_caps = True
            shade_smooth(to_mesh(c), 80)
            # neon strip along the inner side
            lp = []
            for p, r in zip(pts, radii):
                inw = Vector((-p.x, -p.y, 0)).normalized()
                lp.append(p + inw * (r + 0.012))
            curve_obj(f'ColLine{k}{sg}', lp[:-1], 0.011, M['lime'], res=2)
        foot = curve_obj(f'Foot{k}', [P3(5.5, a - 0.07, 0.02), P3(5.22, a, 0.2), P3(5.5, a + 0.07, 0.02)], 0.3, M['col'], res=8)
        shade_smooth(to_mesh(foot), 80)

    # sculpted lounge chair at the centre ------------------------------------
    # chaise: profile in the X/Z plane, legrest toward the welcome wall (+Y) after rotation
    prof = [(-0.95, 1.12), (-0.82, 0.86), (-0.6, 0.56), (-0.3, 0.44), (0.1, 0.42), (0.5, 0.46), (0.85, 0.55),
            (1.12, 0.48), (1.28, 0.24), (1.25, 0.04), (0.9, 0.02), (0.2, 0.03), (-0.5, 0.04), (-0.9, 0.08)]
    cpts = [Vector((x, 0, y)) for x, y in prof]
    dense = []
    for i in range(len(cpts) - 1):
        p0, p1 = cpts[max(0, i - 1)], cpts[i]
        p2, p3 = cpts[i + 1], cpts[min(len(cpts) - 1, i + 2)]
        for s_ in range(8):
            t = s_ / 8
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    dense.append(cpts[-1])
    chair = ribbon_mesh('Chair', dense, lambda u: 0.78 - 0.12 * math.sin(PI * u), 0.07, lambda u, p, T: Vector((0, 1, 0)), M['bench'])
    sub = chair.modifiers.new('sub', 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
    shade_smooth(chair, 80)
    trim = curve_obj('ChairNeon', [Vector((p.x, -0.4, p.z + 0.08)) for p in dense[:56:2]], 0.012, M['lime'], res=2)
    import mathutils
    R = mathutils.Matrix.Translation((0, -0.15, 0)) @ mathutils.Matrix.Rotation(PI / 2, 4, 'Z')
    for o in (chair, trim):
        o.matrix_world = R @ o.matrix_world
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.15, depth=0.03, location=(0, -0.05, 0.015))
    pl = bpy.context.active_object; pl.name = 'ChairPlinth'; link(pl, M['plinth'])

    # brand sign above the welcome panel -------------------------------------
    sign_y = 8.2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, sign_y, 3.75))
    plate = bpy.context.active_object; plate.name = 'SignPlate'; plate.scale = (4.6, 0.1, 1.25); link(plate, M['plate'])
    bv = plate.modifiers.new('bev', 'BEVEL'); bv.width = 0.12; bv.segments = 6
    rr = []
    w, h, r = 4.66 / 2, 1.31 / 2, 0.32
    for cx, cy, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for s in range(7):
            ang = math.radians(a0 + s * 15)
            rr.append(Vector((cx + r * math.cos(ang), sign_y - 0.07, 3.75 + cy + r * math.sin(ang))))
    curve_obj('SignNeon', rr, 0.014, M['lime'], closed=True, res=2, smooth=False)
    bpy.ops.object.text_add(location=(0.35, sign_y - 0.08, 3.72))
    tx = bpy.context.active_object; tx.name = 'SignText'
    tx.data.body = 'RINA DESIGN'
    tx.data.align_x = 'CENTER'; tx.data.align_y = 'CENTER'
    tx.data.size = 0.42; tx.data.extrude = 0.03; tx.data.bevel_depth = 0.008; tx.data.space_character = 1.25
    tx.rotation_euler = (PI / 2, 0, 0)
    tx.data.materials.append(M['letter'])
    # monogram R stroke
    curve_obj('SignMark', [Vector((-1.9, sign_y - 0.09, 3.37)), Vector((-1.75, sign_y - 0.09, 3.6)), Vector((-1.65, sign_y - 0.09, 3.95)),
                           Vector((-1.5, sign_y - 0.09, 4.1))], 0.028, M['lime'], res=2)

    # lights --------------------------------------------------------------------
    w_ = sc.world or bpy.data.worlds.new('W'); sc.world = w_
    w_.use_nodes = True
    w_.node_tree.nodes['Background'].inputs['Color'].default_value = srgb('#B4B7BB')
    w_.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.15

    def spot(loc, target, energy, size):
        ld = bpy.data.lights.new('spot', 'SPOT'); ld.energy = energy; ld.spot_size = size; ld.spot_blend = 0.9
        ld.shadow_soft_size = 0.35; ld.color = (1.0, 0.96, 0.9)
        o = bpy.data.objects.new('Spot', ld); bpy.context.collection.objects.link(o)
        o.location = loc
        d = Vector(target) - Vector(loc)
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    spot((-0.6, 0.6, 4.85), (0.7, -0.7, 0), 450, math.radians(60))
    for a in (0, 90, 180, 270):
        r_ = math.radians(a)
        spot((3 * math.sin(r_), 3 * math.cos(r_), 4.85), (3.6 * math.sin(r_), 3.6 * math.cos(r_), 0), 900, math.radians(55))
    # soft fill from the ceiling (big area light) and column uplights
    ld = bpy.data.lights.new('fill', 'AREA'); ld.energy = 900; ld.size = 9; ld.shape = 'DISK'; ld.color = (1, 0.98, 0.95)
    o = bpy.data.objects.new('Fill', ld); bpy.context.collection.objects.link(o); o.location = (0, 0, 4.7)
    for k in range(4):
        a = math.radians(45 + k * 90)
        ld = bpy.data.lights.new('colpt', 'POINT'); ld.energy = 120; ld.color = (1.0, 0.97, 0.92); ld.shadow_soft_size = 0.4
        o = bpy.data.objects.new('ColPt', ld); bpy.context.collection.objects.link(o); o.location = P3(5.0, a, 2.2)
    return sc


if __name__ == '__main__':
    build()
    bpy.ops.wm.save_as_mainfile(filepath='/home/claude/rina3d/rina_interior.blend')
    print('saved')
