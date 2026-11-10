"""Rina Design — Guggenheim-style spiral atrium (golden hour).
White plaster/marble, walnut handrails, brass, warm LED under each ramp edge,
oculus skylight, central tree in a raised marble planter.
Blender Z-up. Ramp rises counter-clockwise from angle 0 (= +Y).
"""
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix
sys.path.insert(0, '/home/claude/rina3d')
from build_scene import srgb, reset, link, curve_obj, to_mesh, shade_smooth
from matlib import simple, wood, emit, principled, ramp

PI = math.pi
R_WALL = 9.6          # atrium outer wall
R_IN = 6.1            # inner edge of ramp (open well radius)
PITCH = 4.3           # rise per full turn
TURNS = 2.75
TOP = 14.0            # ceiling level
OCULUS = 4.4
random.seed(11)
import os
LIGHT = os.environ.get('LIGHT', 'golden')

reset()

# ------------------------------------------------------------------ materials
def marble(name, base='#EFECE7', vein='#A7A4A0', rough=0.12, coat=0.6, scale=1.0, vein_w=0.035):
    m, nt, b = principled(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.35 * scale, 0.35 * scale, 0.35 * scale)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6
    nz.inputs['Detail'].default_value = 6; nz.inputs['Distortion'].default_value = 1.6
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position, e[0].color = 0.5 - vein_w, srgb(base)
    e[1].position, e[1].color = 0.5 + vein_w, srgb(base)
    mid = e.new(0.5); mid.color = srgb(vein)
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.03
    return m


