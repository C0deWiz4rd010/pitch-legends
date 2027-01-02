# ---------------------------------------------------------------- the same model for the browser test (runs inside world.py with export=1)
def export(folder):
    os.makedirs(folder, exist_ok=True); deps = bpy.context.evaluated_depsgraph_get(); blob, parts, at = open(f'{folder}/model.bin', 'wb'), [], 0
    def put(a):
        nonlocal at
        a = np.ascontiguousarray(a); b = a.tobytes(); b += b'\0' * (-len(b) % 4); blob.write(b); q = [at, a.size]; at += len(b); return q
    def one(o, split=False, ratio=1.0):
        if ratio < 1: m = o.modifiers.new('less', 'DECIMATE'); m.ratio = ratio; bpy.context.view_layer.update()
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); n, t = len(me.vertices), len(me.loop_triangles)
        if t == 0: return None
        v = np.zeros(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); idx = np.zeros(t * 3, np.int32); me.loop_triangles.foreach_get('vertices', idx); loops = np.zeros(t * 3, np.int32); me.loop_triangles.foreach_get('loops', loops); tint = None; uv = None
        a = me.attributes.get('tint')
        if a and a.domain == 'POINT' and a.data_type == 'FLOAT_COLOR': tint = np.zeros(n * 4, np.float32); a.data.foreach_get('color', tint); tint = tint.reshape(-1, 4)[:, :3]
        if me.uv_layers: u = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); lv = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); uv = np.zeros((n, 2), np.float32); uv[lv] = u
        if split: c = np.zeros(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', c); nor = c.reshape(-1, 3)[loops]; v = v[idx]; idx = np.arange(len(v), dtype=np.int32)
        else: nor = np.zeros(n * 3, np.float32); me.vertices.foreach_get('normal', nor); nor = nor.reshape(-1, 3)
        q = dict(material=me.materials[0].name.split('.0')[0], smooth=bool(me.polygons[0].use_smooth), tris=t, pos=put(v.astype(np.float32)), nor=put((np.clip(nor, -1, 1) * 127).astype(np.int8)), idx=put(idx.astype(np.uint32)))
        if tint is not None: q['tint'] = put((np.clip(tint, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)); q['strong'] = float(max(tint.max(), 1))
        if tint is not None and q['strong'] > 1: q['tint'] = put((np.clip(tint / q['strong'], 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
        if uv is not None: q['uv'] = put(uv)
        e.to_mesh_clear(); return q
    trees_ = {}
    for o in list(COL.objects):
        if o.type != 'MESH': continue
        if o.name.startswith('tree'): trees_.setdefault(o.data.name, []).append(o); continue
        q = one(o, split=o.data.materials and o.data.materials[0].name == 'man')
        if q: parts.append(q)
    for group in trees_.values():
        m = np.array([np.array(o.matrix_world).T.ravel() for o in group], np.float32); q = one(group[0], ratio=.14 if len(group[0].data.polygons) > 3000 else 1.0); q['at'] = put(m); parts.append(q)
    blob.close(); g = bpy.data.images['ground']; a = np.zeros(NX * NY * 4, np.float32); g.pixels.foreach_get(a); a = a.reshape(NY, NX, 4); a[..., :3] = np.clip(a[..., :3], 0, 1) ** (1 / 2.2); i = bpy.data.images.new('g8', NX, NY); i.pixels.foreach_set(a.ravel()); i.filepath_raw = f'{folder}/ground.png'; i.file_format = 'PNG'; i.save()
    json.dump(dict(cam=C, parts=parts, tris=sum(q['tris'] * (q['at'][1] // 16 if 'at' in q else 1) for q in parts)), open(f'{folder}/model.json', 'w')); print('EXPORT', at // 1048576, 'MB', len(parts), 'parts', flush=True)
