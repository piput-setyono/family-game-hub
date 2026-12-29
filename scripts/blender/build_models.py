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
    def __init__(self): self.v, self.f, self.c, self.w = [], [], [], []

    def add(self, verts, faces, color, weight=None):
        o = len(self.v)
        self.v += [tuple(p) for p in verts]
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
        for f, col in zip(bm.faces, self.c):
            f.smooth = True
            for l in f.loops: l[uv].uv = ((col + 0.5) / PAL, 0.5)
        bm.to_mesh(me); bm.free()
        me.set_sharp_from_angle(angle=rad(sharp)); me.materials.append(material())
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        names = sorted({b for w in self.w if w for b in w})
        for b in names:
            g = ob.vertex_groups.new(name=b)
            for i, w in enumerate(self.w):
                if w and w.get(b, 0) > 0.001: g.add([i], w[b], "REPLACE")
        return ob


def material():
    m = bpy.data.materials.get("palet") or bpy.data.materials.new("palet")
    return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def export(path, anim=False):
    full = os.path.join(OUT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=full, export_format="GLB", export_yup=True, export_apply=not anim, export_materials="EXPORT", export_animations=anim,
                              export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_step=2, export_skins=anim, export_optimize_animation_size=True, export_extras=False)
    tris = sum(len(o.data.loop_triangles) if (o.data.calc_loop_triangles() or True) else 0 for o in bpy.data.objects if o.type == "MESH")
    print(f"MODEL {path}: {os.path.getsize(full) / 1024:.0f} KB, {tris} segitiga")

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
    for s in (1, -1): h.ball((s * 0.3, 0.02, 1.06), (0.1, 0.15, 0.14), HAIR, None, 10, 7)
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
    g.grid([[Vector((r * math.cos(2 * math.pi * i / 18), y, z + r * 0.95 * math.sin(2 * math.pi * i / 18))) for i in range(18)] for y, r, z in prof], SHIRT, None, cap0=Vector((0, -1.3, 0)), cap1=Vector((0, 1.56, 0.18)))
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
    """Pulau pribadi Monster Pals: tujuh area, pohon palem, dan dermaga. Semua menghadap -Y (ke tengah pulau)."""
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


# ---------------------------------------------------------------- monster (Monster Pals)
def creature(path, joints, build, hop=False):
    """Satu kerangka 11 tulang dan 11 animasi untuk semua monster berkaki empat; hanya letak sendi dan bentuknya yang berbeda.
    build(g, attach, extras) mengisi badan; extras = bagian yang bisa ditampilkan atau disembunyikan (gender)."""
    reset()
    parents = {"hips": None, "head": "hips", "eyes": "head", "earL": "head", "earR": "head", "fl": "hips", "fr": "hips", "bl": "hips", "br": "hips", "tail": "hips", "tail2": "tail"}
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
    g = Lean(); build(g, attach); body = g.object("badan", 60); body.parent = arm
    mod = body.modifiers.new("rangka", "ARMATURE"); mod.object = arm

    sc = bpy.context.scene; sc.render.fps = 30; arm.animation_data_create()
    for b in arm.pose.bones: b.rotation_mode = "XYZ"
    def clip(name, keys, loop=True):
        act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
        for frame, pose in keys:
            for b in arm.pose.bones:
                b.rotation_euler = [rad(x) for x in pose.get(b.name, (0, 0, 0))]; b.keyframe_insert("rotation_euler", frame=frame)
                if b.name == "hips": b.location = pose.get("loc", (0, 0, 0)); b.keyframe_insert("location", frame=frame)
                if b.name in ("eyes", "hips"): b.scale = pose.get(b.name + ".s", (1, 1, 1)); b.keyframe_insert("scale", frame=frame)
        act.frame_range = (keys[0][0], keys[-1][0]); act.use_cyclic = loop
    shut = {"eyes.s": (1, 0.08, 1)}
    # diam: bernapas, ekor bergoyang, sesekali berkedip dan menoleh
    a, b = {"tail": (0, 0, 14), "tail2": (0, 0, 10)}, {"hips.s": (1.02, 1.035, 1.02), "head": (2, 7, 0), "tail": (0, 0, -14), "tail2": (0, 0, -10), "earL": (0, 0, 5), "earR": (0, 0, -5)}
    clip("idle", [(0, a), (20, b), (40, a), (43, {**a, **shut}), (46, a), (66, {**b, "head": (2, -9, 3)}), (86, a)])
    if hop:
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