def leaf_mat(name, c1, c2):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    pb = nt.nodes.new('ShaderNodeBsdfPrincipled')
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
    mix = nt.nodes.new('ShaderNodeMixShader'); mix.inputs['Fac'].default_value = 0.3
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.9
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].color = srgb(c1); e[1].color = srgb(c2)
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], pb.inputs['Base Color'])
    nt.links.new(cr.outputs['Color'], tr.inputs['Color'])
    pb.inputs['Roughness'].default_value = 0.45
    nt.links.new(pb.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return m


def bark_mat():
    m, nt, b = principled('Bark')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (6, 6, 1.2)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 4; nz.inputs['Detail'].default_value = 12; nz.inputs['Distortion'].default_value = 2
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    cr = ramp(nt, [(0.3, '#3A2C22'), (0.55, '#6B5444'), (0.8, '#8A7462')])
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.9
    return m


M = dict(
    floor=marble('FloorMarble', vein='#D2CDC6', rough=0.08, coat=0.8, scale=0.45, vein_w=0.02),
    plaster=simple('Plaster', '#EEE9E1', rough=0.7),
    ramp=simple('RampPlaster', '#F1EDE6', rough=0.45, coat=0.15),
    parapet=simple('ParapetPlaster', '#F2EEE8', rough=0.32, coat=0.25),
    walnut=simple('Walnut', '#5A3820', rough=0.3, coat=0.6),
    brass=simple('Brass', '#C8A46A', rough=0.28, metal=1.0),
    led=emit('WarmLED', '#FFC690', 9.0 if LIGHT == 'golden' else 5.0),
    led_soft=emit('WarmLEDSoft', '#FFC690', 4.0),
    bark=None,
    soil=simple('Soil', '#2E241C', rough=0.95),
    leaf=leaf_mat('Leaf', '#3E6426', '#7C9A3C'),
    shrub=leaf_mat('Shrub', '#2F5A26', '#5E8A3A'),
    frame=simple('Frame', '#2A211B', rough=0.4),
)
M['bark'] = bark_mat()
ART_COLS = ['#C98B5E', '#A3AE8A', '#D9CBB8', '#5B4636', '#8C2F39', '#1B2A49', '#E7DFD0', '#A68A6D']


def z_at(t):
    return PITCH * t / (2 * PI)


def polar(r, t, z):
    return Vector((-math.sin(t) * r, math.cos(t) * r, z))


# ------------------------------------------------------------------ helical ramp (one continuous sweep)
def ramp_mesh():
    # cross-section (r, dz): top deck -> parapet -> rounded soffit -> back to wall
    prof = [(R_WALL - 0.02, 0.0), (R_IN + 0.32, 0.0), (R_IN + 0.32, 0.92), (R_IN + 0.28, 1.0), (R_IN + 0.08, 1.02),
            (R_IN + 0.0, 0.95), (R_IN - 0.02, 0.2), (R_IN + 0.02, -0.25), (R_IN + 0.18, -0.52), (R_IN + 0.5, -0.66),
            (R_IN + 1.2, -0.72), (R_WALL - 0.02, -0.72)]
    N = int(TURNS * 220)
    bm = bmesh.new()
    rows = []
    for i in range(N + 1):
        t = TURNS * 2 * PI * i / N
        z = z_at(t)
        rows.append([bm.verts.new(polar(r, t, z + dz)) for r, dz in prof])
    n = len(prof)
    for i in range(N):
        for k in range(n):
            k2 = (k + 1) % n
            bm.faces.new((rows[i][k], rows[i][k2], rows[i + 1][k2], rows[i + 1][k]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('Ramp'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('Ramp', me); bpy.context.collection.objects.link(ob)
    # face materials: parapet faces (indices 1..6 of profile) marble, rest plaster
    me.materials.append(M['ramp']); me.materials.append(M['parapet'])
    for f in me.polygons:
        k = f.index % n if f.index < N * n else 0
        if 1 <= k <= 5:
            f.material_index = 1
    shade_smooth(ob, 50)
    # walnut handrail on the parapet, warm LEDs: under the soffit edge and a wash on the deck
    pts_h, pts_l, pts_w = [], [], []
    for i in range(0, N + 1, 2):
        t = TURNS * 2 * PI * i / N; z = z_at(t)
        pts_h.append(polar(R_IN + 0.18, t, z + 1.06))
        pts_l.append(polar(R_IN + 0.42, t, z - 0.70))
        pts_w.append(polar(R_IN + 0.36, t, z + 0.03))
    curve_obj('Handrail', pts_h, 0.055, M['walnut'], res=4, smooth=False)
    curve_obj('SoffitLED', pts_l, 0.025, M['led'], res=2, smooth=False)
    curve_obj('DeckLED', pts_w, 0.012, M['led_soft'], res=2, smooth=False)
    return ob


# ------------------------------------------------------------------ shell, floor, oculus
def shell():
    bpy.ops.mesh.primitive_cylinder_add(vertices=180, radius=R_WALL, depth=TOP + 0.4, end_fill_type='NOTHING', location=(0, 0, TOP / 2))
    w = bpy.context.active_object; w.name = 'Wall'; link(w, M['plaster'])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
    shade_smooth(w, 30)
    bpy.ops.mesh.primitive_circle_add(vertices=180, radius=R_WALL + 0.1, fill_type='NGON')
    f = bpy.context.active_object; f.name = 'Floor'; link(f, M['floor'])
    # ceiling: thick ring with an oculus and a stepped warm cove
    for (r_in, z0, th, mat) in ((OCULUS, TOP, 0.35, M['plaster']), (OCULUS + 0.55, TOP + 0.35, 0.35, M['plaster'])):
        bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=R_WALL + 0.1, depth=th, location=(0, 0, z0 + th / 2))
        c = bpy.context.active_object; link(c, mat)
        bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=r_in, depth=th + 0.2, location=(0, 0, z0 + th / 2))
        cut = bpy.context.active_object
        bo = c.modifiers.new('cut', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'
        bpy.context.view_layer.objects.active = c; bpy.ops.object.modifier_apply(modifier='cut')
        bpy.data.objects.remove(cut)
        shade_smooth(c, 30)
    curve_obj('OculusLED', [Vector((math.cos(a) * (OCULUS + 0.12), math.sin(a) * (OCULUS + 0.12), TOP + 0.33)) for a in [i / 120 * 2 * PI for i in range(120)]],
              0.03, M['led'], closed=True, res=2, smooth=False)
    curve_obj('OculusBrass', [Vector((math.cos(a) * (OCULUS + 0.02), math.sin(a) * (OCULUS + 0.02), TOP - 0.02)) for a in [i / 120 * 2 * PI for i in range(120)]],
              0.035, M['brass'], closed=True, res=3, smooth=False)
    # portal for clean daylight sampling
    ld = bpy.data.lights.new('portal', 'AREA'); ld.shape = 'DISK'; ld.size = 2 * (OCULUS + 0.55)
    ld.cycles.is_portal = True
    o = bpy.data.objects.new('Portal', ld); bpy.context.collection.objects.link(o); o.location = (0, 0, TOP + 0.72)


# ------------------------------------------------------------------ gallery frames along the ramp wall
def gallery():
    for i in range(12):
        t = 0.35 + i * (TURNS * 2 * PI - 0.7) / 11
        z = z_at(t) + 1.75
        c = polar(R_WALL - 0.04, t, z)
        bpy.ops.mesh.primitive_cube_add(size=1, location=c)
        fr = bpy.context.active_object; fr.scale = (1.25, 0.05, 0.9)
        fr.rotation_euler = (0, 0, t); link(fr, M['frame'])
        bpy.ops.mesh.primitive_plane_add(size=1, location=polar(R_WALL - 0.075, t, z))
        cv = bpy.context.active_object; cv.scale = (1.1, 0.76, 1); cv.rotation_euler = (PI / 2, 0, t)
        a, b = random.sample(ART_COLS, 2)
        m, nt, bs = principled(f'Art{i}')
        g = nt.nodes.new('ShaderNodeTexGradient'); tc = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(tc.outputs['Generated'], g.inputs['Vector'])
        crn = ramp(nt, [(0.2, a), (0.8, b)]); nt.links.new(g.outputs['Fac'], crn.inputs['Fac'])
        nt.links.new(crn.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.8
        link(cv, m)
        # small picture light
        ld = bpy.data.lights.new('pic', 'SPOT'); ld.energy = 25; ld.spot_size = math.radians(60); ld.spot_blend = 1
        ld.color = (1.0, 0.8, 0.6); ld.shadow_soft_size = 0.1
        o = bpy.data.objects.new('PicLight', ld); bpy.context.collection.objects.link(o)
        o.location = polar(R_WALL - 0.6, t, z + 0.9)
        o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()


# ------------------------------------------------------------------ tree and planter
def leaf_cluster(bm, center, radius, count, size):
    for _ in range(count):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 0.7)))
        if d.length == 0:
            continue
        p = center + d.normalized() * radius * (random.random() ** 0.5)
        n = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.3, 1))).normalized()
        u = n.orthogonal().normalized(); v = n.cross(u)
        s = size * random.uniform(0.7, 1.3)
        L, W = s, s * 0.45
        verts = [p - u * L * 0.5, p - u * L * 0.2 + v * W * 0.5, p + u * L * 0.2 + v * W * 0.45, p + u * L * 0.5, p + u * L * 0.2 - v * W * 0.45, p - u * L * 0.2 - v * W * 0.5]
        vs = [bm.verts.new(x) for x in verts]
        bm.faces.new(vs)


