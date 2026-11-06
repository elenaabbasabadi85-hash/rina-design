import bpy, sys, math, time
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
view = argv[0] if argv else 'welcome'
W = int(argv[1]) if len(argv) > 1 else 640
SAMPLES = int(argv[2]) if len(argv) > 2 else 32
out = argv[3] if len(argv) > 3 else f'/home/claude/rina3d/out/{view}.png'

import os
bpy.ops.wm.open_mainfile(filepath=os.environ.get('BLEND', '/home/claude/rina3d/rina_interior.blend'))
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
sc.cycles.max_bounces = 6
sc.cycles.glossy_bounces = 3
sc.cycles.transmission_bounces = 2
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.render.resolution_x = W
sc.render.resolution_y = int(W * 9 / 16)
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = float(os.environ.get('EXPO', '-0.9'))
sc.render.filepath = out

# simple bloom-ish glare via compositor is skipped (done in web); keep render clean
VIEWS = {
    # name: (location, yaw_deg (0 = +Y towards sign), pitch_deg, lens_mm)
    'welcome': ((0, -0.4, 1.25), 0, 3, 20),
    'questions': ((0, 0, 1.25), -90, 3, 20),
    'portfolio': ((0, 0, 1.25), 180, 3, 20),
    'estimate': ((0, 0, 1.25), 90, 3, 20),
    'ceiling': ((0, 0, 1.3), 30, 55, 16),
    'hero': ((0.4, -2.2, 1.35), 0, 9, 15),
    'overview': ((4.2, -4.2, 3.6), -45, -30, 16),
}
loc, yaw, pitch, lens = VIEWS[view]
cd = bpy.data.cameras.new('cam'); cd.lens = lens
cam = bpy.data.objects.new('cam', cd); bpy.context.collection.objects.link(cam)
cam.location = loc
# camera looks down -Z; rotate to look along +Y then yaw/pitch
cam.rotation_euler = (math.radians(90 + pitch), 0, math.radians(-yaw))
sc.camera = cam
t = time.time()
bpy.ops.render.render(write_still=True)
print('RENDER_SECONDS', round(time.time() - t, 1))