def monsters():
    H, B = {"head": 1}, {"hips": 1}
    def flare(g, attach):
        g.ball((0, 0.1, 0.42), (0.235, 0.35, 0.225), SHIRT, B, 18, 12); g.ball((0, -0.13, 0.4), (0.17, 0.17, 0.19), WHITE, B, 14, 9)
        g.ball((0, -0.3, 0.86), (0.36, 0.32, 0.31), SHIRT, H, 22, 14); g.ball((0, -0.47, 0.75), (0.22, 0.2, 0.15), WHITE, H, 16, 10); g.ball((0, -0.66, 0.8), (0.045, 0.035, 0.033), DARK, H, 9, 6)
        for s in (1, -1):
            g.ball((s * 0.27, -0.35, 0.73), (0.11, 0.14, 0.1), WHITE, H, 10, 7)
            g.tube([(s * x, -0.662 + x * 0.12, 0.715 - 0.018 * math.sin(math.pi * x / 0.07)) for x in (0, 0.035, 0.07)], [0.008, 0.01, 0.006], DARK, H, 5)
            E = {f"ear{'L' if s > 0 else 'R'}": 1}
            g.tube([(s * 0.19, -0.24, 1.04), (s * 0.235, -0.23, 1.2), (s * 0.27, -0.22, 1.38)], [0.13, 0.092, 0.012], SHIRT, E, 12, 0.55); g.tube([(s * 0.195, -0.285, 1.08), (s * 0.235, -0.272, 1.2), (s * 0.262, -0.25, 1.31)], [0.078, 0.054, 0.01], ACCENT, E, 9, 0.4)
            for y, n in ((-0.1, "f"), (0.32, "b")):
                L = {n + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.13, y, 0.42), (s * 0.135, y, 0.25), (s * 0.135, y, 0.1)], [0.085, 0.078, 0.07], SHIRT, L, 11); g.ball((s * 0.135, y - 0.025, 0.065), (0.085, 0.108, 0.066), DARK, L, 11, 7)
        for x, h, y in ((0, 0.25, -0.26), (0.085, 0.17, -0.22), (-0.085, 0.17, -0.22)): g.tube([(x, y, 1.12), (x * 1.5, y + 0.03, 1.12 + h * 0.55), (x * 1.2, y + 0.09, 1.12 + h)], [0.07, 0.052, 0.006], ACCENT if x else GOLD, H, 9)
        face(g, (0, -0.585, 0.9), 0.15, 0, 0.068)
        T = lambda p: {"tail": 1} if p.y < 0.72 else {"tail2": 1}
        g.tube([(0, 0.4, 0.46), (0, 0.55, 0.54), (0, 0.72, 0.68), (0, 0.8, 0.88), (0, 0.76, 1.08), (0, 0.7, 1.2)], [0.06, 0.13, 0.185, 0.18, 0.1, 0.05], SHIRT, T, 14)
        for x, y, z, h in ((0, 0.72, 1.12, 0.3), (0.09, 0.77, 1.06, 0.2), (-0.09, 0.77, 1.06, 0.2), (0, 0.84, 1.02, 0.2)): g.tube([(x, y, z - 0.05), (x * 1.5, y + 0.01, z + h * 0.45), (x, y - 0.06, z + h)], [0.09, 0.07, 0.006], GOLD if x == 0 and h > 0.25 else ACCENT, {"tail2": 1}, 9)
        f = Geo(); c = Vector((0.27, -0.33, 1.08))
        for i in range(5): a = i * 1.2566; f.ball(c + Vector((0.062 * math.cos(a), -0.01, 0.062 * math.sin(a))), (0.045, 0.022, 0.045), PINK, None, 8, 5)
        f.ball(c + Vector((0, -0.03, 0)), 0.03, GOLD, None, 7, 5); attach("gender_betina", f, "head")
        m = Geo().torus((0, -0.18, 0.585), 0.18, 0.042, PANTS, None, "Z", 18, 7); m.box((0.1, -0.36, 0.5), (0.1, 0.04, 0.17), PANTS, None, 0.02, Matrix.Rotation(rad(-14), 3, "Y")); attach("gender_jantan", m, "hips")
    creature("monsters/flare_fox_1.glb", {"hips": (0, 0.1, 0.42), "head": (0, -0.18, 0.62), "eyes": (0, -0.57, 0.9), "earL": (0.19, -0.24, 1.06), "earR": (-0.19, -0.24, 1.06), "fl": (0.13, -0.1, 0.38), "fr": (-0.13, -0.1, 0.38), "bl": (0.13, 0.32, 0.38), "br": (-0.13, 0.32, 0.38), "tail": (0, 0.4, 0.46), "tail2": (0, 0.72, 0.68)}, flare)

    def grown(K, inferno):
        """Flare Fox remaja (K = 1) dan Inferno Fox: badan ramping, kaki panjang, ekor api besar. Inferno menambah surai, mahkota, dan tiga ekor."""
        def build(g, attach):
            fire = lambda pts, r, color, w, seg=8, flat=0.6: g.tube(pts, r, color, w, seg, flat)
            g.ball((0, 0.16, 0.62), (0.215, 0.41, 0.23), SHIRT, B, 18, 12); g.ball((0, -0.16, 0.64), (0.2, 0.2, 0.25), WHITE, B, 14, 9)
            g.tube([(0, -0.18, 0.74), (0, -0.28, 0.9), (0, -0.35, 1.02)], [0.18, 0.16, 0.16], SHIRT, B, 12)
            g.ball((0, -0.42, 1.14), (0.295, 0.28, 0.25), SHIRT, H, 22, 14); g.ball((0, -0.62, 1.05), (0.155, 0.17, 0.11), WHITE, H, 14, 9); g.ball((0, -0.785, 1.085), (0.04, 0.032, 0.03), DARK, H, 9, 6)
            for s in (1, -1):
                g.tube([(s * x, -0.775 + x * 0.35, 1.01 - 0.014 * math.sin(math.pi * x / 0.07)) for x in (0, 0.035, 0.07)], [0.008, 0.01, 0.006], DARK, H, 5)
                for z, l in ((1.08, 0.2), (1.0, 0.16)): fire([(s * 0.2, -0.46, z), (s * 0.31, -0.4, z - 0.03), (s * (0.24 + l), -0.32, z - 0.09)], [0.09, 0.07, 0.006], WHITE, H)
                E = {f"ear{'L' if s > 0 else 'R'}": 1}
                g.tube([(s * 0.17, -0.38, 1.3), (s * 0.23, -0.36, 1.5), (s * 0.29, -0.31, 1.74)], [0.125, 0.09, 0.01], SHIRT, E, 12, 0.5); g.tube([(s * 0.175, -0.425, 1.34), (s * 0.232, -0.4, 1.5), (s * 0.28, -0.345, 1.67)], [0.075, 0.052, 0.008], ACCENT, E, 9, 0.35)
                for y, n in ((-0.14, "f"), (0.42, "b")):
                    L = {n + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.125, y, 0.6), (s * 0.135, y + (0.03 if n == "b" else 0), 0.36), (s * 0.135, y, 0.12)], [0.1, 0.07, 0.058], SHIRT, L, 11); g.tube([(s * 0.135, y, 0.24), (s * 0.135, y, 0.08)], [0.066, 0.064], DARK, L, 11); g.ball((s * 0.135, y - 0.035, 0.06), (0.078, 0.11, 0.06), DARK, L, 11, 7)
                    for d, h in ((0.05, 0.17), (-0.03, 0.13)): fire([(s * 0.175, y + d, 0.24), (s * 0.215, y + d + 0.04, 0.3), (s * 0.225, y + d + 0.07, 0.26 + h)], [0.035, 0.035, 0.005], ACCENT if d > 0 else GOLD, L, 7)
                    if inferno: g.torus((s * 0.135, y, 0.245), 0.072, 0.02, GOLD, L, "Z", 12, 5)
            for x, h, y in ((0, 0.3, -0.42), (0.08, 0.21, -0.38), (-0.08, 0.21, -0.38)): fire([(x, y, 1.34), (x * 1.5, y + 0.04, 1.36 + h * 0.5), (x * 1.2, y + 0.14, 1.36 + h)], [0.065, 0.055, 0.005], ACCENT if x else GOLD, H)
            face(g, (0, -0.655, 1.17), 0.135, 0, 0.056)
            T = lambda p: {"tail": 1} if p.y < 0.92 else {"tail2": 1}
            for tx, big in (((0, 1.0), (0.17, 0.78), (-0.17, 0.78)) if inferno else ((0, 1.0),)):
                q = lambda x, y, z: (tx * (y - 0.45) * 2.6 + x, y - abs(tx) * 0.5 * (y - 0.45), 0.66 + (z - 0.66) * (0.86 if tx else 1))
                g.tube([q(0, 0.5, 0.66), q(0, 0.68, 0.72), q(0, 0.9, 0.86), q(0, 1.04, 1.1), q(0, 1.03, 1.36), q(0, 0.96, 1.5)], [r * big for r in (0.06, 0.13, 0.19, 0.2, 0.12, 0.05)], SHIRT, T, 13)
                for x, y, z, h in ((0, 0.97, 1.42, 0.42), (0.1, 1.03, 1.32, 0.28), (-0.1, 1.03, 1.32, 0.28), (0, 1.13, 1.24, 0.3)): fire([q(x * big, y, z - 0.06), q(x * 1.6 * big, y + 0.02, z + h * 0.45), q(x * big, y - 0.08, z + h)], [0.1 * big, 0.08 * big, 0.006], GOLD if x == 0 and h > 0.4 else ACCENT, {"tail2": 1}, 9, 1.0)
            if inferno:
                for ring, (n, r0, l, c) in enumerate(((12, 0.15, 0.32, ACCENT), (9, 0.13, 0.22, GOLD))):
                    for i in range(n):
                        a = 2 * math.pi * (i + 0.5 * ring) / n; d = Vector((math.sin(a), -0.35 * math.cos(a) * 1.0, math.cos(a) * 0.9)); o = Vector((0, -0.26 - 0.05 * ring, 0.92)); back = Vector((0, 0.16, 0.03)); fire([o + d * r0, o + d * (r0 + l * 0.55) + back * 0.35, o + d * (r0 + l) + back], [0.075, 0.07, 0.005], c, B)
                for y, h in ((0.02, 0.2), (0.18, 0.24), (0.34, 0.2)): fire([(0, y, 0.8), (0, y + 0.06, 0.82 + h * 0.5), (0, y + 0.16, 0.82 + h)], [0.07, 0.06, 0.005], ACCENT if h < 0.22 else GOLD, B)
                g.box((0, -0.685, 1.3), (0.075, 0.03, 0.075), GLASS, H, 0.012, Matrix.Rotation(rad(45), 3, "Y") ); g.torus((0, -0.668, 1.3), 0.062, 0.014, GOLD, H, "Y", 12, 5)
            g.v = [Vector(v) * K for v in g.v]
            def put(name, geo, bone): geo.v = [Vector(v) * K for v in geo.v]; attach(name, geo, bone)
            f = Geo(); c = Vector((0.25, -0.46, 1.36))
            for i in range(5): a = i * 1.2566; f.ball(c + Vector((0.062 * math.cos(a), -0.01, 0.062 * math.sin(a))), (0.045, 0.022, 0.045), PINK, None, 8, 5)
            f.ball(c + Vector((0, -0.03, 0)), 0.03, GOLD, None, 7, 5); put("gender_betina", f, "head")
            z = 0.86 if not inferno else 0.72; m = Geo().torus((0, -0.24, z), 0.185, 0.04, PANTS, None, "Z", 18, 7); m.box((0.1, -0.43, z - 0.09), (0.1, 0.04, 0.18), PANTS, None, 0.02, Matrix.Rotation(rad(-14), 3, "Y")); put("gender_jantan", m, "hips")
        J = {"hips": (0, 0.14, 0.6), "head": (0, -0.33, 0.98), "eyes": (0, -0.64, 1.17), "earL": (0.17, -0.38, 1.32), "earR": (-0.17, -0.38, 1.32), "fl": (0.125, -0.14, 0.58), "fr": (-0.125, -0.14, 0.58), "bl": (0.125, 0.42, 0.58), "br": (-0.125, 0.42, 0.58), "tail": (0, 0.5, 0.66), "tail2": (0, 0.92, 0.87)}
        creature(f"monsters/flare_fox_{3 if inferno else 2}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build)
    grown(0.95, False); grown(1.08, True)

    def bunny(g, attach):
        g.ball((0, 0.06, 0.29), (0.21, 0.25, 0.215), SHIRT, B, 18, 12); g.ball((0, -0.09, 0.27), (0.145, 0.13, 0.16), WHITE, B, 14, 9)
        g.ball((0, -0.12, 0.62), (0.285, 0.26, 0.25), SHIRT, H, 20, 13)
        g.ball((0, -0.34, 0.55), (0.12, 0.075, 0.075), WHITE, H, 12, 8); g.ball((0, -0.41, 0.585), (0.028, 0.02, 0.02), PINK, H, 8, 5)
        for s in (1, -1):
            E = {f"ear{'L' if s > 0 else 'R'}": 1}
            g.tube([(s * 0.1, -0.06, 0.8), (s * 0.15, -0.05, 0.98), (s * 0.19, -0.02, 1.18), (s * 0.2, 0.03, 1.36), (s * 0.19, 0.08, 1.46)], [0.045, 0.1, 0.112, 0.07, 0.008], LEAF, E, 12, 0.35)
            g.tube([(s * 0.105, -0.1, 0.86), (s * 0.15, -0.092, 0.99), (s * 0.188, -0.063, 1.18), (s * 0.195, -0.002, 1.34)], [0.02, 0.058, 0.066, 0.008], LEAF2, E, 9, 0.3)
            for y, n, r in ((-0.1, "f", 0.052), (0.17, "b", 0.075)):
                L = {n + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.1, y, 0.25), (s * 0.108, y, 0.13), (s * 0.11, y, 0.06)], [r + 0.015, r + 0.006, r], SHIRT, L, 10); g.ball((s * 0.112, y - 0.04, 0.045), (r * 1.08, r * 1.7, 0.045), WHITE, L, 10, 6)
        for a in (-0.7, 0, 0.7): d = Vector((math.sin(a) * 0.09, -0.02, 0.1 * math.cos(a))); o = Vector((0, -0.17, 0.85)); g.tube([o, o + d * 0.7, o + d * 1.7], [0.014, 0.042, 0.004], LEAF if a else LEAF2, H, 7, 0.4)
        face(g, (0, -0.35, 0.655), 0.125, 0, 0.055)
        for x, y, z in ((0, 0.31, 0.3), (0.06, 0.29, 0.35), (-0.06, 0.29, 0.35), (0, 0.35, 0.36), (0, 0.29, 0.4)): g.ball((x, y, z), 0.075, LEAF2, {"tail": 1}, 9, 6)
        k = Geo().torus((0, -0.06, 0.42), 0.15, 0.022, WOOD, None, "Z", 16, 6); k.ball((0, -0.215, 0.4), 0.035, GOLD, None, 9, 6); attach("tanda_pendamping", k, "hips")
    HOP = {"hips": (0, 0.06, 0.28), "head": (0, -0.08, 0.44), "eyes": (0, -0.33, 0.655), "earL": (0.1, -0.06, 0.8), "earR": (-0.1, -0.06, 0.8), "fl": (0.1, -0.1, 0.22), "fr": (-0.1, -0.1, 0.22), "bl": (0.1, 0.17, 0.22), "br": (-0.1, 0.17, 0.22), "tail": (0, 0.29, 0.32), "tail2": (0, 0.36, 0.34)}
    creature("monsters/leaf_bunny.glb", HOP, bunny, True)

    def volt_bunny(g, attach):
        """Varian Leaf Bunny: bentuk yang sama, dengan kerah percik dan jambul runcing."""
        bunny(g, attach)
        for i in range(9): a = 2 * math.pi * i / 9; d = Vector((math.sin(a), -math.cos(a), 0)); o = Vector((0, -0.05, 0.4)); g.tube([o + d * 0.12, o + d * 0.21 + Vector((0, 0, 0.015)), o + d * 0.31 + Vector((0, 0, -0.05))], [0.045, 0.05, 0.005], ACCENT if i % 2 else GOLD, B, 7, 0.5)
        for x, h in ((0, 0.24), (0.075, 0.17), (-0.075, 0.17)): g.tube([(x, -0.18, 0.84), (x * 1.9, -0.15, 0.86 + h * 0.5), (x * 1.4, -0.19, 0.86 + h)], [0.05, 0.045, 0.005], ACCENT if x else GOLD, H, 8, 0.6)
        for x, z in ((0, 0.52), (0.1, 0.44), (-0.1, 0.44)): g.tube([(x * 0.5, 0.31, 0.34), (x, 0.4, (z + 0.34) / 2 + 0.02), (x * 1.3, 0.46, z)], [0.04, 0.045, 0.005], ACCENT, {"tail2": 1}, 7, 0.5)
    creature("monsters/leaf_bunny_volt.glb", HOP, volt_bunny, True)


    def turtle(g, attach):
        g.ball((0, 0.06, 0.24), (0.25, 0.31, 0.13), WHITE, B, 16, 9); g.ball((0, 0.12, 0.34), (0.33, 0.37, 0.27), ACCENT, B, 20, 13); g.torus((0, 0.12, 0.29), 0.335, 0.05, PANTS, B, "Z", 22, 7)
        g.ball((0, 0.12, 0.585), (0.13, 0.13, 0.045), LEAF, B, 9, 6)
        for i in range(6): a = 2 * math.pi * i / 6 + 0.52; g.ball((0.215 * math.cos(a), 0.12 + 0.24 * math.sin(a), 0.505), (0.088, 0.092, 0.05), LEAF, B, 8, 5, Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(rad(42), 3, "Y"))
        g.tube([(0, -0.16, 0.34), (0, -0.32, 0.46)], [0.12, 0.11], SHIRT, B, 10); g.ball((0, -0.41, 0.6), (0.265, 0.245, 0.235), SHIRT, H, 20, 13); g.ball((0, -0.55, 0.52), (0.17, 0.12, 0.1), WHITE, H, 12, 8)
        g.tube([(-0.06, -0.668, 0.525), (-0.03, -0.676, 0.508), (0, -0.678, 0.503), (0.03, -0.676, 0.508), (0.06, -0.668, 0.525)], [0.006, 0.009, 0.01, 0.009, 0.006], DARK, H, 5)
        g.tube([(0, -0.42, 0.8), (0, -0.4, 0.92), (0, -0.3, 1.02), (0, -0.2, 1.0)], [0.075, 0.07, 0.045, 0.006], GLASS, H, 9, 0.5)
        for s in (1, -1):
            E = {f"ear{'L' if s > 0 else 'R'}": 1}; g.tube([(s * 0.23, -0.37, 0.66), (s * 0.33, -0.33, 0.75), (s * 0.4, -0.27, 0.83)], [0.06, 0.075, 0.008], GLASS, E, 9, 0.35)
            for y, n in ((-0.12, "f"), (0.32, "b")): L = {n + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.19, y, 0.25), (s * 0.23, y, 0.14), (s * 0.235, y, 0.06)], [0.085, 0.085, 0.09], SHIRT, L, 10); g.ball((s * 0.235, y - 0.03, 0.045), (0.095, 0.115, 0.045), SHIRT, L, 10, 6)
        face(g, (0, -0.615, 0.635), 0.125, 0, 0.056)
        g.tube([(0, 0.44, 0.24), (0, 0.54, 0.25), (0, 0.63, 0.3)], [0.065, 0.05, 0.01], SHIRT, lambda p: {"tail": 1} if p.y < 0.55 else {"tail2": 1}, 9)
        k = Geo().torus((0, -0.25, 0.43), 0.13, 0.024, WOOD, None, "Z", 16, 6); k.ball((0, -0.385, 0.4), 0.035, GOLD, None, 9, 6); attach("tanda_pendamping", k, "hips")
    SLOW = {"hips": (0, 0.08, 0.26), "head": (0, -0.28, 0.44), "eyes": (0, -0.6, 0.635), "earL": (0.22, -0.37, 0.66), "earR": (-0.22, -0.37, 0.66), "fl": (0.2, -0.12, 0.24), "fr": (-0.2, -0.12, 0.24), "bl": (0.2, 0.32, 0.24), "br": (-0.2, 0.32, 0.24), "tail": (0, 0.42, 0.24), "tail2": (0, 0.55, 0.26)}
    creature("monsters/aqua_turtle.glb", SLOW, turtle)

    def moss(g, attach):
        """Leaf Bunny + Aqua Turtle: tempurung berlumut dengan bunga, tunas di kepala, dan telinga daun."""
        turtle(g, attach)
        for i, (x, y, z, r) in enumerate(((0, 0.12, 0.61, 0.17), (0.16, 0.02, 0.55, 0.13), (-0.17, 0.05, 0.55, 0.14), (0.12, 0.27, 0.55, 0.13), (-0.11, 0.28, 0.55, 0.12), (0.26, 0.17, 0.43, 0.1), (-0.27, 0.19, 0.43, 0.1))): g.ball((x, y, z), (r, r, r * 0.62), LEAF2 if i % 2 else GOLD, B, 10, 7)
        for x, y, z in ((0.05, 0.05, 0.72), (-0.14, 0.17, 0.66), (0.17, 0.2, 0.64)):
            for i in range(5): a = i * 1.2566; g.ball((x + 0.045 * math.cos(a), y + 0.045 * math.sin(a), z), (0.034, 0.034, 0.018), PINK, B, 7, 5)
            g.ball((x, y, z + 0.012), 0.022, WHITE, B, 7, 5)
        for s in (1, -1):
            E = {f"ear{'L' if s > 0 else 'R'}": 1}; g.tube([(s * 0.12, -0.37, 0.78), (s * 0.19, -0.33, 0.93), (s * 0.27, -0.27, 1.07), (s * 0.31, -0.22, 1.2)], [0.04, 0.095, 0.085, 0.006], LEAF2, E, 10, 0.35)
    creature("monsters/moss_shell.glb", SLOW, moss)

    def storm(g, attach):
        """Aqua Turtle + Volt Chick: tempurung awan dengan kristal petir, jambul dan ekor runcing."""
        turtle(g, attach)
        for i in range(11): a = 2 * math.pi * i / 11; r = 0.085 + 0.022 * (i % 3); g.ball((0.345 * math.cos(a), 0.12 + 0.37 * math.sin(a), 0.31), (r, r, r * 0.85), WHITE, B, 9, 6)
        for x, y, h, t, c in ((0, 0.12, 0.4, 0, GOLD), (0.15, 0.17, 0.28, 24, ACCENT), (-0.15, 0.17, 0.28, -24, ACCENT), (0.02, 0.3, 0.26, 5, GOLD)): d = Vector((math.sin(rad(t)), 0.12, math.cos(rad(t)))); o = Vector((x, y, 0.53)); g.tube([o, o + d * h * 0.65, o + d * h], [0.06, 0.075, 0.006], c, B, 6)
        for x, h in ((0.1, 0.2), (-0.1, 0.2)): g.tube([(x * 0.7, -0.4, 0.8), (x * 1.5, -0.37, 0.8 + h * 0.55), (x * 1.3, -0.33, 0.8 + h)], [0.05, 0.05, 0.005], ACCENT, H, 8, 0.6)
        for x in (0.07, 0, -0.07): g.tube([(x * 0.4, 0.55, 0.28), (x, 0.66, 0.37), (x * 1.8, 0.74, 0.5)], [0.035, 0.045, 0.005], GOLD if not x else ACCENT, {"tail2": 1}, 7, 0.5)
    creature("monsters/storm_shell.glb", SLOW, storm)

    def chick(g, attach):
        g.ball((0, 0.03, 0.34), (0.235, 0.24, 0.225), SHIRT, B, 18, 12); g.ball((0, -0.07, 0.32), (0.175, 0.165, 0.175), WHITE, B, 14, 9); g.ball((0, -0.05, 0.7), (0.265, 0.25, 0.24), SHIRT, H, 20, 13)
        g.tube([(0, -0.27, 0.665), (0, -0.35, 0.65), (0, -0.41, 0.63)], [0.062, 0.042, 0.006], GOLD, H, 9, 0.75)
        for x, h, y in ((0, 0.25, -0.05), (0.07, 0.17, 0.0), (-0.07, 0.17, 0.0)): g.tube([(x, y, 0.9), (x * 1.8, y + 0.04, 0.92 + h * 0.5), (x * 1.6, y - 0.02, 0.92 + h)], [0.05, 0.045, 0.005], ACCENT, H, 8, 0.6)
        for s in (1, -1):
            E = {f"ear{'L' if s > 0 else 'R'}": 1}; g.tube([(s * 0.22, 0.02, 0.74), (s * 0.34, 0.07, 0.8), (s * 0.42, 0.13, 0.76)], [0.05, 0.055, 0.006], ACCENT, E, 8, 0.45)
            W = {"f" + ("l" if s > 0 else "r"): 1}; g.ball((s * 0.235, 0.05, 0.35), (0.06, 0.15, 0.13), SHIRT, W, 12, 8); 
            for i, (y, z) in enumerate(((0.13, 0.33), (0.1, 0.27), (0.04, 0.23))): g.tube([(s * 0.25, y - 0.04, z + 0.03), (s * 0.275, y + 0.05, z - 0.01), (s * 0.27, y + 0.13, z - 0.05)], [0.035, 0.036, 0.005], ACCENT, W, 7, 0.5)
            L = {"b" + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.095, 0.02, 0.19), (s * 0.1, 0.0, 0.04)], [0.032, 0.026], GOLD, L, 8)
            for t in (-0.5, 0, 0.5): g.tube([(s * 0.1, 0.02, 0.03), (s * 0.1 + 0.11 * math.sin(t), -0.11 * math.cos(t), 0.022)], [0.026, 0.018], GOLD, L, 6)
        face(g, (0, -0.265, 0.745), 0.122, 0, 0.056)
        for x in (-0.09, 0, 0.09): g.tube([(x * 0.4, 0.23, 0.38), (x * 0.9, 0.34, 0.48), (x * 1.6, 0.42, 0.6 - abs(x))], [0.05, 0.055, 0.006], ACCENT if x else GOLD, lambda p: {"tail": 1} if p.y < 0.35 else {"tail2": 1}, 8, 0.5)
        k = Geo().torus((0, -0.02, 0.515), 0.16, 0.022, WOOD, None, "Z", 16, 6); k.ball((0, -0.185, 0.495), 0.035, GOLD, None, 9, 6); attach("tanda_pendamping", k, "hips")
    creature("monsters/volt_chick.glb", {"hips": (0, 0.03, 0.3), "head": (0, -0.02, 0.52), "eyes": (0, -0.25, 0.745), "earL": (0.21, 0.02, 0.74), "earR": (-0.21, 0.02, 0.74), "fl": (0.21, 0.02, 0.43), "fr": (-0.21, 0.02, 0.43), "bl": (0.095, 0.02, 0.2), "br": (-0.095, 0.02, 0.2), "tail": (0, 0.22, 0.38), "tail2": (0, 0.34, 0.48)}, chick, True)