def tree():
    cd = bpy.data.curves.new('Branches', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = 1.0; cd.bevel_resolution = 3
    cd.use_fill_caps = True
    tips = []

    def add_seg(pts, radii):
        sp = cd.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for i, (p, r) in enumerate(zip(pts, radii)):
            sp.points[i].co = (*p, 1); sp.points[i].radius = r

    def grow(p, d, length, radius, depth):
        pts, radii = [p.copy()], [radius]
        steps = 4
        for s in range(1, steps + 1):
            d = (d + Vector((random.uniform(-0.18, 0.18), random.uniform(-0.18, 0.18), random.uniform(-0.05, 0.15)))).normalized()
            q = pts[-1] + d * (length / steps)
            h = Vector((q.x, q.y, 0)).length
            if h > 4.6:  # keep the canopy inside the well
                q.x *= 4.6 / h; q.y *= 4.6 / h
            pts.append(q); radii.append(radius * (1 - 0.35 * s / steps))
        add_seg(pts, radii)
        end = pts[-1]
        if depth == 0 or q.z > TOP - 1.2:
            tips.append(end); return
        kids = random.choice((2, 3, 3))
        for k in range(kids):
            ang = 2 * PI * k / kids + random.uniform(-0.5, 0.5)
            tilt = random.uniform(0.45, 0.85) if depth > 1 else random.uniform(0.6, 1.0)
            side = Vector((math.cos(ang), math.sin(ang), 0))
            nd = (d * math.cos(tilt) + side * math.sin(tilt)).normalized()
            nd.z = max(nd.z, 0.25); nd.normalize()
            grow(end, nd, length * random.uniform(0.66, 0.8), radius * 0.62, depth - 1)
        if depth <= 2:
            tips.append(end)

    base = Vector((0.0, 0.0, 0.45))
    grow(base, Vector((0.05, 0.0, 1.0)).normalized(), 4.6, 0.42, 5)
    ob = bpy.data.objects.new('Tree', cd); bpy.context.collection.objects.link(ob)
    cd.materials.append(M['bark'])
    shade_smooth(to_mesh(ob), 60)
    bm = bmesh.new()
    for tp in tips:
        leaf_cluster(bm, tp, 1.0, 560, 0.12)
    me = bpy.data.meshes.new('Leaves'); bm.to_mesh(me); bm.free()
    lo = bpy.data.objects.new('Leaves', me); bpy.context.collection.objects.link(lo); me.materials.append(M['leaf'])
    print('tree tips', len(tips), 'leaves', len(me.polygons))

    # raised marble planter with LED under the lip, soil, shrubs
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=2.6, depth=0.55, location=(0, 0, 0.275))
    p = bpy.context.active_object; link(p, M['parapet'])
    bv = p.modifiers.new('b', 'BEVEL'); bv.width = 0.06; bv.segments = 5
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=2.45, depth=0.05, location=(0, 0, 0.53))
    s = bpy.context.active_object; link(s, M['soil'])
    curve_obj('PlanterLED', [Vector((math.cos(a) * 2.66, math.sin(a) * 2.66, 0.03)) for a in [i / 100 * 2 * PI for i in range(100)]],
              0.02, M['led'], closed=True, res=2, smooth=False)
    bm = bmesh.new()
    for i in range(46):
        a = random.uniform(0, 2 * PI); r = random.uniform(0.7, 2.25)
        leaf_cluster(bm, Vector((math.cos(a) * r, math.sin(a) * r, random.uniform(0.75, 1.15))), random.uniform(0.3, 0.5), 150, 0.14)
    me = bpy.data.meshes.new('Shrubs'); bm.to_mesh(me); bm.free()
    so = bpy.data.objects.new('Shrubs', me); bpy.context.collection.objects.link(so); me.materials.append(M['shrub'])


