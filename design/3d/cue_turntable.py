"""Cue speaker and plug: parametric model and turntable renders.

blender -b -P design/3d/cue_turntable.py -- --out ~/Developer/cue-render [--ways sand,chalk,charcoal]
  [--what speaker,plug] [--frames 72] [--only 0,18] [--samples 128] [--scale 1] [--save file.blend]
Writes <out>/<way>/<what>/NN.png (RGBA, transparent background). Frame 0 faces the camera;
each frame turns the object 360/frames degrees, front moving to the viewer's right.
"""
import bpy, bmesh, math, os, sys, time
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


OUT = os.path.abspath(os.path.expanduser(arg('--out', 'render')))
FRAMES = int(arg('--frames', '72'))
ONLY = [int(x) for x in arg('--only', '').split(',') if x != '']
SAMPLES = int(arg('--samples', '128'))
WAYS_SEL = arg('--ways', 'sand,chalk,charcoal').split(',')
WHAT = arg('--what', 'speaker,plug').split(',')
SCALE = float(arg('--scale', '1'))
SAVE = arg('--save', '')
MM = 0.001

WAYS = {
    'sand': {'fabric': '#cdbc9c', 'oak': '#c99a55'},
    'chalk': {'fabric': '#e9e5dc', 'oak': '#d0a560'},
    'charcoal': {'fabric': '#4a4845', 'oak': '#bd8c4c'},
}

# Speaker (mm): body plan, heights from the floor
SP = dict(w=278, d=148, r=44, foot_h=5, foot_inset=12, body_h=145, body_r_top=2.5, body_r_bot=20,
          gap=2.5, top_w=282, top_d=152, top_r=46, top_h=20, top_r_edge=6,
          dial_x=88, dial_y=4, dial_r=20, dial_depth=3, bar_w=56, bar_h=2.6, bar_z=30)
# Plug (mm): front faces -Y
PL = dict(w=64, h=64, d=22, r=16, r_front=3, r_back=2, face=57, face_r=13, bar_w=17, bar_z=-18)


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def rgba(c, k=1.0):
    return (c[0] * k, c[1] * k, c[2] * k, 1.0)


