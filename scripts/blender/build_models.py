"""Membuat semua model GLB Family Game Hub dengan Blender (modul `bpy`).

    pip install bpy            # atau: blender -b -P scripts/blender/build_models.py
    python scripts/blender/build_models.py

Aturan aset:
- Tanpa tekstur gambar. Tiap titik menunjuk satu kotak palet (UV), jadi warna diganti
  dari JavaScript dan satu objek cukup satu material (satu draw call).
- Blender memakai Z ke atas dan wajah ke -Y; ekspor glTF menjadi Y ke atas dan wajah ke +Z.
"""
import math, os, sys
import bpy
from mathutils import Matrix, Vector

OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/assets/models"))
PAL = 16  # jumlah kotak palet; urutannya sama dengan public/js/core/palette.js
SKIN, HAIR, SHIRT, PANTS, SHOES, ACCENT, WHITE, DARK, PINK, METAL, GLASS, WOOD, LEAF, LEAF2, STONE, GOLD = range(PAL)
rad = math.radians


class Geo:
    """Kumpulan titik + sisi + indeks palet + bobot tulang."""
    def __init__(self): self.v, self.f, self.c, self.w, self.flat, self.t, self.meat, self.fuse, self.paint = [], [], [], [], set(), [], set(), False, []  # t: (ujung, lambaian) tiap titik; meat: sisi kulit yang dilebur menjadi satu;  flat: nomor sisi yang bersudut tegas

    def add(self, verts, faces, color, weight=None):
        o = len(self.v)
        self.v += [tuple(p) for p in verts]; self.t += [(0.0, 0.0)] * len(verts)
        self.w += [weight(Vector(p)) if callable(weight) else weight for p in verts]
        for f in faces: self.f.append(tuple(i + o for i in f)); self.c.append(color)
        return self

    def grid(self, rows, color, weight=None, close=True, cap0=None, cap1=None):
        """Permukaan dari deretan cincin titik; ujungnya bisa ditutup satu titik."""
        n, verts, faces = len(rows[0]), [p for r in rows for p in r], []
        m = n if close else n - 1
        for r in range(len(rows) - 1):
            for i in range(m):
                a, b = r * n + i, r * n + (i + 1) % n
                faces.append((a, b, b + n, a + n))
        if cap0 is not None: verts.append(cap0); k = len(verts) - 1; faces += [(k, (i + 1) % n, i) for i in range(m)]
        if cap1 is not None: verts.append(cap1); k = len(verts) - 1; o = (len(rows) - 1) * n; faces += [(k, o + i, o + (i + 1) % n) for i in range(m)]
        return self.add(verts, faces, color, weight)

    def ball(self, c, r, color, weight=None, seg=12, rings=8, rot=None):
        r = (r, r, r) if isinstance(r, (int, float)) else r
        M = rot or Matrix.Identity(3); c = Vector(c)
        P = lambda t, a: c + M @ Vector((r[0] * math.sin(t) * math.cos(a), r[1] * math.sin(t) * math.sin(a), r[2] * math.cos(t)))
        rows = [[P(math.pi * (k + 1) / rings, 2 * math.pi * i / seg) for i in range(seg)] for k in range(rings - 1)]
        return self.grid(rows[::-1], color, weight, cap0=P(math.pi, 0), cap1=P(0, 0))

    def shell(self, c, r, theta, color, weight=None, seg=18, rings=6):
        """Tempurung (rambut, topi): theta(a) = batas bawah tiap arah; a=0 di +X, -90 derajat = depan."""
        c = Vector(c)
        P = lambda t, a, s=1: c + Vector((r[0] * s * math.sin(t) * math.cos(a), r[1] * s * math.sin(t) * math.sin(a), r[2] * s * math.cos(t)))
        A = [2 * math.pi * i / seg for i in range(seg)]
        rows = [[P(theta(a), a, 0.9) for a in A]] + [[P(theta(a) * k / rings, a) for a in A] for k in range(rings, 0, -1)]
        return self.grid(rows, color, weight, cap1=P(0, 0))

    def tube(self, pts, radii, color, weight=None, seg=9, flat=1.0):
        pts = [Vector(p) for p in pts]; rows = []
        up = Vector((1, 0, 0)) if abs((pts[-1] - pts[0]).normalized().x) < 0.8 else Vector((0, 1, 0))
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); s = (up - d * up.dot(d)).normalized(); t = d.cross(s)
            rows.append([p + s * math.cos(2 * math.pi * k / seg) * radii[i] + t * math.sin(2 * math.pi * k / seg) * radii[i] * flat for k in range(seg)])
        return self.grid(rows, color, weight, cap0=pts[0], cap1=pts[-1])

    def torus(self, c, R, r, color, weight=None, axis="X", seg=20, side=8, sx=1.0):
        rows = []; c = Vector(c)
        for i in range(seg + 1):
            a = 2 * math.pi * i / seg; row = []
            for k in range(side):
                b = 2 * math.pi * k / side; q = R + r * math.cos(b); h = r * math.sin(b) * sx
                p = {"X": (h, q * math.cos(a), q * math.sin(a)), "Y": (q * math.cos(a), -h, q * math.sin(a)), "Z": (q * math.cos(a), q * math.sin(a), h)}[axis]
                row.append(c + Vector(p))
            rows.append(row)
        return self.grid(rows, color, weight)

    def box(self, c, s, color, weight=None, bevel=0.03, rot=None, taper=1.0):
        """Kotak bersudut tumpul memakai bevel Blender."""
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: k = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * s[0] * k, v.co.y * s[1] * k, v.co.z * s[2]))
        if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(s) * 0.45), segments=2, affect="EDGES", profile=0.5)
        M = rot or Matrix.Identity(3); bm.verts.index_update()
        vs = [Vector(c) + M @ v.co for v in bm.verts]; fs = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
        return self.add(vs, fs, color, weight)

    def object(self, name, sharp=40):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); me.update()
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        uv = bm.loops.layers.uv.new("UVMap")
        for k, (f, col) in enumerate(zip(bm.faces, self.c)):
            f.smooth = k not in self.flat
            for l in f.loops: l[uv].uv = ((col + 0.5) / PAL, 0.5)
        bm.to_mesh(me); bm.free()
        me.set_sharp_from_angle(angle=rad(sharp)); [setattr(me.polygons[k], "use_smooth", False) for k in self.flat]; me.materials.append(material())
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        names = sorted({b for w in self.w if w for b in w})
        for b in names:
            g = ob.vertex_groups.new(name=b)
            for i, w in enumerate(self.w):
                if w and w.get(b, 0) > 0.001: g.add([i], w[b], "REPLACE")
        return ob


MIX = (SKIN, HAIR, ACCENT, WHITE)  # campuran warna kulit yang dilebur; sisanya SHIRT
def pet_object(g, name, sharp=60):
    """Badan hewan. Bila g.fuse, bagian kulit (bola dan tabung) dilebur menjadi satu permukaan halus dengan peralihan warna yang lembut.
    Tiap titik juga membawa tone = (gelap di lekukan, dekat ujung helai, lambaian) dan _mix untuk shader di pet-material.js."""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    from mathutils.kdtree import KDTree
    mix = [(0.0, 0.0, 0.0, 1.0)] * len(g.v)
    if g.fuse and g.meat:
        F = sorted(g.meat); used = sorted({i for f in F for i in g.f[f]}); at = {v: k for k, v in enumerate(used)}; src = [Vector(g.v[i]) for i in used]; faces = [tuple(at[i] for i in g.f[f]) for f in F]; cols = [g.c[f] for f in F]
        me = bpy.data.meshes.new("lebur"); me.from_pydata(src, [], faces); me.update()
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new("lebur", me); bpy.context.collection.objects.link(ob)
        r = ob.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = 0.0145; s = ob.modifiers.new("s", "SMOOTH"); s.factor = 0.5; s.iterations = 7
        count = lambda: (lambda o: (len(o.data.polygons), o))(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); n0 = count()[0]; d = ob.modifiers.new("d", "DECIMATE"); d.use_collapse_triangulate = True; d.ratio = min(1.0, g.fuse / (n0 * 2)); ev = count()[1].data
        P = np.array([v.co[:] for v in ev.vertices]); N = np.array([v.normal[:] for v in ev.vertices]); P = P + N * 0.005; T = [tuple(p.vertices) for p in ev.polygons]; m = len(P)
        E = np.array([e.vertices[:] for e in ev.edges]); deg = np.zeros(m); np.add.at(deg, E[:, 0], 1); np.add.at(deg, E[:, 1], 1)
        def blur(X, k):
            for _ in range(k): S = np.zeros_like(X); np.add.at(S, E[:, 0], X[E[:, 1]]); np.add.at(S, E[:, 1], X[E[:, 0]]); X = X * 0.5 + 0.5 * S / np.maximum(deg, 1)[:, None]
            return X
        tree = BVHTree.FromPolygons(src, faces); C = np.zeros((m, 4)); kd = KDTree(len(src)); [kd.insert(p, i) for i, p in enumerate(src)]; kd.balance(); names = sorted({b for i in used for b in (g.w[i] or {})}); W = np.zeros((m, len(names)))
        for i in range(m):
            f = tree.find_nearest(Vector(P[i]))[2]
            if cols[f] in MIX: C[i, MIX.index(cols[f])] = 1
            for _, j, dist in kd.find_n(Vector(P[i]), 6):
                k = 1 / (dist + 0.004) ** 2
                for b, x in (g.w[used[j]] or {}).items(): W[i, names.index(b)] += k * x
        for c, q, col in g.paint:  # bercak warna yang dilukis tanpa mengubah bentuk
            hit = ((P - np.array(c)) / np.array(q)); hit = (hit ** 2).sum(1) < 1; C[hit] = 0
            if col in MIX: C[hit, MIX.index(col)] = 1
        C = blur(C, 1); W = blur(W / np.maximum(W.sum(1), 1e-9)[:, None], 4); W[W < 0.03] = 0; W /= W.sum(1)[:, None]
        bpy.data.objects.remove(ob); keep = [k for k in range(len(g.f)) if k not in g.meat]; live = sorted({i for k in keep for i in g.f[k]}); to = {v: k + m for k, v in enumerate(live)}
        g.flat = {len(T) + q for q, k in enumerate(keep) if k in g.flat}; f2 = [tuple(to[i] for i in g.f[k]) for k in keep]; c2 = [g.c[k] for k in keep]
        g.v = [tuple(p) for p in P] + [g.v[i] for i in live]; g.w = [{names[b]: float(x) for b, x in enumerate(row) if x > 0} for row in W] + [g.w[i] for i in live]; g.t = [(0.0, 0.0)] * m + [g.t[i] for i in live]; g.f = T + f2; g.c = [SHIRT] * len(T) + c2
        mix = [(a, b, c, 1 - d) for a, b, c, d in C.tolist()] + [(0.0, 0.0, 0.0, 1.0)] * len(live)
    ob = g.object(name, sharp); me = ob.data; tree = BVHTree.FromPolygons([Vector(v) for v in g.v], g.f); rnd = np.random.default_rng(3); tone = np.zeros((len(g.v), 4)); tone[:, 3] = 1; D = rnd.normal(size=(18, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; D = [Vector(d) for d in D]
    for i, v in enumerate(me.vertices):  # bayangan di lekukan: berapa banyak arah yang tertutup bagian lain
        n = v.normal; o = v.co + n * 0.014; hit = 0.0
        for d in D:
            q = (d + n * 1.05); q.normalize(); x = tree.ray_cast(o, q, 0.42)[3]
            if x is not None: hit += 1 - x / 0.42
        tone[i, 0] = min(1.0, hit / len(D) * 1.9); tone[i, 1], tone[i, 2] = g.t[i]
    a = me.color_attributes.new("tone", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", tone.astype("f").ravel()); me.color_attributes.active_color = a
    if g.fuse: q = me.attributes.new("_mix", "FLOAT_COLOR", "POINT"); q.data.foreach_set("color", np.array(mix, "f").ravel())
    return ob

def material():
    m = bpy.data.materials.get("palet") or bpy.data.materials.new("palet")
    return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def export(path, anim=False):
    full = os.path.join(OUT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=full, export_format="GLB", export_yup=True, export_apply=not anim, export_materials="EXPORT", export_animations=anim,
                              export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_step=2, export_skins=anim, export_optimize_animation_size=True, export_extras=False, export_attributes=anim, export_vertex_color="ACTIVE" if anim else "MATERIAL", export_all_vertex_colors=False)
    tris = sum(len(o.data.loop_triangles) if (o.data.calc_loop_triangles() or True) else 0 for o in bpy.data.objects if o.type == "MESH")
    print(f"MODEL {path}: {os.path.getsize(full) / 1024:.0f} KB, {tris} segitiga")

def compact(path):
    """Memadatkan GLB tanpa animasi: arah permukaan 8 bit dan UV palet 16 bit (KHR_mesh_quantization), sekitar 40% lebih kecil."""
    import json, struct
    import numpy as np
    full = os.path.join(OUT, path); d = open(full, "rb").read(); n = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]; out = bytearray(); views = []
    kind = {}; [kind.update({v: k for k, v in p["attributes"].items()}) for m in j["meshes"] for p in m["primitives"]]
    for i, a in enumerate(j["accessors"]):
        v = j["bufferViews"][a["bufferView"]]; dim = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]; dt = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[a["componentType"]]; q = np.frombuffer(B, dt, a["count"] * dim, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, dim); view = {"buffer": 0, "byteOffset": len(out)}
        if kind.get(i) == "NORMAL": r = np.zeros((len(q), 4), "i1"); r[:, :3] = np.round(np.clip(q, -1, 1) * 127); a.update(componentType=5120, normalized=True); view["byteStride"] = 4
        elif kind.get(i) == "TEXCOORD_0": r = np.round(np.clip(q, 0, 1) * 65535).astype("<u2"); a.update(componentType=5123, normalized=True)
        else: r = q
        if kind.get(i): view["target"] = 34962; a.pop("min", None) if kind[i] != "POSITION" else None; a.pop("max", None) if kind[i] != "POSITION" else None
        else: view["target"] = 34963
        b = r.tobytes(); view["byteLength"] = len(b); out += b + b"\0" * (-len(b) % 4); a["bufferView"] = len(views); a.pop("byteOffset", None); views.append(view)
    j["bufferViews"] = views; j["buffers"] = [{"byteLength": len(out)}]
    for k in ("extensionsUsed", "extensionsRequired"): j[k] = sorted(set(j.get(k, []) + ["KHR_mesh_quantization"]))
    t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); open(full, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(t) + len(out)) + struct.pack("<I4s", len(t), b"JSON") + t + struct.pack("<I4s", len(out), b"BIN\0") + bytes(out)); print(f"DIPADATKAN {path}: {os.path.getsize(full) / 1024:.0f} KB")

def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); o.location = loc; bpy.context.collection.objects.link(o)
    if parent: o.parent = parent
    return o


# ---------------------------------------------------------------- karakter
HEAD, HR = Vector((0, 0, 1.25)), (0.345, 0.325, 0.33)
BONES = {  # nama: (posisi sendi, induk). Semua tulang tegak, sehingga putar sumbu X = ayun maju-mundur.
    "hips": ((0, 0, 0.55), None), "spine": ((0, 0, 0.62), "hips"), "head": ((0, 0, 0.98), "spine"), "eyes": ((0, -0.3, 1.27), "head"),
    "armL": ((0.21, 0, 0.88), "spine"), "foreL": ((0.31, 0, 0.69), "armL"), "armR": ((-0.21, 0, 0.88), "spine"), "foreR": ((-0.31, 0, 0.69), "armR"),
    "legL": ((0.1, 0, 0.54), "hips"), "shinL": ((0.105, 0, 0.32), "legL"), "legR": ((-0.1, 0, 0.54), "hips"), "shinR": ((-0.105, 0, 0.32), "legR"),
}
def blend(a, b, at, half=0.05):
    """Bobot halus di sendi: di atas `at` milik a, di bawahnya milik b."""
    def w(p):
        t = min(1, max(0, (at + half - p.z) / (2 * half))); t = t * t * (3 - 2 * t)
        return {a: 1 - t, b: t}
    return w

