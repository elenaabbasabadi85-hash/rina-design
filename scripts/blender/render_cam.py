"""usage: python3 render_cam.py -- BLEND OUT W SAMPLES 'x,y,z' 'tx,ty,tz' LENS [EXPO]"""
import bpy, sys, time
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
blend, out, W, spp = a[0], a[1], int(a[2]), int(a[3])
loc = Vector([float(v) for v in a[4].split(',')]); tgt = Vector([float(v) for v in a[5].split(',')])
lens = float(a[6]); expo = float(a[7]) if len(a) > 7 else 0.0
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.03
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.cycles.sample_clamp_indirect = 8
sc.render.resolution_x = W; sc.render.resolution_y = int(W * 9 / 16)
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = expo
sc.render.filepath = out
cd = bpy.data.cameras.new('cam'); cd.lens = lens
cam = bpy.data.objects.new('cam', cd); bpy.context.collection.objects.link(cam)
cam.location = loc
cam.rotation_euler = (tgt - loc).to_track_quat('-Z', 'Y').to_euler()
sc.camera = cam
t = time.time(); bpy.ops.render.render(write_still=True)
print('RENDER_SECONDS', round(time.time() - t, 1))