# ---------- scene ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for t in ('METAL', 'OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try:
        prefs.compute_device_type = t
        prefs.get_devices()
        if any(d.type == t for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == t
            scene.cycles.device = 'GPU'
            break
    except TypeError:
        pass
ENGINE = arg('--engine', 'cycles')
if ENGINE == 'eevee':
    scene.render.engine = next(e for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE') if e in {i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items})
    scene.eevee.taa_render_samples = SAMPLES
    scene.eevee.use_raytracing = True
    scene.eevee.use_shadows = True
    scene.eevee.ray_tracing_options.resolution_scale = '1'
    scene.eevee.fast_gi_method = 'GLOBAL_ILLUMINATION'
scene.cycles.samples = SAMPLES
scene.cycles.adaptive_threshold = 0.03
scene.cycles.denoising_use_gpu = True
scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.transmission_bounces = 2
scene.cycles.transparent_max_bounces = 4
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.use_persistent_data = True
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.compression = 15
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.0

world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.86, 0.82, 0.77, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.18


# ---------- geometry ----------
def rounded_box(name, w, d, h, r_plan, r_max=0.0, r_min=0.0, axis='Z', seg=28, seg2=10):
    """Box w(x) d(y) h(z) in mm, edges along `axis` rounded by r_plan, the two end loops by r_max/r_min."""
    ax = 'XYZ'.index(axis)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w * MM
        v.co.y *= d * MM
        v.co.z *= h * MM

    def along(e):
        dv = e.verts[1].co - e.verts[0].co
        return abs(dv[ax]) > 1e-9 and all(abs(dv[i]) < 1e-9 for i in range(3) if i != ax)

    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if along(e)], offset=r_plan * MM, segments=seg,
                    profile=0.5, affect='EDGES', clamp_overlap=True)
    for r, pick in ((r_max, max), (r_min, min)):
        if r <= 0:
            continue
        lvl = pick(v.co[ax] for v in bm.verts)
        es = [e for e in bm.edges if all(abs(v.co[ax] - lvl) < 1e-7 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=es, offset=r * MM, segments=seg2, profile=0.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    ob.modifiers.new('wn', 'WEIGHTED_NORMAL').keep_sharp = True
    return ob


def poly_mesh(name, polys, thick):
    """Flat polygons (lists of (x, y) mm) extruded by thick mm along +Z."""
    bm = bmesh.new()
    for pts in polys:
        vs = [bm.verts.new((x * MM, y * MM, 0)) for x, y in pts]
        f = bm.faces.new(vs)
        r = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
            v.co.z += thick * MM
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def place(ob, parent, x=0, y=0, z=0):
    ob.location = (x * MM, y * MM, z * MM)
    ob.parent = parent
    return ob


# ---------- materials ----------
def weave_maps(n=40, px=26, seed=7):
    """Tileable plain weave: albedo variation (heathered, slubbed threads) and height."""
    N = n * px
    t = (np.arange(N) + 0.5) / px
    X, Y = np.meshgrid(t, t)
    i = np.floor(X).astype(int)
    j = np.floor(Y).astype(int)
    fx, fy = X - i, Y - j

    def prof(f):
        return np.sqrt(np.clip(1 - ((f - 0.5) / 0.47) ** 2, 0, 1))

    hw = prof(fx) * (0.55 + 0.45 * np.cos(np.pi * (Y - 0.5) + np.pi * i))
    hf = prof(fy) * (0.55 - 0.45 * np.cos(np.pi * (X - 0.5) + np.pi * j))
    rng = np.random.default_rng(seed)
    u = np.arange(N) / N

    def slubs():
        s = np.zeros((n, N))
        for f in range(1, 9):
            s += (rng.normal(0, 1, (n, 1)) / f) * np.sin(2 * np.pi * (f * u[None, :] + rng.random((n, 1))))
        return s

    tw, tf = rng.uniform(0.62, 1.2, n), rng.uniform(0.62, 1.2, n)
    sw, sf = slubs(), slubs()
    rows, cols = np.arange(N)[:, None], np.arange(N)[None, :]
    warp_top = hw >= hf
    tone = np.where(warp_top, tw[i % n] * (1 + 0.09 * sw[i % n, rows]), tf[j % n] * (1 + 0.09 * sf[j % n, cols]))
    h = np.maximum(hw, hf)
    alb = tone * (0.38 + 0.62 * np.clip(h, 0, 1) ** 0.55)
    alb *= 1 + rng.normal(0, 0.025, (N, N))
    return alb.astype(np.float32), h.astype(np.float32), n


def float_image(name, arr):
    N = arr.shape[0]
    img = bpy.data.images.new(name, N, N, float_buffer=True, alpha=False)
    px = np.empty((N, N, 4), np.float32)
    px[..., 0] = px[..., 1] = px[..., 2] = arr
    px[..., 3] = 1
    img.pixels.foreach_set(px.ravel())
    os.makedirs(OUT, exist_ok=True)
    img.filepath_raw = os.path.join(OUT, name + '.exr')
    img.file_format = 'OPEN_EXR'
    img.save()
    img.colorspace_settings.name = 'Non-Color'
    return img


ALB, HGT, NTH = weave_maps()
IMG_ALB, IMG_HGT = float_image('weave_albedo', ALB), float_image('weave_height', HGT)
PITCH = 1.15  # mm per thread


def nodes_of(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return nt, out


def fabric_material():
    mat = bpy.data.materials.new('fabric')
    nt, out = nodes_of(mat)
    N, L = nt.nodes, nt.links
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = [1 / (NTH * PITCH * MM)] * 3
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    ta, th = N.new('ShaderNodeTexImage'), N.new('ShaderNodeTexImage')
    for tnode, img in ((ta, IMG_ALB), (th, IMG_HGT)):
        tnode.image = img
        tnode.projection = 'BOX'
        tnode.projection_blend = 0.35
        tnode.interpolation = 'Cubic'
        L.new(mp.outputs['Vector'], tnode.inputs['Vector'])
    base = N.new('ShaderNodeRGB')
    base.name = 'base'
    m1 = N.new('ShaderNodeMix')
    m1.data_type = 'RGBA'
    m1.blend_type = 'MULTIPLY'
    m1.inputs['Factor'].default_value = 1
    L.new(base.outputs[0], m1.inputs['A'])
    L.new(ta.outputs['Color'], m1.inputs['B'])
    # soft mottling, like heathered linen
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 22
    nz.inputs['Detail'].default_value = 5
    nz.inputs['Roughness'].default_value = 0.6
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    mr = N.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.35
    mr.inputs['From Max'].default_value = 0.65
    mr.inputs['To Min'].default_value = 0.84
    mr.inputs['To Max'].default_value = 1.08
    L.new(nz.outputs['Fac'], mr.inputs['Value'])
    m2 = N.new('ShaderNodeMix')
    m2.data_type = 'RGBA'
    m2.blend_type = 'MULTIPLY'
    m2.inputs['Factor'].default_value = 1
    L.new(m1.outputs['Result'], m2.inputs['A'])
    cmb = N.new('ShaderNodeCombineXYZ')
    for k in 'XYZ':
        L.new(mr.outputs['Result'], cmb.inputs[k])
    L.new(cmb.outputs[0], m2.inputs['B'])
    bsdf = N.new('ShaderNodeBsdfPrincipled')
    L.new(m2.outputs['Result'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.93
    bsdf.inputs['Specular IOR Level'].default_value = 0.25
    bsdf.inputs['Sheen Weight'].default_value = 0.45
    bsdf.inputs['Sheen Roughness'].default_value = 0.45
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 1.0
    bump.inputs['Distance'].default_value = 0.0005
    L.new(th.outputs['Color'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    L.new(bsdf.outputs[0], out.inputs['Surface'])
    return mat


def oak_material(name, dark=1.0, rough=0.42):
    mat = bpy.data.materials.new(name)
    nt, out = nodes_of(mat)
    N, L = nt.nodes, nt.links
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], sep.inputs[0])
    yz = N.new('ShaderNodeMath')
    yz.operation = 'ADD'
    L.new(sep.outputs['Y'], yz.inputs[0])
    L.new(sep.outputs['Z'], yz.inputs[1])
    xs = N.new('ShaderNodeMath')
    xs.operation = 'MULTIPLY'
    xs.inputs[1].default_value = 0.05
    L.new(sep.outputs['X'], xs.inputs[0])
    cv = N.new('ShaderNodeCombineXYZ')
    L.new(xs.outputs[0], cv.inputs['X'])
    L.new(yz.outputs[0], cv.inputs['Y'])
    wave = N.new('ShaderNodeTexWave')
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'Y'
    wave.inputs['Scale'].default_value = 130
    wave.inputs['Distortion'].default_value = 3
    wave.inputs['Detail'].default_value = 4
    wave.inputs['Detail Scale'].default_value = 1.4
    L.new(cv.outputs[0], wave.inputs['Vector'])
    cv2 = N.new('ShaderNodeCombineXYZ')
    xs2 = N.new('ShaderNodeMath')
    xs2.operation = 'MULTIPLY'
    xs2.inputs[1].default_value = 0.025
    L.new(sep.outputs['X'], xs2.inputs[0])
    L.new(xs2.outputs[0], cv2.inputs['X'])
    L.new(yz.outputs[0], cv2.inputs['Y'])
    streak = N.new('ShaderNodeTexNoise')
    streak.inputs['Scale'].default_value = 420
    streak.inputs['Detail'].default_value = 6
    L.new(cv2.outputs[0], streak.inputs['Vector'])
    mix = N.new('ShaderNodeMix')
    mix.inputs['Factor'].default_value = 0.45
    L.new(wave.outputs['Fac'], mix.inputs['A'])
    L.new(streak.outputs['Fac'], mix.inputs['B'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.name = 'ramp'
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[1].position = 0.78
    L.new(mix.outputs['Result'], ramp.inputs['Fac'])
    bsdf = N.new('ShaderNodeBsdfPrincipled')
    L.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Coat Weight'].default_value = 0.12
    bsdf.inputs['Coat Roughness'].default_value = 0.35
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.06
    bump.inputs['Distance'].default_value = 0.0003
    L.new(mix.outputs['Result'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    L.new(bsdf.outputs[0], out.inputs['Surface'])
    mat['dark'] = dark
    return mat


def flat_material(name, color, rough=0.8):
    mat = bpy.data.materials.new(name)
    nt, out = nodes_of(mat)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = rough
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    return mat


def glow_material(name, strength):
    mat = bpy.data.materials.new(name)
    nt, out = nodes_of(mat)
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (1.0, 0.94, 0.84, 1)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], out.inputs['Surface'])
    return mat


M_FAB = fabric_material()
M_OAK = oak_material('oak')
M_INK = oak_material('oak_ink', dark=0.5, rough=0.6)
M_FOOT = flat_material('foot', (0.11, 0.095, 0.085, 1), 0.85)
M_SEAM = glow_material('seam', 3.5)
M_BAR = glow_material('bar', 7.0)


def apply_way(way):
    c = WAYS[way]
    M_FAB.node_tree.nodes['base'].outputs[0].default_value = rgba(lin(c['fabric']))
    oak = lin(c['oak'])
    for m in (M_OAK, M_INK):
        k = m['dark']
        els = m.node_tree.nodes['ramp'].color_ramp.elements
        els[0].color = rgba(oak, 1.12 * k)
        els[1].color = rgba(oak, 0.72 * k)


def setmat(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    return ob


# ---------- speaker ----------
speaker = bpy.data.objects.new('speaker', None)
scene.collection.objects.link(speaker)
s = SP
z_body0 = s['foot_h']
z_top0 = z_body0 + s['body_h'] + s['gap']
z_top = z_top0 + s['top_h']
place(setmat(rounded_box('foot', s['w'] - 2 * s['foot_inset'], s['d'] - 2 * s['foot_inset'], s['foot_h'] + 2,
                         s['r'] - s['foot_inset'], 0, 1.5), M_FOOT), speaker, z=(s['foot_h'] + 2) / 2)
place(setmat(rounded_box('body', s['w'], s['d'], s['body_h'], s['r'], s['body_r_top'], s['body_r_bot']), M_FAB),
      speaker, z=z_body0 + s['body_h'] / 2)
place(setmat(rounded_box('seam', s['w'] - 4, s['d'] - 4, s['gap'] + 1, s['r'] - 2), M_SEAM),
      speaker, z=z_body0 + s['body_h'] + s['gap'] / 2)
top = place(setmat(rounded_box('top', s['top_w'], s['top_d'], s['top_h'], s['top_r'], s['top_r_edge'],
                               s['top_r_edge'] * 0.6), M_OAK), speaker, z=z_top0 + s['top_h'] / 2)
dish_R = (s['dial_r'] ** 2 + s['dial_depth'] ** 2) / (2 * s['dial_depth'])
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=dish_R * MM,
                                     location=(s['dial_x'] * MM, s['dial_y'] * MM, (z_top - s['dial_depth'] + dish_R) * MM))
cutter = bpy.context.active_object
cutter.name = 'dish_cutter'
bpy.ops.object.shade_smooth()
cutter.hide_render = True
cutter.hide_viewport = True
cutter.parent = speaker
boo = top.modifiers.new('dish', 'BOOLEAN')
boo.operation = 'DIFFERENCE'
boo.solver = 'EXACT'
boo.object = cutter
top.modifiers.move(top.modifiers.find('dish'), 0)

ticks = []
for k in range(60):
    a = 2 * math.pi * k / 60
    long_ = k % 5 == 0
    r0, r1, hw = 23.6, 27.2 if long_ else 25.8, 0.32
    ca, sa = math.cos(a), math.sin(a)
    pts = [(r0, -hw), (r1, -hw), (r1, hw), (r0, hw)]
    ticks.append([(x * ca - y * sa, x * sa + y * ca) for x, y in pts])
place(setmat(poly_mesh('ticks', ticks, 0.16), M_INK), speaker, s['dial_x'], s['dial_y'], z_top - 0.08)
icon = [[(-2.4, -1.4), (-0.4, 0), (-2.4, 1.4)], [(0.5, -1.3), (1.1, -1.3), (1.1, 1.3), (0.5, 1.3)],
        [(1.7, -1.3), (2.3, -1.3), (2.3, 1.3), (1.7, 1.3)]]
place(setmat(poly_mesh('icon', icon, 0.16), M_INK), speaker, s['dial_x'], s['dial_y'], z_top - s['dial_depth'] - 0.06)
place(setmat(rounded_box('bar', s['bar_w'], 1.2, s['bar_h'], s['bar_h'] / 2 - 0.05, axis='Y'), M_BAR),
      speaker, y=-s['d'] / 2 + 0.3, z=z_body0 + s['bar_z'])

catcher = bpy.data.objects.new('floor', bpy.data.meshes.new('floor'))
bmf = bmesh.new()
bmesh.ops.create_grid(bmf, x_segments=1, y_segments=1, size=1.5)
bmf.to_mesh(catcher.data)
bmf.free()
scene.collection.objects.link(catcher)
catcher.is_shadow_catcher = True

# ---------- plug ----------
plug = bpy.data.objects.new('plug', None)
scene.collection.objects.link(plug)
p = PL
place(setmat(rounded_box('plug_shell', p['w'], p['d'], p['h'], p['r'], p['r_back'], p['r_front'], axis='Y',
                         seg=20, seg2=8), M_OAK), plug)
yf = -p['d'] / 2
place(setmat(rounded_box('plug_face', p['face'], 1.6, p['face'], p['face_r'], 0, 0.7, axis='Y', seg=20, seg2=4),
             M_FAB), plug, y=yf - 0.3)
place(setmat(rounded_box('plug_bar', p['bar_w'], 1.0, 1.6, 0.75, axis='Y'), M_BAR), plug, y=yf - 0.95, z=p['bar_z'])


# ---------- camera and lights ----------
def look(ob, target):
    ob.rotation_euler = (target - ob.location).to_track_quat('-Z', 'Y').to_euler()


cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 85
cam.data.sensor_fit = 'HORIZONTAL'
cam.data.sensor_width = 36
RIG = [  # offset from target (m, at 1 m camera distance), size, watts
    ((-0.95, -1.05, 1.05), 1.1, 70),
    ((1.35, -0.85, 0.35), 1.3, 18),
    ((0.1, 0.45, 1.45), 1.0, 30),
    ((0.85, 1.2, 0.55), 0.7, 28),
]
lights = []
for i, (off, size, w) in enumerate(RIG):
    L_ = bpy.data.lights.new('l%d' % i, 'AREA')
    L_.shape = 'DISK'
    ob = bpy.data.objects.new('l%d' % i, L_)
    scene.collection.objects.link(ob)
    lights.append((ob, Vector(off), size, w))


def frame_for(what):
    if what == 'speaker':
        target, dist, elev, res = Vector((0, 0, 0.088)), 1.04, 15, (1600, 1100)
    else:
        target, dist, elev, res = Vector((0, 0, 0)), 0.25, 6, (800, 800)
    e = math.radians(elev)
    cam.location = target + Vector((0, -math.cos(e), math.sin(e))) * dist
    look(cam, target)
    for ob, off, size, w in lights:
        ob.location = target + off * dist
        ob.data.size = size * dist
        ob.data.energy = w * dist * dist
        look(ob, target)
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = int(100 * SCALE)
    for root, name in ((speaker, 'speaker'), (plug, 'plug')):
        for ob in [root] + list(root.children_recursive):
            if ob.name != 'dish_cutter':
                ob.hide_render = name != what
    catcher.hide_render = what != 'speaker' or ENGINE == 'eevee'


if SAVE:
    apply_way(WAYS_SEL[0])
    frame_for(WHAT[0])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.expanduser(SAVE)))

for way in WAYS_SEL:
    apply_way(way)
    for what in WHAT:
        frame_for(what)
        root = speaker if what == 'speaker' else plug
        for i in (ONLY or range(FRAMES)):
            root.rotation_euler = (0, 0, 2 * math.pi * i / FRAMES)
            scene.render.filepath = os.path.join(OUT, way, what, '%02d.png' % i)
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print('rendered', way, what, i, '%.1fs' % (time.time() - t0), scene.cycles.device, flush=True)