# ------------------------------------------------------------------ golden-hour light
def lights():
    sc = bpy.context.scene
    wd = bpy.data.worlds.new('Sky'); sc.world = wd
    if not wd.node_tree:
        wd.use_nodes = True
    nt = wd.node_tree; bg = nt.nodes['Background']
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'
    try:
        sky.sun_elevation = math.radians(16 if LIGHT == 'golden' else 58); sky.sun_rotation = math.radians(210); sky.sun_disc = False
    except Exception as e:
        print('sky props', e)
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.35 if LIGHT == 'golden' else 1.0
    # low golden sun reaching in through the oculus onto the ramps
    if LIGHT == 'golden':
        ld = bpy.data.lights.new('Sun', 'SUN'); ld.energy = 20.0; ld.angle = math.radians(0.8); ld.color = (1.0, 0.74, 0.5)
        elev = 50
    else:
        ld = bpy.data.lights.new('Sun', 'SUN'); ld.energy = 16.0; ld.angle = math.radians(0.6); ld.color = (1.0, 0.96, 0.9)
        elev = 64
    o = bpy.data.objects.new('Sun', ld); bpy.context.collection.objects.link(o)
    o.rotation_euler = (math.radians(90 - elev), 0, math.radians(200))
    # soft warm fill (bounce of the plaster interior), kept low
    ld = bpy.data.lights.new('Fill', 'AREA'); ld.size = 8; ld.shape = 'DISK'
    ld.energy, ld.color = (900, (1.0, 0.86, 0.72)) if LIGHT == 'golden' else (1800, (0.96, 0.97, 1.0))
    o = bpy.data.objects.new('Fill', ld); bpy.context.collection.objects.link(o); o.location = (0, 0, TOP - 0.3)


ramp_mesh(); shell(); gallery(); tree(); lights()
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/rina3d/rina_atrium.blend')
print('saved atrium')