def mains():
    """Hewan Utama lain: Aqua Drake (naga air bersirip) dan Leaf Guardian (rusa penjaga hutan), masing-masing tiga tahap."""
    H, B = {"head": 1}, {"hips": 1}
    side = lambda s: "L" if s > 0 else "R"
    def scaled(geo, K): geo.v = [Vector(v) * K for v in geo.v]; return geo
    def bloom(g, c, r, color, w, tilt=None, mid=WHITE):
        """Bunga lima kelopak menghadap arah `tilt` (bawaan: ke depan)."""
        n = Vector(tilt or (0, -1, 0)).normalized(); u = n.cross(Vector((0, 0, 1))); u = (u if u.length > 0.1 else Vector((1, 0, 0))).normalized(); v = n.cross(u); c = Vector(c)
        for i in range(5): a = i * 1.2566; g.ball(c + (u * math.cos(a) + v * math.sin(a)) * r * 0.75, r * 0.52, color, w, 7, 5)
        g.ball(c + n * r * 0.35, r * 0.4, mid, w, 7, 5)
    def gender(attach, K, ear, neck, R=0.18):
        f = Geo(); bloom(f, ear, 0.085, PINK, None, None, GOLD); attach("gender_betina", scaled(f, K), "head")
        x, y, z = neck; m = Geo().torus((x, y, z), R, 0.04, PANTS, None, "Z", 18, 7); m.box((0.1, y - R, z - 0.09), (0.1, 0.04, 0.17), PANTS, None, 0.02, Matrix.Rotation(rad(-14), 3, "Y")); attach("gender_jantan", scaled(m, K), "hips")
    def fan(g, o, tips, r, w, back=ACCENT, web=GLASS):
        """Sirip: beberapa jari pipih dari satu pangkal, dengan selaput lebih muda di depannya."""
        o = Vector(o)
        for i, t in enumerate(tips):
            t = Vector(t); g.tube([o, o.lerp(t, 0.55), t], [r * 0.6, r, r * 0.08], back, w, 9, 0.3)
            f = Vector((0, -r * 0.24, 0)); g.tube([o + f, o.lerp(t, 0.5) + f, o.lerp(t, 0.84) + f], [r * 0.3, r * 0.6, r * 0.06], web, w, 7, 0.25)
    def leaf(g, a, b, r, color, w, sag=0.0):
        a, b = Vector(a), Vector(b); m = a.lerp(b, 0.5) + Vector((0, 0, sag)); g.tube([a, a.lerp(m, 0.6), m, b], [r * 0.25, r * 0.85, r, r * 0.05], color, w, 9, 0.3)

    # ---- Aqua Drake ----
    def hatchling(g, attach):
        g.ball((0, 0.1, 0.4), (0.245, 0.33, 0.235), SHIRT, B, 18, 12); g.ball((0, -0.06, 0.36), (0.195, 0.24, 0.2), WHITE, B, 14, 9)
        g.ball((0, -0.29, 0.86), (0.355, 0.32, 0.31), SHIRT, H, 22, 14); g.ball((0, -0.52, 0.76), (0.215, 0.17, 0.135), WHITE, H, 16, 10)
        g.tube([(-0.075, -0.672, 0.735), (-0.04, -0.685, 0.712), (0, -0.69, 0.705), (0.04, -0.685, 0.712), (0.075, -0.672, 0.735)], [0.006, 0.01, 0.011, 0.01, 0.006], DARK, H, 5)
        for s in (1, -1):
            E = {"ear" + side(s): 1}; g.ball((s * 0.05, -0.682, 0.805), (0.014, 0.012, 0.018), DARK, H, 6, 4)
            fan(g, (s * 0.3, -0.24, 0.92), [(s * 0.52, -0.2, 1.2), (s * 0.62, -0.17, 1.02), (s * 0.56, -0.19, 0.84)], 0.085, E)
            for y, n in ((-0.1, "f"), (0.3, "b")):
                L = {n + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.15, y, 0.38), (s * 0.165, y, 0.22), (s * 0.165, y, 0.09)], [0.1, 0.09, 0.085], SHIRT, L, 11); g.ball((s * 0.165, y - 0.03, 0.06), (0.095, 0.12, 0.06), SHIRT, L, 11, 7)
                for k in (-1, 0, 1): g.ball((s * 0.165 + k * 0.048, y - 0.135, 0.045), (0.024, 0.03, 0.026), WHITE, L, 6, 4)
        # topi cangkang: sisa telur yang tak mau lepas
        zig = lambda a: rad(52) + (0.16 if round(a / (2 * math.pi) * 18) % 2 else -0.06); g.shell((0, -0.27, 0.93), (0.31, 0.29, 0.31), zig, WHITE, H, 18, 5)
        for x, y, z, r in ((0.12, -0.38, 1.18, 0.045), (-0.1, -0.2, 1.21, 0.055), (0.05, -0.13, 1.19, 0.035)): g.ball((x, y, z), (r, r, r * 0.55), ACCENT, H, 8, 5)
        g.ball((0, -0.575, 1.005), (0.042, 0.03, 0.055), GOLD, H, 9, 6); face(g, (0, -0.585, 0.89), 0.155, 0, 0.07)
        for y, z, h in ((0.02, 0.6, 0.13), (0.17, 0.62, 0.16), (0.32, 0.56, 0.13)): g.tube([(0, y - 0.04, z), (0, y + 0.03, z + h * 0.6), (0, y + 0.11, z + h)], [0.07, 0.055, 0.006], ACCENT, B, 9, 0.45)
        T = lambda p: {"tail": 1} if p.y < 0.68 else {"tail2": 1}
        g.tube([(0, 0.36, 0.38), (0, 0.52, 0.36), (0, 0.7, 0.42), (0, 0.84, 0.54)], [0.13, 0.115, 0.08, 0.045], SHIRT, T, 12)
        for s in (1, -1): g.tube([(0, 0.8, 0.5), (s * 0.13, 0.92, 0.64), (s * 0.2, 0.98, 0.82)], [0.05, 0.1, 0.008], ACCENT, {"tail2": 1}, 9, 0.35); g.tube([(0, 0.79, 0.53), (s * 0.11, 0.895, 0.64), (s * 0.16, 0.94, 0.75)], [0.03, 0.055, 0.006], GLASS, {"tail2": 1}, 7, 0.35)
        gender(attach, 1, (0.29, -0.42, 1.06), (0, -0.16, 0.585))
    creature("monsters/aqua_drake_1.glb", {"hips": (0, 0.1, 0.4), "head": (0, -0.18, 0.6), "eyes": (0, -0.57, 0.89), "earL": (0.3, -0.24, 0.92), "earR": (-0.3, -0.24, 0.92), "fl": (0.15, -0.1, 0.36), "fr": (-0.15, -0.1, 0.36), "bl": (0.15, 0.3, 0.36), "br": (-0.15, 0.3, 0.36), "tail": (0, 0.36, 0.38), "tail2": (0, 0.7, 0.42)}, hatchling)

    def drake(K, tidal):
        """Remaja: leher jenjang, sirip di kepala dan punggung, permata di dada. Tidal: sayap sirip, tanduk panjang, surai ombak, ekor bercabang."""
        def build(g, attach):
            g.ball((0, 0.16, 0.58), (0.24, 0.43, 0.25), SHIRT, B, 18, 12); g.ball((0, 0.06, 0.52), (0.2, 0.4, 0.21), WHITE, B, 14, 9)
            neck = [(0, -0.12, 0.68), (0, -0.28, 0.84), (0, -0.36, 1.02), (0, -0.4, 1.2)]; g.tube(neck, [0.215, 0.18, 0.14, 0.13], SHIRT, B, 13); g.tube([(0, -0.24, 0.6), (0, -0.385, 0.82), (0, -0.44, 1.0), (0, -0.47, 1.12)], [0.16, 0.12, 0.09, 0.07], WHITE, B, 11, 0.8)
            g.ball((0, -0.47, 1.3), (0.265, 0.27, 0.225), SHIRT, H, 22, 14); g.ball((0, -0.69, 1.22), (0.165, 0.18, 0.115), SHIRT, H, 15, 10); g.ball((0, -0.69, 1.17), (0.15, 0.165, 0.085), WHITE, H, 14, 8)
            g.tube([(-0.09, -0.81, 1.19), (-0.045, -0.852, 1.172), (0, -0.862, 1.168), (0.045, -0.852, 1.172), (0.09, -0.81, 1.19)], [0.005, 0.009, 0.01, 0.009, 0.005], DARK, H, 5)
            for s in (1, -1):
                E = {"ear" + side(s): 1}; g.ball((s * 0.05, -0.848, 1.262), (0.014, 0.012, 0.016), DARK, H, 6, 4)
                fan(g, (s * 0.22, -0.4, 1.32), [(s * 0.42, -0.26, 1.62), (s * 0.55, -0.22, 1.44), (s * 0.5, -0.27, 1.22)], 0.085, E)
                h = 1.6 if tidal else 1; g.tube([(s * 0.1, -0.42, 1.48), (s * 0.13, -0.3, 1.48 + 0.12 * h), (s * 0.15, -0.14 * h, 1.48 + 0.17 * h), (s * 0.14, 0.02 * h - 0.02, 1.48 + 0.15 * h)], [0.055, 0.045, 0.03, 0.005], GOLD, H, 9)
                for y, n in ((-0.12, "f"), (0.4, "b")):
                    L = {n + ("l" if s > 0 else "r"): 1}; b = 0.03 if n == "b" else 0; g.tube([(s * 0.15, y, 0.58), (s * 0.17, y + b, 0.36), (s * 0.17, y, 0.12)], [0.125, 0.09, 0.075], SHIRT, L, 11); g.ball((s * 0.17, y - 0.035, 0.065), (0.092, 0.125, 0.065), SHIRT, L, 11, 7)
                    for k in (-1, 0, 1): g.ball((s * 0.17 + k * 0.05, y - 0.15, 0.045), (0.024, 0.036, 0.028), WHITE, L, 6, 4)
                    fan(g, (s * 0.21, y + 0.04, 0.42), [(s * 0.3, y + 0.17, 0.56), (s * 0.33, y + 0.2, 0.42)], 0.05, L)
            top = [(0.0, -0.17, 1.12, 0.1), (0, -0.1, 0.92, 0.13), (0, 0.06, 0.8, 0.17), (0, 0.24, 0.8, 0.18), (0, 0.42, 0.74, 0.15)]
            for x, y, z, h in top: g.tube([(0, y - 0.05, z - 0.03), (0, y + 0.03, z + h * 0.6), (0, y + 0.13, z + h)], [0.08, 0.06, 0.006], ACCENT, B, 9, 0.4)
            g.ball((0, -0.445, 0.86), (0.055, 0.04, 0.07), GOLD, B, 10, 7); face(g, (0, -0.685, 1.345), 0.135, 0, 0.056)
            T = lambda p: {"tail": 1} if p.y < 0.98 else {"tail2": 1}
            g.tube([(0, 0.48, 0.58), (0, 0.7, 0.52), (0, 0.96, 0.5), (0, 1.18, 0.6), (0, 1.32, 0.78)], [0.17, 0.14, 0.105, 0.075, 0.04], SHIRT, T, 13)
            for y, z, h in ((0.68, 0.63, 0.12), (0.9, 0.59, 0.1)): g.tube([(0, y - 0.03, z - 0.03), (0, y + 0.03, z + h * 0.6), (0, y + 0.1, z + h)], [0.06, 0.045, 0.006], ACCENT, {"tail": 1}, 8, 0.4)
            big = 1.45 if tidal else 1
            for s in (1, -1):
                g.tube([(0, 1.26, 0.7), (s * 0.15 * big, 1.38, 0.86), (s * 0.25 * big, 1.42, 0.86 + 0.26 * big)], [0.05, 0.12 * big, 0.008], ACCENT, {"tail2": 1}, 9, 0.35); g.tube([(0, 1.245, 0.73), (s * 0.13 * big, 1.35, 0.86), (s * 0.2 * big, 1.385, 0.84 + 0.18 * big)], [0.03, 0.065 * big, 0.006], GLASS, {"tail2": 1}, 7, 0.35)
            if tidal:
                for s in (1, -1):  # sayap sirip
                    fan(g, (s * 0.17, 0.08, 0.76), [(s * 0.62, 0.26, 1.72), (s * 0.95, 0.3, 1.42), (s * 1.0, 0.32, 1.06), (s * 0.8, 0.32, 0.76)], 0.155, B); g.tube([(s * 0.14, 0.05, 0.74), (s * 0.42, 0.13, 1.24), (s * 0.63, 0.22, 1.72)], [0.06, 0.045, 0.012], SHIRT, B, 8)
                    g.tube([(s * 0.15, -0.76, 1.2), (s * 0.3, -0.78, 1.13), (s * 0.4, -0.7, 1.02), (s * 0.44, -0.6, 1.08)], [0.022, 0.02, 0.015, 0.003], GOLD, H, 6)
                for i in range(12):  # surai ombak di pangkal leher
                    a = 2 * math.pi * i / 12; d = Vector((math.sin(a), -0.55 * math.cos(a), 0.45 * math.cos(a) + 0.1)); o = Vector((0, -0.22, 0.78)); g.tube([o + d * 0.16, o + d * 0.3 + Vector((0, 0.03, 0)), o + d * 0.4 + Vector((0, 0.14, 0.05))], [0.075, 0.07, 0.006], (WHITE, GLASS)[i % 2], B, 8)
                g.tube([(0, -0.6, 1.5), (0, -0.52, 1.66), (0, -0.4, 1.76)], [0.045, 0.04, 0.005], GOLD, H, 8); g.ball((0, -0.445, 0.86), (0.08, 0.06, 0.1), GOLD, B, 10, 7)
            scaled(g, K); gender(attach, K, (0.23, -0.56, 1.46), (0, -0.33 if not tidal else -0.38, 0.95 if not tidal else 1.06), 0.175)
        J = {"hips": (0, 0.14, 0.56), "head": (0, -0.38, 1.12), "eyes": (0, -0.67, 1.345), "earL": (0.22, -0.4, 1.32), "earR": (-0.22, -0.4, 1.32), "fl": (0.15, -0.12, 0.56), "fr": (-0.15, -0.12, 0.56), "bl": (0.15, 0.4, 0.56), "br": (-0.15, 0.4, 0.56), "tail": (0, 0.48, 0.58), "tail2": (0, 0.98, 0.5)}
        creature(f"monsters/aqua_drake_{3 if tidal else 2}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build)
    drake(0.93, False); drake(1.08, True)

    # ---- Leaf Guardian ----
    def sprout(g, attach):
        g.ball((0, 0.1, 0.45), (0.205, 0.31, 0.2), SHIRT, B, 18, 12); g.ball((0, -0.08, 0.43), (0.16, 0.2, 0.18), WHITE, B, 14, 9)
        g.ball((0, -0.28, 0.87), (0.325, 0.3, 0.295), SHIRT, H, 22, 14); g.ball((0, -0.5, 0.775), (0.175, 0.165, 0.125), WHITE, H, 15, 10); g.ball((0, -0.655, 0.82), (0.05, 0.032, 0.036), DARK, H, 9, 6)
        for s in (1, -1):
            g.tube([(s * x, -0.66 + x * 0.14, 0.735 - 0.016 * math.sin(math.pi * x / 0.065)) for x in (0, 0.032, 0.065)], [0.007, 0.009, 0.005], DARK, H, 5)
            E = {"ear" + side(s): 1}; leaf(g, (s * 0.26, -0.22, 0.98), (s * 0.68, -0.14, 1.12), 0.125, LEAF, E, 0.05); leaf(g, (s * 0.3, -0.258, 0.99), (s * 0.58, -0.185, 1.08), 0.065, LEAF2, E, 0.045)
            g.tube([(s * 0.11, -0.22, 1.12), (s * 0.15, -0.2, 1.24), (s * 0.2, -0.18, 1.33)], [0.032, 0.027, 0.018], WOOD, H, 7); leaf(g, (s * 0.2, -0.18, 1.32), (s * 0.3, -0.16, 1.45), 0.05, LEAF2, H)
            for y, n in ((-0.1, "f"), (0.31, "b")):
                L = {n + ("l" if s > 0 else "r"): 1}; g.tube([(s * 0.12, y, 0.44), (s * 0.125, y, 0.26), (s * 0.125, y, 0.1)], [0.08, 0.06, 0.055], SHIRT, L, 11); g.tube([(s * 0.125, y - 0.012, 0.115), (s * 0.125, y - 0.02, 0.0)], [0.06, 0.075], WOOD, L, 10)
        for x, y, z in ((0.1, 0.05, 0.625), (-0.09, 0.16, 0.64), (0.07, 0.27, 0.61), (-0.13, 0.31, 0.56), (0.16, 0.18, 0.56)): g.ball((x, y, z), (0.034, 0.034, 0.02), WHITE, B, 7, 5)
        for a in (-0.9, -0.3, 0.3, 0.9): leaf(g, (math.sin(a) * 0.05, -0.36, 1.12), (math.sin(a) * 0.2, -0.34 + 0.06 * abs(a), 1.13 + 0.16 * math.cos(a)), 0.05, LEAF2 if abs(a) > 0.5 else LEAF, H)
        bloom(g, (0, -0.475, 1.115), 0.075, GOLD, H, (0, -1, 0.5)); face(g, (0, -0.565, 0.905), 0.145, 0, 0.066)
        for i in range(9): a = 2 * math.pi * i / 9; d = Vector((math.sin(a), -math.cos(a), 0)); o = Vector((0, -0.16, 0.62)); leaf(g, o + d * 0.1, o + d * 0.27 + Vector((0, 0, -0.08)), 0.065, LEAF if i % 2 else LEAF2, B, 0.02)
        T = lambda p: {"tail": 1} if p.y < 0.52 else {"tail2": 1}
        g.tube([(0, 0.36, 0.5), (0, 0.46, 0.56), (0, 0.54, 0.64)], [0.05, 0.045, 0.035], SHIRT, T, 9)
        for x, z in ((0, 0.92), (0.13, 0.84), (-0.13, 0.84), (0, 0.72)): leaf(g, (0, 0.52, 0.62), (x, 0.66 + (0.92 - z) * 0.6, z), 0.075, LEAF2 if x == 0 else LEAF, {"tail2": 1})
        gender(attach, 1, (0.25, -0.44, 1.03), (0, -0.17, 0.655), 0.165)
    creature("monsters/leaf_guardian_1.glb", {"hips": (0, 0.1, 0.45), "head": (0, -0.18, 0.64), "eyes": (0, -0.55, 0.905), "earL": (0.26, -0.22, 0.98), "earR": (-0.26, -0.22, 0.98), "fl": (0.12, -0.1, 0.42), "fr": (-0.12, -0.1, 0.42), "bl": (0.12, 0.31, 0.42), "br": (-0.12, 0.31, 0.42), "tail": (0, 0.36, 0.5), "tail2": (0, 0.52, 0.62)}, sprout)

    def stag(K, ancient):
        """Remaja: rusa bertanduk ranting dengan jubah daun. Ancient: tanduk pohon bertajuk rimbun dan berbunga, zirah kulit kayu, janggut lumut."""
        def build(g, attach):
            w = 1.16 if ancient else 1
            g.ball((0, 0.16, 0.74), (0.215 * w, 0.41, 0.22 * w), SHIRT, B, 18, 12); g.ball((0, 0.05, 0.69), (0.18 * w, 0.36, 0.2 * w), WHITE, B, 14, 9)
            g.tube([(0, -0.14, 0.84), (0, -0.28, 1.02), (0, -0.36, 1.2)], [0.2 * w, 0.155 * w, 0.13], SHIRT, B, 13)
            g.ball((0, -0.44, 1.35), (0.245, 0.255, 0.22), SHIRT, H, 22, 14); g.ball((0, -0.65, 1.27), (0.135, 0.17, 0.105), WHITE, H, 14, 9); g.ball((0, -0.81, 1.305), (0.045, 0.03, 0.034), DARK, H, 9, 6)
            for s in (1, -1):
                g.tube([(s * x, -0.808 + x * 0.3, 1.235 - 0.013 * math.sin(math.pi * x / 0.06)) for x in (0, 0.03, 0.06)], [0.007, 0.009, 0.005], DARK, H, 5)
                E = {"ear" + side(s): 1}; leaf(g, (s * 0.2, -0.38, 1.42), (s * 0.55, -0.28, 1.5), 0.1, LEAF, E, 0.04); leaf(g, (s * 0.23, -0.41, 1.425), (s * 0.47, -0.325, 1.48), 0.052, LEAF2, E, 0.035)
                # tanduk: satu batang, tiga ranting
                r = 1.5 if ancient else 1; A = [(s * 0.09, -0.36, 1.53), (s * 0.17, -0.3, 1.7), (s * 0.3, -0.24, 1.86), (s * (0.4 if ancient else 0.36), -0.22, 2.04)]; g.tube(A, [0.042 * r, 0.037 * r, 0.03 * r, 0.012 * r], WOOD, H, 8)
                tips = [A[3]]
                for o, t in ((A[1], (s * 0.13, -0.42, 1.9)), (A[2], (s * 0.5, -0.3, 1.94)), (A[2], (s * 0.22, -0.12, 2.04))): g.tube([o, tuple((o[i] + t[i]) / 2 + (0.02 if i == 2 else 0) for i in range(3)), t], [0.027 * r, 0.022 * r, 0.008 * r], WOOD, H, 7); tips.append(t)
                for i, t in enumerate(tips):
                    if ancient: q = (0.15, 0.125, 0.135, 0.14)[i]; g.ball(t, (q, q, q * 0.8), LEAF if i % 2 else LEAF2, H, 9, 7); bloom(g, (t[0] + s * 0.04, t[1] - q * 0.92, t[2] + 0.02), 0.052, GOLD, H)
                    else: leaf(g, t, (t[0] + s * 0.09, t[1], t[2] + 0.12), 0.05, LEAF2 if i % 2 else LEAF, H); leaf(g, t, (t[0] - s * 0.05, t[1] - 0.04, t[2] + 0.12), 0.042, LEAF, H)
                for y, n in ((-0.14, "f"), (0.42, "b")):
                    L = {n + ("l" if s > 0 else "r"): 1}; q = 1.22 if ancient else 1; b = 0.035 if n == "b" else 0; g.tube([(s * 0.125 * w, y, 0.72), (s * 0.14 * w, y + b, 0.42), (s * 0.14 * w, y, 0.14)], [0.105 * q, 0.062 * q, 0.054 * q], SHIRT, L, 11); g.tube([(s * 0.14 * w, y - 0.01, 0.17), (s * 0.14 * w, y - 0.025, 0.0)], [0.06 * q, 0.082 * q], WOOD, L, 10)
                    for d in ((0.07, -0.02), (0.02, 0.07)): leaf(g, (s * (0.14 * w + 0.04), y + d[1], 0.19), (s * (0.14 * w + d[0] + 0.08), y + d[1] * 1.6, 0.32), 0.042, LEAF2 if d[1] > 0 else LEAF, L)
                    if ancient: g.ball((s * 0.205, y, 0.72), (0.07, 0.145, 0.15), WOOD, L, 10, 7); g.tube([(s * 0.15, y - 0.07, 0.6), (s * 0.23, y, 0.45), (s * 0.16, y + 0.08, 0.32)], [0.018, 0.02, 0.012], LEAF, L, 6)
            for x, y, z in ((0.11, 0.42, 0.9), (-0.1, 0.46, 0.89), (0.15, 0.32, 0.88), (-0.16, 0.34, 0.87)): g.ball((x * w, y, z), (0.034, 0.034, 0.022), WHITE, B, 7, 5)
            # jubah daun: tiga lapis dari leher ke punggung
            for ring, (n, y, z, r0, l, tilt) in enumerate(((11, -0.24, 1.02, 0.12, 0.24, 0.12), (12, -0.12, 0.9, 0.16, 0.27, 0.2)) + (((13, 0.03, 0.86, 0.17, 0.27, 0.26),) if ancient else ())):
                for i in range(n): a = 2 * math.pi * (i + 0.5 * ring) / n; d = Vector((math.sin(a), -0.55 * math.cos(a), 0.62 * math.cos(a))); o = Vector((0, y, z)); leaf(g, o + d * r0, o + d * (r0 + l) + Vector((0, tilt, -0.06)), 0.085, (LEAF, LEAF2)[(i + ring) % 2], B, 0.03)
            for y in ((0.18, 0.34) if not ancient else (0.2, 0.34, 0.48)):
                for s in (1, -1): leaf(g, (0, y, 0.93 * (1.02 if ancient else 1)), (s * 0.2, y + 0.13, 0.96), 0.07, LEAF if s > 0 else LEAF2, B, 0.05)
            bloom(g, (0, -0.42, 0.93) if not ancient else (0, -0.5, 0.98), 0.085 if not ancient else 0.12, GOLD, B, (0, -1, 0.1)); face(g, (0, -0.655, 1.385), 0.125, 0, 0.055)
            for x in (0, 0.07, -0.07): bloom(g, (x * 1.6, -0.56 + abs(x) * 0.9, 1.56 - abs(x) * 0.25), 0.04, GOLD, H, (0, -1, 0.7))
            T = lambda p: {"tail": 1} if p.y < 0.72 else {"tail2": 1}; big = 1.5 if ancient else 1
            g.tube([(0, 0.52, 0.8), (0, 0.64, 0.84), (0, 0.74, 0.9)], [0.07, 0.06, 0.045], SHIRT, T, 9)
            for x, y, z in ((0, 0.86, 1.22), (0.16, 0.9, 1.1), (-0.16, 0.9, 1.1), (0.1, 0.98, 0.9), (-0.1, 0.98, 0.9)): leaf(g, (0, 0.7, 0.88), (x * big, 0.7 + (y - 0.7) * big, 0.88 + (z - 0.88) * big), 0.085 * big, LEAF2 if x == 0 else LEAF, {"tail2": 1})
            if ancient:
                for x, l in ((0, 0.24), (0.06, 0.17), (-0.06, 0.17)): g.tube([(x, -0.68, 1.19), (x * 1.3, -0.7, 1.19 - l * 0.5), (x, -0.66, 1.19 - l)], [0.05, 0.042, 0.005], LEAF2, H, 8)
                for x, y, r in ((0.13, 0.2, 0.05), (-0.12, 0.36, 0.06)): g.tube([(x, y, 0.92), (x * 1.1, y, 1.05)], [0.025, 0.02], WHITE, B, 7); g.ball((x * 1.1, y, 1.06), (r * 1.4, r * 1.4, r), PINK, B, 9, 6)
            scaled(g, K); gender(attach, K, (0.22, -0.52, 1.52), (0, -0.33, 1.12), 0.165)
        J = {"hips": (0, 0.14, 0.72), "head": (0, -0.35, 1.18), "eyes": (0, -0.64, 1.385), "earL": (0.2, -0.38, 1.42), "earR": (-0.2, -0.38, 1.42), "fl": (0.125, -0.14, 0.7), "fr": (-0.125, -0.14, 0.7), "bl": (0.125, 0.42, 0.7), "br": (-0.125, 0.42, 0.7), "tail": (0, 0.52, 0.8), "tail2": (0, 0.72, 0.88)}
        creature(f"monsters/leaf_guardian_{3 if ancient else 2}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build)
    stag(0.86, False); stag(1.02, True)

def beasts():
    """Hewan Utama gelombang ketiga: Volt Lynx (lynx perak berkristal), Terra Golem (batu berlumut), dan Zephyr Wolf (serigala awan)."""
    H, B = {"head": 1}, {"hips": 1}
    side = lambda s: "L" if s > 0 else "R"
    leg = lambda s, n: {n + ("l" if s > 0 else "r"): 1}
    def scaled(geo, K): geo.v = [Vector(v) * K for v in geo.v]; return geo
    def gender(attach, K, ear, neck, R=0.18):
        f = Geo(); c = Vector(ear)
        for i in range(5): a = i * 1.2566; f.ball(c + Vector((0.062 * math.cos(a), -0.01, 0.062 * math.sin(a))), (0.045, 0.022, 0.045), PINK, None, 8, 5)
        f.ball(c + Vector((0, -0.03, 0)), 0.03, GOLD, None, 7, 5); attach("gender_betina", scaled(f, K), "head")
        x, y, z = neck; m = Geo().torus((x, y, z), R, 0.04, PANTS, None, "Z", 18, 7); m.box((0.1, y - R, z - 0.09), (0.1, 0.04, 0.17), PANTS, None, 0.02, Matrix.Rotation(rad(-14), 3, "Y")); attach("gender_jantan", scaled(m, K), "hips")
    def spike(g, a, b, r, color, w, bend=(0, 0, 0), seg=8, flat=0.6): a, b = Vector(a), Vector(b); g.tube([a, a.lerp(b, 0.5) + Vector(bend), b], [r * 0.85, r * 0.75, r * 0.07], color, w, seg, flat)
    def gem(g, a, b, r, color, w): a, b = Vector(a), Vector(b); g.tube([a, a.lerp(b, 0.62), b], [r * 0.7, r, r * 0.05], color, w, 6, 1.0)
    def smile(g, y, z, k, w=H): g.tube([(x * k, y + abs(x) * 0.25, z - 0.016 * (1 - (abs(x) / 0.07) ** 2)) for x in (-0.07, -0.035, 0, 0.035, 0.07)], [0.005, 0.009, 0.01, 0.009, 0.005], DARK, w, 5)

    # ---- Volt Lynx ----
    def kit(g, attach):
        g.ball((0, 0.1, 0.42), (0.21, 0.32, 0.205), SHIRT, B, 18, 12); g.ball((0, -0.1, 0.4), (0.16, 0.18, 0.18), WHITE, B, 14, 9)
        g.ball((0, -0.29, 0.86), (0.345, 0.305, 0.29), SHIRT, H, 22, 14); g.ball((0, -0.51, 0.765), (0.165, 0.13, 0.105), WHITE, H, 14, 9); g.ball((0, -0.635, 0.8), (0.036, 0.025, 0.026), PINK, H, 8, 5); smile(g, -0.635, 0.735, 0.8)
        for s in (1, -1):
            E = {"ear" + side(s): 1}; g.tube([(s * 0.18, -0.23, 1.04), (s * 0.24, -0.22, 1.2), (s * 0.29, -0.2, 1.34)], [0.12, 0.085, 0.02], SHIRT, E, 12, 0.5); g.tube([(s * 0.185, -0.275, 1.07), (s * 0.238, -0.26, 1.19), (s * 0.275, -0.235, 1.28)], [0.07, 0.05, 0.01], PINK, E, 8, 0.35); spike(g, (s * 0.285, -0.2, 1.31), (s * 0.4, -0.16, 1.56), 0.05, ACCENT, E)
            for z, l in ((0.84, 0.2), (0.74, 0.21), (0.65, 0.15)): spike(g, (s * 0.27, -0.3, z), (s * (0.31 + l), -0.24, z - 0.1), 0.085, WHITE if z < 0.8 else SHIRT, H)
            for y, n in ((-0.1, "f"), (0.3, "b")): g.tube([(s * 0.13, y, 0.42), (s * 0.14, y, 0.24), (s * 0.14, y, 0.1)], [0.082, 0.075, 0.075], SHIRT, leg(s, n), 11); g.ball((s * 0.14, y - 0.035, 0.065), (0.092, 0.115, 0.065), WHITE, leg(s, n), 11, 7)
            for y, z, x in ((0.02, 0.56, 0.13), (0.2, 0.58, 0.11), (0.12, 0.47, 0.19), (0.3, 0.5, 0.15)): g.ball((s * x, y, z), (0.04, 0.045, 0.03), ACCENT, B, 7, 5)
            g.tube([(s * 0.09, -0.5, 1.09), (s * 0.08, -0.42, 1.14)], [0.018, 0.02], ACCENT, H, 6)
        gem(g, (0, -0.5, 1.06), (0, -0.52, 1.2), 0.045, GOLD, H); face(g, (0, -0.555, 0.89), 0.15, 0, 0.068)
        g.tube([(0, 0.38, 0.47), (0, 0.5, 0.56), (0, 0.56, 0.68)], [0.07, 0.075, 0.07], SHIRT, lambda p: {"tail": 1} if p.y < 0.5 else {"tail2": 1}, 11)
        for x, y, z in ((0, 0.62, 0.96), (0.13, 0.62, 0.87), (-0.13, 0.62, 0.87)): gem(g, (x * 0.3, 0.56, 0.66), (x, y, z), 0.06, GOLD if not x else ACCENT, {"tail2": 1})
        gender(attach, 1, (0.27, -0.42, 1.08), (0, -0.17, 0.59))
    creature("monsters/volt_lynx_1.glb", {"hips": (0, 0.1, 0.42), "head": (0, -0.18, 0.62), "eyes": (0, -0.55, 0.89), "earL": (0.18, -0.23, 1.06), "earR": (-0.18, -0.23, 1.06), "fl": (0.13, -0.1, 0.38), "fr": (-0.13, -0.1, 0.38), "bl": (0.13, 0.3, 0.38), "br": (-0.13, 0.3, 0.38), "tail": (0, 0.38, 0.48), "tail2": (0, 0.52, 0.6)}, kit)

    def lynx(K, thunder):
        def build(g, attach):
            g.ball((0, 0.17, 0.64), (0.2, 0.42, 0.21), SHIRT, B, 18, 12); g.ball((0, -0.14, 0.66), (0.19, 0.19, 0.23), WHITE, B, 14, 9); g.tube([(0, -0.16, 0.76), (0, -0.27, 0.92), (0, -0.33, 1.04)], [0.17, 0.155, 0.15], SHIRT, B, 12)
            g.ball((0, -0.4, 1.16), (0.285, 0.265, 0.24), SHIRT, H, 22, 14); g.ball((0, -0.59, 1.075), (0.135, 0.125, 0.09), WHITE, H, 14, 9); g.ball((0, -0.71, 1.105), (0.034, 0.025, 0.025), PINK, H, 8, 5); smile(g, -0.705, 1.045, 0.8)
            for s in (1, -1):
                E = {"ear" + side(s): 1}; g.tube([(s * 0.16, -0.36, 1.32), (s * 0.22, -0.34, 1.48), (s * 0.27, -0.31, 1.62)], [0.11, 0.08, 0.018], SHIRT, E, 12, 0.5); g.tube([(s * 0.165, -0.4, 1.35), (s * 0.217, -0.378, 1.47), (s * 0.255, -0.345, 1.56)], [0.065, 0.046, 0.01], PINK, E, 8, 0.35); spike(g, (s * 0.265, -0.31, 1.59), (s * (0.44 if thunder else 0.38), -0.24, 1.94 if thunder else 1.84), 0.052, ACCENT, E)
                for z, l in ((1.16, 0.2), (1.07, 0.24), (0.98, 0.19), (0.9, 0.12)): spike(g, (s * 0.2, -0.38, z), (s * (0.24 + l), -0.3, z - 0.12), 0.085, WHITE if z < 1.1 else SHIRT, H)
                for y, n in ((-0.13, "f"), (0.43, "b")):
                    L = leg(s, n); g.tube([(s * 0.12, y, 0.62), (s * 0.135, y + (0.035 if n == "b" else 0), 0.37), (s * 0.135, y, 0.12)], [0.1, 0.068, 0.06], SHIRT, L, 11); g.ball((s * 0.135, y - 0.04, 0.06), (0.085, 0.12, 0.06), WHITE, L, 11, 7); spike(g, (s * 0.17, y + 0.02, 0.24), (s * 0.24, y + 0.12, 0.42), 0.038, ACCENT, L)
                    if thunder: g.torus((s * 0.135, y, 0.2), 0.072, 0.02, GOLD, L, "Z", 12, 5)
                for y, z, x in ((0.0, 0.8, 0.1), (0.16, 0.82, 0.1), (0.33, 0.8, 0.1), (0.08, 0.7, 0.175), (0.26, 0.7, 0.18), (0.42, 0.7, 0.15)): g.ball((s * x, y, z), (0.038, 0.048, 0.03), ACCENT, B, 7, 5)
                g.tube([(s * 0.08, -0.6, 1.33), (s * 0.075, -0.5, 1.385)], [0.015, 0.018], ACCENT, H, 6)
                if thunder:  # tanduk petir dan kristal bahu
                    gem(g, (s * 0.09, -0.45, 1.36), (s * 0.15, -0.42, 1.62), 0.045, GOLD, H)
                    for y, h, c in ((-0.08, 0.34, GOLD), (0.04, 0.26, ACCENT)): gem(g, (s * 0.13, y, 0.78), (s * (0.2 + h * 0.6), y + 0.12, 0.8 + h), 0.065, c, B)
            gem(g, (0, -0.58, 1.32), (0, -0.6, 1.47), 0.045, GOLD, H); face(g, (0, -0.63, 1.19), 0.13, 0, 0.056)
            T = lambda p: {"tail": 1} if p.y < 0.74 else {"tail2": 1}; g.tube([(0, 0.54, 0.7), (0, 0.68, 0.8), (0, 0.76, 0.96)], [0.07, 0.075, 0.075], SHIRT, T, 11); k = 1.45 if thunder else 1.1
            for x, z in ((0, 0.34), (0.16, 0.25), (-0.16, 0.25)): gem(g, (x * 0.3, 0.76, 0.93), (x * k, 0.78 + 0.08 * k, 0.95 + z * k), 0.07 * k, GOLD if not x else ACCENT, {"tail2": 1})
            if thunder:
                for i in range(11): a = 2 * math.pi * i / 11; d = Vector((math.sin(a), -0.35 * math.cos(a), math.cos(a) * 0.85)); o = Vector((0, -0.24, 0.92)); spike(g, o + d * 0.13, o + d * 0.42 + Vector((0, 0.16, 0)), 0.085, (WHITE, ACCENT)[i % 2], B, (0, 0.03, 0))
            scaled(g, K); gender(attach, K, (0.24, -0.46, 1.36), (0, -0.24, 0.88 if not thunder else 0.74), 0.185)
        J = {"hips": (0, 0.14, 0.62), "head": (0, -0.31, 1.0), "eyes": (0, -0.62, 1.19), "earL": (0.16, -0.36, 1.34), "earR": (-0.16, -0.36, 1.34), "fl": (0.12, -0.13, 0.6), "fr": (-0.12, -0.13, 0.6), "bl": (0.12, 0.43, 0.6), "br": (-0.12, 0.43, 0.6), "tail": (0, 0.54, 0.7), "tail2": (0, 0.74, 0.88)}
        creature(f"monsters/volt_lynx_{3 if thunder else 2}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build)
    lynx(0.95, False); lynx(1.06, True)

    # ---- Terra Golem ----
    def moss(g, c, r, w):
        for i, (x, y, k) in enumerate(((0, 0, 1), (0.8, 0.25, 0.7), (-0.75, 0.3, 0.75), (0.1, -0.7, 0.65), (-0.2, 0.85, 0.7))): g.ball((c[0] + x * r, c[1] + y * r, c[2] - 0.12 * r * (abs(x) + abs(y))), (r * k, r * k, r * k * 0.5), LEAF if i % 2 else LEAF2, w, 9, 6)
    def pebble(g, attach):
        g.ball((0, 0.1, 0.4), (0.27, 0.32, 0.25), SHIRT, B, 9, 7); g.ball((0, -0.08, 0.35), (0.2, 0.2, 0.18), WHITE, B, 9, 7)
        g.ball((0, -0.27, 0.84), (0.355, 0.32, 0.29), SHIRT, H, 10, 8); g.ball((0, -0.49, 0.745), (0.21, 0.14, 0.12), WHITE, H, 12, 8); smile(g, -0.628, 0.735, 1.1)
        g.box((0, -0.5, 1.035), (0.44, 0.12, 0.09), STONE, H, 0.035, Matrix.Rotation(rad(12), 3, "X"))
        for s in (1, -1):
            E = {"ear" + side(s): 1}; g.box((s * 0.36, -0.2, 0.98), (0.15, 0.13, 0.19), STONE, E, 0.045, Matrix.Rotation(rad(s * 24), 3, "Y"))
            for y, n in ((-0.1, "f"), (0.29, "b")): g.tube([(s * 0.18, y, 0.38), (s * 0.19, y, 0.2), (s * 0.19, y, 0.02)], [0.1, 0.105, 0.125], SHIRT, leg(s, n), 8); g.box((s * 0.19, y - 0.02, 0.055), (0.25, 0.26, 0.11), STONE, leg(s, n), 0.04)
            g.box((s * 0.22, 0.14, 0.52), (0.13, 0.24, 0.16), STONE, B, 0.045, Matrix.Rotation(rad(s * 32), 3, "Y"))
        moss(g, (0, -0.2, 1.12), 0.15, H); g.tube([(0.02, -0.2, 1.15), (0.03, -0.2, 1.24)], [0.014, 0.012], LEAF, H, 6)
        for s in (1, -1): g.ball((0.03 + s * 0.055, -0.2, 1.27), (0.058, 0.028, 0.034), LEAF2, H, 8, 5, Matrix.Rotation(rad(-s * 24), 3, "Y"))
        gem(g, (0, 0.18, 0.58), (0, 0.24, 0.86), 0.075, GOLD, B)
        for s in (1, -1): gem(g, (s * 0.08, 0.26, 0.57), (s * 0.17, 0.33, 0.75), 0.052, GOLD, B)
        face(g, (0, -0.555, 0.885), 0.16, 0, 0.066); g.ball((0, 0.44, 0.38), (0.1, 0.1, 0.09), STONE, {"tail": 1}, 8, 6); g.ball((0, 0.58, 0.42), (0.075, 0.075, 0.07), SHIRT, {"tail2": 1}, 8, 6)
        gender(attach, 1, (0.3, -0.42, 1.07), (0, -0.13, 0.57), 0.21)
    creature("monsters/terra_golem_1.glb", {"hips": (0, 0.1, 0.4), "head": (0, -0.16, 0.6), "eyes": (0, -0.545, 0.885), "earL": (0.32, -0.2, 0.92), "earR": (-0.32, -0.2, 0.92), "fl": (0.18, -0.1, 0.34), "fr": (-0.18, -0.1, 0.34), "bl": (0.18, 0.29, 0.34), "br": (-0.18, 0.29, 0.34), "tail": (0, 0.38, 0.38), "tail2": (0, 0.52, 0.4)}, pebble)

    def golem(K, titan):
        def build(g, attach):
            w = 1.14 if titan else 1; slab = lambda c, s, r, col, wt, ax="Y": g.box(c, s, col, wt, 0.05, Matrix.Rotation(rad(r), 3, ax))
            g.ball((0, 0.16, 0.64), (0.32 * w, 0.42, 0.29), SHIRT, B, 10, 8); g.ball((0, -0.08, 0.58), (0.25 * w, 0.27, 0.23), WHITE, B, 10, 7); g.ball((0, -0.17, 0.82), (0.23, 0.2, 0.18), SHIRT, B, 9, 6)
            g.ball((0, -0.36, 1.08), (0.31, 0.29, 0.25), SHIRT, H, 10, 8); g.ball((0, -0.56, 0.985), (0.2, 0.15, 0.115), WHITE, H, 12, 8); smile(g, -0.705, 0.965, 1.1); g.box((0, -0.575, 1.245), (0.42, 0.13, 0.09), STONE, H, 0.035, Matrix.Rotation(rad(12), 3, "X"))
            for s in (1, -1):
                E = {"ear" + side(s): 1}; slab((s * 0.34, -0.28, 1.18), (0.15, 0.15, 0.24), s * 26, STONE, E); gem(g, (s * 0.36, -0.28, 1.26), (s * (0.52 if titan else 0.46), -0.24, 1.52 if titan else 1.42), 0.055, GOLD, E)
                for y, n in ((-0.12, "f"), (0.42, "b")):
                    L = leg(s, n); q = 1.12 if titan else 1; g.tube([(s * 0.23 * w, y, 0.62), (s * 0.25 * w, y, 0.34), (s * 0.25 * w, y, 0.03)], [0.14 * q, 0.125 * q, 0.15 * q], SHIRT, L, 8); g.box((s * 0.25 * w, y - 0.025, 0.07), (0.31 * q, 0.33 * q, 0.14), STONE, L, 0.05); slab((s * 0.33 * w, y, 0.36), (0.09, 0.2, 0.2), s * -6, STONE, L)
                    for k in (-1, 0, 1): g.ball((s * 0.25 * w + k * 0.085, y - 0.19, 0.05), (0.036, 0.04, 0.038), WHITE, L, 6, 4)
                slab((s * 0.3 * w, -0.06, 0.86), (0.2, 0.3, 0.2), s * 34, STONE, B); slab((s * 0.29 * w, 0.32, 0.84), (0.18, 0.26, 0.17), s * 36, STONE, B)
            for y, z, a in ((0.02, 0.96, 8), (0.24, 0.95, -4), (0.44, 0.84, -24)): slab((0, y, z), (0.3 * w, 0.2, 0.12), a, STONE, B, "X")
            back = [((0, 0.12, 0.96), (0, 0.18, 1.34), 0.1), ((0.14, 0.24, 0.92), (0.27, 0.32, 1.2), 0.075), ((-0.14, 0.24, 0.92), (-0.27, 0.32, 1.2), 0.075), ((0, 0.4, 0.86), (0, 0.54, 1.12), 0.075)] + ([((0.2, 0.02, 0.92), (0.42, 0.04, 1.3), 0.085), ((-0.2, 0.02, 0.92), (-0.42, 0.04, 1.3), 0.085), ((0, 0.0, 0.98), (0, 0.02, 1.52), 0.095)] if titan else [])
            for a, b, r in back: gem(g, a, b, r, GOLD, B)
            moss(g, (0, -0.33, 1.32), 0.14 if not titan else 0.17, H)
            for s in (1, -1): moss(g, (s * 0.31 * w, -0.06, 0.98), 0.09, B)
            if titan:
                gem(g, (0, -0.4, 1.34), (0, -0.4, 1.68), 0.075, GOLD, H)
                for s in (1, -1): gem(g, (s * 0.12, -0.38, 1.33), (s * 0.22, -0.36, 1.56), 0.055, GOLD, H); slab((s * 0.16, -0.62, 0.91), (0.08, 0.09, 0.13), s * 10, STONE, H)
                g.ball((0, -0.35, 0.68), (0.1, 0.06, 0.11), GOLD, B, 8, 6); g.torus((0, -0.33, 0.68), 0.12, 0.035, STONE, B, "Y", 12, 6)
                for x, y in ((0.12, 0.3), (-0.16, 0.12)):  # pohon kecil di punggung
                    g.tube([(x, y, 0.98), (x * 1.1, y, 1.14)], [0.026, 0.02], WOOD, B, 6); g.ball((x * 1.1, y, 1.22), (0.1, 0.1, 0.11), LEAF, B, 8, 6)
            face(g, (0, -0.615, 1.115), 0.145, 0, 0.056)
            for y, z, r, c, t in ((0.62, 0.56, 0.13, STONE, "tail"), (0.8, 0.56, 0.105, SHIRT, "tail"), (0.95, 0.6, 0.085, STONE, "tail2")): g.ball((0, y, z), r, c, {t: 1}, 8, 6)
            if titan: gem(g, (0, 0.98, 0.62), (0, 1.14, 0.86), 0.09, GOLD, {"tail2": 1})
            scaled(g, K); gender(attach, K, (0.27, -0.5, 1.29), (0, -0.2, 0.84), 0.235)
        J = {"hips": (0, 0.14, 0.62), "head": (0, -0.24, 0.92), "eyes": (0, -0.605, 1.115), "earL": (0.3, -0.28, 1.12), "earR": (-0.3, -0.28, 1.12), "fl": (0.23, -0.12, 0.56), "fr": (-0.23, -0.12, 0.56), "bl": (0.23, 0.42, 0.56), "br": (-0.23, 0.42, 0.56), "tail": (0, 0.54, 0.56), "tail2": (0, 0.88, 0.58)}
        creature(f"monsters/terra_golem_{3 if titan else 2}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build)
    golem(0.92, False); golem(1.1, True)

    # ---- Zephyr Wolf ----
    def cloud(g, pts, w, color=WHITE):
        for x, y, z, r in pts: g.ball((x, y, z), (r, r, r * 0.86), color, w, 9, 7)
    def curl(g, c, r, turns, thick, color, w, s=1):
        """Pusaran angin: pita melingkar yang mengecil."""
        c = Vector(c); n = 15; g.tube([c + Vector((s * r * (1 - 0.72 * i / (n - 1)) * math.cos(turns * 6.283 * i / (n - 1)), 0, r * (1 - 0.72 * i / (n - 1)) * math.sin(turns * 6.283 * i / (n - 1)))) for i in range(n)], [thick * (0.25 + 0.75 * math.sin(math.pi * min(1, (i + 1) / n) * 0.9)) for i in range(n)], color, w, 7)
    def pup(g, attach):
        g.ball((0, 0.1, 0.42), (0.22, 0.33, 0.21), SHIRT, B, 18, 12); g.ball((0, -0.29, 0.85), (0.335, 0.31, 0.29), SHIRT, H, 22, 14); g.ball((0, -0.5, 0.755), (0.17, 0.2, 0.125), WHITE, H, 15, 10); g.ball((0, -0.69, 0.8), (0.046, 0.034, 0.034), DARK, H, 9, 6); smile(g, -0.68, 0.715, 0.9)
        cloud(g, ((0, -0.2, 0.46, 0.16), (0.13, -0.14, 0.52, 0.12), (-0.13, -0.14, 0.52, 0.12), (0.1, -0.21, 0.38, 0.1), (-0.1, -0.21, 0.38, 0.1)), B)
        for s in (1, -1):
            E = {"ear" + side(s): 1}; g.tube([(s * 0.17, -0.22, 1.04), (s * 0.23, -0.19, 1.2), (s * 0.31, -0.13, 1.35)], [0.125, 0.09, 0.012], SHIRT, E, 12, 0.5); g.tube([(s * 0.175, -0.27, 1.07), (s * 0.23, -0.235, 1.19), (s * 0.29, -0.175, 1.29)], [0.075, 0.053, 0.01], WHITE, E, 9, 0.35)
            for y, n in ((-0.1, "f"), (0.31, "b")): g.tube([(s * 0.13, y, 0.42), (s * 0.135, y, 0.25), (s * 0.135, y, 0.1)], [0.085, 0.074, 0.07], SHIRT, leg(s, n), 11); g.ball((s * 0.135, y - 0.03, 0.065), (0.086, 0.112, 0.066), WHITE, leg(s, n), 11, 7)
            cloud(g, ((s * 0.27, -0.3, 0.72, 0.1),), H); curl(g, (s * 0.215, 0.14, 0.44), 0.075, 1.5, 0.018, ACCENT, B, s)
        for x, h, y in ((0, 0.2, -0.3), (0.08, 0.13, -0.27), (-0.08, 0.13, -0.27)): spike(g, (x, y, 1.1), (x * 1.3 + 0.05, y + 0.12, 1.12 + h), 0.065, ACCENT if x else GOLD, H, (0.03 if x >= 0 else -0.02, 0, 0.03))
        face(g, (0, -0.575, 0.89), 0.15, 0, 0.067)
        g.tube([(0, 0.4, 0.46), (0, 0.52, 0.52), (0, 0.62, 0.62)], [0.07, 0.09, 0.09], SHIRT, lambda p: {"tail": 1} if p.y < 0.55 else {"tail2": 1}, 11); cloud(g, ((0, 0.68, 0.74, 0.16), (0.1, 0.72, 0.86, 0.13), (-0.09, 0.7, 0.88, 0.13), (0, 0.66, 0.99, 0.12), (0, 0.8, 0.8, 0.12)), {"tail2": 1}); spike(g, (0, 0.66, 1.03), (0.03, 0.58, 1.2), 0.075, ACCENT, {"tail2": 1}, (-0.03, 0.02, 0))
        gender(attach, 1, (0.26, -0.4, 1.07), (0, -0.17, 0.6), 0.19)
    creature("monsters/zephyr_wolf_1.glb", {"hips": (0, 0.1, 0.42), "head": (0, -0.18, 0.62), "eyes": (0, -0.565, 0.89), "earL": (0.17, -0.22, 1.06), "earR": (-0.17, -0.22, 1.06), "fl": (0.13, -0.1, 0.38), "fr": (-0.13, -0.1, 0.38), "bl": (0.13, 0.31, 0.38), "br": (-0.13, 0.31, 0.38), "tail": (0, 0.4, 0.46), "tail2": (0, 0.57, 0.58)}, pup)

    def wolf(K, tempest):
        def build(g, attach):
            g.ball((0, 0.17, 0.68), (0.21, 0.43, 0.225), SHIRT, B, 18, 12); g.ball((0, 0.02, 0.61), (0.17, 0.33, 0.18), WHITE, B, 14, 8); g.tube([(0, -0.16, 0.8), (0, -0.28, 0.96), (0, -0.35, 1.08)], [0.19, 0.165, 0.155], SHIRT, B, 12)
            g.ball((0, -0.42, 1.2), (0.27, 0.27, 0.235), SHIRT, H, 22, 14); g.ball((0, -0.65, 1.105), (0.125, 0.21, 0.1), WHITE, H, 14, 9); g.ball((0, -0.855, 1.14), (0.042, 0.032, 0.032), DARK, H, 9, 6); smile(g, -0.835, 1.065, 0.8)
            for s in (1, -1):
                E = {"ear" + side(s): 1}; g.tube([(s * 0.15, -0.37, 1.36), (s * 0.2, -0.34, 1.54), (s * 0.27, -0.27, 1.73)], [0.11, 0.08, 0.01], SHIRT, E, 12, 0.5); g.tube([(s * 0.155, -0.415, 1.39), (s * 0.2, -0.38, 1.53), (s * 0.255, -0.31, 1.66)], [0.066, 0.046, 0.008], WHITE, E, 9, 0.35)
                for z, l in ((1.14, 0.16), (1.04, 0.15)): spike(g, (s * 0.2, -0.42, z), (s * (0.22 + l), -0.28, z - 0.08), 0.085, WHITE, H)
                for y, n in ((-0.14, "f"), (0.44, "b")):
                    L = leg(s, n); g.tube([(s * 0.125, y, 0.65), (s * 0.135, y + (0.04 if n == "b" else 0), 0.39), (s * 0.135, y, 0.12)], [0.105, 0.068, 0.056], SHIRT, L, 11); g.ball((s * 0.135, y - 0.035, 0.06), (0.078, 0.112, 0.06), WHITE, L, 11, 7); cloud(g, ((s * 0.15, y + 0.05, 0.19, 0.062), (s * 0.18, y - 0.02, 0.17, 0.05), (s * 0.1, y + 0.05, 0.17, 0.05)), L)
                curl(g, (s * 0.21, 0.3, 0.7), 0.095, 1.6, 0.02, ACCENT, B, s); curl(g, (s * 0.2, -0.02, 0.72), 0.07, 1.4, 0.016, ACCENT, B, s)
                if tempest:  # selendang angin yang melayang dari bahu
                    for k, (z, l, c) in enumerate(((0.92, 0.95, ACCENT), (0.84, 0.75, GLASS))): g.tube([(s * 0.14, -0.1, z), (s * 0.4, 0.06, z + 0.26), (s * 0.58, 0.32 * l + 0.05, z + 0.3), (s * 0.7, 0.75 * l, z + 0.12 + 0.12 * k), (s * 0.66, 1.05 * l, z + 0.3 + 0.08 * k)], [0.03, 0.1, 0.11, 0.075, 0.006], c, B, 9, 0.2)
                    curl(g, (s * 0.72, 0.42, 1.36), 0.12, 1.7, 0.026, WHITE, B, s)
            mane = [(0, -0.3, 0.86, 0.16), (0.14, -0.22, 0.92, 0.13), (-0.14, -0.22, 0.92, 0.13), (0.11, -0.28, 0.78, 0.12), (-0.11, -0.28, 0.78, 0.12), (0.1, -0.1, 0.99, 0.12), (-0.1, -0.1, 0.99, 0.12), (0, -0.08, 1.04, 0.12)] + ([(0.21, -0.14, 0.82, 0.12), (-0.21, -0.14, 0.82, 0.12), (0, -0.32, 0.69, 0.12), (0.1, 0.05, 0.96, 0.11), (-0.1, 0.05, 0.96, 0.11), (0, 0.16, 0.95, 0.1)] if tempest else [])
            cloud(g, mane, B); k = 1.5 if tempest else 1
            for x, h, y in ((0, 0.24, -0.42), (0.07, 0.16, -0.38), (-0.07, 0.16, -0.38)): spike(g, (x, y, 1.4), (x * 1.6 + 0.04, y + 0.17 * k, 1.42 + h * k), 0.06 * (1.15 if tempest else 1), ACCENT if x else GOLD, H, (0.02, 0, 0.04))
            g.ball((0, -0.625, 1.345), (0.034, 0.022, 0.05), GOLD, H, 8, 5); face(g, (0, -0.655, 1.225), 0.125, 0, 0.054)
            T = lambda p: {"tail": 1} if p.y < 0.86 else {"tail2": 1}; g.tube([(0, 0.54, 0.74), (0, 0.72, 0.78), (0, 0.88, 0.88)], [0.075, 0.11, 0.12], SHIRT, T, 12)
            for tx in ((0, 0.24, -0.24) if tempest else (0,)): q = 0.85 if tx else 1; cloud(g, [(tx * f + x * q, 0.9 + y * q, 0.92 + z * q, r * q) for x, y, z, r, f in ((0, 0.04, 0.06, 0.18, 0.6), (0.1, 0.1, 0.2, 0.15, 0.9), (-0.1, 0.09, 0.22, 0.15, 0.9), (0, 0.06, 0.37, 0.15, 1.1), (0, 0.2, 0.14, 0.14, 0.8), (0.02, 0.02, 0.51, 0.11, 1.3))], {"tail2": 1}); spike(g, (tx * 1.35, 0.92, 0.92 + 0.56 * q), (tx * 1.7 + 0.03, 0.8, 0.92 + 0.83 * q), 0.09 * q, ACCENT, {"tail2": 1}, (-0.03, 0.03, 0))
            scaled(g, K); gender(attach, K, (0.22, -0.48, 1.4), (0, -0.33, 1.045), 0.19)
        J = {"hips": (0, 0.14, 0.66), "head": (0, -0.33, 1.04), "eyes": (0, -0.645, 1.225), "earL": (0.15, -0.37, 1.38), "earR": (-0.15, -0.37, 1.38), "fl": (0.125, -0.14, 0.63), "fr": (-0.125, -0.14, 0.63), "bl": (0.125, 0.44, 0.63), "br": (-0.125, 0.44, 0.63), "tail": (0, 0.54, 0.74), "tail2": (0, 0.84, 0.86)}
        creature(f"monsters/zephyr_wolf_{3 if tempest else 2}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build)
    wolf(0.92, False); wolf(1.04, True)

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


# Tanpa argumen: semua model. Dengan nama, misalnya `build_models.py isle`: hanya model itu.
for make in (character, moto, plane, environment, racing, kart, props, traffic, stadium, toys, stunt, sports, isle, monsters, mains, beasts, forest):
    if not sys.argv[1:] or make.__name__ in sys.argv[1:]: make()
