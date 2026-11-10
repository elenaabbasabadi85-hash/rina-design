import bpy, math, sys
from mathutils import Vector
sys.path.insert(0, "/home/claude/rina3d")
from build_scene import srgb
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


