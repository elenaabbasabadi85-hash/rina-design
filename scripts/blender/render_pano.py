"""Equirectangular panorama from the seated eye point.
usage: python3 render_pano.py -- WIDTH SAMPLES OUT [tile_index tile_count]
Tiles split the image into horizontal bands so each call stays short.
"""
import bpy, sys, math, time

argv = sys.argv[sys.argv.index('--') + 1:]
W = int(argv[0]); SAMPLES = int(argv[1]); out = argv[2]
ti = int(argv[3]) if len(argv) > 3 else 0
tn = int(argv[4]) if len(argv) > 4 else 1

import os
bpy.ops.wm.open_mainfile(filepath=os.environ.get('BLEND', '/home/claude/rina3d/rina_interior.blend'))
sc = bpy.context.scene
for n in ('Chair','ChairNeon'):
    o = bpy.data.objects.get(n)
    if o: o.hide_render = True
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.02
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.cycles.diffuse_bounces = 3
sc.cycles.sample_clamp_indirect = 8
sc.cycles.glossy_bounces = 3
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.render.resolution_x = W
sc.render.resolution_y = W // 2
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = float(os.environ.get('EXPO', '-0.9'))
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = out
if tn > 1:
    sc.render.use_border = True
    sc.render.use_crop_to_border = True
    sc.render.border_min_x = 0
    sc.render.border_max_x = 1
    # tile 0 = top band
    sc.render.border_max_y = 1 - ti / tn
    sc.render.border_min_y = 1 - (ti + 1) / tn

cd = bpy.data.cameras.new('pano')
cd.type = 'PANO'
cd.panorama_type = 'EQUIRECTANGULAR'
cam = bpy.data.objects.new('pano', cd)
bpy.context.collection.objects.link(cam)
cam.location = tuple(float(v) for v in os.environ.get('CAMLOC', '0,0,1.2').split(','))
# equirect centre column looks along camera -Z; aim it at +Y (welcome wall)
cam.rotation_euler = (math.radians(90), 0, 0)
sc.camera = cam
t = time.time()
bpy.ops.render.render(write_still=True)
print('RENDER_SECONDS', round(time.time() - t, 1))
