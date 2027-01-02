# Evening: a low sun from the left, sky from everywhere, then the picture is developed.
SUN = V((-.87, -.25, .41)).normalized()
lamp = bpy.data.lights.new('sun', 'SUN')
lamp.energy, lamp.color, lamp.angle = 3.3, (1, .64, .36), math.radians(1.4)
o = bpy.data.objects.new('sun', lamp)
o.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler()
bpy.context.scene.collection.objects.link(o)
def flood(x, y, r, power, color=(1, .93, .80), high=85):
    """A mast out of the picture throws its light on one place."""
    l = bpy.data.lights.new('flood', 'SPOT')
    at, to = bend(x - 34, y - 52, high), bend(x, y, 4)
    l.energy, l.color, l.shadow_soft_size = power * (at - to).length ** 2 * 4 * math.pi ** 2 / 4, color, 1.6
    l.spot_size, l.spot_blend = 2 * math.atan(r / (at - to).length), .55
    q = bpy.data.objects.new('flood', l)
    q.location, q.rotation_euler = at, (at - to).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(q)


P_ = float(OPT.get('flood', .45 if VIEW == 'nah' else 1))
for x_, y_, r_, k_ in ((4, -16, 27, 1.0), (98, 20, 34, .55), (-79, 48, 21, 1.1), (-49, -18, 37, .6), (52, 118, 38, .9), (88, 122, 26, .8), (60, -44, 24, .45)):
    flood(x_, y_, r_, k_ * 3.2 * P_)
w = bpy.data.worlds.new('evening')
bpy.context.scene.world = w
w.use_nodes = True
tr = w.node_tree
tr.nodes.clear()
new = lambda k: tr.nodes.new('ShaderNode' + k)
tc, sp, ra, bg, out = new('TexCoord'), new('SeparateXYZ'), new('ValToRGB'), new('Background'), new('OutputWorld')
tr.links.new(tc.outputs['Generated'], sp.inputs[0])
tr.links.new(sp.outputs[2], ra.inputs[0])
tr.links.new(ra.outputs[0], bg.inputs[0])
tr.links.new(bg.outputs[0], out.inputs[0])
stops = [(0, '#f2b98a'), (.08, '#f4c596'), (.25, '#c4b4c6'), (.5, '#86a3d0'), (1, '#587fc0')]
while len(ra.color_ramp.elements) < len(stops):
    ra.color_ramp.elements.new(.5)
for e, (at, c) in zip(ra.color_ramp.elements, stops):
    e.position, e.color = at, (*srgb(c), 1)
bg.inputs[1].default_value = .50
s = bpy.context.scene
s.render.engine = 'CYCLES'
cy = s.cycles
cy.device = 'CPU'
SAMPLES, WIDTH = int(OPT.get('samples', 32)), int(OPT.get('size', SIZE[0] // 2))
cy.samples, cy.use_adaptive_sampling, cy.adaptive_threshold = SAMPLES, True, .015
cy.use_denoising, cy.denoiser, cy.denoising_use_gpu = True, 'OPENIMAGEDENOISE', False
cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transparent_max_bounces, cy.transmission_bounces = 5, 3, 2, 12, 2
cy.sample_clamp_indirect, cy.caustics_reflective, cy.caustics_refractive = 5, False, False
s.render.film_transparent = True
s.render.use_compositing = s.render.use_sequencer = False
layer = bpy.context.view_layer
layer.use_pass_z = True
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = WIDTH, round(WIDTH * SIZE[1] / SIZE[0]), 100
s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(s.render.image_settings, 'media_type') else s.render.image_settings.media_type
s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
s.render.image_settings.color_depth = '32'
s.view_settings.view_transform = 'Raw'
raw = os.path.abspath(OUT).replace('.png', '.exr')
s.render.filepath = raw
json.dump({'size': SIZE, 'signs': SIGNS, 'spots': SPOTS, 'count': COUNT, 'horizon': HORIZON}, open(raw.replace('.exr', '.json'), 'w'), indent=1)
print('COUNT', COUNT, 'objects', len(bpy.data.objects), 'ready', round(time.time() - T0))
if 'dry' not in OPT:
    bpy.ops.render.render(write_still=True)
    print('RENDERED', round(time.time() - T0))
    exec(open(os.path.join(HERE, 'develop.py'), encoding='utf8').read())