def character():
    reset()
    arm = bpy.data.objects.new("rangka", bpy.data.armatures.new("rangka")); bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT")
    for n, (p, parent) in BONES.items():
        b = arm.data.edit_bones.new(n); b.head = p; b.tail = (p[0], p[1], p[2] + 0.1); b.roll = 0
        if parent: b.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")

    g = Geo(); H = {"head": 1}; E = {"eyes": 1}
    g.ball(HEAD, HR, SKIN, H, 20, 14)
    for s in (1, -1):
        g.ball((s * 0.335, 0.01, 1.22), (0.05, 0.045, 0.065), SKIN, H, 8, 6)
        g.ball((s * 0.125, -0.295, 1.27), (0.072, 0.034, 0.092), WHITE, E, 12, 8)
        g.ball((s * 0.118, -0.319, 1.262), (0.047, 0.02, 0.064), DARK, E, 10, 7)
        g.ball((s * 0.118 + 0.016, -0.336, 1.288), (0.015, 0.008, 0.019), WHITE, E, 6, 4)
        g.tube([(s * 0.065, -0.312, 1.392), (s * 0.12, -0.3, 1.408), (s * 0.18, -0.27, 1.388)], [0.009, 0.014, 0.008], HAIR, H, 6)
        g.ball((s * 0.215, -0.247, 1.165), (0.045, 0.02, 0.03), PINK, H, 8, 6, Matrix.Rotation(s * rad(40), 3, "Z"))
    g.ball((0, -0.325, 1.185), (0.03, 0.028, 0.024), SKIN, H, 8, 6)
    g.tube([(x, -0.302 + abs(x) * 0.22, 1.108 + x * x * 5) for x in (-0.085, -0.055, 0, 0.055, 0.085)], [0.007, 0.013, 0.016, 0.013, 0.007], DARK, H, 6)
    S = lambda p: blend("spine", "hips", 0.6, 0.07)(p)
    prof = [(0.5, 0.15), (0.56, 0.185), (0.66, 0.198), (0.78, 0.192), (0.88, 0.165), (0.95, 0.11), (0.98, 0.075)]
    ring = lambda z, r: [Vector((r * math.cos(2 * math.pi * i / 14), r * 0.8 * math.sin(2 * math.pi * i / 14), z)) for i in range(14)]
    g.grid([ring(z, r) for z, r in prof], SHIRT, S, cap0=Vector((0, 0, 0.48)), cap1=Vector((0, 0, 0.99)))
    g.grid([ring(z, r) for z, r in [(0.44, 0.12), (0.48, 0.175), (0.55, 0.195), (0.585, 0.196)]], PANTS, {"hips": 1}, cap0=Vector((0, 0, 0.42)))
    g.torus((0, 0, 0.6), 0.185, 0.018, ACCENT, {"hips": 1}, "Z", 14, 5)  # sabuk
    for s, side in ((1, "L"), (-1, "R")):
        A = blend(f"arm{side}", f"fore{side}", 0.69, 0.05)
        pts = [Vector((s * 0.2, 0, 0.9)), Vector((s * 0.245, 0, 0.84)), Vector((s * 0.285, 0, 0.75)), Vector((s * 0.31, 0, 0.69)), Vector((s * 0.335, 0, 0.62)), Vector((s * 0.355, 0, 0.55))]
        g.tube(pts[:4], [0.05, 0.068, 0.066, 0.063], SHIRT, A, 9); g.tube(pts[2:], [0.045, 0.048, 0.045, 0.042], SKIN, A, 9)
        g.ball((s * 0.365, -0.005, 0.505), (0.06, 0.062, 0.066), SKIN, {f"fore{side}": 1}, 10, 7)
        L = blend(f"leg{side}", f"shin{side}", 0.32, 0.05)
        g.tube([(s * 0.095, 0, 0.55), (s * 0.1, 0, 0.44), (s * 0.103, 0, 0.36), (s * 0.105, 0, 0.32), (s * 0.106, 0, 0.27), (s * 0.107, 0, 0.13)], [0.08, 0.085, 0.078, 0.074, 0.072, 0.066], PANTS, L, 10)
        g.ball((s * 0.11, -0.04, 0.075), (0.082, 0.135, 0.075), SHOES, {f"shin{side}": 1}, 12, 8)
        g.ball((s * 0.11, -0.04, 0.03), (0.086, 0.14, 0.03), WHITE, {f"shin{side}": 1}, 12, 6)
    body = g.object("badan", 60); body.parent = arm
    mod = body.modifiers.new("rangka", "ARMATURE"); mod.object = arm

    # Bagian yang bisa diganti: satu tulang saja, jadi cukup menempel (tanpa skinning).
    def attach(name, geo, bone, sharp=50):
        ob = geo.object(name, sharp); b = arm.data.bones[bone]
        ob.parent = arm; ob.parent_type = "BONE"; ob.parent_bone = bone
        ob.matrix_parent_inverse = (arm.matrix_world @ b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()
    front = lambda a: 0.5 + 0.5 * math.cos(a + math.pi / 2)  # 1 di depan, 0 di belakang
    big = lambda k: tuple(x * k for x in HR)
    def cap(k=1.07, f=58, b=128): return Geo().shell(HEAD, big(k), lambda a: rad(b + (f - b) * front(a) ** 1.4), HAIR, None, 20, 7)
    attach("rambut_pendek", cap(), "head")
    h = cap(1.08, 60, 118)
    for i, (x, y, z, t) in enumerate([(0, -0.2, 1.52, -22), (-0.13, -0.1, 1.56, -8), (0.13, -0.1, 1.56, -8), (0, 0.02, 1.6, 6), (-0.15, 0.1, 1.53, 25), (0.15, 0.1, 1.53, 25), (0, 0.2, 1.5, 42)]):
        d = Matrix.Rotation(rad(-t), 3, "X") @ Vector((x * 1.2, 0, 1)); d.normalize(); p = Vector((x, y, z))
        h.tube([p - d * 0.06, p + d * 0.06, p + d * 0.17], [0.105, 0.075, 0.012], HAIR, None, 8)
    attach("rambut_jabrik", h, "head")
    h = Geo().shell(HEAD, big(1.09), lambda a: rad(146 + (56 - 146) * front(a) ** 2.2), HAIR, None, 22, 9)
    for s in (1, -1): h.ball((s * 0.3, 0.02, 0.99), (0.1, 0.15, 0.14), HAIR, None, 10, 7)
    attach("rambut_bob", h, "head")
    h = cap(1.07, 57, 122); h.tube([(0, 0.3, 1.42), (0, 0.42, 1.42), (0, 0.5, 1.28), (0, 0.48, 1.08), (0, 0.42, 0.96)], [0.05, 0.1, 0.115, 0.085, 0.015], HAIR, None, 10); h.torus((0, 0.34, 1.42), 0.06, 0.022, ACCENT, None, "Y", 12, 6)
    attach("rambut_kuncir", h, "head")
    h = cap(1.05, 60, 120)
    for k in range(20):
        t = math.acos(1 - 1.25 * (k + 0.5) / 20); a = k * 2.39996
        if front(a) > 0.75 and t > rad(62): continue
        h.ball(HEAD + Vector((HR[0] * 1.05 * math.sin(t) * math.cos(a), HR[1] * 1.05 * math.sin(t) * math.sin(a), HR[2] * 1.05 * math.cos(t))), 0.115, HAIR, None, 8, 6)
    attach("rambut_ikal", h, "head")

    h = Geo().shell(HEAD, big(1.17), lambda a: rad(80), ACCENT, None, 20, 6); h.ball((0, 0, 1.638), 0.03, WHITE, None, 8, 6)
    h.grid([[Vector((math.cos(a) * r, -0.1 + math.sin(a) * r * 1.35, z)) for a in [math.pi + math.pi * i / 10 for i in range(11)]] for r, z in ((0.32, 1.325), (0.37, 1.3), (0.32, 1.295))], ACCENT, None, close=False)
    attach("topi_pet", h, "head")
    h = Geo().shell(HEAD, big(1.17), lambda a: rad(82), ACCENT, None, 20, 6); h.torus((0, 0, 1.3), 0.378, 0.047, WHITE, None, "Z", 20, 8, 1.3); h.ball((0, 0, 1.65), 0.075, WHITE, None, 10, 8)
    attach("topi_kupluk", h, "head")
    h = Geo().shell(HEAD, big(1.2), lambda a: rad(132 + (62 - 132) * front(a) ** 3), ACCENT, None, 24, 9)
    h.shell(HEAD, big(1.215), lambda a: rad(60) if abs(math.cos(a)) < 0.33 else rad(4), WHITE, None, 24, 6)
    h.tube([(math.cos(a) * 0.36, math.sin(a) * 0.37, 1.415) for a in [math.pi * 1.12 + math.pi * 0.76 * i / 8 for i in range(9)]], [0.02] + [0.055] * 7 + [0.02], GLASS, None, 8, 0.5)
    attach("topi_helm", h, "head")
    h = Geo(); n = 10
    h.grid([[Vector((0.21 * k * math.cos(2 * math.pi * i / (n * 2)), 0.21 * k * math.sin(2 * math.pi * i / (n * 2)), 1.53 + (0.17 if up and i % 2 == 0 else 0.07 if up else 0))) for i in range(n * 2)] for k, up in ((0.95, 0), (1.08, 1), (0.98, 1), (0.85, 0))], GOLD)
    for i in range(5): h.ball((0.215 * math.cos(i * 1.2566 - 1.5708), 0.215 * math.sin(i * 1.2566 - 1.5708), 1.57), 0.025, PINK, None, 6, 5)
    attach("topi_mahkota", h, "head")

    h = Geo()
    for s in (1, -1): h.torus((s * 0.125, -0.345, 1.265), 0.088, 0.014, ACCENT, None, "Y", 16, 6); h.tube([(s * 0.21, -0.335, 1.28), (s * 0.33, -0.18, 1.28), (s * 0.355, 0.02, 1.27)], [0.011] * 3, ACCENT, None, 5)
    h.tube([(-0.038, -0.35, 1.275), (0.038, -0.35, 1.275)], [0.011] * 2, ACCENT, None, 5); attach("aksesori_kacamata", h, "head")
    h = Geo().torus((0, 0, 0.95), 0.135, 0.055, ACCENT, None, "Z", 16, 8); h.box((0.09, -0.17, 0.82), (0.1, 0.045, 0.22), ACCENT, None, 0.02, Matrix.Rotation(rad(-6), 3, "X")); attach("aksesori_syal", h, "spine")
    h = Geo().box((0, 0.23, 0.75), (0.28, 0.16, 0.32), ACCENT, None, 0.06); h.box((0, 0.32, 0.69), (0.19, 0.06, 0.14), WHITE, None, 0.025)
    for s in (1, -1): h.tube([(s * 0.1, 0.17, 0.9), (s * 0.12, 0, 0.955), (s * 0.12, -0.13, 0.88), (s * 0.13, -0.155, 0.74), (s * 0.15, 0, 0.62), (s * 0.12, 0.16, 0.6)], [0.02] * 6, ACCENT, None, 6, 0.6)
    attach("aksesori_ransel", h, "spine")
    h = Geo(); cape = [[Vector((x * (1 + r * 0.55), 0.17 + r * 0.16 + (0.03 if abs(x) < 0.1 else 0), 0.93 - r * 0.55)) for x in (-0.18, -0.09, 0, 0.09, 0.18)] for r in (0, 0.33, 0.66, 1)]
    h.grid(cape, ACCENT, None, close=False); h.grid([[p + Vector((0, 0.015, 0)) for p in r] for r in cape], ACCENT, None, close=False); h.torus((0, 0, 0.945), 0.13, 0.03, GOLD, None, "Z", 14, 6); attach("aksesori_jubah", h, "spine", 80)

    # ---- animasi (30 fps). Angka: derajat (x = maju-mundur, y = putar, z = buka ke samping)
    sc = bpy.context.scene; sc.render.fps = 30; arm.animation_data_create()
    for b in arm.pose.bones: b.rotation_mode = "XYZ"
    def clip(name, keys):
        act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
        used = {k for _, pose in keys for k in pose}
        for frame, pose in keys:
            for b in arm.pose.bones:
                rot, loc, sca = pose.get(b.name, (0, 0, 0)), pose.get(b.name + ".loc", (0, 0, 0)), pose.get(b.name + ".scale")
                b.rotation_euler = [rad(x) for x in rot]; b.keyframe_insert("rotation_euler", frame=frame)
                if b.name == "hips": b.location = (loc[0], loc[1], loc[2]); b.keyframe_insert("location", frame=frame)
                if b.name == "eyes" and any(k == "eyes.scale" for k in used): b.scale = sca or (1, 1, 1); b.keyframe_insert("scale", frame=frame)
        act.frame_range = (keys[0][0], keys[-1][0])
        if name in ("idle", "run", "cheer", "ride", "slide", "jump"): act.use_cyclic = True
    # lokasi hips dalam sumbu tulang: y = naik, z = maju
    base = {"armL": (0, 0, 6), "armR": (0, 0, -6)}
    i0 = {**base, "foreL": (-14, 0, 0), "foreR": (-14, 0, 0)}
    i1 = {**i0, "hips.loc": (0, -0.014, 0), "spine": (2.5, 0, 0), "head": (-2, 5, 0), "armL": (0, 0, 10), "armR": (0, 0, -10), "legL": (-5, 0, 0), "legR": (-5, 0, 0), "shinL": (10, 0, 0), "shinR": (10, 0, 0)}
    shut = (1, 0.08, 1)
    clip("idle", [(0, i0), (24, i1), (44, i0), (48, {**i0, "eyes.scale": shut}), (52, i0), (72, {**i1, "head": (-2, -5, 0)}), (96, i0)])
    def stride(k):  # k = +1 kaki kiri di depan
        return {"hips.loc": (0, -0.03, 0), "hips": (6, 8 * k, 0), "spine": (8, -14 * k, 0), "head": (-10, 7 * k, 0), "legL": (-48 if k > 0 else 38, 0, 0), "legR": (38 if k > 0 else -48, 0, 0), "shinL": (18 if k > 0 else 42, 0, 0), "shinR": (42 if k > 0 else 18, 0, 0),
                "armL": (46 * k, 0, 10), "armR": (-46 * k, 0, -10), "foreL": (-70, 0, 0), "foreR": (-70, 0, 0)}
    def passing(k):
        return {"hips.loc": (0, 0.05, 0), "hips": (6, 0, 0), "spine": (8, 0, 0), "head": (-10, 0, 0), "legL": (2 if k > 0 else -36, 0, 0), "legR": (-36 if k > 0 else 2, 0, 0), "shinL": (6 if k > 0 else 78, 0, 0), "shinR": (78 if k > 0 else 6, 0, 0), "armL": (0, 0, 14), "armR": (0, 0, -14), "foreL": (-70, 0, 0), "foreR": (-70, 0, 0)}
    clip("run", [(0, stride(1)), (4, passing(1)), (8, stride(-1)), (12, passing(-1)), (16, stride(1))])
    j = {"spine": (6, 0, 0), "head": (-8, 0, 0), "legL": (-58, 0, 6), "shinL": (72, 0, 0), "legR": (14, 0, -6), "shinR": (38, 0, 0), "armL": (-20, 0, 118), "armR": (-20, 0, -118), "foreL": (-22, 0, 0), "foreR": (-22, 0, 0)}
    clip("jump", [(0, j), (6, {**j, "armL": (-20, 0, 128), "armR": (-20, 0, -128)}), (12, j)])
    s = {"hips.loc": (0, -0.4, 0), "hips": (-28, 0, 0), "spine": (-16, 0, 0), "head": (34, 0, 0), "legL": (-62, 0, 4), "shinL": (6, 0, 0), "legR": (-42, 0, -4), "shinR": (62, 0, 0), "armL": (52, 0, 28), "armR": (-40, 0, -60), "foreL": (-8, 0, 0), "foreR": (-20, 0, 0)}
    clip("slide", [(0, s), (6, {**s, "armR": (-46, 0, -70)}), (12, s)])
    r = {"spine": (16, 0, 0), "head": (-14, 0, 0), "legL": (-74, 0, 14), "legR": (-74, 0, -14), "shinL": (82, 0, 0), "shinR": (82, 0, 0), "armL": (-62, 0, 2), "armR": (-62, 0, -2), "foreL": (-16, 0, 0), "foreR": (-16, 0, 0)}
    clip("ride", [(0, r), (12, {**r, "hips.loc": (0, 0.008, 0), "spine": (17.5, 0, 0)}), (24, r)])
    c0 = {"hips.loc": (0, -0.06, 0), "legL": (-24, 0, 4), "legR": (-24, 0, -4), "shinL": (46, 0, 0), "shinR": (46, 0, 0), "spine": (6, 0, 0), "armL": (0, 0, 70), "armR": (0, 0, -70), "foreL": (0, 0, 50), "foreR": (0, 0, -50)}
    c1 = {"hips.loc": (0, 0.2, 0), "legL": (10, 0, 14), "legR": (10, 0, -14), "shinL": (18, 0, 0), "shinR": (18, 0, 0), "spine": (-6, 0, 0), "head": (-8, 0, 0), "armL": (0, 0, 150), "armR": (0, 0, -150), "foreL": (0, 0, 12), "foreR": (0, 0, -12)}
    clip("cheer", [(0, c0), (9, c1), (18, c0)])
    arm.animation_data.action = None
    for b in arm.pose.bones: b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
    export("characters/anak.glb", True)


# ---------------------------------------------------------------- kendaraan
def wheel(name, loc, R, r, parent):
    g = Geo().torus((0, 0, 0), R, r, DARK, None, "X", 20, 9, 1.15); g.torus((0, 0, 0), R * 0.68, r * 0.38, WHITE, None, "X", 16, 6)
    for i in range(5): a = 2 * math.pi * i / 5; g.tube([(0, 0, 0), (0, math.cos(a) * R * 0.7, math.sin(a) * R * 0.7)], [0.03, 0.022], METAL, None, 6)
    g.ball((0, 0, 0), (r * 0.9, 0.06, 0.06), ACCENT, None, 10, 6); o = g.object(name); o.location = loc; o.parent = parent

def moto():
    """Motor arcade. Titik asal di tanah, di tengah; dudukan pengendara = simpul `dudukan`."""
    reset(); root = empty("motor")
    g = Geo()
    g.tube([(0, 0.62, 0.62), (0, 0.36, 0.64), (0, 0.1, 0.62), (0, -0.16, 0.72), (0, -0.4, 0.74), (0, -0.5, 0.66)], [0.05, 0.13, 0.16, 0.2, 0.17, 0.06], SHIRT, None, 14, 1.1)
    g.box((0, 0.24, 0.735), (0.27, 0.56, 0.1), DARK, None, 0.045); g.box((0, 0.6, 0.78), (0.2, 0.22, 0.08), SHIRT, None, 0.035, Matrix.Rotation(rad(24), 3, "X"))
    g.ball((0, 0.01, 0.42), (0.17, 0.25, 0.18), METAL, None, 14, 9)
    for k in range(3): g.torus((0, 0.01, 0.38 + k * 0.06), 0.235, 0.014, DARK, None, "Z", 14, 5, 1)
    g.tube([(0, 0.05, 0.4), (0, 0.62, 0.33)], [0.07, 0.055], DARK, None, 8)
    for s in (1, -1):
        g.tube([(s * 0.13, -0.1, 0.3), (s * 0.17, 0.2, 0.27), (s * 0.18, 0.5, 0.36), (s * 0.18, 0.76, 0.46)], [0.035, 0.04, 0.055, 0.065], METAL, None, 9); g.ball((s * 0.18, 0.765, 0.462), (0.045, 0.015, 0.045), DARK, None, 8, 6)
        g.tube([(s * 0.12, 0.02, 0.3), (s * 0.27, 0.02, 0.29)], [0.02, 0.026], DARK, None, 6)
        g.ball((s * 0.165, -0.2, 0.72), (0.03, 0.14, 0.06), WHITE, None, 10, 6)
    g.ball((0, 0.71, 0.8), (0.07, 0.035, 0.035), PINK, None, 10, 6)
    o = g.object("bodi"); o.parent = root
    wheel("roda_belakang", (0, 0.62, 0.33), 0.25, 0.082, root)
    fork = empty("setang", (0, -0.5, 0.72), root); f = Geo()
    for s in (1, -1): f.tube([(s * 0.1, 0.05, 0.16), (s * 0.11, -0.16, -0.39)], [0.03, 0.026], METAL, None, 8); f.tube([(s * 0.05, 0.07, 0.2), (s * 0.2, 0.1, 0.27), (s * 0.33, 0.17, 0.25)], [0.02, 0.02, 0.028], DARK, None, 7); f.ball((s * 0.35, 0.18, 0.25), 0.036, ACCENT, None, 8, 6)
    f.ball((0, -0.1, 0.13), (0.13, 0.11, 0.12), SHIRT, None, 14, 9); f.ball((0, -0.17, 0.13), (0.095, 0.06, 0.09), GOLD, None, 12, 7); f.box((0, -0.06, 0.3), (0.2, 0.03, 0.18), GLASS, None, 0.012, Matrix.Rotation(rad(-28), 3, "X"))
    f.shell((0, -0.16, -0.39), (0.13, 0.39, 0.39), lambda a: rad(40), SHIRT, None, 14, 4)
    o = f.object("setang_bentuk"); o.parent = fork
    wheel("roda_depan", (0, -0.16, -0.39), 0.25, 0.08, fork); empty("dudukan", (0, 0.22, 0.78), root)
    # Tipe motor: hanya satu bagian tipe_* yang ditampilkan.
    t = Geo().tube([(0, -0.34, 0.62), (0, -0.62, 0.72), (0, -0.86, 0.66)], [0.2, 0.19, 0.05], SHIRT, None, 14, 1.0); t.box((0, -0.62, 0.94), (0.24, 0.03, 0.24), GLASS, None, 0.012, Matrix.Rotation(rad(-48), 3, "X"))
    for s in (1, -1): t.box((s * 0.17, -0.16, 0.5), (0.05, 0.62, 0.3), SHIRT, None, 0.025, Matrix.Rotation(rad(12), 3, "X")); t.box((s * 0.2, -0.16, 0.5), (0.012, 0.44, 0.07), WHITE, None, 0, Matrix.Rotation(rad(12), 3, "X")); t.tube([(s * 0.1, 0.72, 0.8), (s * 0.12, 0.84, 1.0)], [0.02, 0.02], DARK, None, 6)
    t.box((0, 0.87, 1.02), (0.5, 0.17, 0.04), ACCENT, None, 0.015); t.object("tipe_sport").parent = root
    t = Geo()
    for s in (1, -1): t.box((s * 0.27, 0.52, 0.5), (0.17, 0.42, 0.3), WOOD, None, 0.05); t.box((s * 0.27, 0.52, 0.62), (0.185, 0.44, 0.09), WHITE, None, 0.03); t.tube([(s * 0.36, -0.36, 0.98), (s * 0.44, -0.4, 1.16)], [0.012, 0.012], METAL, None, 5); t.ball((s * 0.45, -0.4, 1.2), (0.07, 0.02, 0.055), METAL, None, 10, 6)
    t.ball((0, 0.8, 0.9), (0.17, 0.05, 0.17), WHITE, None, 12, 8); t.object("tipe_klasik").parent = root
    t = Geo().box((0, -0.84, 0.86), (0.17, 0.56, 0.035), SHIRT, None, 0.015, Matrix.Rotation(rad(14), 3, "X")); t.box((0, 0.84, 0.86), (0.17, 0.52, 0.035), SHIRT, None, 0.015, Matrix.Rotation(rad(-16), 3, "X")); t.box((0, -0.66, 1.0), (0.24, 0.03, 0.26), WHITE, None, 0.012, Matrix.Rotation(rad(-14), 3, "X"))
    for s in (1, -1): t.box((s * 0.37, -0.37, 0.98), (0.17, 0.05, 0.12), SHIRT, None, 0.02); t.tube([(s * 0.2, -0.3, 0.5), (s * 0.22, 0.05, 0.22), (s * 0.18, 0.4, 0.24)], [0.025, 0.028, 0.02], METAL, None, 6)
    t.object("tipe_trail").parent = root
    export("vehicles/motor.glb")

def plane():
    """Pesawat gemuk bergaya mainan; pilot terlihat dari luar."""
    reset(); root = empty("pesawat"); g = Geo()
    prof = [(-1.28, 0.3, 0), (-1.12, 0.4, 0), (-0.7, 0.47, 0), (-0.2, 0.47, 0.01), (0.4, 0.4, 0.04), (1.0, 0.26, 0.1), (1.5, 0.12, 0.17)]
    g.grid([[Vector((r * math.cos(2 * math.pi * i / 14), y, z + r * 0.95 * math.sin(2 * math.pi * i / 14))) for i in range(18)] for y, r, z in prof], SHIRT, None, cap0=Vector((0, -1.3, 0)), cap1=Vector((0, 1.56, 0.18)))
    g.torus((0, -1.26, 0), 0.3, 0.06, WHITE, None, "Y", 18, 7); g.torus((0, 0.12, 0.4), 0.27, 0.055, DARK, None, "Z", 18, 7, 1)
    g.ball((0, 0.12, 0.36), (0.25, 0.25, 0.05), DARK, None, 14, 6)
    g.shell((0, -0.16, 0.38), (0.25, 0.1, 0.27), lambda a: rad(88), GLASS, None, 14, 5)
    def wing(cy, z, span, chord, thick, col, tip):
        rows = []
        for k in range(-6, 7):
            t = k / 6; c = chord * (1 - 0.28 * t * t); q = 0.35 if abs(k) == 6 else 1
            rows.append([Vector((span * t, cy + c * q * 0.5 * math.cos(a) + 0.08 * t * t, z + 0.07 * abs(t) * span * 0.6 + thick * q * math.sin(a))) for a in [2 * math.pi * i / 12 for i in range(12)]])
        g.grid(rows[2:11], col, None, cap0=sum(rows[2], Vector()) / 12, cap1=sum(rows[10], Vector()) / 12)
        g.grid(rows[:3], tip, None, cap0=sum(rows[0], Vector()) / 12); g.grid(rows[10:], tip, None, cap1=sum(rows[12], Vector()) / 12)
    wing(-0.35, -0.12, 1.75, 0.78, 0.075, WHITE, ACCENT); wing(1.28, 0.17, 0.68, 0.42, 0.045, WHITE, ACCENT)
    fin = [[Vector((0.045 * math.sin(a) * w, y0 + 0.5 * c * math.cos(a) + 0, z)) for a in [2 * math.pi * i / 10 for i in range(10)]] for z, y0, c, w in ((0.15, 1.2, 0.62, 1), (0.42, 1.3, 0.48, 1), (0.66, 1.4, 0.34, 0.9), (0.73, 1.42, 0.2, 0.5))]
    g.grid(fin, ACCENT, None, cap1=Vector((0, 1.42, 0.745)))
    for s in (1, -1): g.tube([(s * 0.25, -0.5, -0.35), (s * 0.36, -0.55, -0.62)], [0.035, 0.03], METAL, None, 7); g.torus((s * 0.38, -0.55, -0.67), 0.1, 0.055, DARK, None, "X", 14, 7)
    o = g.object("bodi", 50); o.parent = root
    p = Geo(); p.ball((0, -0.08, 0), (0.12, 0.17, 0.12), GOLD, None, 12, 8)
    for i in range(3): p.box(Matrix.Rotation(rad(120 * i), 3, "Y") @ Vector((0, -0.03, 0.36)), (0.13, 0.03, 0.56), WOOD, None, 0.012, Matrix.Rotation(rad(120 * i), 3, "Y") @ Matrix.Rotation(rad(18), 3, "Z"))
    o = p.object("baling"); o.location = (0, -1.34, 0); o.parent = root; empty("dudukan", (0, 0.16, 0.1), root)
    t = Geo()  # tipe pesawat: hanya satu bagian tipe_* yang ditampilkan
    rows = [[Vector((1.6 * k / 5, -0.42 + 0.34 * (0.4 if abs(k) == 5 else 1) * math.cos(a), 0.98 + 0.05 * math.sin(a))) for a in [2 * math.pi * i / 10 for i in range(10)]] for k in range(-5, 6)]
    t.grid(rows, SHIRT, None, cap0=sum(rows[0], Vector()) / 10, cap1=sum(rows[-1], Vector()) / 10)
    for sx in (1, -1): t.tube([(sx * 1.15, -0.5, 0.06), (sx * 1.15, -0.5, 0.96)], [0.03, 0.03], METAL, None, 6); t.tube([(sx * 0.32, -0.6, 0.32), (sx * 0.4, -0.55, 0.96)], [0.03, 0.03], METAL, None, 6)
    t.object("tipe_ganda").parent = root
    t = Geo()
    for sx in (1, -1): t.tube([(sx * 0.85, -0.75, -0.2), (sx * 0.85, -0.6, -0.2), (sx * 0.85, 0.25, -0.18), (sx * 0.85, 0.42, -0.18)], [0.13, 0.17, 0.16, 0.11], METAL, None, 12); t.ball((sx * 0.85, -0.76, -0.2), (0.1, 0.03, 0.1), DARK, None, 10, 6); t.tube([(sx * 0.85, 0.42, -0.18), (sx * 0.85, 0.75, -0.18)], [0.09, 0.01], GOLD, None, 9)
    t.object("tipe_jet").parent = root
    t = Geo()
    for sx in (1, -1): t.tube([(sx * 0.46, -1.15, -0.78), (sx * 0.46, -0.95, -0.86), (sx * 0.46, 0.4, -0.86), (sx * 0.46, 0.85, -0.76)], [0.05, 0.15, 0.14, 0.04], SHIRT, None, 11); t.tube([(sx * 0.3, -0.5, -0.3), (sx * 0.46, -0.5, -0.78)], [0.035, 0.035], METAL, None, 6); t.tube([(sx * 0.28, 0.15, -0.28), (sx * 0.46, 0.15, -0.78)], [0.035, 0.035], METAL, None, 6)
    t.object("tipe_apung").parent = root
    export("aircraft/pesawat.glb")


# ---------------------------------------------------------------- lingkungan (satu objek = satu instancing)
def environment():
    reset(); objs = {}
    def put(name, geo, sharp=45): objs[name] = geo.object(name, sharp)
    put("pohon", Geo().tube([(0, 0, -0.2), (0, 0, 0.5), (0.04, 0, 1.2)], [0.2, 0.15, 0.12], WOOD, None, 8).ball((0, 0, 1.9), (0.95, 0.95, 0.85), LEAF, None, 12, 8).ball((0.45, -0.25, 2.45), (0.6, 0.6, 0.52), LEAF2, None, 10, 7).ball((-0.5, 0.15, 2.3), (0.55, 0.55, 0.48), LEAF, None, 10, 7))
    g = Geo().tube([(0, 0, -0.2), (0, 0, 0.7)], [0.17, 0.13], WOOD, None, 8)
    for z, r, h, c in ((0.5, 0.95, 1.1, LEAF), (1.15, 0.75, 1.0, LEAF2), (1.75, 0.52, 0.95, LEAF)): g.tube([(0, 0, z), (0, 0, z + 0.12), (0, 0, z + h)], [r * 0.9, r, 0.03], c, None, 10)
    put("cemara", g); put("batu", Geo().ball((0, 0, 0.18), (0.55, 0.45, 0.38), STONE, None, 7, 5).ball((0.42, -0.2, 0.08), (0.28, 0.26, 0.22), STONE, None, 6, 5), 25)
    put("semak", Geo().ball((0, 0, 0.22), (0.45, 0.4, 0.36), LEAF, None, 9, 6).ball((0.38, 0.05, 0.16), (0.3, 0.3, 0.26), LEAF2, None, 8, 5).ball((-0.35, 0.1, 0.15), 0.26, LEAF2, None, 8, 5))
    g = Geo().tube([(0, 0, -0.05), (0, 0, 0.3)], [0.018, 0.015], LEAF, None, 5).ball((0, 0, 0.32), (0.05, 0.05, 0.04), GOLD, None, 6, 4)
    for i in range(5): a = 2 * math.pi * i / 5; g.ball((math.cos(a) * 0.085, math.sin(a) * 0.085, 0.32), (0.055, 0.055, 0.022), PINK, None, 6, 4)
    put("bunga", g)
    g = Geo().tube([(0, 0, -0.05), (0, 0, 0.4)], [0.13, 0.11], WHITE, None, 9).shell((0, 0, 0.34), (0.38, 0.38, 0.34), lambda a: rad(92), PINK, None, 14, 5)
    for a, t in ((0.3, 35), (2.2, 48), (4.0, 40), (5.3, 62), (1.2, 66)): g.ball((0.37 * math.sin(rad(t)) * math.cos(a), 0.37 * math.sin(rad(t)) * math.sin(a), 0.34 + 0.33 * math.cos(rad(t))), (0.06, 0.06, 0.05), WHITE, None, 6, 5)
    put("jamur", g)
    put("awan", Geo().ball((0, 0, 0), (1.5, 0.9, 0.7), WHITE, None, 12, 7).ball((1.3, 0.1, -0.1), (0.95, 0.7, 0.52), WHITE, None, 10, 6).ball((-1.25, 0, -0.12), (1.0, 0.7, 0.5), WHITE, None, 10, 6).ball((0.4, 0, 0.5), (0.85, 0.65, 0.5), WHITE, None, 10, 6))
    star = [Vector(((0.42 if i % 2 == 0 else 0.2) * math.sin(math.pi * i / 5), 0, (0.42 if i % 2 == 0 else 0.2) * math.cos(math.pi * i / 5))) for i in range(10)]
    g = Geo(); g.grid([[p * 0.93 + Vector((0, -0.05, 0)) for p in star], star, [p * 0.93 + Vector((0, 0.05, 0)) for p in star]], GOLD, None, cap0=Vector((0, -0.14, 0)), cap1=Vector((0, 0.14, 0))); put("bintang", g, 30)
    g = Geo().torus((0, 0, 0), 2.1, 0.16, GOLD, None, "Y", 28, 8); put("cincin", g)
    export("environment/taman.glb")


def racing():
    """Perlengkapan lintasan untuk Moto Rush dan Super Kart. Gapura: lebar dalam 11 m, menghadap searah jalan."""
    reset()
    def gate(name, start):
        g = Geo()
        for s in (1, -1): g.tube([(s * 5.9, 0, -0.6), (s * 5.9, 0, 4.4)], [0.26, 0.22], SHIRT if start else ACCENT, None, 9); g.ball((s * 5.9, 0, 4.7), 0.36, GOLD, None, 10, 7); g.torus((s * 5.9, 0, 0.12), 0.42, 0.2, DARK, None, "Z", 14, 7)
        if start:
            g.box((0, 0, 4.1), (11.7, 0.22, 1.15), WHITE, None, 0.06)
            for i in range(14):
                for k in range(2):
                    if (i + k) % 2 == 0: g.box((-5.2 + i * 0.8, 0, 3.8 + k * 0.6), (0.78, 0.27, 0.58), DARK, None, 0)
        else:
            g.tube([(math.cos(a) * 5.9, 0, 4.3 + math.sin(a) * 1.0) for a in [math.pi * i / 14 for i in range(15)]], [0.2] * 15, ACCENT, None, 8)
            for i in range(1, 14, 2): a = math.pi * i / 14; g.ball((math.cos(a) * 5.9, 0, 4.3 + math.sin(a)), 0.3, WHITE, None, 8, 6)
        g.object(name)
    gate("gapura_mulai", True); gate("gapura", False)
    g = Geo().box((0, 0, 0.35), (0.16, 0.16, 1.1), WHITE, None, 0.03); g.box((0, 2, 0.72), (0.08, 4.05, 0.17), ACCENT, None, 0); g.box((0, 2, 0.4), (0.08, 4.05, 0.15), WHITE, None, 0); g.object("pagar")
    g = Geo()
    for s in (0.7, -0.7): g.tube([(s, 0, -0.3), (s, 0, 1.0)], [0.05, 0.05], METAL, None, 6)
    g.box((0, 0, 1.25), (2.2, 0.1, 0.85), ACCENT, None, 0.04)
    for x in (-0.6, 0, 0.6): g.box((x + 0.02, -0.03, 1.36), (0.36, 0.1, 0.13), DARK, None, 0, Matrix.Rotation(rad(40), 3, "Y")); g.box((x + 0.02, -0.03, 1.14), (0.36, 0.1, 0.13), DARK, None, 0, Matrix.Rotation(rad(-40), 3, "Y"))
    g.object("panah")
    g = Geo()
    for k in range(3): g.torus((0, 0, 0.16 + k * 0.3), 0.32, 0.16, DARK if k != 1 else WHITE, None, "Z", 12, 7)
    g.object("ban")
    g = Geo().tube([(0, 0, -0.2), (0, 0, 1.5), (0, 0, 2.1)], [0.3, 0.32, 0.2], LEAF, None, 10); g.ball((0, 0, 2.12), (0.2, 0.2, 0.14), LEAF, None, 10, 6)
    g.tube([(0.25, 0, 0.8), (0.75, 0, 0.85), (0.82, 0, 1.45)], [0.15, 0.17, 0.13], LEAF, None, 8); g.tube([(-0.25, 0, 1.05), (-0.68, 0, 1.1), (-0.74, 0, 1.7)], [0.14, 0.15, 0.12], LEAF, None, 8); g.ball((0, 0, 2.27), (0.13, 0.13, 0.09), PINK, None, 8, 5); g.object("kaktus")
    g = Geo().tube([(0, 0, -0.2), (0, 0, 2.0)], [0.08, 0.08], WHITE, None, 7); g.ball((0, 0, 2.7), (0.85, 0.3, 0.85), PINK, None, 18, 10)
    for i in range(3): g.torus((0, 0, 2.7), 0.2 + i * 0.24, 0.05, WHITE, None, "Y", 18, 5, 6.2)
    g.object("permen")
    export("environment/lintasan.glb")


def kart():
    """Kart gemuk; satu poros = dua roda. Tipe dibedakan bagian tipe_*."""
    reset(); root = empty("kart"); g = Geo()
    g.box((0, 0.02, 0.24), (0.86, 1.5, 0.16), DARK, None, 0.06)
    for s in (1, -1): g.tube([(s * 0.5, -0.42, 0.32), (s * 0.55, -0.1, 0.36), (s * 0.55, 0.3, 0.38), (s * 0.48, 0.62, 0.36)], [0.08, 0.17, 0.18, 0.09], SHIRT, None, 12); g.tube([(s * 0.71, -0.22, 0.38), (s * 0.71, 0.36, 0.4)], [0.025, 0.025], WHITE, None, 6); g.tube([(s * 0.2, 0.72, 0.42), (s * 0.2, 0.95, 0.46)], [0.06, 0.075], METAL, None, 9)
    g.box((0, 0.42, 0.56), (0.46, 0.14, 0.5), DARK, None, 0.06, Matrix.Rotation(rad(-14), 3, "X")); g.box((0, 0.16, 0.36), (0.44, 0.46, 0.1), DARK, None, 0.04); g.box((0, 0.7, 0.4), (0.62, 0.3, 0.26), METAL, None, 0.06)
    g.tube([(0, -0.42, 0.42), (0, -0.27, 0.6)], [0.025, 0.025], METAL, None, 6); g.object("bodi").parent = root
    def axle(name, y, R, w, half):
        a = Geo().tube([(-half, 0, 0), (half, 0, 0)], [0.04, 0.04], METAL, None, 7)
        for s in (1, -1):
            a.torus((s * half, 0, 0), R * 0.68, R * 0.34, DARK, None, "X", 18, 9, w); a.torus((s * (half + 0.06), 0, 0), R * 0.42, 0.035, WHITE, None, "X", 14, 5); a.ball((s * (half + 0.05), 0, 0), (0.07, 0.1, 0.1), ACCENT, None, 9, 6)
            for i in range(4): q = math.pi * i / 2; a.ball((s * (half + 0.075), math.cos(q) * R * 0.42, math.sin(q) * R * 0.42), 0.035, GOLD, None, 6, 4)
        o = a.object(name); o.location = (0, y, R); o.parent = root
    axle("roda_depan", -0.58, 0.25, 1.25, 0.56); axle("roda_belakang", 0.62, 0.31, 1.45, 0.62)
    w = Geo().torus((0, 0, 0), 0.14, 0.028, DARK, None, "Y", 16, 6); w.box((0, 0, 0), (0.24, 0.03, 0.05), METAL, None, 0.01); o = w.object("setang_bentuk"); st = empty("setang", (0, -0.25, 0.62), root); o.parent = st
    t = Geo().ball((0, -0.72, 0.36), (0.42, 0.42, 0.24), SHIRT, None, 18, 11); t.ball((0, -1.1, 0.36), (0.14, 0.05, 0.08), WHITE, None, 10, 6)
    for s in (1, -1): t.ball((s * 0.22, -1.02, 0.47), (0.09, 0.07, 0.09), GOLD, None, 10, 7)
    t.object("tipe_bulat").parent = root
    t = Geo().tube([(0, -0.45, 0.36), (0, -0.8, 0.34), (0, -1.2, 0.29), (0, -1.36, 0.27)], [0.24, 0.21, 0.12, 0.02], SHIRT, None, 14, 0.8); t.box((0, -1.12, 0.2), (0.95, 0.22, 0.04), ACCENT, None, 0.015); t.box((0, 0.9, 0.92), (0.95, 0.24, 0.05), ACCENT, None, 0.02)
    for s in (1, -1): t.box((s * 0.34, 0.84, 0.72), (0.05, 0.14, 0.38), SHIRT, None, 0.015); t.tube([(s * 0.3, 0.6, 0.62), (s * 0.3, 1.0, 0.62)], [0.11, 0.13], WHITE, None, 11); t.tube([(s * 0.3, 1.0, 0.62), (s * 0.3, 1.26, 0.62)], [0.09, 0.01], GOLD, None, 9)
    t.object("tipe_roket").parent = root
    t = Geo().box((0, -0.72, 0.4), (0.6, 0.55, 0.2), SHIRT, None, 0.06, Matrix.Rotation(rad(8), 3, "X")); t.tube([(-0.44, -1.06, 0.36), (0.44, -1.06, 0.36)], [0.045, 0.045], METAL, None, 8)
    for s in (1, -1): t.tube([(s * 0.36, -0.42, 0.42), (s * 0.35, -0.1, 1.42), (s * 0.33, 0.45, 1.46), (s * 0.36, 0.72, 0.5)], [0.032] * 4, METAL, None, 7); t.ball((s * 0.2, -1.0, 0.52), (0.085, 0.05, 0.085), GOLD, None, 9, 6)
    t.tube([(-0.35, -0.1, 1.42), (0.35, -0.1, 1.42)], [0.032, 0.032], METAL, None, 7); t.tube([(-0.33, 0.45, 1.46), (0.33, 0.45, 1.46)], [0.032, 0.032], METAL, None, 7); t.torus((0, 0.98, 0.62), 0.19, 0.09, DARK, None, "Y", 16, 7); t.object("tipe_buggy").parent = root
    empty("dudukan", (0, 0.2, 0.42), root); export("vehicles/kart.glb")

def props():
    """Benda untuk Super Kart, Sky Fighter, Crazy Runner, dan Hero Arena."""
    reset()
    g = Geo().box((0, 0, 0), (0.95, 0.95, 0.95), GLASS, None, 0.1)
    for ax in ("X", "Y"):
        for s in (1, -1):
            R = Matrix.Rotation(rad(90 if ax == "X" else 0), 3, "Z"); pts = [(-0.17, 0.14), (-0.1, 0.25), (0.08, 0.26), (0.17, 0.14), (0.1, 0.02), (0.0, -0.05), (0, -0.14)]
            g.tube([R @ Vector((x * s, s * 0.49, z)) for x, z in pts], [0.05] * 7, WHITE, None, 6); g.ball(R @ Vector((0, s * 0.49, -0.27)), 0.06, WHITE, None, 7, 5)
    g.object("kotak")
    g = Geo().ball((0, 0, 0), 1, ACCENT, None, 20, 13); g.torus((0, 0, 0), 0.99, 0.09, WHITE, None, "X", 26, 5, 2.4); g.torus((0, 0, 0), 0.99, 0.09, WHITE, None, "Y", 26, 5, 2.4); g.object("bola")
    g = Geo().tube([(0, 0, -0.2), (0.12, 0, 0.9), (0.34, 0, 1.9), (0.66, 0, 2.75)], [0.2, 0.15, 0.12, 0.1], WOOD, None, 8)
    for i in range(7):
        a = 2 * math.pi * i / 7; d = Vector((math.cos(a), math.sin(a), 0)); T = Vector((0.66, 0, 2.75)); g.tube([T, T + d * 0.6 + Vector((0, 0, 0.22)), T + d * 1.15 + Vector((0, 0, 0.02)), T + d * 1.5 + Vector((0, 0, -0.42))], [0.07, 0.24, 0.2, 0.02], LEAF if i % 2 else LEAF2, None, 6, 0.22)
    for a in (0.5, 2.6, 4.6): g.ball((0.66 + 0.16 * math.cos(a), 0.16 * math.sin(a), 2.62), 0.12, WOOD, None, 8, 6)
    g.object("palem")
    g = Geo().tube([(0, 0, -0.2), (0, 0, 1.9)], [0.045, 0.045], WHITE, None, 7)
    for k in range(8): a0, a1 = [2 * math.pi * (k + j) / 8 for j in (0, 1)]; rows = [[Vector((r * math.cos(a0 + (a1 - a0) * i / 3), r * math.sin(a0 + (a1 - a0) * i / 3), 2.0 - r * r * 0.32)) for i in range(4)] for r in (0.02, 0.55, 1.15)]; g.grid(rows, PINK if k % 2 else WHITE, None, close=False); g.grid([[p - Vector((0, 0, 0.03)) for p in r] for r in rows][::-1], PINK if k % 2 else WHITE, None, close=False)
    g.object("payung", 70)
    g = Geo().ball((0, 0, 0.5), (0.62, 0.62, 0.56), WHITE, None, 14, 9).ball((0, 0, 1.28), (0.44, 0.44, 0.41), WHITE, None, 13, 9).ball((0, 0, 1.86), (0.31, 0.31, 0.3), WHITE, None, 12, 8)
    g.tube([(0, -0.28, 1.86), (0, -0.62, 1.83)], [0.06, 0.01], GOLD, None, 7); g.torus((0, 0, 1.6), 0.27, 0.08, PINK, None, "Z", 14, 6); g.tube([(0, 0, 2.08), (0, 0, 2.12), (0, 0, 2.12), (0, 0, 2.46)], [0.36, 0.36, 0.23, 0.21], DARK, None, 12)
    for s in (1, -1): g.ball((s * 0.11, -0.27, 1.95), 0.04, DARK, None, 6, 5); g.tube([(s * 0.38, 0, 1.36), (s * 0.95, 0, 1.68)], [0.04, 0.025], WOOD, None, 6)
    for z in (1.16, 1.36): g.ball((0, -0.44, z), 0.045, DARK, None, 6, 5)
    g.object("boneka_salju")
    export("environment/kart.glb")

    reset()
    g = Geo().grid([[Vector((r * math.cos(2 * math.pi * i / 16) * (1 + 0.07 * math.sin(i * 2.3)), r * math.sin(2 * math.pi * i / 16) * (1 + 0.07 * math.cos(i * 1.9)), z)) for i in range(16)] for z, r in ((-5.2, 0.5), (-3.8, 1.7), (-2.0, 3.3), (-0.6, 4.6), (-0.1, 5.0))], WOOD, None, cap0=Vector((0.2, 0, -6)))
    g.grid([[Vector((r * math.cos(2 * math.pi * i / 16) * (1 + 0.07 * math.sin(i * 2.3)), r * math.sin(2 * math.pi * i / 16) * (1 + 0.07 * math.cos(i * 1.9)), z)) for i in range(16)] for z, r in ((-0.35, 5.05), (0.05, 5.1), (0.45, 4.2), (0.9, 2.2))], LEAF, None, cap1=Vector((0, 0, 1.05)))
    for x, y, k in ((1.8, 0.8, 1), (-1.6, 1.4, 0.8), (-0.4, -2.0, 0.9)): g.tube([(x, y, 0.6), (x, y, 1.6 * k + 0.6)], [0.16, 0.12], WOOD, None, 7); g.ball((x, y, 2.3 * k + 0.6), (0.95 * k, 0.95 * k, 0.85 * k), LEAF2, None, 10, 7)
    g.object("pulau", 35)
    g = Geo()
    for k in range(10): a0, a1 = [2 * math.pi * (k + j) / 10 for j in (0, 1)]; g.grid([[Vector((r * math.cos(a0 + (a1 - a0) * i / 3), r * math.sin(a0 + (a1 - a0) * i / 3), z)) for i in range(4)] for z, r in ((0.6, 0.55), (1.3, 1.35), (2.3, 2.1), (3.4, 2.25), (4.4, 1.8), (5.1, 0.9), (5.35, 0.02))], (PINK, WHITE)[k % 2], None, close=False)
    g.box((0, 0, -1.0), (0.9, 0.9, 0.7), WOOD, None, 0.12)
    for x in (1, -1):
        for y in (1, -1): g.tube([(x * 0.4, y * 0.4, -0.7), (x * 0.42, y * 0.42, 0.65)], [0.03, 0.03], DARK, None, 5)
    g.object("balon", 60)
    g = Geo().ball((0, 0, 0), (1.7, 1.3, 0.9), STONE, None, 14, 8).ball((1.4, 0.1, -0.15), (1.1, 0.95, 0.7), STONE, None, 11, 7).ball((-1.4, 0, -0.1), (1.15, 0.95, 0.7), STONE, None, 11, 7).ball((0.3, 0, 0.7), (1.05, 0.9, 0.7), STONE, None, 11, 7)
    for x in (-0.7, 0.8): g.tube([(x, 0, -0.7), (x - 0.35, 0, -1.4), (x + 0.12, 0, -1.4), (x - 0.25, 0, -2.3)], [0.2, 0.16, 0.14, 0.01], GOLD, None, 5)
    for s in (1, -1): g.ball((s * 0.42, -1.2, 0.08), (0.16, 0.08, 0.2), WHITE, None, 9, 6); g.ball((s * 0.4, -1.27, 0.04), (0.09, 0.05, 0.12), DARK, None, 8, 5); g.box((s * 0.42, -1.24, 0.34), (0.38, 0.06, 0.07), DARK, None, 0.02, Matrix.Rotation(rad(s * -20), 3, "Y"))
    g.object("badai")
    g = Geo().ball((0, 0, 0), (0.7, 0.7, 0.6), SHIRT, None, 16, 10); g.torus((0, 0, -0.05), 0.72, 0.1, WHITE, None, "Z", 20, 7); g.ball((0, -0.52, 0.08), (0.36, 0.24, 0.28), DARK, None, 14, 8)
    for s in (1, -1): g.ball((s * 0.14, -0.72, 0.1), (0.08, 0.04, 0.11), GLASS, None, 8, 6); g.tube([(s * 0.6, 0, 0.1), (s * 1.05, 0, 0.45)], [0.06, 0.05], METAL, None, 6); g.ball((s * 1.05, 0, 0.52), (0.55, 0.55, 0.04), WHITE, None, 14, 5); g.ball((s * 1.05, 0, 0.55), 0.09, GOLD, None, 7, 5)
    g.tube([(0, 0, 0.55), (0, 0, 0.85)], [0.03, 0.03], METAL, None, 5); g.ball((0, 0, 0.92), 0.1, PINK, None, 8, 6); g.object("drone")
    export("environment/langit.glb")

    reset()
    g = Geo().tube([(0, 0, -0.1), (0, 0, 0.3), (0, 0, 0.35), (0, 0, 2.4), (0, 0, 2.45), (0, 0, 2.8)], [0.75, 0.75, 0.52, 0.48, 0.7, 0.7], WHITE, None, 14); g.torus((0, 0, 1.4), 0.5, 0.09, ACCENT, None, "Z", 16, 6); g.ball((0, 0, 3.2), 0.45, ACCENT, None, 14, 9); g.object("pilar", 35)
    g = Geo()
    for x, y, h, t in ((0, 0, 1.5, 0), (0.42, 0.1, 0.95, 18), (-0.38, 0.16, 1.05, -16), (0.05, -0.4, 0.8, 4)): R = Matrix.Rotation(rad(t), 3, "Y"); b = Vector((x, y, 0)); g.tube([b + R @ Vector((0, 0, -0.1)), b + R @ Vector((0, 0, h * 0.7)), b + R @ Vector((0, 0, h))], [0.2, 0.26, 0.01], GLASS if t <= 0 else ACCENT, None, 6)
    g.object("kristal", 20)
    g = Geo().tube([(0, 0, -0.1), (0, 0, 3.4)], [0.06, 0.05], WHITE, None, 7); g.ball((0, 0, 3.45), 0.11, GOLD, None, 8, 6); rows = [[Vector((0.05 + 1.5 * i / 6, 0.12 * math.sin(i * 1.1), z - 0.04 * i * (0.5 if z > 2.9 else -0.5))) for i in range(7)] for z in (2.35, 3.3)]; g.grid(rows, ACCENT, None, close=False); g.grid([[p + Vector((0, 0.03, 0)) for p in r] for r in rows][::-1], ACCENT, None, close=False); g.object("bendera", 80)
    g = Geo().tube([(0, 0, 0), (0, 0, -3.6)], [0.09, 0.09], METAL, None, 8); g.tube([(-0.85, 0, -4.1), (-0.8, 0, -4.1), (0.8, 0, -4.1), (0.85, 0, -4.1)], [0.5, 0.58, 0.58, 0.5], PINK, None, 16)
    for s in (1, -1): g.torus((s * 0.5, 0, -4.1), 0.58, 0.05, WHITE, None, "X", 18, 5, 1.6)
    g.object("palu")
    export("environment/arena.glb")


def traffic():
    """Jalan Raya 3D: mobil pemain beratap terbuka (vehicles/mobil.glb) dan lalu lintas (environment/jalan.glb)."""
    reset(); root = empty("mobil"); g = Geo()
    g.box((0, 0, 0.4), (1.5, 3.0, 0.3), SHIRT, None, 0.12); g.box((0, 0.35, 0.6), (1.1, 1.15, 0.12), DARK, None, 0.04)
    for s in (1, -1): g.box((s * 0.66, 0.25, 0.68), (0.2, 1.7, 0.34), SHIRT, None, 0.09)
    g.box((0, 0.74, 0.92), (0.9, 0.2, 0.62), WOOD, None, 0.08, Matrix.Rotation(rad(-10), 3, "X"))
    g.box((0, -0.55, 0.98), (1.2, 0.05, 0.42), GLASS, None, 0.02, Matrix.Rotation(rad(-24), 3, "X"))
    for y, c in ((-1.52, WHITE), (1.52, WHITE)): g.box((0, y, 0.34), (1.44, 0.16, 0.16), c, None, 0.06)
    for s in (1, -1): g.ball((s * 0.5, -1.47, 0.55), (0.16, 0.08, 0.13), GOLD, None, 10, 7); g.box((s * 0.52, 1.5, 0.56), (0.26, 0.06, 0.12), PINK, None, 0.02)
    g.tube([(0, -0.5, 0.7), (0, -0.2, 0.88)], [0.03, 0.03], METAL, None, 6); g.object("bodi").parent = root
    def axle(name, y, R, half):
        a = Geo().tube([(-half, 0, 0), (half, 0, 0)], [0.05, 0.05], METAL, None, 7)
        for s in (1, -1):
            a.torus((s * half, 0, 0), R * 0.66, R * 0.36, DARK, None, "X", 18, 8, 1.2); a.ball((s * (half + 0.06), 0, 0), (0.06, R * 0.5, R * 0.5), WHITE, None, 12, 6)
            for i in range(4): q = math.pi * i / 2; a.ball((s * (half + 0.11), math.cos(q) * R * 0.3, math.sin(q) * R * 0.3), 0.035, METAL, None, 6, 4)
        o = a.object(name); o.location = (0, y, R); o.parent = root
    axle("roda_depan", -0.95, 0.33, 0.74); axle("roda_belakang", 0.98, 0.33, 0.74)
    w = Geo().torus((0, 0, 0), 0.17, 0.03, DARK, None, "Y", 16, 6); w.box((0, 0, 0), (0.28, 0.03, 0.05), METAL, None, 0.01); o = w.object("setang_bentuk"); st = empty("setang", (0, -0.16, 0.9), root); o.parent = st
    t = Geo().box((0, -1.02, 0.62), (1.3, 0.95, 0.26), SHIRT, None, 0.12); t.box((0, 1.18, 0.64), (1.3, 0.62, 0.24), SHIRT, None, 0.11)
    for s in (1, -1): t.box((s * 0.17, -1.02, 0.755), (0.16, 0.84, 0.02), ACCENT, None, 0); t.box((s * 0.17, 1.18, 0.765), (0.16, 0.5, 0.02), ACCENT, None, 0)
    t.object("tipe_kabrio").parent = root
    t = Geo().tube([(0, -0.5, 0.6), (0, -1.0, 0.58), (0, -1.5, 0.46), (0, -1.74, 0.4)], [0.62, 0.58, 0.4, 0.05], SHIRT, None, 16, 0.42); t.box((0, 1.2, 0.62), (1.3, 0.6, 0.2), SHIRT, None, 0.09); t.box((0, 1.5, 1.14), (1.6, 0.34, 0.06), ACCENT, None, 0.02); t.box((0, -1.6, 0.24), (1.6, 0.3, 0.05), ACCENT, None, 0.02)
    for s in (1, -1): t.box((s * 0.5, 1.46, 0.92), (0.07, 0.2, 0.42), DARK, None, 0.02); t.tube([(s * 0.3, 1.45, 0.4), (s * 0.3, 1.76, 0.4)], [0.1, 0.12], METAL, None, 10)
    t.object("tipe_balap").parent = root
    t = Geo().box((0, -1.02, 0.7), (1.24, 0.95, 0.42), SHIRT, None, 0.07); t.box((0, 1.2, 0.68), (1.3, 0.56, 0.36), SHIRT, None, 0.07); t.torus((0, 1.62, 0.8), 0.24, 0.11, DARK, None, "Y", 16, 7); t.ball((0, 1.68, 0.8), (0.15, 0.05, 0.15), WHITE, None, 10, 5); t.box((0, -1.5, 0.72), (0.7, 0.05, 0.22), METAL, None, 0.02)
    for s in (1, -1): t.tube([(s * 0.62, 1.0, 0.8), (s * 0.6, 0.98, 1.95)], [0.045, 0.045], DARK, None, 7)
    t.tube([(-0.6, 0.98, 1.95), (0.6, 0.98, 1.95)], [0.045, 0.045], DARK, None, 7)
    for s in (0.36, -0.36): t.ball((s, 0.96, 2.05), (0.12, 0.08, 0.1), GOLD, None, 9, 6)
    t.object("tipe_jip").parent = root
    empty("dudukan", (0, 0.42, 0.62), root); export("vehicles/mobil.glb")

    reset()
    def wheels(g, half, ys, R=0.34):
        for y in ys:
            for s in (1, -1): g.torus((s * half, y, R), R * 0.64, R * 0.36, DARK, None, "X", 12, 5, 1.2); g.ball((s * (half + 0.07), y, R), (0.05, R * 0.46, R * 0.46), WHITE, None, 8, 4)
    def lamps(g, half, y0, y1, z):
        for s in (1, -1): g.ball((s * half, y0, z), (0.17, 0.08, 0.13), GOLD, None, 9, 6); g.box((s * half, y1, z), (0.3, 0.06, 0.14), PINK, None, 0.02)
        for y in (y0, y1): g.box((0, y, z - 0.24), (half * 2 + 0.4, 0.14, 0.14), WHITE, None, 0.05)
    g = Geo().box((0, 0, 0.55), (1.72, 3.7, 0.5), SHIRT, None, 0.17); g.box((0, 0.2, 0.98), (1.5, 2.0, 0.5), GLASS, None, 0.12, None, 0.8); g.box((0, 0.2, 1.22), (1.2, 1.36, 0.1), SHIRT, None, 0.04); g.box((0, -1.35, 0.805), (0.34, 0.8, 0.02), ACCENT, None, 0); g.box((0, 0.2, 1.28), (0.34, 1.3, 0.02), ACCENT, None, 0); lamps(g, 0.6, -1.85, 1.85, 0.6); wheels(g, 0.82, (-1.15, 1.15)); g.object("sedan")
    g = Geo().box((0, 0, 0.55), (1.72, 3.7, 0.5), SHIRT, None, 0.17); g.box((0, 0.2, 0.98), (1.5, 2.0, 0.5), GLASS, None, 0.12, None, 0.8); g.box((0, 0.2, 1.22), (1.2, 1.36, 0.1), SHIRT, None, 0.04); g.box((0, 0.1, 1.4), (0.7, 0.26, 0.26), WHITE, None, 0.05); g.box((0, 0.1, 1.4), (0.5, 0.28, 0.12), DARK, None, 0.02)
    for i in range(6): g.box((-0.55 + i * 0.22, -1.2, 0.805), (0.11, 0.16, 0.02), DARK, None, 0)
    lamps(g, 0.6, -1.85, 1.85, 0.6); wheels(g, 0.82, (-1.15, 1.15)); g.object("taksi")
    g = Geo().box((0, 0.1, 0.95), (1.8, 3.9, 1.2), SHIRT, None, 0.22); g.box((0, -1.72, 1.2), (1.5, 0.34, 0.5), GLASS, None, 0.08, Matrix.Rotation(rad(-12), 3, "X")); g.box((0, 0.2, 1.24), (1.86, 2.4, 0.4), GLASS, None, 0.05); g.box((0, 0.3, 1.6), (1.2, 2.6, 0.1), WHITE, None, 0.04)
    for i in range(4): g.box((0, -0.6 + i * 0.6, 1.67), (1.3, 0.1, 0.08), METAL, None, 0.03)
    lamps(g, 0.66, -1.9, 2.06, 0.66); wheels(g, 0.86, (-1.2, 1.3)); g.object("van")
    g = Geo().box((0, 0, 0.6), (1.78, 4.0, 0.46), SHIRT, None, 0.14); g.box((0, -0.45, 1.08), (1.56, 1.3, 0.62), GLASS, None, 0.12, None, 0.84); g.box((0, -0.45, 1.38), (1.26, 0.95, 0.1), SHIRT, None, 0.04); g.box((0, 1.1, 0.86), (1.46, 1.6, 0.1), DARK, None, 0.02)
    for s in (1, -1): g.box((s * 0.82, 1.1, 0.98), (0.12, 1.8, 0.36), SHIRT, None, 0.04)
    g.box((0, 1.95, 0.98), (1.7, 0.12, 0.36), SHIRT, None, 0.04)
    for x, y in ((-0.35, 0.8), (0.35, 0.8), (0, 1.4)): g.box((x, y, 1.12), (0.58, 0.5, 0.44), GOLD, None, 0.07)
    lamps(g, 0.62, -2.0, 2.02, 0.66); wheels(g, 0.86, (-1.25, 1.25), 0.38); g.object("pikap")
    g = Geo().box((0, -2.15, 1.05), (1.9, 1.5, 1.5), SHIRT, None, 0.2); g.box((0, -2.78, 1.36), (1.6, 0.3, 0.62), GLASS, None, 0.07, Matrix.Rotation(rad(-8), 3, "X")); g.box((0, 0.75, 1.42), (2.0, 4.1, 1.9), WHITE, None, 0.1); g.box((0, 0.75, 1.3), (2.04, 4.14, 0.3), SHIRT, None, 0.03); g.box((0, 0.75, 2.39), (0.5, 3.8, 0.02), ACCENT, None, 0); g.box((0, 0.1, 0.42), (1.3, 5.6, 0.2), DARK, None, 0.04)
    lamps(g, 0.7, -2.92, 2.84, 0.62); wheels(g, 0.9, (-2.05, 0.9, 1.9), 0.42); g.object("truk")
    g = Geo().box((0, 0, 1.25), (2.05, 6.8, 1.75), SHIRT, None, 0.22); g.box((0, 0.1, 1.55), (2.11, 5.9, 0.56), GLASS, None, 0.05); g.box((0, -3.3, 1.5), (1.75, 0.26, 0.85), GLASS, None, 0.07); g.box((0, 0, 2.14), (1.5, 6.0, 0.08), WHITE, None, 0.03); g.box((0, 0, 0.8), (2.1, 6.3, 0.14), ACCENT, None, 0.02)
    for y in (-1.5, 1.5): g.box((0, y, 2.24), (0.9, 0.9, 0.16), METAL, None, 0.05)
    lamps(g, 0.76, -3.42, 3.42, 0.7); wheels(g, 0.96, (-2.2, 2.1), 0.44); g.object("bus")
    g = Geo().box((0, 0, 1.1), (4.0, 3.0, 2.4), SHIRT, None, 0.05)
    for s in (1, -1): g.box((s * 1.12, 0, 2.86), (2.72, 3.5, 0.18), STONE, None, 0.04, Matrix.Rotation(rad(s * 33), 3, "Y"))
    g.grid([[Vector((-2, y, 2.25)), Vector((2, y, 2.25)), Vector((0, y, 3.5))] for y in (-1.45, 1.45)], SHIRT, None, cap0=Vector((0, -1.45, 2.6)), cap1=Vector((0, 1.45, 2.6)))
    g.box((0, -1.52, 0.85), (1.1, 0.08, 1.7), WOOD, None, 0.02)
    for s in (1, -1): g.box((s * 1.3, -1.52, 1.4), (0.75, 0.08, 0.7), WHITE, None, 0.02); g.box((s * 1.3, -1.56, 1.4), (0.58, 0.06, 0.53), GLASS, None, 0.01)
    g.object("rumah")
    g = Geo()
    for y in (-1.95, 0.0): g.box((0, y, 0.45), (0.16, 0.16, 1.1), WOOD, None, 0.03)
    for z in (0.42, 0.78): g.box((0, 0, z), (0.08, 4.0, 0.14), WOOD, None, 0.02)
    g.object("pagar_kayu")
    Geo().tube([(-0.62, 0, 0.55), (-0.58, 0, 0.55), (0.58, 0, 0.55), (0.62, 0, 0.55)], [0.5, 0.56, 0.56, 0.5], GOLD, None, 16).torus((-0.3, 0, 0.55), 0.56, 0.03, WOOD, None, "X", 16, 5).torus((0.3, 0, 0.55), 0.56, 0.03, WOOD, None, "X", 16, 5).object("jerami")
    export("environment/jalan.glb")


def stadium():
    """Juara Atletik 3D: tribun, penonton, gawang, lembing, dan lampu."""
    reset(); g = Geo()
    for i in range(5): g.box((0, i * 1.15, 0.35 + i * 0.35), (10, 1.15, 0.7 + i * 0.7), STONE, None, 0.03); g.box((0, i * 1.15 + 0.2, 0.78 + i * 0.7), (9.8, 0.5, 0.14), SHIRT if i % 2 else ACCENT, None, 0.03)
    g.box((0, -0.72, 0.65), (10, 0.14, 1.3), WHITE, None, 0.03); g.box((0, 5.6, 2.6), (10, 0.2, 5.2), PANTS, None, 0.03)
    for x in (-4.6, 4.6): g.tube([(x, 5.3, 0), (x, 5.3, 6.4)], [0.12, 0.1], WHITE, None, 8)
    g.box((0, 2.9, 6.5), (10, 6.4, 0.18), WHITE, None, 0.05, Matrix.Rotation(rad(-7), 3, "X")); g.object("tribun")
    g = Geo().ball((0, 0, 0.34), (0.24, 0.18, 0.34), SHIRT, None, 9, 6).ball((0, 0, 0.8), (0.2, 0.19, 0.2), SKIN, None, 9, 7).shell((0, 0.01, 0.82), (0.22, 0.21, 0.21), lambda a: rad(82), HAIR, None, 10, 4)
    for s in (1, -1): g.tube([(s * 0.2, 0, 0.5), (s * 0.38, -0.04, 0.86)], [0.06, 0.05], SKIN, None, 6)
    g.object("penonton")
    g = Geo()
    for s in (1, -1): g.tube([(s * 0.72, 0, 0), (s * 0.72, 0, 0.84)], [0.035, 0.035], METAL, None, 7); g.box((s * 0.72, -0.24, 0.04), (0.08, 0.6, 0.08), METAL, None, 0.02)
    g.box((0, 0, 0.8), (1.6, 0.06, 0.18), WHITE, None, 0.02)
    for x in (-0.55, 0, 0.55): g.box((x, -0.005, 0.8), (0.26, 0.07, 0.182), PINK, None, 0)
    g.object("gawang")
    g = Geo().tube([(0, 1.1, 0), (0, 0.9, 0), (0, -0.9, 0), (0, -1.25, 0)], [0.015, 0.032, 0.032, 0.004], ACCENT, None, 8); g.tube([(0, 0.2, 0), (0, -0.2, 0)], [0.046, 0.046], PINK, None, 8); g.object("lembing")
    g = Geo().tube([(0, 0, 0), (0, 0, 9)], [0.2, 0.13], METAL, None, 8); g.box((0, 0, 9.4), (2.4, 0.3, 1.3), DARK, None, 0.05)
    for x in (-0.8, 0, 0.8):
        for z in (9.1, 9.7): g.ball((x, -0.17, z), (0.26, 0.08, 0.22), GOLD, None, 9, 5)
    g.object("lampu")
    export("environment/stadion.glb")


def toys():
    """Makhluk Dunia Lompat, pasukan Perang Benteng, dan meriam Rantai Warna."""
    reset()
    def eyes(g, y, z, gap=0.13, r=0.07):
        for s in (1, -1): g.ball((s * gap, y, z), (r, r * 0.5, r * 1.25), WHITE, None, 9, 7); g.ball((s * gap, y - r * 0.4, z - 0.01), (r * 0.5, r * 0.35, r * 0.75), DARK, None, 7, 5)
    g = Geo().tube([(0, 0, 0), (0, 0, 0.12), (0, 0, 0.42), (0, 0, 0.62), (0, 0, 0.7)], [0.42, 0.46, 0.38, 0.26, 0.04], SHIRT, None, 16); g.tube([(0, 0, 0.55), (0, 0, 0.66), (0, 0, 0.74)], [0.31, 0.28, 0.05], WHITE, None, 14); g.ball((0, 0, 0.8), 0.09, PINK, None, 9, 7); eyes(g, -0.36, 0.36)
    for s in (1, -1): g.ball((s * 0.2, -0.1, 0.03), (0.15, 0.2, 0.09), WOOD, None, 9, 6)
    g.object("puding")
    g = Geo().ball((0, 0, 0.34), (0.42, 0.48, 0.34), WOOD, None, 14, 9); g.ball((0, -0.42, 0.26), (0.2, 0.2, 0.17), SKIN, None, 10, 7); g.ball((0, -0.61, 0.28), 0.05, DARK, None, 7, 5); eyes(g, -0.52, 0.38, 0.1, 0.05)
    for i in range(4):
        for j in range(7): a = rad(20 + j * 23.3); t = rad(-30 + i * 34); d = Vector((math.cos(a), math.sin(t) * 0.9, math.sin(a) * max(0.25, math.cos(t)))); c = Vector((0, 0.06, 0.34)); g.tube([c + Vector((d.x * 0.36, d.y * 0.42, d.z * 0.3)), c + Vector((d.x * 0.62, d.y * 0.66, d.z * 0.56))], [0.075, 0.005], PINK, None, 5)
    g.object("landak")
    # Pasukan: menghadap -Y (maju), warna tim = SHIRT.
    g = Geo().ball((0, 0, 0.46), (0.4, 0.5, 0.36), PINK, None, 16, 10); g.tube([(0, -0.44, 0.48), (0, -0.62, 0.48)], [0.15, 0.14], SHIRT, None, 12); g.box((0, 0, 0.82), (0.08, 0.3, 0.05), DARK, None, 0.01); eyes(g, -0.42, 0.64, 0.17, 0.06); g.tube([(0, 0.05, 0.84), (0, 0.05, 1.0)], [0.16, 0.16], GOLD, None, 14, 0.25)
    for x in (1, -1):
        g.tube([(x * 0.26, -0.14, 0.75), (x * 0.32, -0.16, 0.94)], [0.1, 0.02], PINK, None, 7)
        for y in (-0.26, 0.26): g.tube([(x * 0.2, y, 0.2), (x * 0.2, y, 0)], [0.1, 0.11], SHIRT, None, 8)
    g.object("celengan")
    g = Geo().box((0, 0, 0.16), (0.7, 0.86, 0.16), WOOD, None, 0.03)
    for x in (1, -1): g.tube([(x * 0.3, 0.1, 0.2), (x * 0.3, -0.06, 0.8)], [0.05, 0.05], WOOD, None, 7); g.torus((x * 0.4, -0.28, 0.18), 0.14, 0.05, DARK, None, "X", 12, 5); g.torus((x * 0.4, 0.3, 0.18), 0.14, 0.05, DARK, None, "X", 12, 5)
    g.tube([(-0.34, -0.06, 0.8), (0.34, -0.06, 0.8)], [0.05, 0.05], SHIRT, None, 7); g.tube([(0, 0.36, 0.42), (0, -0.14, 0.98)], [0.05, 0.045], WOOD, None, 7); g.tube([(0, 0.5, 0.36), (0, 0.42, 0.48), (0, 0.38, 0.52)], [0.06, 0.18, 0.19], SHIRT, None, 12); g.ball((0, 0.42, 0.56), 0.14, STONE, None, 9, 6); g.box((0, -0.44, 0.34), (0.5, 0.06, 0.26), SHIRT, None, 0.02); g.object("ketapel")
    g = Geo()
    for r in range(4):
        for i in range(2 if r % 2 else 3):
            w = 0.5 if r % 2 else 0.33; x = (i - 0.5) * 0.51 if r % 2 else (i - 1) * 0.34; g.box((x, 0, 0.13 + r * 0.26), (w * 0.96, 0.42, 0.24), PINK if (r + i) % 2 else WOOD, None, 0.03)
    for x in (-0.36, 0, 0.36): g.box((x, 0, 1.12), (0.22, 0.42, 0.18), SHIRT, None, 0.03)
    eyes(g, -0.22, 0.66, 0.16, 0.07); g.object("tembok")
    def soldier(g, k, armor):
        for s in (1, -1): g.tube([(s * 0.12 * k, 0, 0.28 * k), (s * 0.12 * k, 0, 0.02)], [0.09 * k, 0.1 * k], DARK, None, 8); g.tube([(s * 0.26 * k, 0, 0.66 * k), (s * 0.3 * k, -0.2 * k, 0.46 * k)], [0.07 * k, 0.075 * k], armor, None, 7)
        g.tube([(0, 0, 0.26 * k), (0, 0, 0.5 * k), (0, 0, 0.74 * k)], [0.2 * k, 0.23 * k, 0.17 * k], armor, None, 12); g.ball((0, 0, 0.94 * k), (0.2 * k, 0.19 * k, 0.2 * k), SKIN, None, 12, 8)
    g = Geo(); soldier(g, 1, SHIRT); eyes(g, -0.17, 0.96, 0.08, 0.04); g.tube([(0, 0, 1.04), (0, 0, 1.12), (0, 0, 1.42), (0, 0, 1.46)], [0.21, 0.2, 0.17, 0.06], DARK, None, 12); g.box((0, -0.2, 1.2), (0.12, 0.04, 0.14), GOLD, None, 0.01); g.tube([(0.3, -0.2, 0.3), (0.3, -0.26, 1.35)], [0.03, 0.03], WOOD, None, 6); g.tube([(0.3, -0.26, 1.35), (0.3, -0.28, 1.58)], [0.07, 0.004], METAL, None, 6); g.object("prajurit")
    g = Geo(); soldier(g, 1.22, METAL); g.tube([(0, 0, 0.98), (0, 0, 1.36), (0, 0, 1.42)], [0.27, 0.27, 0.2], METAL, None, 14); g.box((0, -0.25, 1.18), (0.34, 0.06, 0.06), DARK, None, 0.01); g.tube([(0, 0, 1.4), (0, 0.12, 1.62), (0, 0.34, 1.58)], [0.07, 0.09, 0.03], SHIRT, None, 8); g.box((-0.38, -0.3, 0.62), (0.46, 0.08, 0.62), SHIRT, None, 0.05); g.box((-0.38, -0.35, 0.62), (0.1, 0.03, 0.5), WHITE, None, 0.01); g.box((0.4, -0.42, 0.86), (0.07, 0.07, 0.8), METAL, None, 0.02, Matrix.Rotation(rad(28), 3, "X")); g.object("ksatria")
    g = Geo().box((0, 0, 0.34), (0.56, 0.98, 0.26), SHIRT, None, 0.1); g.box((0, 0.1, 0.56), (0.44, 0.46, 0.24), GLASS, None, 0.07, None, 0.8); g.box((0, -0.55, 0.3), (0.5, 0.12, 0.14), WHITE, None, 0.04); g.tube([(0, 0.48, 0.42), (0, 0.72, 0.42)], [0.03, 0.03], METAL, None, 6)
    for x in (0.12, -0.12): g.torus((x, 0.76, 0.42), 0.1, 0.03, GOLD, None, "Y", 12, 5)
    for x in (1, -1):
        g.ball((x * 0.17, -0.5, 0.42), (0.08, 0.05, 0.07), GOLD, None, 8, 5)
        for y in (-0.3, 0.3): g.torus((x * 0.3, y, 0.17), 0.12, 0.06, DARK, None, "X", 12, 6)
    g.object("mobil")
    g = Geo().ball((0, 0, 0.36), 0.36, DARK, None, 16, 11); g.tube([(0, 0, 0.7), (0, 0, 0.8)], [0.12, 0.12], METAL, None, 10); g.tube([(0, 0, 0.8), (0.06, 0, 0.94), (0.16, 0, 1.0)], [0.025, 0.025, 0.02], WOOD, None, 6); g.ball((0.18, 0, 1.02), 0.07, GOLD, None, 8, 6); g.torus((0, 0, 0.36), 0.35, 0.05, SHIRT, None, "Z", 20, 6); eyes(g, -0.33, 0.46, 0.12, 0.07); g.object("bom")
    g = Geo().box((0, 0, 1.0), (1.5, 7.6, 2.0), STONE, None, 0.05)
    for y in (-3.6, 3.6): g.tube([(0, y, 0), (0, y, 3.1), (0, y, 3.15), (0, y, 3.4)], [0.82, 0.8, 0.95, 0.95], STONE, None, 14); g.tube([(0, y, 3.4), (0, y, 4.7)], [1.02, 0.02], SHIRT, None, 14); g.tube([(0, y, 4.6), (0, y, 5.3)], [0.03, 0.03], METAL, None, 5); g.box((0, y - 0.32, 5.12), (0.03, 0.6, 0.34), SHIRT, None, 0.01)
    for i in range(7): g.box((-0.6, -2.7 + i * 0.9, 2.2), (0.3, 0.5, 0.44), WHITE, None, 0.04); g.box((0.6, -2.7 + i * 0.9, 2.2), (0.3, 0.5, 0.44), WHITE, None, 0.04)
    for x in (0.77, -0.77): g.box((x, 0, 0.8), (0.06, 1.3, 1.6), WOOD, None, 0.02); g.box((x, -2.1, 1.3), (0.05, 0.4, 0.6), DARK, None, 0.02); g.box((x, 2.1, 1.3), (0.05, 0.4, 0.6), DARK, None, 0.02)
    g.object("istana")
    g = Geo().tube([(0, 0, 0), (0, 0, 0.25), (0, 0, 0.32)], [1.15, 1.1, 0.8], WOOD, None, 24); g.ball((0, 0, 0.5), (0.78, 0.78, 0.5), SHIRT, None, 20, 12); g.tube([(0, 0, 0.62), (0, -0.7, 0.66), (0, -0.98, 0.67), (0, -1.0, 0.67), (0, -1.16, 0.67)], [0.4, 0.42, 0.42, 0.52, 0.52], ACCENT, None, 18)
    for s in (1, -1): g.ball((s * 0.42, -0.1, 1.0), 0.19, WHITE, None, 12, 8); g.ball((s * 0.42, -0.24, 1.03), 0.1, DARK, None, 10, 7)
    g.object("meriam"); export("environment/mainan.glb")

def stunt():
    """Papan luncur, BMX, dan sepatu roda untuk Taman Trik; hanya satu bagian tipe_* yang ditampilkan."""
    reset(); root = empty("papan")
    g = Geo().box((0, 0, 0.13), (0.24, 0.66, 0.035), SHIRT, None, 0.015)
    for s in (1, -1): g.box((0, s * 0.4, 0.165), (0.24, 0.2, 0.035), SHIRT, None, 0.015, Matrix.Rotation(rad(s * 22), 3, "X"))
    g.box((0, 0, 0.152), (0.2, 0.6, 0.012), DARK, None, 0.004)
    for y in (0.24, -0.24):
        g.tube([(-0.11, y, 0.075), (0.11, y, 0.075)], [0.022, 0.022], METAL, None, 6)
        for x in (0.11, -0.11): g.tube([(x - 0.025, y, 0.06), (x + 0.025, y, 0.06)], [0.058, 0.058], WHITE, None, 12)
    g.object("tipe_skate").parent = root
    t = empty("tipe_bmx", (0, 0, 0), root); g = Geo()
    g.tube([(0, -0.3, 0.6), (0, 0.16, 0.56)], [0.035, 0.032], SHIRT, None, 9); g.tube([(0, -0.28, 0.54), (0, 0.06, 0.26)], [0.038, 0.035], SHIRT, None, 9); g.tube([(0, 0.18, 0.66), (0, 0.06, 0.26)], [0.028, 0.03], SHIRT, None, 8)
    for x in (0.055, -0.055): g.tube([(x, 0.06, 0.26), (x, 0.42, 0.25)], [0.018, 0.018], SHIRT, None, 6); g.tube([(x, 0.17, 0.54), (x, 0.42, 0.25)], [0.016, 0.016], SHIRT, None, 6)
    g.box((0, 0.2, 0.68), (0.13, 0.26, 0.05), DARK, None, 0.022); g.tube([(-0.05, 0.06, 0.26), (0.05, 0.06, 0.26)], [0.075, 0.075], METAL, None, 12); g.tube([(-0.17, 0.06, 0.18), (0.17, 0.06, 0.34)], [0.014, 0.014], METAL, None, 5)
    for x, z in ((-0.2, 0.17), (0.2, 0.35)): g.box((x, 0.06, z), (0.1, 0.09, 0.03), DARK, None, 0.01)
    g.tube([(-0.15, 0.42, 0.25), (0.15, 0.42, 0.25)], [0.02, 0.02], METAL, None, 6); g.object("rangka").parent = t
    wheel("roda_belakang", (0, 0.42, 0.25), 0.2, 0.048, t); fork = empty("setang", (0, -0.32, 0.62), t); f = Geo()
    for x in (0.06, -0.06): f.tube([(x, 0, 0), (x, -0.12, -0.37)], [0.02, 0.018], ACCENT, None, 7)
    f.tube([(0, 0, -0.04), (0, 0.03, 0.12)], [0.03, 0.026], METAL, None, 8)
    for x in (1, -1): f.tube([(0, 0.03, 0.1), (x * 0.14, 0.04, 0.24), (x * 0.33, 0.12, 0.27)], [0.018, 0.018, 0.02], METAL, None, 7); f.tube([(x * 0.24, 0.09, 0.26), (x * 0.36, 0.13, 0.275)], [0.03, 0.03], DARK, None, 7)
    f.box((0, -0.03, 0.17), (0.2, 0.02, 0.14), WHITE, None, 0.01); f.object("setang_bentuk").parent = fork; wheel("roda_depan", (0, -0.12, -0.37), 0.2, 0.048, fork)
    g = Geo()
    for x in (0.1, -0.1):
        g.box((x, -0.03, 0.17), (0.13, 0.3, 0.11), SHIRT, None, 0.045); g.box((x, -0.03, 0.115), (0.1, 0.32, 0.03), WHITE, None, 0.01); g.ball((x, -0.2, 0.15), (0.05, 0.05, 0.045), ACCENT, None, 8, 6)
        for y in (-0.15, -0.05, 0.05, 0.13): g.tube([(x - 0.02, y, 0.05), (x + 0.02, y, 0.05)], [0.048, 0.048], GOLD, None, 11)
    g.object("tipe_roda").parent = root; empty("dudukan", (0, 0, 0), root); export("vehicles/ekstrem.glb")

def sports():
    """Bola, gawang, ring, dan perlengkapan bisbol."""
    reset()
    g = Geo().ball((0, 0, 0), 0.24, WHITE, None, 20, 14)
    phi = (1 + 5 ** 0.5) / 2
    for a in (1, -1):
        for b in (phi, -phi):
            for v in ((0, a, b), (a, b, 0), (b, 0, a)): d = Vector(v).normalized(); g.ball(d * 0.182, 0.0815, DARK, None, 9, 6)
    g.object("bola_sepak")
    g = Geo().ball((0, 0, 0), 0.24, ACCENT, None, 20, 14)
    for ax in ("X", "Y", "Z"): g.torus((0, 0, 0), 0.237, 0.009, DARK, None, ax, 28, 5)
    g.object("bola_basket")
    g = Geo().ball((0, 0, 0), 0.15, WHITE, None, 16, 11); g.torus((0.07, 0, 0), 0.127, 0.012, PINK, None, "X", 20, 5); g.torus((-0.07, 0, 0), 0.127, 0.012, PINK, None, "X", 20, 5); g.object("bola_bisbol")
    # Gawang: mulut menghadap -Y, lebar 5, tinggi 2,2
    g = Geo()
    for x in (2.5, -2.5): g.tube([(x, 0, 0), (x, 0, 2.2)], [0.08, 0.08], WHITE, None, 10); g.tube([(x, 0, 2.2), (x, 0.8, 2.0), (x, 1.3, 0)], [0.04, 0.04, 0.04], METAL, None, 6)
    g.tube([(-2.58, 0, 2.2), (2.58, 0, 2.2)], [0.08, 0.08], WHITE, None, 10)
    for i in range(11): x = -2.5 + i * 0.5; g.tube([(x, 0.02, 2.18), (x, 0.8, 2.0), (x, 1.3, 0.02)], [0.012, 0.012, 0.012], WHITE, None, 4)
    for k in range(5): y = 0.8 + k * 0.11; z = 2.0 - k * 0.44; g.tube([(-2.5, y, z), (2.5, y, z)], [0.012, 0.012], WHITE, None, 4)
    for x in (2.5, -2.5):
        for k in range(1, 5): z = 2.05 - k * 0.42; g.tube([(x, 0, z), (x, 0.8 + (2.0 - z) * 0.25, z)], [0.012, 0.012], WHITE, None, 4)
    g.object("gawang")
    # Ring: papan menghadap -Y, ring di tinggi 2,9
    g = Geo().tube([(0, 1.5, 0), (0, 1.5, 2.9), (0, 0.9, 3.35)], [0.13, 0.12, 0.09], SHIRT, None, 10); g.tube([(0, 1.5, 0), (0, 1.5, 0.3)], [0.4, 0.34], DARK, None, 14); g.box((0, 0.72, 3.45), (1.9, 0.08, 1.25), WHITE, None, 0.03)
    for x in (0.32, -0.32): g.box((x, 0.67, 3.25), (0.05, 0.02, 0.5), PINK, None)
    for z in (3.02, 3.48): g.box((0, 0.67, z), (0.69, 0.02, 0.05), PINK, None)
    g.box((0, 0.6, 2.9), (0.2, 0.2, 0.06), PINK, None, 0.01); g.torus((0, 0, 2.9), 0.5, 0.035, PINK, None, "Z", 26, 7)
    for i in range(12): a = 2 * math.pi * i / 12; b = a + 0.26; g.tube([(math.cos(a) * 0.49, math.sin(a) * 0.49, 2.88), (math.cos(b) * 0.36, math.sin(b) * 0.36, 2.6), (math.cos(a) * 0.3, math.sin(a) * 0.3, 2.32)], [0.012, 0.012, 0.012], WHITE, None, 4)
    g.object("ring")
    g = Geo().tube([(0, 0, 0), (0, 0, 0.03), (0, 0, 0.3), (0, 0, 0.62), (0, 0, 0.92), (0, 0, 0.98)], [0.045, 0.03, 0.028, 0.055, 0.07, 0.03], WOOD, None, 12); g.tube([(0, 0, 0.03), (0, 0, 0.24)], [0.034, 0.034], DARK, None, 9); g.object("tongkat")
    g = Geo().box((0, 0, 0.05), (0.8, 0.8, 0.1), WHITE, None, 0.03); g.object("alas")
    g = Geo().box((0, 0, 1.0), (4, 0.18, 2.0), SHIRT, None, 0.04); g.box((0, 0, 2.05), (4, 0.26, 0.12), GOLD, None, 0.03); g.object("pagar")
    export("environment/olahraga.glb")



def isle():
    """Pulau pribadi Tameria: tujuh area, pohon palem, dan dermaga. Semua menghadap -Y (ke tengah pulau)."""
    reset()
    # Rumah monster: kubah jamur dengan pintu bulat, jendela, dan telinga
    g = Geo().tube([(0, 0, -0.1), (0, 0, 0.9), (0, 0, 1.7)], [1.75, 1.7, 1.55], WHITE, None, 22)
    g.shell((0, 0, 1.45), (2.35, 2.35, 1.9), lambda a: rad(92), SHIRT, None, 24, 8)
    for a, t, r in ((0.5, 40, 0.3), (2.0, 55, 0.36), (3.6, 38, 0.28), (4.9, 62, 0.3), (5.7, 48, 0.24)): g.ball((2.33 * math.sin(rad(t)) * math.cos(a), 2.33 * math.sin(rad(t)) * math.sin(a), 1.45 + 1.88 * math.cos(rad(t))), (r, r, r * 0.55), WHITE, None, 10, 6)
    for x in (0.95, -0.95): g.tube([(x, 0, 2.9), (x * 1.18, 0, 3.55), (x * 1.22, 0, 3.8)], [0.42, 0.24, 0.05], SHIRT, None, 10)
    g.ball((0, -1.62, 0.62), (0.66, 0.16, 0.78), WOOD, None, 16, 10).torus((0, -1.68, 0.66), 0.7, 0.08, GOLD, None, "Y", 22, 7).ball((0.36, -1.82, 0.6), 0.07, GOLD, None, 8, 6)
    for x in (1.12, -1.12): g.ball((x, -1.22, 1.05), (0.28, 0.12, 0.28), GLASS, None, 12, 8)
    g.object("rumah")
    # Area makan: meja batang kayu, dua mangkuk besar, buah
    g = Geo().tube([(-1.5, 0, 0.45), (1.5, 0, 0.45)], [0.42, 0.42], WOOD, None, 12, 0.7)
    for x in (1.0, -1.0): g.tube([(x, 0, -0.05), (x, 0, 0.4)], [0.24, 0.2], WOOD, None, 9)
    for x, c, f in ((0.75, SHIRT, LEAF2), (-0.75, ACCENT, PINK)):
        g.tube([(x, -1.25, 0), (x, -1.25, 0.05), (x, -1.25, 0.34)], [0.4, 0.42, 0.58], c, None, 16)
        for i in range(6): a = i * 1.05; g.ball((x + 0.3 * math.cos(a), -1.25 + 0.3 * math.sin(a), 0.38), 0.15, f, None, 8, 6)
        g.ball((x, -1.25, 0.47), 0.17, f, None, 8, 6)
    for x, c in ((-0.9, PINK), (-0.45, GOLD), (0.5, LEAF2), (0.95, PINK)): g.ball((x, 0, 0.88), 0.17, c, None, 10, 7).tube([(x, 0, 1.0), (x + 0.03, 0, 1.12)], [0.02, 0.015], WOOD, None, 5)
    g.object("makan")
    # Area bermain: ayunan ban, bola, dan perosotan kecil
    g = Geo()
    for x in (1.5, -1.5): g.tube([(x, 0.75, 0), (x, 0, 2.5)], [0.1, 0.09], WOOD, None, 8).tube([(x, -0.75, 0), (x, 0, 2.5)], [0.1, 0.09], WOOD, None, 8)
    g.tube([(-1.65, 0, 2.5), (1.65, 0, 2.5)], [0.1, 0.1], ACCENT, None, 9).tube([(0.3, 0, 2.5), (0.3, 0, 1.35)], [0.03, 0.03], WHITE, None, 6).tube([(-0.3, 0, 2.5), (-0.3, 0, 1.35)], [0.03, 0.03], WHITE, None, 6).torus((0, 0, 0.95), 0.42, 0.16, DARK, None, "Y", 20, 9)
    g.ball((2.5, -1.3, 0.45), 0.45, SHIRT, None, 16, 11).torus((2.5, -1.3, 0.45), 0.44, 0.045, WHITE, None, "Z", 20, 6).ball((-2.4, -1.4, 0.3), 0.3, GLASS, None, 14, 9)
    g.object("bermain")
    # Area latihan: orang-orangan, papan sasaran, dan rintangan
    g = Geo().tube([(0, 0, 0), (0, 0, 1.5)], [0.09, 0.09], WOOD, None, 8).tube([(-0.75, 0, 1.15), (0.75, 0, 1.15)], [0.07, 0.07], WOOD, None, 7).tube([(0, 0, 0.6), (0, 0, 0.75), (0, 0, 1.25), (0, 0, 1.35)], [0.2, 0.36, 0.34, 0.16], GOLD, None, 12).ball((0, 0, 1.68), 0.32, GOLD, None, 14, 9)
    for x in (0.11, -0.11): g.ball((x, -0.29, 1.73), 0.05, DARK, None, 7, 5)
    g.torus((0, 0, 1.38), 0.2, 0.07, SHIRT, None, "Z", 14, 6)
    for r, y, c in ((0.62, 0.0, WHITE), (0.45, -0.05, SHIRT), (0.28, -0.1, WHITE), (0.13, -0.15, SHIRT)): g.tube([(2.1, y + 0.04, 1.2), (2.1, y - 0.04, 1.2)], [r, r], c, None, 20)
    for x in (1.75, 2.45): g.tube([(x, 0.25, 0), (x, 0.08, 1.0)], [0.06, 0.05], WOOD, None, 6)
    for x in (-1.55, -2.65): g.tube([(x, 0, 0), (x, 0, 0.62)], [0.08, 0.08], WHITE, None, 8)
    g.tube([(-2.75, 0, 0.55), (-1.45, 0, 0.55)], [0.07, 0.07], SHIRT, None, 8)
    g.object("latihan")
    # Sarang breeding: anyaman ranting dengan alas daun
    g = Geo()
    for i, (R, z) in enumerate(((1.35, 0.14), (1.5, 0.34), (1.6, 0.55), (1.52, 0.74))): g.torus((0, 0, z), R, 0.17, WOOD if i % 2 == 0 else GOLD, None, "Z", 26, 7)
    g.ball((0, 0, 0.18), (1.35, 1.35, 0.2), LEAF2, None, 18, 6)
    for i in range(9): a = i * 0.7; g.ball((1.15 * math.cos(a), 1.15 * math.sin(a), 0.36), (0.3, 0.14, 0.06), LEAF, None, 8, 5, Matrix.Rotation(a, 3, "Z"))
    for x in (1.95, -1.95): g.tube([(x, 0.5, 0), (x, 0.5, 1.5)], [0.09, 0.07], WOOD, None, 8).ball((x, 0.5, 1.62), 0.22, GOLD, None, 12, 8)
    g.object("sarang")
    # Panggung koleksi: lima alas bundar bertingkat
    g = Geo()
    for i, (x, y, h) in enumerate(((0, 0.5, 0.75), (1.35, 0.1, 0.5), (-1.35, 0.1, 0.5), (2.5, -0.7, 0.28), (-2.5, -0.7, 0.28))): g.tube([(x, y, 0), (x, y, h - 0.08), (x, y, h)], [0.62, 0.6, 0.55], STONE, None, 18).torus((x, y, h - 0.06), 0.58, 0.05, GOLD, None, "Z", 20, 6)
    g.object("panggung")
    # Area hias: gerbang bunga, lampu, dan kolam kecil
    g = Geo()
    for x in (1.1, -1.1): g.tube([(x, 0, 0), (x, 0, 1.6), (x * 0.72, 0, 2.2), (0, 0, 2.45)], [0.09, 0.09, 0.08, 0.08], WHITE, None, 8)
    for i in range(13): a = math.pi * i / 12; g.ball((1.12 * math.cos(a), -0.06, 1.45 + 1.0 * math.sin(a)), 0.17, (PINK, GOLD, LEAF, PINK, WHITE, LEAF)[i % 6], None, 8, 6)
    g.tube([(2.4, -0.9, -0.02), (2.4, -0.9, 0.1)], [0.95, 0.9], STONE, None, 16).tube([(2.4, -0.9, 0.08), (2.4, -0.9, 0.13)], [0.74, 0.74], GLASS, None, 16)
    g.tube([(-2.3, -0.7, 0), (-2.3, -0.7, 1.4)], [0.07, 0.05], DARK, None, 8).ball((-2.3, -0.7, 1.55), 0.22, ACCENT, None, 12, 8)
    g.object("hias")
    g = Geo().tube([(0, 0, -0.2), (0.15, 0, 1.2), (0.42, 0, 2.4), (0.8, 0, 3.4)], [0.2, 0.16, 0.13, 0.11], WOOD, None, 8)
    for i in range(7):
        a = 2 * math.pi * i / 7; d = Vector((math.cos(a), math.sin(a), 0)); o = Vector((0.8, 0, 3.42))
        g.tube([o, o + d * 0.6 + Vector((0, 0, 0.26)), o + d * 1.25 + Vector((0, 0, 0.05)), o + d * 1.75 + Vector((0, 0, -0.55))], [0.07, 0.24, 0.2, 0.02], LEAF if i % 2 else LEAF2, None, 6, 0.25)
    for a in (0.4, 2.5, 4.6): g.ball((0.8 + 0.17 * math.cos(a), 0.17 * math.sin(a), 3.28), 0.13, WOOD, None, 8, 6)
    g.object("palem", 60)
    # Dermaga: papan sepanjang 7 m ke arah +Y (laut)
    g = Geo()
    for i in range(12): g.box((0, 0.3 + i * 0.6, 0.0), (2.2, 0.52, 0.12), WOOD, None, 0.02)
    for y in (0.6, 3.6, 6.7):
        for x in (1.05, -1.05): g.tube([(x, y, -2.2), (x, y, 0.7)], [0.12, 0.11], WOOD, None, 8).ball((x, y, 0.74), (0.15, 0.15, 0.08), WHITE, None, 8, 5)
    g.object("dermaga")
    # Toilet: bak pasir dengan dinding kayu, atap daun, dan sekop
    g = Geo().box((0, 0, 0.06), (2.1, 2.0, 0.12), GOLD, None, 0.05).box((0, 0.98, 0.12), (2.3, 0.16, 0.26), WOOD, None, 0.05)
    for x in (1.07, -1.07): g.box((x, 0, 0.12), (0.16, 2.0, 0.26), WOOD, None, 0.05); g.tube([(x, 0.98, 0), (x, 0.98, 2.0)], [0.1, 0.09], WOOD, None, 8); g.box((x, 0.55, 0.62), (0.08, 0.8, 0.9), SHIRT, None, 0.03)
    for i in range(7): g.box((-0.9 + i * 0.3, 0.98, 0.72), (0.26, 0.08, 1.3), WHITE if i % 2 else SHIRT, None, 0.03)
    for i in range(6): a = -1 + i * 0.4; g.ball((a, 0.8, 2.03 + 0.06 * (i % 2)), (0.36, 0.5, 0.13), LEAF if i % 2 else LEAF2, None, 10, 6)
    g.ball((0, 0.92, 1.5), (0.26, 0.05, 0.26), GLASS, None, 14, 8); g.ball((0.08, 0.88, 1.54), (0.2, 0.05, 0.2), WHITE, None, 12, 7)
    g.tube([(1.35, -0.75, 0), (1.35, -0.7, 0.75)], [0.035, 0.035], WOOD, None, 7).box((1.35, -0.76, 0.1), (0.2, 0.05, 0.26), METAL, None, 0.03).torus((1.35, -0.69, 0.8), 0.07, 0.025, ACCENT, None, "Y", 10, 5)
    for x, y in ((0.4, -0.5), (-0.5, -0.2), (0.1, 0.4)): g.ball((x, y, 0.12), (0.3, 0.24, 0.05), GOLD, None, 9, 5)
    g.object("toilet")
    g = Geo()
    for r, z in ((0.21, 0.1), (0.155, 0.24), (0.095, 0.36)): g.torus((0, 0, z), r * 0.62, r * 0.5, WOOD, None, "Z", 16, 8); g.ball((0, 0, z), (r * 0.7, r * 0.7, r * 0.4), WOOD, None, 10, 6)
    g.tube([(0, 0, 0.4), (0.02, 0, 0.5), (0.06, 0, 0.55)], [0.05, 0.03, 0.005], WOOD, None, 7)
    for s in (1, -1): g.ball((s * 0.07, -0.165, 0.2), (0.03, 0.02, 0.042), DARK, None, 8, 6); g.ball((s * 0.13, -0.15, 0.14), (0.03, 0.015, 0.02), PINK, None, 7, 5)
    g.object("kotoran", 60)
    # Telur: warnanya mengikuti palet anak yang akan menetas
    g = Geo().tube([(0, 0, 0.0), (0, 0, 0.05), (0, 0, 0.2), (0, 0, 0.42), (0, 0, 0.64), (0, 0, 0.84), (0, 0, 0.98), (0, 0, 1.04)], [0.12, 0.25, 0.4, 0.46, 0.42, 0.29, 0.13, 0.02], SHIRT, None, 20)
    for i, (a, z, r) in enumerate(((0.3, 0.4, 0.15), (1.7, 0.6, 0.12), (2.9, 0.34, 0.16), (4.1, 0.62, 0.13), (5.3, 0.38, 0.13), (0.9, 0.78, 0.09), (3.5, 0.82, 0.08), (4.9, 0.8, 0.07))): R = (0.452 if z < 0.5 else 0.415 if z < 0.7 else 0.31); g.ball((R * 0.93 * math.cos(a), R * 0.93 * math.sin(a), z), (r * 0.62, r * 0.62, r), ACCENT if i % 2 else LEAF2, None, 9, 6)
    g.object("telur", 60)
    export("environment/pulau.glb")


# ---------------------------------------------------------------- monster (Tameria)
def creature(path, joints, build, hop=False, swing=1.0, look=7, flap=1.0, fuse=False, waddle=False, beak=False, fly=0):
    """Satu kerangka 11 tulang dan 11 animasi untuk semua monster berkaki empat; hanya letak sendi dan bentuknya yang berbeda.
    swing = lebar langkah, look = seberapa jauh menoleh, flap = besar kepakan bila ada sayap. build(g, attach, extras) mengisi badan; extras = bagian yang bisa ditampilkan atau disembunyikan (gender)."""
    reset()
    parents = {"hips": None, "head": "hips", "eyes": "head", "earL": "head", "earR": "head", "fl": "hips", "fr": "hips", "bl": "hips", "br": "hips", "tail": "hips", "tail2": "tail"}
    wings = "wingL" in joints
    if wings: parents.update({"wingL": "hips", "wingR": "hips"})
    arm = bpy.data.objects.new("rangka", bpy.data.armatures.new("rangka")); bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT")
    for n, parent in parents.items():
        q = joints[n]; b = arm.data.edit_bones.new(n); b.head = q; b.tail = (q[0], q[1], q[2] + 0.1); b.roll = 0
        if parent: b.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    def attach(name, geo, bone):
        ob = geo.object(name, 50); b = arm.data.bones[bone]; ob.parent = arm; ob.parent_type = "BONE"; ob.parent_bone = bone
        ob.matrix_parent_inverse = (arm.matrix_world @ b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()
    class Lean(Geo):  # bola dengan segitiga lebih sedikit: banyak monster tampil sekaligus di HP
        def ball(self, c, r, color, weight=None, seg=12, rings=8, rot=None): return Geo.ball(self, c, r, color, weight, max(6, round(seg * 0.78)), max(4, round(rings * 0.74)), rot)
    g = Lean(); g.fuse = fuse; build(g, attach); body = pet_object(g, "badan"); body.parent = arm
    mod = body.modifiers.new("rangka", "ARMATURE"); mod.object = arm

    sc = bpy.context.scene; sc.render.fps = 30; arm.animation_data_create()
    for b in arm.pose.bones: b.rotation_mode = "XYZ"
    FLAP = {"idle": (4, 13), "walk": (6, 20), "run": (-22, 34), "eat": (-4, 2), "happy": (-14, 40), "attack": (0, 38), "skill": (-20, 46), "hit": (0, 26), "victory": (16, 46)}
    if fly: FLAP.update({"idle": (-20, 32), "walk": (-24, 38), "run": (-28, 44), "attack": (-20, 40), "skill": (-24, 48)})
    def tune(name, i, pose):
        """Gaya tiap spesies: langkah lebih lebar atau lebih berat, dan kepakan sayap."""
        q = dict(pose)
        if name in ("walk", "run", "attack", "happy", "victory", "skill"):
            for n in ("fl", "fr", "bl", "br"):
                if n in q: q[n] = tuple(x * swing for x in q[n])
        if name == "sleep" and swing < 0.7:  # berkaki tebal: berbaring rendah tanpa merentangkan kaki
            q["loc"] = (0, q["loc"][1] * 0.5, 0)
            for n in ("fl", "fr", "bl", "br"): q[n] = tuple(x * 0.42 for x in q[n])
        if waddle and name in ("walk", "run"):  # penguin: badan bergoyang, sirip terbuka
            k = (1, 0, -1, 0)[i % 4] if name == "walk" else 1 - 2 * (i % 2); q["hips"] = (q.get("hips", (0, 0, 0))[0] * 0.5, 7 * k, 11 * k); q["head"] = (0, -5 * k, -8 * k); a = 12 if name == "walk" else 34; q["fl"], q["fr"] = (0, 0, a + 8 * k), (0, 0, -a + 8 * k)
        if beak and name == "skill" and i in (2, 3): q["head"], q["hips"], q["loc"] = (30, 0, 0), (8, 0, 0), (0, 0.02, 0)
        if beak and name == "eat": q["head"], q["hips"] = tuple(x * 0.55 for x in q["head"]), (10, 0, 0)
        if fly:  # selalu terbang: kaki terlipat, kecuali saat tidur dan makan
            y = q.get("loc", (0, 0, 0)); q["bl"] = q["br"] = (22, 0, 0)
            if name in ("eat", "sleep"): q["loc"] = (0, -fly * (0.6 if name == "eat" else 1), 0)
            if name in ("happy", "victory"): q["loc"] = (y[0], abs(y[1]) * 0.6, y[2])
            if name == "victory": q["hips"] = (-14, 0, 0); q["head"] = (6, 0, 0)
        if wings:
            if name == "sleep": q["wingL"], q["wingR"] = (0, 52, -34), (0, -52, 34)
            else: a, b = FLAP.get(name, (0, 0)); v = (b if i % 2 else a) * flap; q["wingL"], q["wingR"] = (0, 0, v), (0, 0, -v)
        return q
    def clip(name, keys, loop=True):
        keys = [(f, tune(name, i, q)) for i, (f, q) in enumerate(keys)]
        act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
        for frame, pose in keys:
            for b in arm.pose.bones:
                b.rotation_euler = [rad(x) for x in pose.get(b.name, (0, 0, 0))]; b.keyframe_insert("rotation_euler", frame=frame)
                if b.name == "hips": b.location = pose.get("loc", (0, 0, 0)); b.keyframe_insert("location", frame=frame)
                if b.name in ("eyes", "hips"): b.scale = pose.get(b.name + ".s", (1, 1, 1)); b.keyframe_insert("scale", frame=frame)
        act.frame_range = (keys[0][0], keys[-1][0]); act.use_cyclic = loop
    shut = {"eyes.s": (1, 0.08, 1)}
    # diam: bernapas, ekor bergoyang, sesekali berkedip dan menoleh
    a, b = {"tail": (0, 0, 14), "tail2": (0, 0, 10)}, {"hips.s": (1.02, 1.035, 1.02), "head": (2, look, 0), "tail": (0, 0, -14), "tail2": (0, 0, -10), "earL": (0, 0, 5), "earR": (0, 0, -5)}
    if not fly: clip("idle", [(0, a), (20, b), (40, a), (43, {**a, **shut}), (46, a), (66, {**b, "head": (2, -look * 1.3, 3)}), (86, a)])
    if fly:
        beat = lambda n, step, lean, up: [(k * step, {"loc": (0, up * math.sin(2 * math.pi * k / n), 0), "hips": (lean, 0, 0), "head": (-lean * 0.7, look * math.sin(2 * math.pi * k / n) * 0.6 if not lean else 0, 0), "tail": (4 * (-1) ** k, 0, 0), "tail2": (4 * (-1) ** k, 0, 0), **(shut if n > 8 and k == 7 else {})}) for k in range(n + 1)]
        clip("idle", beat(12, 6, 0, 0.05)); clip("walk", beat(6, 5, 9, 0.03)); clip("run", beat(4, 4, 17, 0.03))
    elif hop:
        def gait(up, long):
            return [(0, {"loc": (0, -0.03, 0), "hips.s": (1.06, 0.9, 1.06), "bl": (24, 0, 0), "br": (24, 0, 0), "fl": (-16, 0, 0), "fr": (-16, 0, 0), "earL": (-8, 0, 0), "earR": (-8, 0, 0)}),
                    (4, {"loc": (0, up, 0), "hips": (-14, 0, 0), "hips.s": (0.96, 1.07, 1.0), "head": (8, 0, 0), "bl": (long, 0, 0), "br": (long, 0, 0), "fl": (-long, 0, 0), "fr": (-long, 0, 0), "earL": (34, 0, 0), "earR": (34, 0, 0)}),
                    (8, {"loc": (0, up * 0.8, 0), "hips": (12, 0, 0), "head": (-8, 0, 0), "bl": (-long, 0, 0), "br": (-long, 0, 0), "fl": (20, 0, 0), "fr": (20, 0, 0), "earL": (18, 0, 0), "earR": (18, 0, 0)}),
                    (12, {"loc": (0, -0.03, 0), "hips.s": (1.06, 0.9, 1.06), "bl": (24, 0, 0), "br": (24, 0, 0), "fl": (-16, 0, 0), "fr": (-16, 0, 0), "earL": (-8, 0, 0), "earR": (-8, 0, 0)})]
        clip("walk", gait(0.12, 34)); clip("run", gait(0.26, 58))
    else:
        w = lambda k, d: {"loc": (0, 0, 0), "hips": (0, 0, 3 * k), "head": (0, 0, -3 * k), "fl": (-d * k, 0, 0), "br": (-d * k, 0, 0), "fr": (d * k, 0, 0), "bl": (d * k, 0, 0), "tail": (0, 0, 16 * k), "tail2": (0, 0, 14 * k)}
        mid = {"loc": (0, 0.035, 0)}
        clip("walk", [(0, w(1, 28)), (6, mid), (12, w(-1, 28)), (18, mid), (24, w(1, 28))])
        r0 = {"loc": (0, 0.1, 0), "hips": (-9, 0, 0), "head": (8, 0, 0), "fl": (-58, 0, 0), "fr": (-46, 0, 0), "bl": (50, 0, 0), "br": (58, 0, 0), "tail": (30, 0, 0), "tail2": (12, 0, 0), "earL": (26, 0, 0), "earR": (26, 0, 0)}
        r1 = {"loc": (0, -0.03, 0), "hips": (9, 0, 0), "head": (-8, 0, 0), "fl": (44, 0, 0), "fr": (52, 0, 0), "bl": (-50, 0, 0), "br": (-40, 0, 0), "tail": (52, 0, 0), "tail2": (-12, 0, 0), "earL": (10, 0, 0), "earR": (10, 0, 0)}
        clip("run", [(0, r0), (6, r1), (12, r0)])
    e0, e1 = {"hips": (16, 0, 0), "head": (34, 0, 0), "fl": (-22, 0, 0), "fr": (-22, 0, 0), "bl": (-14, 0, 0), "br": (-14, 0, 0)}, {"hips": (16, 0, 0), "head": (20, 0, 0), "fl": (-22, 0, 0), "fr": (-22, 0, 0), "bl": (-14, 0, 0), "br": (-14, 0, 0), "earL": (0, 0, 8), "earR": (0, 0, -8)}
    clip("eat", [(0, e0), (6, e1), (12, e0), (18, {**e1, "tail": (0, 0, 18)}), (24, e0)])
    h0, h1 = {"loc": (0, -0.04, 0), "hips.s": (1.08, 0.86, 1.08), "head": (-6, 0, 0)}, {"loc": (0, 0.3, 0), "hips": (-12, 0, 0), "head": (-12, 0, 10), "fl": (-50, 0, 16), "fr": (-50, 0, -16), "bl": (26, 0, 0), "br": (26, 0, 0), "tail": (-10, 0, 30), "earL": (0, 0, 22), "earR": (0, 0, -22), **shut}
    clip("happy", [(0, h0), (7, h1), (14, h0), (21, {**h1, "head": (-12, 0, -10), "tail": (-10, 0, -30)}), (28, h0)])
    low = joints["hips"][2] * 0.42
    z0 = {"loc": (0, -low, 0), "fl": (-82, 0, 12), "fr": (-82, 0, -12), "bl": (-82, 0, 12), "br": (-82, 0, -12), "head": (20, 0, 14), "tail": (10, 0, 62), "tail2": (0, 0, 40), "earL": (24, 0, 0), "earR": (24, 0, 0), **shut}
    clip("sleep", [(0, z0), (32, {**z0, "hips.s": (1.05, 1.08, 1.04), "head": (17, 0, 14)}), (64, z0)])
    back = {"loc": (0, -0.05, -0.16), "hips": (10, 0, 0), "head": (-12, 0, 0), "fl": (26, 0, 0), "fr": (26, 0, 0), "bl": (18, 0, 0), "br": (18, 0, 0), "earL": (30, 0, 0), "earR": (30, 0, 0)}
    clip("attack", [(0, {}), (5, back), (9, {"loc": (0, 0.16, 0.42), "hips": (-16, 0, 0), "head": (14, 0, 0), "fl": (-78, 0, 0), "fr": (-62, 0, 0), "bl": (44, 0, 0), "br": (44, 0, 0), "tail": (36, 0, 0)}), (13, {"loc": (0, 0.02, 0.24), "hips": (10, 0, 0), "head": (6, 0, 0), "fl": (10, 0, 0), "fr": (10, 0, 0)}), (20, {})], False)
    clip("skill", [(0, {}), (8, {"loc": (0, -0.08, 0), "hips.s": (1.1, 0.86, 1.1), "head": (22, 0, 0), "tail": (20, 0, 0), **shut}), (14, {"loc": (0, 0.24, 0), "hips": (-22, 0, 0), "hips.s": (0.94, 1.12, 0.94), "head": (-24, 0, 0), "fl": (-60, 0, 26), "fr": (-60, 0, -26), "tail": (-24, 0, 0), "tail2": (-20, 0, 0), "earL": (0, 0, 26), "earR": (0, 0, -26)}), (22, {"loc": (0, 0.2, 0), "hips": (-18, 0, 0), "head": (-20, 0, 0), "fl": (-54, 0, 26), "fr": (-54, 0, -26), "tail": (-24, 0, 0)}), (30, {})], False)
    clip("hit", [(0, {}), (4, {"loc": (0, 0.05, -0.2), "hips": (-14, 0, 8), "head": (-20, 0, -12), "fl": (-26, 0, 0), "fr": (-26, 0, 0), **shut}), (12, {})], False)
    clip("capture", [(0, {}), (8, {"loc": (0, 0.22, 0), "hips": (0, 120, 0), "hips.s": (0.9, 0.9, 0.9), **shut}), (16, {"loc": (0, 0.3, 0), "hips": (0, 240, 0), "hips.s": (0.45, 0.45, 0.45), **shut}), (22, {"loc": (0, 0.3, 0), "hips": (0, 330, 0), "hips.s": (0.04, 0.04, 0.04), **shut})], False)
    v = {"loc": (0, 0.02, 0), "hips": (-34, 0, 0), "head": (24, 0, 0), "fl": (-46, 0, 24), "fr": (-46, 0, -24), "bl": (34, 0, 0), "br": (34, 0, 0)}
    clip("victory", [(0, v), (8, {**v, "loc": (0, 0.24, 0), "fl": (-84, 0, 34), "fr": (-84, 0, -34), "tail": (-10, 0, 26), **shut}), (16, v), (24, {**v, "loc": (0, 0.24, 0), "fl": (-84, 0, 34), "fr": (-84, 0, -34), "tail": (-10, 0, -26), **shut}), (32, v)])
    arm.animation_data.action = None
    for b in arm.pose.bones: b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
    export(path, True)

def face(g, c, gap, r, size):
    """Mata besar berkilau, pipi merona."""
    x0, y0, z0 = c
    for s in (1, -1):
        g.ball((s * gap, y0, z0), (size, size * 0.42, size * 1.25), DARK, {"eyes": 1}, 12, 8)
        g.ball((s * gap + size * 0.3, y0 - size * 0.36, z0 + size * 0.45), (size * 0.34, size * 0.16, size * 0.4), WHITE, {"eyes": 1}, 7, 5)
        g.ball((s * gap - size * 0.3, y0 - size * 0.36, z0 - size * 0.5), (size * 0.17, size * 0.1, size * 0.2), WHITE, {"eyes": 1}, 6, 4)
        g.ball((s * (gap + size * 0.95), y0 + size * 0.5, z0 - size * 1.45), (size * 0.62, size * 0.3, size * 0.4), PINK, {"head": 1}, 9, 6)

MAINS, BIRDS = ["flare_fox", "aqua_drake", "leaf_guardian", "volt_lynx", "terra_golem", "zephyr_wolf"], ["kiwora", "pinguard", "swalvolt", "kiwipin", "kiwivolt", "volpin"]
def monsters():
    """Enam Hewan Hutan (unggas); bentuknya di main_pets.py. Nama setelah `monsters` membatasi, misalnya `monsters volpin`."""
    from main_pets import main_pets
    main_pets(globals(), [a for a in sys.argv[1:] if a != "monsters"] or BIRDS)

def mains():
    """Enam Hewan Utama; bentuknya ada di main_pets.py. Nama setelah `mains` membatasi, misalnya `mains volt`."""
    from main_pets import main_pets
    main_pets(globals(), [a for a in sys.argv[1:] if a != "mains"] or MAINS)

def forest():
    """Hutan Hijau: gapura, perahu, pohon raksasa, batang tumbang, kristal, teratai. Muka menghadap -Y."""
    reset()
    g = Geo()
    for s in (1, -1): g.tube([(s * 2.0, 0, -0.3), (s * 1.95, 0, 1.4), (s * 1.6, 0, 2.7), (s * 0.7, 0, 3.4)], [0.3, 0.22, 0.2, 0.17], WOOD, None, 9)
    g.tube([(-0.8, 0, 3.36), (0, 0, 3.52), (0.8, 0, 3.36)], [0.17, 0.18, 0.17], WOOD, None, 9)
    for i in range(11): a = math.pi * (i + 0.5) / 11; g.ball((2.0 * math.cos(a), 0.03, 1.6 + 1.95 * math.sin(a)), (0.36, 0.3, 0.3), LEAF if i % 2 else LEAF2, None, 9, 6)
    for i in range(6): a = math.pi * (i + 0.8) / 6.6; g.ball((1.95 * math.cos(a), -0.3, 1.6 + 1.9 * math.sin(a)), 0.1, (PINK, GOLD, WHITE)[i % 3], None, 7, 5)
    g.object("gapura")
    g = Geo(); rows = []
    for y, w, z in ((-1.7, 0.02, 0.62), (-1.35, 0.42, 0.5), (-0.6, 0.72, 0.42), (0.3, 0.76, 0.42), (1.2, 0.6, 0.48)): rows.append([Vector((w * math.sin(t), y, z - 0.5 * max(0.0, math.cos(t)) * min(1, w * 2))) for t in [(-90 + 22.5 * i) * math.pi / 180 for i in range(9)]])
    for q in (0, 1): g.grid([[Vector((p.x * (1 - 0.12 * q), p.y, p.z + 0.06 * q)) for p in r] for r in (rows if not q else rows[::-1])], SHIRT if not q else WOOD, None)
    for y in (-0.4, 0.55): g.box((0, y, 0.36), (1.25, 0.3, 0.07), WOOD, None, 0.02)
    g.tube([(0, -0.1, 0.1), (0, -0.1, 2.5)], [0.06, 0.045], WOOD, None, 7); g.grid([[Vector((0.02 + 0.03 * j, -0.04 + 0.95 * j / 4 * (1 - i / 5), 0.75 + 1.65 * i / 5)) for j in range(5)] for i in range(6)], WHITE, None); g.grid([[Vector((-0.02 + 0.03 * j, -0.04 + 0.95 * j / 4 * (1 - i / 5), 0.75 + 1.65 * i / 5)) for j in range(5)] for i in range(5, -1, -1)], WHITE, None)
    g.object("perahu")
    g = Geo().tube([(0, 0, -0.3), (0, 0, 0.6), (0.1, 0, 2.2), (0, 0, 4.2)], [1.25, 0.85, 0.66, 0.55], WOOD, None, 12)
    for i in range(6): a = i * 1.05; d = Vector((math.cos(a), math.sin(a), 0)); g.tube([d * 0.55 + Vector((0, 0, 0.8)), d * 1.2 + Vector((0, 0, 0.25)), d * 1.9 + Vector((0, 0, -0.15))], [0.32, 0.24, 0.08], WOOD, None, 7)
    g.ball((0, 0, 5.2), (2.5, 2.5, 1.55), LEAF, None, 14, 9)
    for i in range(6): a = i * 1.05 + 0.4; g.ball((1.9 * math.cos(a), 1.9 * math.sin(a), 4.6 + 0.35 * (i % 2)), (1.25, 1.25, 0.95), LEAF2 if i % 2 else LEAF, None, 10, 7)
    g.ball((0.2, 0.1, 6.4), (1.4, 1.4, 0.95), LEAF2, None, 11, 7); g.ball((0, -0.78, 1.05), (0.42, 0.14, 0.55), DARK, None, 12, 8); g.torus((0, -0.82, 1.05), 0.46, 0.08, GOLD, None, "Y", 16, 6)
    g.object("raksasa", 60)
    g = Geo().tube([(-1.5, 0, 0.34), (1.5, 0, 0.34)], [0.38, 0.34], WOOD, None, 11).tube([(-1.52, 0, 0.34), (-1.49, 0, 0.34)], [0.3, 0.3], WHITE, None, 11).tube([(0.5, 0, 0.55), (0.7, -0.1, 1.05)], [0.13, 0.08], WOOD, None, 7)
    for x, y in ((-0.7, -0.1), (0.05, 0.12), (1.0, -0.05)): g.ball((x, y, 0.66), (0.34, 0.24, 0.09), LEAF2, None, 9, 5)
    for x in (-0.25, -0.05): g.tube([(x, -0.32, 0.4), (x, -0.4, 0.6)], [0.03, 0.03], WHITE, None, 6).ball((x, -0.41, 0.62), (0.11, 0.11, 0.07), PINK, None, 9, 5)
    g.object("batang")
    g = Geo().ball((0, 0, 0.05), (0.75, 0.65, 0.28), STONE, None, 8, 5)
    for x, y, h, t, c in ((0, 0, 1.35, 0, GOLD), (0.32, 0.08, 0.95, 22, ACCENT), (-0.3, -0.05, 1.0, -20, ACCENT), (0.08, -0.3, 0.7, 6, GOLD)): d = Vector((math.sin(rad(t)), 0, math.cos(rad(t)))); o = Vector((x, y, 0.1)); g.tube([o, o + d * h * 0.72, o + d * h], [0.15, 0.17, 0.01], c, None, 6)
    g.object("kristal", 20)
    g = Geo().tube([(0, 0, 0), (0, 0, 0.03)], [0.5, 0.52], LEAF, None, 14)
    for i in range(6): a = i * 1.047; g.ball((0.1 * math.cos(a), 0.1 * math.sin(a), 0.1), (0.13, 0.06, 0.05), PINK, None, 7, 5, Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(rad(-35), 3, "Y"))
    g.ball((0, 0, 0.1), 0.06, GOLD, None, 7, 5); g.object("teratai")
    export("environment/hutan.glb")


def zones():
    """Empat tempat jelajah: menara kristal, air terjun, gunung api, gerbang langit, dan tanamannya. Muka menghadap -Y."""
    import random
    reset(); rnd = random.Random(8)
    def spike(g, o, t, a, h, r, c, seg=6): d = Vector((math.sin(rad(t)) * math.cos(a), math.sin(rad(t)) * math.sin(a), math.cos(rad(t)))); o = Vector(o); g.tube([o, o + d * h * 0.7, o + d * h], [r * 0.85, r, 0.01], c, None, seg)
    def ring(n, r, z, jag=0.0, dx=0, dy=0): return [Vector((dx + r * (1 + jag * (rnd.random() - 0.5)) * math.cos(6.2832 * i / n), dy + r * (1 + jag * (rnd.random() - 0.5)) * math.sin(6.2832 * i / n), z + jag * (rnd.random() - 0.5))) for i in range(n)]
    g = Geo().tube([(0, 0, -0.3), (0, 0, 0.5), (0.05, 0, 1.4), (0, 0.03, 2.5)], [0.68, 0.5, 0.27, 0.02], STONE, None, 7).tube([(0.55, 0.1, -0.2), (0.58, 0.1, 0.4), (0.56, 0.1, 1.15)], [0.32, 0.22, 0.02], STONE, None, 6).tube([(-0.42, -0.3, -0.2), (-0.46, -0.3, 0.3), (-0.44, -0.3, 0.8)], [0.27, 0.18, 0.02], STONE, None, 6)
    spike(g, (0.15, -0.5, 0), 24, -1.4, 0.55, 0.09, ACCENT); g.object("stalagmit", 25)
    g = Geo().ball((0, 0, 0.2), (0.78, 0.62, 0.52), STONE, None, 7, 5).ball((0.55, -0.25, 0.1), (0.4, 0.36, 0.3), STONE, None, 6, 5).tube([(-0.52, -0.42, 0.24), (-0.18, -0.6, 0.38), (0.1, -0.52, 0.3), (0.3, -0.5, 0.52)], [0.035, 0.05, 0.045, 0.03], GOLD, None, 5).tube([(-0.2, -0.2, 0.68), (0.1, -0.05, 0.73), (0.35, 0.1, 0.65)], [0.03, 0.05, 0.03], GOLD, None, 5); g.object("batulava", 25)
    g = Geo().tube([(0, 0, -0.2), (0, 0, 0.7), (0.1, 0.02, 1.6), (0.05, 0, 2.5)], [0.22, 0.16, 0.11, 0.03], WOOD, None, 7)
    for z, a, l in ((0.95, 0.4, 0.95), (1.3, 2.7, 0.85), (1.65, 4.6, 0.7), (1.9, 1.4, 0.55)): d = Vector((math.cos(a), math.sin(a), 0)); g.tube([(0.05, 0, z), d * l * 0.55 + Vector((0.05, 0, z + 0.25)), d * l + Vector((0.05, 0, z + 0.65))], [0.075, 0.05, 0.015], WOOD, None, 5).ball(d * l + Vector((0.05, 0, z + 0.7)), (0.2, 0.2, 0.15), LEAF if z < 1.5 else LEAF2, None, 7, 5)
    g.object("kering")
    g = Geo().box((0, 0, 0.12), (1.15, 1.15, 0.3), WHITE, None, 0.04).box((0, 0, 0.36), (0.92, 0.92, 0.2), STONE, None, 0.04).tube([(0, 0, 0.4), (0, 0, 1.5), (0, 0, 2.75)], [0.37, 0.34, 0.31], WHITE, None, 12)
    for z in (0.62, 2.5): g.torus((0, 0, z), 0.36, 0.06, GOLD, None, "Z", 16, 6)
    g.box((0, 0, 2.86), (0.98, 0.98, 0.22), STONE, None, 0.04).ball((0, 0, 3.22), (0.27, 0.27, 0.3), ACCENT, None, 10, 7); g.object("pilar")
    g = Geo().ball((0, 0, 0), (3.0, 2.8, 0.9), STONE, None, 11, 6)
    for x, y, h, r, t, a, c in ((0, 0, 7.4, 0.95, 0, 0, GOLD), (1.15, 0.3, 5.0, 0.62, 16, 0.3, ACCENT), (-1.1, 0.1, 5.4, 0.66, 14, 3.0, ACCENT), (0.35, -1.1, 3.9, 0.52, 18, -1.3, GOLD), (-0.7, -1.0, 2.9, 0.42, 30, -2.2, ACCENT), (1.4, -0.9, 2.5, 0.38, 36, -0.5, PINK), (-1.7, 0.7, 2.7, 0.4, 36, 2.6, PINK), (0.2, 1.3, 4.0, 0.52, 18, 1.5, ACCENT)): spike(g, (x, y, 0.3), t, a, h, r, c)
    g.object("menara", 20)
    # Air terjun: tebing berundak, air, dan buih
    g = Geo()
    for x, y, w, d, h in ((0, 2.6, 9.5, 3.2, 7.6), (-4.3, 1.5, 4.2, 3.6, 5.6), (4.4, 1.6, 4.2, 3.6, 5.2), (-6.6, 0.6, 3.0, 3.2, 3.0), (6.8, 0.8, 3.0, 3.2, 2.8), (-3.0, -0.4, 2.0, 2.0, 1.8), (3.1, -0.5, 2.1, 2.0, 1.5)): g.box((x, y, h / 2 - 0.8), (w, d, h + 1.0), STONE, None, 0.35, None, 0.88)
    for x, y, z, r in ((-4.3, 1.4, 5.1, 2.0), (4.4, 1.5, 4.7, 1.9), (-6.6, 0.6, 2.5, 1.45), (6.8, 0.7, 2.3, 1.4), (-2.9, 2.9, 7.0, 1.7), (3.0, 2.9, 7.0, 1.7)): g.ball((x, y, z), (r, r * 0.8, 0.42), LEAF if x < 0 else LEAF2, None, 10, 5)
    fall = lambda w, off, c: g.grid([[Vector((w * (j / 6 - 0.5) * (1 + 0.16 * q), y - off + 0.1 * math.sin(j * 2.1 + q * 1.3), z)) for j in range(7)] for q, (y, z) in enumerate(((2.9, 7.25), (1.4, 7.2), (0.75, 6.6), (0.5, 5.0), (0.3, 3.0), (0.1, 1.2), (-0.1, -0.5)))], c, None, False)
    fall(3.3, 0, GLASS); fall(0.62, 0.08, WHITE); 
    for x in (-1.15, 1.2): g.tube([(x, 0.62, 6.7), (x * 1.08, 0.34, 4.0), (x * 1.16, 0.0, 0.4)], [0.12, 0.17, 0.22], WHITE, None, 6)
    for i in range(11): a = math.pi * (i / 10); g.ball((2.3 * math.cos(a), -0.35 - 0.75 * math.sin(a), 0.02), (0.55, 0.42, 0.34), WHITE, None, 8, 5)
    g.object("airterjun", 35)
    # Gunung api
    g = Geo(); rows = [ring(18, r, z, 0.16) for r, z in ((7.6, -0.5), (6.3, 0.9), (5.0, 2.8), (3.7, 5.0), (2.7, 7.0), (2.25, 8.0), (1.75, 7.8), (1.4, 7.2))]; g.grid(rows, STONE, None, cap1=Vector((0, 0, 7.2)))
    g.ball((0, 0, 7.35), (1.6, 1.6, 0.35), GOLD, None, 14, 6)
    for a, l in ((-1.45, 6), (-2.5, 4), (-0.5, 5)): g.tube([Vector((math.cos(a + 0.12 * math.sin(i * 1.7)) * r, math.sin(a + 0.12 * math.sin(i * 1.7)) * r, z)) for i, (r, z) in enumerate(((1.9, 8.0), (2.75, 7.1), (3.8, 5.05), (5.1, 2.85), (6.4, 0.95), (7.4, -0.1))[:l])], [0.3, 0.42, 0.46, 0.5, 0.56, 0.6][:l], ACCENT, None, 7, 0.5)
    for x, y, z, r in ((0.2, 0, 9.4, 1.0), (0.9, 0.4, 10.4, 1.25), (0.3, 0.7, 11.6, 0.95)): g.ball((x, y, z), (r, r, r * 0.8), WHITE, None, 10, 7)
    g.object("gunung", 28)
    # Gerbang langit: cincin emas di atas undakan
    g = Geo().tube([(0, 0, -0.2), (0, 0, 0.25)], [2.7, 2.6], WHITE, None, 24).tube([(0, 0, 0.2), (0, 0, 0.5)], [1.95, 1.85], STONE, None, 24).torus((0, 0, 2.75), 2.1, 0.23, GOLD, None, "Y", 32, 9).torus((0, 0, 2.75), 1.78, 0.08, WHITE, None, "Y", 30, 6)
    for i in range(8): a = i * math.pi / 4 + math.pi / 8; g.ball((2.1 * math.cos(a), -0.2, 2.75 + 2.1 * math.sin(a)), (0.17, 0.12, 0.17), (ACCENT, PINK)[i % 2], None, 8, 6)
    for s in (1, -1): g.ball((s * 2.3, 0, 0.55), (0.75, 0.6, 0.45), WHITE, None, 10, 6).ball((s * 2.85, -0.15, 0.4), (0.5, 0.45, 0.32), WHITE, None, 9, 5)
    g.object("gerbang", 45)
    export("environment/zona.glb")


def rakit():
    """Balap Mobil Rakitan. Suku cadang mengikuti katalog tiga jenis: 0 Speed (jingga), 1 Agility (biru muda), 2 Balance (kuning); ban punya dua tambahan (3 off-road, 4 hujan).
    Nama objek = jenis_nomor, urutannya sama dengan shared/rakit.js. Palet mobil: SHIRT cat, ACCENT garis, PINK jingga Speed, GLASS biru Agility, GOLD kuning Balance, SHOES biru hujan, HAIR alur ban, LEAF kaca, LEAF2 kawat pegas, SKIN lampu belakang."""
    reset(); root = empty("rakitan"); put = lambda g, n, sharp=40: setattr(g.object(n, sharp), "parent", root); SP, AG, BA = PINK, GLASS, GOLD; X = (1, -1)
    def loft(g, rows, color, seg=20, p=2.6, caps=True):
        """Badan dari penampang (y, setengah lebar, bawah, atas); p = seberapa kotak."""
        f = lambda v: math.copysign(abs(v) ** (2 / p), v); R = []
        for y, w, lo, hi in rows: R.append([(w * f(math.cos(2 * math.pi * k / seg)), y, (lo + hi) / 2 + (hi - lo) / 2 * f(math.sin(2 * math.pi * k / seg))) for k in range(seg)])
        a, b = rows[0], rows[-1]; return g.grid(R, color, cap0=(0, a[0], (a[2] + a[3]) / 2) if caps else None, cap1=(0, b[0], (b[2] + b[3]) / 2) if caps else None)
    def arch(g, x, y, R, w, color, thick=0.07, a0=8, a1=172):
        """Spatbor: busur di atas roda. x = tengah roda, w = lebar."""
        rows = []
        for k in range(13):
            a = rad(a0 + (a1 - a0) * k / 12); c, q = math.cos(a), math.sin(a); rows.append([(x + dx, y + c * r, 0.34 + q * r) for dx, r in ((-w / 2, R), (-w / 2, R + thick * 0.7), (-w * 0.3, R + thick), (w * 0.3, R + thick), (w / 2, R + thick * 0.7), (w / 2, R))])
        m = lambda r: tuple(sum(v[i] for v in r) / len(r) for i in range(3)); return g.grid(rows, color, cap0=m(rows[0]), cap1=m(rows[-1]))
    def pipe(g, pts, r, color, seg=8): return g.tube(pts, [r] * len(pts), color, None, seg)
    def coil(g, a, b, R, r, turns, color):
        a, b = Vector(a), Vector(b); d = b - a; u = d.normalized(); s = u.cross(Vector((0, 1, 0)) if abs(u.y) < 0.8 else Vector((1, 0, 0))).normalized(); t = u.cross(s); n = turns * 8; return g.tube([a + d * (k / n) + s * math.cos(k * math.pi / 4) * R + t * math.sin(k * math.pi / 4) * R for k in range(n + 1)], [r] * (n + 1), color, None, 4)

    # ---- 1. Rangka: bagian bawah selalu tampak; kandang hanya tampak di bengkel saat bodi dilepas
    def seat(g): g.box((0, 0.18, 0.31), (0.54, 0.5, 0.08), HAIR, None, 0.03).box((0, 0.5, 0.64), (0.5, 0.13, 0.62), HAIR, None, 0.06, Matrix.Rotation(rad(-12), 3, "X")); pipe(g, [(0, -0.52, 0.4), (0, -0.22, 0.6)], 0.026, METAL, 6)
    for n, (tube, line, r, w) in enumerate(((DARK, SP, 0.028, 0.38), (GLASS, METAL, 0.034, 0.44), (GOLD, METAL, 0.05, 0.47))):
        g = Geo().box((0, 0.02, 0.24), (w * 1.9, 1.9, 0.05), STONE if n == 2 else DARK, None, 0.015); seat(g)
        for x in X:
            pipe(g, [(x * w * 0.62, -1.28, 0.3), (x * w, -0.62, 0.27), (x * w, 0.66, 0.27), (x * w * 0.7, 1.3, 0.3)], r, tube); pipe(g, [(x * w * 0.55, -1.28, 0.46), (x * w * 0.95, -0.5, 0.52), (x * w * 0.95, 0.66, 0.52), (x * w * 0.7, 1.3, 0.48)], r, tube)
            for y, a in ((-1.28, 0.6), (-0.55, 1), (0.05, 0.97), (0.66, 0.97), (1.3, 0.7)): pipe(g, [(x * w * a, y, 0.28), (x * w * a * 0.97, y, 0.5)], r * 0.8, tube, 6)
            for y0, y1 in ((-1.2, -0.6), (-0.5, 0.05), (0.62, 0.08), (0.7, 1.25)): pipe(g, [(x * w * 0.92, y0, 0.28), (x * w * 0.92, y1, 0.5)], r * 0.7, line, 6)
            if n == 2: g.box((x * 0.56, 0.03, 0.3), (0.1, 0.95, 0.13), GOLD, None, 0.03)  # palang benturan samping
        for y, h in ((-1.28, 0.3), (-1.28, 0.46), (1.3, 0.3), (1.3, 0.48)): pipe(g, [(-w * 0.62, y, h), (w * 0.62, y, h)], r, tube)
        if n == 2: g.box((0, -1.42, 0.32), (1.16, 0.09, 0.14), GOLD, None, 0.03).box((0, 1.46, 0.34), (1.1, 0.09, 0.14), GOLD, None, 0.03)
        put(g, f"rangka_{n}")
        c = Geo(); top = (1.24, 1.4, 1.43)[n]; k = (0.27, 0.36, 0.4)[n]
        for x in X:
            pipe(c, [(x * w * 0.95, -0.55, 0.52), (x * k, -0.12, top - 0.04), (x * k, 0.5, top), (x * w * 0.75, 1.2, 0.5)], r, tube); pipe(c, [(x * w * 0.95, 0.66, 0.52), (x * k, 0.5, top)], r, tube); pipe(c, [(x * w * 0.95, 0.05, 0.52), (x * k, -0.12, top - 0.04)], r * 0.75, line, 6); pipe(c, [(x * w * 0.95, 0.05, 0.52), (x * k, 0.5, top)], r * 0.75, line, 6)
        for y, h in ((-0.12, top - 0.04), (0.5, top)): pipe(c, [(-k, y, h), (k, y, h)], r, tube)
        pipe(c, [(-k, -0.12, top - 0.04), (k, 0.5, top)], r * 0.75, line, 6); put(c, f"kandang_{n}")
    w = Geo().torus((0, 0, 0), 0.15, 0.03, DARK, None, "Y", 16, 6); w.box((0, 0, 0), (0.25, 0.03, 0.05), METAL, None, 0.01); st = empty("setang", (0, -0.21, 0.63), root); w.object("setang_bentuk").parent = st

    # ---- 2. Bodi
    b = Geo()  # Speed: Apex Jet, ramping seperti jet darat dengan roda terbuka
    loft(b, [(-1.72, 0.07, 0.26, 0.36), (-1.4, 0.14, 0.24, 0.44), (-0.95, 0.24, 0.24, 0.6), (-0.5, 0.36, 0.24, 0.72), (-0.34, 0.38, 0.24, 0.72)], SHIRT, 20, 2.4); loft(b, [(0.62, 0.3, 0.3, 0.72), (0.95, 0.24, 0.34, 0.66), (1.4, 0.1, 0.4, 0.56)], SHIRT, 18, 2.4)
    for x in X:
        loft(b, [(-0.34, 0.03, 0.4, 0.5), (-0.14, 0.15, 0.27, 0.66), (0.34, 0.17, 0.26, 0.68), (0.8, 0.1, 0.28, 0.56), (1.15, 0.03, 0.3, 0.42)], SHIRT, 14, 3); b.v[-(14 * 5 + 2):] = [(v[0] + x * 0.44, v[1], v[2]) for v in b.v[-(14 * 5 + 2):]]
        b.box((x * 0.44, -0.2, 0.48), (0.2, 0.03, 0.24), DARK, None, 0.01); pipe(b, [(x * 0.595, -0.1, 0.52), (x * 0.605, 0.36, 0.52)], 0.022, ACCENT, 6); b.box((x * 0.42, -1.56, 0.22), (0.66, 0.26, 0.035), DARK, None, 0.012).box((x * 0.42, -1.42, 0.3), (0.62, 0.13, 0.03), ACCENT, None, 0.01, Matrix.Rotation(rad(18), 3, "X")).box((x * 0.75, -1.5, 0.3), (0.035, 0.4, 0.2), SHIRT, None, 0.012); b.ball((x * 0.2, -0.82, 0.55), (0.06, 0.1, 0.045), WHITE, None, 9, 6)
    b.torus((0, 0.2, 0.72), 0.33, 0.05, DARK, None, "Z", 22, 7); pipe(b, [(0, -0.44, 0.7), (0, -0.3, 0.95)], 0.035, DARK); pipe(b, [(-0.4, 0.42, 0.9), (-0.36, 0.02, 0.99), (-0.17, -0.26, 0.98), (0.17, -0.26, 0.98), (0.36, 0.02, 0.99), (0.4, 0.42, 0.9)], 0.035, DARK); pipe(b, [(0, -1.5, 0.43), (0, -0.95, 0.615), (0, -0.52, 0.735)], 0.032, ACCENT); b.box((0, 1.34, 0.44), (0.2, 0.06, 0.08), SKIN, None, 0.02)
    for x in X: pipe(b, [(x * 0.4, 0.42, 0.9), (x * 0.38, 0.6, 0.66)], 0.035, DARK)
    put(b, "bodi_0", 50)
    def coupe(g, wide, nose, round_, roof, n):
        """Mobil beratap dengan jendela terbuka, jadi pengemudinya tetap terlihat."""
        loft(g, [(-1.52, 0.46 + nose, 0.24, 0.46), (-1.38, 0.6 + nose, 0.19, 0.59), (-1.0, 0.68, 0.2, 0.72), (-0.6, 0.66, 0.2, 0.79), (-0.42, 0.62, 0.2, 0.79)], SHIRT, 26, round_); loft(g, [(0.64, 0.62, 0.2, 0.8), (1.0, 0.69, 0.22, 0.79), (1.34, 0.62, 0.24, 0.74), (1.48, 0.5, 0.3, 0.62)], SHIRT, 26, round_)
        for x in X:
            g.box((x * 0.57, 0.12, 0.48), (0.13, 1.2, 0.56), SHIRT, None, 0.05); g.box((x * 0.64, 0.05, 0.44), (0.02, 0.62, 0.05), ACCENT, None, 0.005); g.box((x * 0.66, 0.03, 0.22), (0.16, 0.86, 0.06), DARK, None, 0.02)
            for y in (-0.8, 0.86): arch(g, x * 0.67, y, 0.375, wide, SHIRT)
            pipe(g, [(x * 0.57, -0.56, 0.76), (x * 0.47, -0.12, roof - 0.05), (x * 0.45, 0.42, roof), (x * 0.54, 1.2, 0.77)], 0.045, SHIRT, 9); g.add([(x * 0.57, 0.62, 0.78), (x * 0.46, 0.5, roof - 0.04), (x * 0.56, 1.16, 0.78), (x * 0.51, 0.62, 0.78), (x * 0.42, 0.5, roof - 0.04), (x * 0.5, 1.16, 0.78)], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (0, 2, 5, 3)], SHIRT)
            pipe(g, [(x * 0.62, -0.36, 0.76), (x * 0.72, -0.38, 0.84)], 0.02, DARK, 6); g.ball((x * 0.75, -0.38, 0.86), (0.07, 0.045, 0.055), SHIRT, None, 10, 6)
        R = [[(0.49 * a * (1 - 0.05 * abs(v)), 0.15 + 0.34 * v, roof + 0.075 * (1 - a * a) - 0.03 * v * v) for a in (-1, -0.8, -0.4, 0, 0.4, 0.8, 1)] for v in (-1, -0.5, 0, 0.5, 1)]; g.grid(R, DARK if n == 1 else SHIRT, close=False); g.grid([[(x, y, z - 0.035) for x, y, z in r] for r in R], DARK, close=False)
        g.box((0, -0.46, 0.86), (1.02, 0.03, 0.22), LEAF, None, 0.01, Matrix.Rotation(rad(-38), 3, "X"))
    b = Geo(); coupe(b, 0.42, 0.1, 3.4, 1.44, 1)  # Agility: Vortex, spatbor lebar, kap karbon, dan bibir depan besar
    b.box((0, -0.92, 0.75), (0.66, 0.6, 0.03), DARK, None, 0.01, Matrix.Rotation(rad(11), 3, "X")); b.box((0, -1.5, 0.35), (0.72, 0.08, 0.17), DARK, None, 0.03); b.box((0, -1.56, 0.17), (1.3, 0.26, 0.04), ACCENT, None, 0.012)
    for x in X: b.box((x * 0.47, -1.42, 0.52), (0.28, 0.1, 0.075), WHITE, None, 0.03, Matrix.Rotation(rad(-x * 24), 3, "Z")); b.box((x * 0.62, -1.42, 0.3), (0.05, 0.2, 0.16), ACCENT, None, 0.01); b.box((x * 0.38, 1.47, 0.57), (0.26, 0.05, 0.07), SKIN, None, 0.02); b.box((x * 0.74, 0.03, 0.225), (0.03, 0.84, 0.05), ACCENT, None, 0.01)
    put(b, "bodi_1", 45)
    b = Geo(); coupe(b, 0.32, 0.02, 2.6, 1.44, 2)  # Balance: Quantum, halus dan membulat
    b.box((0, -1.53, 0.32), (0.56, 0.05, 0.09), DARK, None, 0.02); b.box((0, -1.5, 0.18), (1.02, 0.14, 0.035), ACCENT, None, 0.012); b.ball((0, 1.36, 0.62), (0.42, 0.14, 0.13), SHIRT, None, 16, 8)
    for x in X: b.ball((x * 0.45, -1.37, 0.54), (0.12, 0.11, 0.085), WHITE, None, 14, 9); b.ball((x * 0.455, -1.455, 0.54), (0.05, 0.035, 0.045), LEAF, None, 10, 6); b.box((x * 0.24, -0.82, 0.77), (0.12, 0.26, 0.02), DARK, None, 0.005, Matrix.Rotation(rad(9), 3, "X"))
    b.box((0, 1.49, 0.5), (0.74, 0.04, 0.045), SKIN, None, 0.015); put(b, "bodi_2", 50)

    # ---- 3. Mesin, di belakang kursi dan menyembul dari bodi
    def snail(g, x, y, z, s, ring): g.torus((x, y, z), 0.075 * s, 0.05 * s, METAL, None, "Y", 16, 7); pipe(g, [(x, y - 0.03, z), (x, y - 0.11 * s, z)], 0.05 * s, DARK, 10); g.torus((x, y + 0.08 * s, z), 0.06 * s, 0.042 * s, ring, None, "Y", 14, 6)
    m = Geo().box((0, 0.93, 0.74), (0.34, 0.5, 0.26), METAL, None, 0.03)  # V6 twin-turbo
    for x in X: m.box((x * 0.17, 0.93, 0.9), (0.16, 0.5, 0.1), DARK, None, 0.03, Matrix.Rotation(rad(x * 34), 3, "Y")); snail(m, x * 0.36, 0.86, 0.96, 1.15, WOOD); pipe(m, [(x * 0.34, 0.92, 0.88), (x * 0.4, 1.06, 0.76), (x * 0.3, 1.2, 0.66)], 0.045, GOLD)
    m.box((0, 0.93, 1.08), (0.3, 0.48, 0.15), DARK, None, 0.06); m.box((0, 0.93, 1.16), (0.07, 0.44, 0.02), SP, None, 0.008); put(m, "mesin_0")
    m = Geo().box((0, 0.93, 0.76), (0.26, 0.62, 0.28), METAL, None, 0.03).box((0, 0.93, 0.96), (0.2, 0.62, 0.13), STONE, None, 0.03)  # Inline-6
    for i in range(6): pipe(m, [(0, 0.69 + i * 0.096, 1.01), (0, 0.69 + i * 0.096, 1.06)], 0.034, DARK, 8); pipe(m, [(-0.1, 0.69 + i * 0.096, 0.94), (-0.26, 0.69 + i * 0.096, 0.98)], 0.028, METAL, 6)
    pipe(m, [(-0.29, 0.64, 1.0), (-0.29, 1.22, 1.0)], 0.062, AG, 12); snail(m, 0.27, 0.84, 0.96, 1.2, WOOD); pipe(m, [(0.27, 0.78, 1.06), (0.36, 0.95, 1.1), (0.37, 1.13, 1.0), (0.34, 1.2, 0.82)], 0.045, AG); m.box((0.34, 1.2, 0.74), (0.24, 0.07, 0.24), METAL, None, 0.015)
    for i in range(4): m.box((0.34, 1.245, 0.665 + i * 0.05), (0.2, 0.02, 0.018), DARK, None, 0)
    put(m, "mesin_1")
    m = Geo().box((0, 0.93, 0.74), (0.36, 0.52, 0.26), METAL, None, 0.03)  # V6 hybrid
    for x in X:
        m.box((x * 0.2, 0.93, 0.9), (0.17, 0.52, 0.1), STONE, None, 0.03, Matrix.Rotation(rad(x * 32), 3, "Y"))
        for i in range(3): m.box((x * 0.235, 0.77 + i * 0.16, 0.955), (0.08, 0.09, 0.05), DARK, None, 0.012, Matrix.Rotation(rad(x * 32), 3, "Y")); pipe(m, [(x * 0.02, 0.76 + i * 0.13, 1.06), (x * 0.1, 0.77 + i * 0.13, 1.1), (x * 0.15, 0.78 + i * 0.13, 1.0)], 0.032, METAL, 7)
        pipe(m, [(x * 0.3, 0.72, 0.92), (x * 0.33, 0.95, 0.99), (x * 0.24, 1.16, 1.0)], 0.018, GOLD, 6)
    m.box((0, 1.13, 1.04), (0.3, 0.17, 0.17), GOLD, None, 0.03); m.box((0.02, 1.222, 1.05), (0.05, 0.01, 0.1), WHITE, None, 0, Matrix.Rotation(rad(20), 3, "Y")); put(m, "mesin_2")

    # ---- 4. Ban: depan dan belakang terpisah supaya bisa berputar
    def axle(name, y, R, wide, half, kind):
        mark = (SP, AG, BA, WOOD, SHOES)[kind]; a = pipe(Geo(), [(-half, 0, 0), (half, 0, 0)], 0.04, METAL, 7)
        for x in X:
            c = x * half; a.tube([(c - wide * 0.5, 0, 0), (c - wide * 0.4, 0, 0), (c + wide * 0.4, 0, 0), (c + wide * 0.5, 0, 0)], [R * 0.87, R, R, R * 0.87], DARK, None, 26); o = c + x * wide * 0.5
            a.torus((o, 0, 0), R * 0.78, 0.017, mark, None, "X", 24, 5); a.tube([(o - x * 0.05, 0, 0), (o + x * 0.008, 0, 0)], [R * 0.62, R * 0.62], GOLD if kind == 3 else HAIR, None, 20); a.torus((o + x * 0.012, 0, 0), R * 0.6, 0.02, GOLD if kind == 3 else METAL, None, "X", 20, 5)
            spokes = (9, 7, 10, 8, 9)[kind]
            for i in range(spokes): q = 2 * math.pi * i / spokes; a.box((o + x * 0.014, math.cos(q) * R * 0.32, math.sin(q) * R * 0.32), (0.022, 0.03, R * 0.55), DARK if kind in (0, 3) else METAL, None, 0, Matrix.Rotation(q - math.pi / 2, 3, "X"))
            a.ball((o + x * 0.02, 0, 0), (0.035, R * 0.15, R * 0.15), mark, None, 9, 5)
            def cut(ang, dx, w, l, tilt=0, h=0.006, col=HAIR): a.box((c + dx, math.cos(ang) * R, math.sin(ang) * R), (w, l, h * 2), col, None, 0, Matrix.Rotation(ang - math.pi / 2, 3, "X") @ Matrix.Rotation(tilt, 3, "Z"))
            if kind == 1:
                for i in range(14): cut(2 * math.pi * i / 14, x * wide * 0.2, wide * 0.36, 0.022, x * 0.5)
            if kind == 2:
                for dx in (-0.12, 0.12): a.torus((c + dx * wide, 0, 0), R, 0.009, HAIR, None, "X", 24, 3)
                for i in range(14): cut(2 * math.pi * i / 14, x * wide * 0.31, wide * 0.17, 0.018, 0.35); cut(2 * math.pi * i / 14 + 0.1, -x * wide * 0.29, wide * 0.17, 0.018, -0.35)
            if kind == 3:
                for i in range(13):
                    for k in (-1, 0, 1): cut(2 * math.pi * i / 13 + (0.24 if k == 0 else 0), k * wide * 0.33, wide * 0.27, 0.1, k * 0.3, 0.032, DARK)
            if kind == 4:
                a.torus((c, 0, 0), R, 0.013, SHOES, None, "X", 26, 4)
                for i in range(15):
                    for k in X: cut(2 * math.pi * i / 15, k * wide * 0.24, wide * 0.42, 0.03, k * 0.75, 0.007, HAIR)
        ob = a.object(name, 46); ob.location = (0, y, 0.34); ob.parent = root
    for k, (R, wide, half) in enumerate(((0.335, 0.32, 0.68), (0.33, 0.27, 0.67), (0.33, 0.26, 0.67), (0.345, 0.3, 0.68), (0.33, 0.26, 0.67))): axle(f"depan_{k}", -0.8, R, wide, half, k); axle(f"belakang_{k}", 0.86, R, wide * 1.1, half + 0.01, k)

    # ---- 8. Suspensi: empat sudut
    for n in range(3):
        g = Geo()
        for x in X:
            for y in (-0.8, 0.86):
                g.tube([(x * 0.5, y, 0.34), (x * 0.57, y, 0.34)], [0.15, 0.15], STONE, None, 16)  # cakram rem
                if n == 0:
                    for z in (0.27, 0.44):
                        for dy in (0.16, -0.16): pipe(g, [(x * 0.3, y + dy, z), (x * 0.54, y, z)], 0.017, DARK, 6)
                    pipe(g, [(x * 0.52, y, 0.28), (x * 0.2, y, 0.56)], 0.018, METAL, 6); pipe(g, [(x * 0.2, y, 0.57), (x * 0.03, y, 0.57)], 0.035, METAL, 9); coil(g, (x * 0.19, y, 0.57), (x * 0.04, y, 0.57), 0.052, 0.012, 4, SP)
                if n == 1:
                    pipe(g, [(x * 0.3, y, 0.27), (x * 0.54, y, 0.27)], 0.026, METAL, 7); pipe(g, [(x * 0.48, y, 0.28), (x * 0.43, y, 0.46)], 0.045, AG, 10); pipe(g, [(x * 0.43, y, 0.46), (x * 0.38, y, 0.66)], 0.026, METAL, 8); coil(g, (x * 0.435, y, 0.45), (x * 0.385, y, 0.65), 0.062, 0.014, 4, AG); g.tube([(x * 0.385, y, 0.655), (x * 0.38, y, 0.68)], [0.085, 0.085], AG, None, 10); g.torus((x * 0.437, y, 0.45), 0.06, 0.012, GOLD, None, "Z", 12, 5); pipe(g, [(x * 0.47, y + 0.1, 0.32), (x * 0.45, y + 0.1, 0.46)], 0.03, METAL, 8)
                if n == 2:
                    for z in (0.26, 0.45):
                        for dy in (0.19, -0.19): pipe(g, [(x * 0.28, y + dy, z), (x * 0.42, y + dy * 0.5, z), (x * 0.54, y, z)], 0.028, METAL, 7)
                    pipe(g, [(x * 0.46, y, 0.27), (x * 0.4, y, 0.54)], 0.05, STONE, 11); pipe(g, [(x * 0.4, y, 0.54), (x * 0.385, y, 0.66)], 0.028, METAL, 8); coil(g, (x * 0.402, y, 0.52), (x * 0.388, y, 0.64), 0.045, 0.012, 3, LEAF2); g.torus((x * 0.425, y, 0.42), 0.052, 0.013, GOLD, None, "Z", 12, 5); pipe(g, [(x * 0.43, y + 0.05, 0.5), (x * 0.36, y + 0.14, 0.6), (x * 0.28, y + 0.12, 0.5)], 0.01, DARK, 5)
        put(g, f"suspensi_{n}", 95)

    # ---- Sayap
    s = Geo()
    for x in (0.44, -0.44): s.add([(x - 0.035, 0.8, 0.7), (x + 0.035, 0.8, 0.7), (x + 0.035, 1.38, 0.62), (x - 0.035, 1.38, 0.62), (x - 0.02, 1.56, 1.3), (x + 0.02, 1.56, 1.3), (x + 0.02, 1.32, 1.3), (x - 0.02, 1.32, 1.3)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 6, 7), (2, 3, 4, 5), (1, 2, 5, 6), (0, 3, 4, 7)], ACCENT); s.box((x, 1.44, 1.32), (0.05, 0.26, 0.04), SP, None, 0.01)
    put(s, "sayap_0")
    s = Geo().box((0, 1.36, 1.3), (1.5, 0.32, 0.05), DARK, None, 0.02).box((0, 1.5, 1.36), (1.5, 0.05, 0.12), ACCENT, None, 0.015)
    for x in X: s.box((x * 0.75, 1.38, 1.27), (0.04, 0.42, 0.26), AG, None, 0.015); pipe(s, [(x * 0.36, 1.2, 0.72), (x * 0.36, 1.26, 1.12), (x * 0.36, 1.36, 1.28)], 0.028, DARK, 7)
    put(s, "sayap_1")
    s = Geo().box((0, 1.42, 0.9), (1.08, 0.3, 0.05), SHIRT, None, 0.02, Matrix.Rotation(rad(20), 3, "X")).box((0, 1.56, 0.955), (1.08, 0.035, 0.05), GOLD, None, 0.01, Matrix.Rotation(rad(20), 3, "X"))
    for x in X: s.box((x * 0.4, 1.38, 0.79), (0.06, 0.16, 0.2), DARK, None, 0.02)
    put(s, "sayap_2")
    # ---- Turbo (knalpot)
    t = Geo().tube([(0, 1.24, 0.42), (0, 1.46, 0.42), (0, 1.62, 0.42), (0, 1.78, 0.42)], [0.12, 0.17, 0.14, 0.2], METAL, None, 16).torus((0, 1.78, 0.42), 0.185, 0.03, SP, None, "Y", 18, 6).ball((0, 1.76, 0.42), (0.155, 0.02, 0.155), GOLD, None, 14, 6); put(t, "turbo_0")
    t = Geo()
    for x in X:
        for d in (0.17, 0.33): pipe(t, [(x * d, 1.24, 0.34), (x * d, 1.64, 0.36)], 0.062, METAL, 12); t.torus((x * d, 1.64, 0.36), 0.056, 0.015, AG, None, "Y", 12, 5); t.ball((x * d, 1.635, 0.36), (0.045, 0.012, 0.045), DARK, None, 8, 4)
    put(t, "turbo_1")
    t = Geo()
    for x in X: t.tube([(x * 0.28, 1.24, 0.36), (x * 0.28, 1.66, 0.38)], [0.08, 0.105], METAL, None, 14); t.torus((x * 0.28, 1.66, 0.38), 0.095, 0.02, GOLD, None, "Y", 14, 6); t.ball((x * 0.28, 1.65, 0.38), (0.075, 0.015, 0.075), DARK, None, 10, 5)
    put(t, "turbo_2")
    empty("dudukan", (0, 0.22, 0.35), root)
    # Benda di lintasan: kerucut dan sel turbo
    c = Geo().box((0, 0, 0.04), (0.62, 0.62, 0.08), DARK, None, 0.02).tube([(0, 0, 0.06), (0, 0, 0.36), (0, 0, 0.36), (0, 0, 0.56), (0, 0, 0.56), (0, 0, 0.86)], [0.24, 0.17, 0.172, 0.122, 0.12, 0.05], PINK, None, 16); c.tube([(0, 0, 0.33), (0, 0, 0.54)], [0.183, 0.132], WHITE, None, 16); o = c.object("kerucut")
    c = Geo().tube([(0, 0, -0.42), (0, 0, -0.36), (0, 0, 0.36), (0, 0, 0.42)], [0.2, 0.26, 0.26, 0.2], GLASS, None, 14); c.tube([(0, 0, 0.42), (0, 0, 0.52)], [0.11, 0.11], METAL, None, 10); c.torus((0, 0, 0.3), 0.26, 0.035, WHITE, None, "Z", 16, 6).torus((0, 0, -0.3), 0.26, 0.035, WHITE, None, "Z", 16, 6)
    for y in (0.27, -0.27): c.add([(0.02, y, 0.26), (-0.13, y, -0.03), (-0.01, y, -0.03), (-0.04, y, -0.26), (0.13, y, 0.05), (0.0, y, 0.05)], [(0, 1, 2, 5), (2, 3, 4, 5)] , GOLD)
    c.object("sel"); export("vehicles/rakitan.glb"); compact("vehicles/rakitan.glb")


# Tanpa argumen: semua model. Dengan nama, misalnya `build_models.py isle`: hanya model itu.
for make in (character, moto, plane, environment, racing, kart, props, traffic, stadium, toys, stunt, sports, isle, monsters, mains, forest, zones, rakit):
    if not sys.argv[1:] or make.__name__ in sys.argv[1:]: make()
