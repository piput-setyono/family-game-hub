"""Enam Hewan Utama Monster Pals, masing-masing tiga bentuk. Tiap spesies punya siluet, proporsi, dan gerak sendiri.
Dipanggil dari build_models.py: main_pets(globals()). Koordinat: x kanan hewan, -y ke depan, z ke atas."""
import math, random
from mathutils import Matrix, Vector


def main_pets(M, only=None):
    Geo, creature = M["Geo"], M["creature"]
    SKIN, HAIR, SHIRT, PANTS, SHOES, ACCENT, WHITE, DARK, PINK, METAL, GLASS, WOOD, LEAF, LEAF2, STONE, GOLD = range(16)
    H, B, I = {"head": 1}, {"hips": 1}, {"eyes": 1}
    V = lambda *a: Vector(a)
    ear = lambda s: {"earL" if s > 0 else "earR": 1}
    wingb = lambda s: {"wingL" if s > 0 else "wingR": 1}
    legb = lambda s, n: {n + ("l" if s > 0 else "r"): 1}
    tail = lambda y, a="tail", b="tail2": (lambda p: {a: 1} if p.y < y else {b: 1})

    # ---------------------------------------------------------------- alat bentuk
    MEAT = (SHIRT, SKIN, HAIR, ACCENT, WHITE)
    def meat(g, f0, color, size):
        """Menandai sisi mulai f0 sebagai kulit yang dilebur, kecuali bagian kecil dan yang memang terpisah."""
        if g.fuse and color in MEAT and size >= 0.04 and not getattr(g, "apart", False): g.meat.update(range(f0, len(g.f)))
    def ball(g, c, r, color, w=None, seg=12, rings=8, rot=None): f0 = len(g.f); g.ball(c, r, color, w, seg, rings, rot); meat(g, f0, color, r if isinstance(r, (int, float)) else min(r))
    def smooth(pts, n=7):
        """Kurva halus (Catmull-Rom) melalui titik-titik."""
        P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
        for i in range(n):
            t = i / (n - 1) * (len(P) - 3); k = min(int(t), len(P) - 4); t -= k; a, b, c, d = P[k:k + 4]
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        return out
    def lerp(vals, t): t *= len(vals) - 1; k = min(int(t), len(vals) - 2); return vals[k] + (vals[k + 1] - vals[k]) * (t - k)
    def tube(g, pts, radii, color, w, seg=12, n=8, flat=1.0): P = smooth(pts, n); f0 = len(g.f); g.tube(P, [lerp(radii, i / (n - 1)) for i in range(n)], color, w, seg, flat); meat(g, f0, color, max(radii))
    def blade(g, pts, width, thick, normal, color, w, seg=8, n=7, prof=(0.35, 0.85, 1.0, 0.7, 0.04), sway=0.0):
        """Helai pipih dan melengkung: daun, bulu sayap, sirip, telinga, lidah api. normal = arah sisi tipisnya."""
        P = smooth(pts, n); N = Vector(normal); rows = []
        for i, p in enumerate(P):
            d = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); m = (N - d * N.dot(d)); m = (m if m.length > 0.05 else d.orthogonal()).normalized(); b = d.cross(m); k = lerp(prof, i / (n - 1)); rows.append([p + b * math.cos(2 * math.pi * j / seg) * width * k + m * math.sin(2 * math.pi * j / seg) * thick * (0.3 + 0.7 * k) * (1 if i < n - 1 else 0.1) for j in range(seg)])
        v0 = len(g.v); g.grid(rows, color, w, cap0=P[0], cap1=P[-1])
        for k in range(v0, len(g.v)): t = min(1.0, (k - v0) // seg / (n - 1)) if k < len(g.v) - 2 else float(k == len(g.v) - 1); g.t[k] = (t, sway)
    def flame(g, o, d, L, r, color, w, curl=(0, 0, 0.3), fat=0.6, seg=8, n=7):
        """Lidah api atau jumbai: melengkung S menuju ujung runcing."""
        o, d, c = Vector(o), Vector(d).normalized(), Vector(curl); side = d.cross(V(1, 0, 0)); side = side if side.length > 0.2 else V(0, 0, 1)
        blade(g, [o, o + d * L * 0.35 + c * L * -0.12, o + d * L * 0.72 + c * L * 0.22, o + d * L * 0.95 + c * L * 0.75], r, r * fat, side, color, w, seg, n, (0.6, 1.0, 0.8, 0.4, 0.03), 0.3 if color in (SKIN, WHITE) else 1.0)
    def surf(c, r, az, el):
        """Titik dan arah luar pada permukaan elipsoid. az 0 = depan, + = kiri hewan (x+)."""
        a, e = math.radians(az), math.radians(el); d = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)); t = 1 / math.sqrt(sum((d[i] / r[i]) ** 2 for i in range(3))); p = d * t; return Vector(c) + p, V(*(p[i] / r[i] ** 2 for i in range(3))).normalized()
    def patch(g, c, r, az, el, size, depth, color, w, lift=0.0, roll=0, dx=0.0, dz=0.0, seg=12, rings=7):
        """Cakram cembung yang menempel pada permukaan elipsoid: mata, bercak, garis."""
        p, n = surf(c, r, az, el); u = V(0, 0, 1).cross(n).normalized() * -1; u = -u; v = n.cross(u) * -1; v = v if v.z > 0 else -v; q = Matrix.Rotation(math.radians(roll), 3, n); u, v = q @ u, q @ v
        g.ball(p + n * lift + u * dx + v * dz, (size[0], depth, size[1]), color, w, seg, rings, Matrix((u, n, v)).transposed())
    def eyes(g, c, r, az, el, k, fierce=0, lid=SHIRT, tall=1.2):
        """Mata berlapis: tepi gelap, iris berwarna, pupil, dan dua kilau. fierce = kemiringan kelopak (derajat)."""
        for s in (1, -1):
            a = s * az; patch(g, c, r, a, el, (k * 0.96, k * tall), k * 0.34, DARK, I, 0, 0, seg=14, rings=9); patch(g, c, r, a, el, (k * 0.86, k * tall * 0.84), k * 0.27, METAL, I, k * 0.12, dz=-k * 0.07, seg=13, rings=8); patch(g, c, r, a, el, (k * 0.58, k * tall * 0.6), k * 0.2, DARK, I, k * 0.225, dz=-k * 0.02, seg=11, rings=7)
            patch(g, c, r, a, el, (k * 0.32, k * 0.38), k * 0.13, WHITE, I, k * 0.36, dx=k * 0.24, dz=k * 0.4, seg=8, rings=6); patch(g, c, r, a, el, (k * 0.14, k * 0.16), k * 0.08, WHITE, I, k * 0.34, dx=-k * 0.3, dz=-k * 0.46, seg=6, rings=5)
            if fierce: patch(g, c, r, a, el, (k * 1.35, k * 0.42), k * 0.52, lid, H, k * 0.12, roll=s * fierce, dz=k * tall * 0.92, seg=12, rings=7)
    def mouth(g, c, r, el, wide, drop=5):
        P = [surf(c, r, a, el - drop * (1 - (a / wide) ** 2))[0] + surf(c, r, a, el)[1] * 0.003 for a in (-wide, -wide * 0.5, 0, wide * 0.5, wide)]; g.tube(P, [0.005, 0.009, 0.01, 0.009, 0.005], DARK, H, 5)
    def limb(g, s, n, hip, knee, foot, r, color, paw, pawcolor, sock=None, toes=WHITE, sockz=0.45):
        """Kaki: paha, lutut, telapak. paw = (lebar, panjang, tinggi)."""
        L = legb(s, n); a, b, c = V(s * hip[0], hip[1], hip[2]), V(s * knee[0], knee[1], knee[2]), V(s * foot[0], foot[1], paw[2] * 1.1); tube(g, [a, b, c], r, color, L, 12, 6); ball(g, a, (r[0] * 1.02, r[0] * 1.12, r[0] * 1.15), color, L, 12, 8)
        if sock is not None: q = b.lerp(c, sockz * 0.5); tube(g, [q, b.lerp(c, 0.75), c], [r[1] * 1.12, r[2] * 1.18, r[2] * 1.15], sock, L, 12, 4)
        ball(g, (s * foot[0], foot[1] - paw[1] * 0.28, paw[2]), paw, pawcolor, L, 12, 7)
        if toes is not None:
            for k in (-1, 0, 1): g.ball((s * foot[0] + k * paw[0] * 0.55, foot[1] - paw[1] * (1.2 if not k else 1.12), paw[2] * 0.62), (paw[0] * 0.27, paw[1] * 0.26, paw[2] * 0.5), toes, L, 7, 5)
    def rock(g, c, r, color, w, seed=0, seg=7, rings=5, rot=None, jitter=0.13):
        """Batu bersudut: tiap sisi berdiri sendiri supaya bayangannya tegas."""
        R = random.Random(seed); r = (r, r, r) if isinstance(r, (int, float)) else r; Q = rot or Matrix.Identity(3); c = Vector(c)
        P = [[c + Q @ V(*(q * (1 + R.uniform(-jitter, jitter)) for q in (r[0] * math.sin(t) * math.cos(a), r[1] * math.sin(t) * math.sin(a), r[2] * math.cos(t)))) for a in [2 * math.pi * (i + 0.5 * (k % 2)) / seg for i in range(seg)]] for k, t in enumerate(math.pi * (j + 0.7) / (rings + 0.4) for j in range(rings))]
        k0 = len(g.f); g.grid(P[::-1], color, w, cap0=c - Q @ V(0, 0, r[2]), cap1=c + Q @ V(0, 0, r[2])); g.flat.update(range(k0, len(g.f)))
    def crystal(g, a, b, r, color, w, seg=6):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); ring = lambda q, k: [q + (u * math.cos(2 * math.pi * i / seg) + v * math.sin(2 * math.pi * i / seg)) * r * k for i in range(seg)]
        k0 = len(g.f); g.grid([ring(a, 0.72), ring(a.lerp(b, 0.68), 1.0)], color, w, cap0=a - d * r * 0.2, cap1=b); g.flat.update(range(k0, len(g.f)))
    def sheet(g, o, a, b, color, w, dip=0.2, n=6, m=5, thick=0.007):
        """Selaput di antara dua jari sayap, tepinya melengkung ke dalam."""
        o, a, b = Vector(o), Vector(a), Vector(b); N = (a - o).cross(b - o).normalized() * thick; rows = []
        for i in range(n):
            t = i / (n - 1); L = []
            for k in range(m): u = k / (m - 1); L.append(o + (a.lerp(b, u) - o) * max(0.04, t * (1 - dip * math.sin(math.pi * u))))
            rows.append([p + N for p in L] + [p - N for p in reversed(L)])
        c = lambda q: sum(q, V(0, 0, 0)) / len(q); g.grid(rows, color, w, cap0=c(rows[0]), cap1=c(rows[-1]))
    def blossom(g, c, n, r, w, petal=PINK, mid=GOLD):
        n = Vector(n).normalized(); u = n.cross(V(0, 0, 1)); u = (u if u.length > 0.1 else V(1, 0, 0)).normalized(); v = n.cross(u); c = Vector(c)
        for i in range(5): a = i * 1.2566; d = u * math.cos(a) + v * math.sin(a); blade(g, [c, c + d * r * 0.55 + n * r * 0.12, c + d * r * 1.1 + n * r * 0.2], r * 0.4, r * 0.1, n, petal, w, 6, 4, (0.3, 1.0, 0.9, 0.3))
        g.ball(c + n * r * 0.18, r * 0.26, mid, w, 8, 5)
    def leaf(g, a, b, r, color, w, bend=(0, 0, 0.05), normal=(0, -1, 0.2)): a, b = Vector(a), Vector(b); blade(g, [a, a.lerp(b, 0.5) + Vector(bend), b], r, r * 0.16, normal, color, w, 7, 6, (0.12, 0.75, 1.0, 0.62, 0.03), 0.5)
    def fluff(g, c, r, az, el, L, size, color, w, down=0.6, n=5):
        """Jumbai dada: beberapa helai runcing yang menjuntai."""
        for i in range(n):
            a = -az + 2 * az * i / max(1, n - 1); p, q = surf(c, r, a, el); d = (q + V(0, 0, -down)).normalized(); flame(g, p - q * size * 0.6, d, L * (1 - 0.25 * abs(a) / max(az, 1)), size, color, w, (0, -0.1, -0.1), 0.55, 7, 5)
    def wing(g, s, root, reach, up, colors, rows=((7, 1.0), (6, 0.66), (5, 0.4)), arm=ACCENT, width=0.1, back=0.12):
        """Sayap bulu: tiga lapis bulu sepanjang lengan sayap."""
        o = Vector(root); W = wingb(s); elbow = o + V(s * reach * 0.34, back * 0.3, up * 0.5); hand = o + V(s * reach * 0.62, back * 0.6, up * 0.86); line = smooth([o, elbow, hand], 9)
        for k, (n, L) in enumerate(rows):
            for i in range(n):
                t = i / (n - 1); p = line[min(8, round((0.12 + 0.88 * t) * 8))]; a = math.radians(-62 + 118 * t ** 0.85); l = reach * L * (0.42 + 0.42 * t); d = V(s * math.cos(a), 0.10 + 0.05 * k, math.sin(a)); q = p + V(0, 0.03 - 0.035 * k, 0)
                blade(g, [q, q + d * l * 0.5 + V(0, 0, 0.03 * l), q + d * l + V(s * 0.02, 0.02, 0.10 * l)], width * (0.9 + 0.35 * t) * (0.75 + 0.35 * L), 0.017, (0, -1, 0), colors[k], W, 6, 5, (0.4, 0.9, 1.0, 0.75, 0.05), 0.35)
        g.apart = True; tube(g, [o, elbow, hand, hand + V(s * 0.03, 0, 0.05)], [0.075, 0.06, 0.045, 0.02], arm, W, 9, 7); g.apart = False
    def finish(g, attach, K, flower, neck, R=0.17, tilt=0):
        """Aksesori gender: bunga kecil di dekat telinga, atau tali leher tipis berliontin."""
        g.v = [Vector(v) * K for v in g.v]; f = Geo(); blossom(f, flower[0], flower[1], 0.085, None); f.v = [Vector(v) * K for v in f.v]; attach("gender_betina", f, "head")
        m = Geo().torus((0, 0, 0), R, 0.02, PANTS, None, "Z", 20, 6); m.ball((0, -R - 0.012, -0.045), (0.038, 0.026, 0.045), GOLD, None, 9, 6); Q = Matrix.Rotation(math.radians(tilt), 3, "X"); m.v = [(Q @ Vector(v) + Vector(neck)) * K for v in m.v]; attach("gender_jantan", m, "hips")
    def make(path, K, J, build, **style):
        if only and not any(o in path for o in only): return
        creature(f"monsters/{path}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build, fuse={"1": 3600, "2": 4600, "3": 5200}[path[-1]], **style)
    def joints(hips, head, eye, ears, front, hind, t1, t2, wings=None):
        J = {"hips": hips, "head": head, "eyes": eye, "tail": t1, "tail2": t2}
        for s, q in ((1, "L"), (-1, "R")):
            J["ear" + q] = (s * ears[0], ears[1], ears[2]); J["f" + q.lower()] = (s * front[0], front[1], front[2]); J["b" + q.lower()] = (s * hind[0], hind[1], hind[2])
            if wings: J["wing" + q] = (s * wings[0], wings[1], wings[2])
        return J

    # ================================================================ FLARE FOX: ekor dan jambul api
    def cub(g, attach):
        c, r = (0, -0.2, 0.83), (0.325, 0.285, 0.275)
        ball(g, (0, 0.1, 0.39), (0.195, 0.29, 0.19), SHIRT, B, 18, 12); ball(g, (0, -0.09, 0.4), (0.155, 0.15, 0.18), SKIN, B, 14, 9); fluff(g, (0, -0.06, 0.47), (0.15, 0.15, 0.12), 58, -5, 0.17, 0.06, SKIN, B)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.36, 0.73), (0.215, 0.13, 0.14), SKIN, H, 16, 10); ball(g, (0, -0.47, 0.74), (0.105, 0.085, 0.075), SKIN, H, 13, 9); ball(g, (0, -0.553, 0.77), (0.032, 0.022, 0.024), DARK, H, 9, 6); mouth(g, (0, -0.47, 0.74), (0.108, 0.088, 0.078), -28, 42)
        eyes(g, c, r, 31, 1, 0.078)
        for s in (1, -1):
            patch(g, c, r, s * 52, -22, (0.05, 0.032), 0.014, PINK, H, 0.002); flame(g, (s * 0.26, -0.18, 0.76), (s, 0.25, -0.28), 0.22, 0.075, SHIRT, H, (0, 0.1, 0.3)); flame(g, (s * 0.24, -0.2, 0.69), (s * 0.9, 0.2, -0.5), 0.17, 0.06, SKIN, H, (0, 0.1, 0.3))
            blade(g, [(s * 0.17, -0.12, 0.98), (s * 0.31, -0.08, 1.2), (s * 0.4, -0.02, 1.5)], 0.155, 0.045, (s * 0.25, -1, 0.1), SHIRT, ear(s), 12, 8, (0.62, 1.0, 0.95, 0.6, 0.04)); blade(g, [(s * 0.185, -0.165, 1.02), (s * 0.315, -0.125, 1.2), (s * 0.39, -0.055, 1.42)], 0.102, 0.03, (s * 0.25, -1, 0.1), HAIR, ear(s), 9, 7, (0.5, 1.0, 0.95, 0.55, 0.04))
            limb(g, s, "f", (0.115, -0.09, 0.4), (0.13, -0.1, 0.22), (0.13, -0.11), [0.085, 0.068, 0.06], SHIRT, (0.078, 0.098, 0.055), SHIRT, None, SKIN); limb(g, s, "b", (0.12, 0.26, 0.4), (0.145, 0.3, 0.23), (0.14, 0.27), [0.115, 0.078, 0.06], SHIRT, (0.08, 0.105, 0.055), SHIRT, None, SKIN)
        for x, L, q, y in ((0, 0.36, GOLD, -0.22), (0.075, 0.27, ACCENT, -0.17), (-0.075, 0.27, ACCENT, -0.17), (0, 0.24, ACCENT, -0.08)): flame(g, (x, y, 1.06), (x * 2.2, 0.35, 1), L, 0.075, q, H, (0.1 + x, 0.35, 0.05))
        T = tail(0.62); tube(g, [(0, 0.34, 0.42), (0.02, 0.55, 0.38), (0.05, 0.84, 0.5), (0.04, 0.96, 0.8), (0, 0.84, 1.03)], [0.06, 0.15, 0.24, 0.22, 0.13], SHIRT, T, 16, 10)
        for x, y, z, d, L in ((0.02, 0.86, 0.98, (0, -0.25, 1), 0.3), (0.12, 0.92, 0.9, (0.5, 0.1, 1), 0.25), (-0.09, 0.92, 0.9, (-0.5, 0.1, 1), 0.25), (0.02, 1.02, 0.86, (0, 0.6, 1), 0.25), (0.03, 0.82, 0.88, (0.1, -0.7, 0.9), 0.2), (0.17, 0.95, 0.72, (0.5, 0.2, 1), 0.28), (-0.12, 0.95, 0.72, (-0.5, 0.2, 1), 0.28), (0.03, 1.1, 0.7, (0, 0.5, 1), 0.28)): flame(g, (x, y, z), d, L, 0.12, SKIN, {"tail2": 1}, (0, -0.25, 0.1), 0.8)
        finish(g, attach, 1.02, ((0.24, -0.33, 1.03), (0.5, -0.8, 0.5)), (0, -0.09, 0.575), 0.135, 8)
    make("flare_fox_1", 1.02, joints((0, 0.1, 0.4), (0, -0.1, 0.62), (0, -0.44, 0.835), (0.19, -0.12, 1.0), (0.115, -0.09, 0.36), (0.12, 0.27, 0.36), (0, 0.33, 0.42), (0.03, 0.62, 0.42)), cub, look=11, swing=1.1)

    def fox(K, top):
        """Remaja: jubah dan ekor api tunggal. Inferno: lima ekor api, surai besar, kaki berjumbai api."""
        def build(g, attach):
            c, r = (0, -0.42, 1.17), (0.255, 0.265, 0.225); ball(g, (0, 0.16, 0.64), (0.2, 0.4, 0.21), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.68), (0.19, 0.2, 0.23), SHIRT, B, 16, 11); tube(g, [(0, -0.14, 0.76), (0, -0.27, 0.94), (0, -0.34, 1.08)], [0.17, 0.145, 0.14], SHIRT, B, 13, 6)
            fluff(g, (0, -0.2, 0.84), (0.17, 0.16, 0.2), 62, 12, 0.3, 0.085, SKIN, B, 1.1, 6); fluff(g, (0, -0.17, 0.7), (0.17, 0.19, 0.2), 46, -4, 0.24, 0.085, SKIN, B, 1.1, 5)
            ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.56, 1.075), (0.165, 0.13, 0.115), SKIN, H, 15, 10); ball(g, (0, -0.69, 1.09), (0.09, 0.12, 0.07), SKIN, H, 13, 9); ball(g, (0, -0.805, 1.12), (0.032, 0.024, 0.024), DARK, H, 9, 6); mouth(g, (0, -0.69, 1.09), (0.093, 0.123, 0.073), -26, 40)
            eyes(g, c, r, 33, 3, 0.062, 20, SHIRT, 1.12)
            for s in (1, -1):
                for z, l, q in ((1.17, 0.26, SHIRT), (1.08, 0.28, SHIRT), (1.0, 0.2, SKIN)): flame(g, (s * 0.18, -0.4, z), (s, 0.5, -0.3), l * (1.2 if top else 1), 0.075, q, H, (0, 0.2, 0.35))
                e = 1.12 if top else 1; blade(g, [(s * 0.13, -0.34, 1.3), (s * 0.23, -0.28, 1.3 + 0.21 * e), (s * 0.31, -0.18, 1.3 + 0.46 * e)], 0.125, 0.04, (s * 0.3, -1, 0.1), SHIRT, ear(s), 11, 8, (0.62, 1.0, 0.92, 0.55, 0.03)); blade(g, [(s * 0.14, -0.38, 1.33), (s * 0.232, -0.32, 1.3 + 0.2 * e), (s * 0.3, -0.215, 1.3 + 0.39 * e)], 0.08, 0.026, (s * 0.3, -1, 0.1), HAIR, ear(s), 8, 7, (0.5, 1.0, 0.9, 0.5, 0.03))
                limb(g, s, "f", (0.115, -0.13, 0.66), (0.135, -0.11, 0.36), (0.135, -0.14), [0.105, 0.068, 0.056], SHIRT, (0.074, 0.105, 0.055), HAIR if top else SHIRT, HAIR if top else ACCENT, SKIN); limb(g, s, "b", (0.12, 0.4, 0.64), (0.15, 0.49, 0.34), (0.14, 0.42), [0.145, 0.074, 0.055], SHIRT, (0.074, 0.11, 0.055), HAIR if top else SHIRT, HAIR if top else ACCENT, SKIN)
                for n, y in (("f", -0.1), ("b", 0.48)):
                    flame(g, (s * 0.17, y + 0.03, 0.3), (s * 0.5, 0.7, 0.7), 0.24 if top else 0.17, 0.05, ACCENT, legb(s, n), (0, 0.2, 0.3))
                    if top: flame(g, (s * 0.14, y + 0.06, 0.22), (s * 0.3, 0.9, 0.45), 0.2, 0.042, GOLD, legb(s, n), (0, 0.1, 0.4))
            for x, L, q, y in ((0, 0.38, GOLD, -0.46), (0.07, 0.31, ACCENT, -0.41), (-0.07, 0.31, ACCENT, -0.41), (0.03, 0.29, GOLD, -0.33), (-0.03, 0.26, ACCENT, -0.27)): flame(g, (x, y, 1.34), (x * 2.4, 0.75, 1), L * (1.3 if top else 1), 0.072, q, H, (x, 0.5, 0.15))
            ring = ((9, -0.2, 0.96, 0.27, SHIRT), (9, -0.09, 0.86, 0.32, ACCENT)) + (((9, 0.04, 0.8, 0.34, SHIRT), (7, 0.15, 0.78, 0.3, GOLD)) if top else ())
            for k, (n, y, z, L, q) in enumerate(ring):
                for i in range(n): a = math.radians(-125 + 250 * (i + 0.5 * (k % 2)) / (n - 1)); d = V(math.sin(a), 0.75, math.cos(a) * 0.85); flame(g, V(math.sin(a) * 0.12, y, z + math.cos(a) * 0.1), d, L * (1.2 if top else 0.95), 0.085, q, B, (0, 0.25, 0.25))
            W = tail(0.78)
            fans = [(0, 1.0, 0)] if not top else [(0, 1.05, 0), (0.42, 0.95, 0.1), (-0.42, 0.95, 0.1), (0.85, 0.78, 0.25), (-0.85, 0.78, 0.25)]
            for a, k, drop in fans:
                q = lambda x, y, z: V(math.sin(a) * (y - 0.5) * 1.0 + x * math.cos(a), 0.5 + (y - 0.5) * math.cos(a * 0.8), 0.68 + (z - 0.68) * (1 - drop))
                tube(g, [q(0, 0.5, 0.68), q(0, 0.72, 0.7), q(0, 0.98 * k + 0.02, 0.9), q(0, 1.08 * k, 1.2)], [0.055, 0.13 * k, 0.18 * k, 0.12 * k], SHIRT, W, 12, 8)
                for x, y, z, L, w0, col in ((0, 1.06, 1.12, 0.62, 0.15, ACCENT), (0.1, 1.05, 1.0, 0.46, 0.12, GOLD), (-0.1, 1.05, 1.0, 0.46, 0.12, ACCENT), (0, 1.12, 0.92, 0.44, 0.12, GOLD), (0.07, 0.98, 0.84, 0.36, 0.1, ACCENT), (-0.07, 0.98, 0.84, 0.36, 0.1, GOLD), (0, 0.98, 1.12, 0.5, 0.11, GOLD)): flame(g, q(x * k, y * k, z), (x * 3 + math.sin(a) * 0.5, 0.35 if y > 1 else 0.6, 1), L * k, w0 * k, col, {"tail2": 1}, (x * 2, -0.35, 0.25), 0.75)
            if top: ball(g, (0, -0.35, 0.93), (0.05, 0.035, 0.065), GOLD, B, 9, 6)
            finish(g, attach, K, ((0.2, -0.55, 1.36), (0.5, -0.8, 0.5)), (0, -0.25, 0.99), 0.155, 24)
        make(f"flare_fox_{3 if top else 2}", K, joints((0, 0.14, 0.62), (0, -0.3, 1.0), (0, -0.62, 1.18), (0.14, -0.34, 1.32), (0.115, -0.13, 0.6), (0.12, 0.42, 0.6), (0, 0.5, 0.68), (0, 0.78, 0.76)), build)
    fox(0.96, False); fox(1.1, True)

    # ================================================================ AQUA DRAKE: berang-berang air menjadi naga bersayap
    def fluke(g, o, back, k, w):
        for s in (1, -1): blade(g, [o, V(*o) + V(s * 0.13 * k, back * 0.45, 0.1 * k), V(*o) + V(s * 0.3 * k, back, 0.3 * k)], 0.11 * k, 0.03, (0, -0.6, 1), GLASS, w, 9, 7); blade(g, [V(*o) + V(0, -0.02, 0.02), V(*o) + V(s * 0.1 * k, back * 0.4, 0.11 * k), V(*o) + V(s * 0.2 * k, back * 0.72, 0.22 * k)], 0.05 * k, 0.034, (0, -0.6, 1), WHITE, w, 7, 6)
    def otter(g, attach):
        c, r = (0, -0.16, 0.9), (0.335, 0.295, 0.29); tube(g, [(0, 0.24, 0.27), (0, 0.13, 0.4), (0, -0.0, 0.6)], [0.2, 0.245, 0.17], SHIRT, B, 18, 8); ball(g, (0, -0.05, 0.41), (0.175, 0.165, 0.235), SKIN, B, 16, 11)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.35, 0.8), (0.225, 0.13, 0.145), SKIN, H, 16, 10)
        for s in (1, -1): ball(g, (s * 0.062, -0.46, 0.79), (0.082, 0.062, 0.06), SKIN, H, 11, 8)
        ball(g, (0, -0.515, 0.84), (0.05, 0.03, 0.032), DARK, H, 10, 7); mouth(g, (0, -0.4, 0.75), (0.13, 0.105, 0.08), -12, 40, 10); eyes(g, c, r, 33, 5, 0.076)
        for s in (1, -1):
            patch(g, c, r, s * 55, -20, (0.048, 0.03), 0.014, PINK, H, 0.002)
            for z, l, q in ((0.98, 0.3, SHIRT), (0.88, 0.27, GLASS), (0.8, 0.2, SHIRT)): blade(g, [(s * 0.27, -0.1, z), (s * (0.27 + l * 0.6), -0.03, z + 0.03), (s * (0.27 + l), 0.06, z + 0.13 if z > 0.9 else z - 0.02)], 0.062, 0.026, (0, -1, 0.35), q, ear(s), 8, 6)
            limb(g, s, "f", (0.17, -0.05, 0.5), (0.235, -0.12, 0.32), (0.2, -0.17), [0.085, 0.075, 0.068], SHIRT, (0.088, 0.115, 0.05), SHIRT, None, WHITE); limb(g, s, "b", (0.15, 0.2, 0.32), (0.2, 0.13, 0.2), (0.19, 0.1), [0.14, 0.11, 0.08], SHIRT, (0.1, 0.14, 0.055), SHIRT, None, WHITE)
        # jambul ombak yang menggulung ke belakang
        for x, y, L, q in ((0, -0.24, 0.25, SHIRT), (0.07, -0.18, 0.19, GLASS), (-0.07, -0.18, 0.19, GLASS), (0, -0.1, 0.22, ACCENT)): flame(g, (x, y, 1.12), (x * 3, 0.65, 1), L, 0.07, q, H, (x, 0.75, -0.25), 0.6)
        ball(g, (0, -0.425, 1.03), (0.034, 0.02, 0.046), GOLD, H, 9, 6)
        T = tail(0.55); tube(g, [(0, 0.28, 0.26), (0, 0.5, 0.17), (0, 0.74, 0.26), (0, 0.86, 0.52), (0, 0.8, 0.72)], [0.17, 0.15, 0.115, 0.085, 0.05], SHIRT, T, 14, 10); fluke(g, (0, 0.82, 0.68), 0.12, 1.15, {"tail2": 1})
        finish(g, attach, 1.02, ((0.22, -0.32, 1.11), (0.5, -0.8, 0.5)), (0, -0.03, 0.62), 0.165, 6)
    make("aqua_drake_1", 1.02, joints((0, 0.1, 0.36), (0, -0.06, 0.66), (0, -0.4, 0.925), (0.27, -0.1, 0.92), (0.17, -0.06, 0.46), (0.15, 0.18, 0.3), (0, 0.3, 0.25), (0, 0.56, 0.18)), otter, swing=0.8, look=12)

    def seal(g, attach):
        """Remaja: badan panjang bersisik halus, cangkang mutiara di punggung, sirip telinga."""
        c, r = (0, -0.42, 1.18), (0.26, 0.255, 0.23); tube(g, [(0, 0.5, 0.48), (0, 0.25, 0.56), (0, -0.05, 0.64), (0, -0.23, 0.86), (0, -0.33, 1.08)], [0.2, 0.265, 0.25, 0.175, 0.14], SHIRT, B, 18, 12); tube(g, [(0, 0.2, 0.42), (0, -0.1, 0.53), (0, -0.3, 0.8), (0, -0.39, 1.02)], [0.18, 0.2, 0.125, 0.09], SKIN, B, 14, 9)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.6, 1.1), (0.165, 0.15, 0.105), SKIN, H, 15, 10); ball(g, (0, -0.72, 1.11), (0.11, 0.1, 0.072), SKIN, H, 13, 9); ball(g, (0, -0.808, 1.155), (0.044, 0.028, 0.028), DARK, H, 10, 7); mouth(g, (0, -0.72, 1.1), (0.115, 0.105, 0.072), -20, 46, 9); eyes(g, c, r, 34, 5, 0.062, 14, SHIRT, 1.12)
        for s in (1, -1):
            for z, l, u, q in ((1.24, 0.42, 0.26, SHIRT), (1.17, 0.38, 0.1, GLASS), (1.1, 0.27, -0.03, SHIRT)): blade(g, [(s * 0.2, -0.36, z), (s * (0.2 + l * 0.55), -0.25, z + u * 0.35), (s * (0.2 + l), -0.1, z + u)], 0.07, 0.024, (0, -1, 0.35), q, ear(s), 8, 7)
            limb(g, s, "f", (0.17, -0.1, 0.62), (0.24, -0.14, 0.36), (0.22, -0.2), [0.12, 0.088, 0.075], SHIRT, (0.098, 0.13, 0.06), SHIRT, None, WHITE); limb(g, s, "b", (0.17, 0.42, 0.5), (0.235, 0.38, 0.28), (0.22, 0.36), [0.17, 0.1, 0.075], SHIRT, (0.1, 0.13, 0.058), SHIRT, None, WHITE); blade(g, [(s * 0.27, -0.09, 0.42), (s * 0.36, 0.05, 0.46), (s * 0.4, 0.17, 0.58)], 0.06, 0.02, (1, -0.4, 0), GLASS, legb(s, "f"), 7, 6)
        for x, y, L, q in ((0, -0.5, 0.3, SHIRT), (0.065, -0.44, 0.23, GLASS), (-0.065, -0.44, 0.23, GLASS), (0, -0.37, 0.27, ACCENT), (0, -0.26, 0.2, SHIRT)): flame(g, (x, y, 1.36 - max(0, y + 0.4) * 0.5), (x * 3, 0.75, 1), L, 0.065, q, H, (x, 0.75, -0.25), 0.6)
        ball(g, (0, -0.665, 1.31), (0.03, 0.018, 0.042), GOLD, H, 9, 6)
        # cangkang mutiara: kipas berusuk
        for i in range(7): a = math.radians(-66 + 22 * i); d = V(math.sin(a), 0, math.cos(a)); blade(g, [V(0, -0.02, 0.66) + d * 0.2, V(0, 0.2, 0.62) + d * 0.32, V(0, 0.48, 0.56) + d * 0.24, V(0, 0.6, 0.52) + d * 0.16], 0.078, 0.055, d, STONE if i % 2 else ACCENT, B, 8, 8, (0.6, 1.0, 1.0, 0.8, 0.4))
        T = tail(0.86); tube(g, [(0, 0.5, 0.46), (0, 0.78, 0.36), (0, 1.02, 0.42), (0, 1.16, 0.68), (0, 1.1, 0.94)], [0.19, 0.15, 0.115, 0.085, 0.05], SHIRT, T, 14, 10); fluke(g, (0, 1.12, 0.88), 0.14, 1.3, {"tail2": 1})
        finish(g, attach, 0.97, ((0.19, -0.55, 1.37), (0.5, -0.8, 0.5)), (0, -0.25, 0.95), 0.165, 30)
    make("aqua_drake_2", 0.97, joints((0, 0.16, 0.56), (0, -0.32, 1.02), (0, -0.62, 1.2), (0.2, -0.36, 1.17), (0.17, -0.1, 0.58), (0.17, 0.42, 0.48), (0, 0.52, 0.45), (0, 0.86, 0.38)), seal, swing=0.85)

    def dragon(g, attach):
        """Tidal Dragon: naga ramping berleher panjang, sayap selaput, dan jambul runcing."""
        c, r = (0, -0.63, 1.62), (0.2, 0.235, 0.175); tube(g, [(0, 0.52, 0.72), (0, 0.25, 0.76), (0, -0.06, 0.82), (0, -0.3, 1.06), (0, -0.43, 1.32), (0, -0.53, 1.54)], [0.16, 0.225, 0.24, 0.17, 0.125, 0.115], SHIRT, B, 18, 14); tube(g, [(0, 0.2, 0.62), (0, -0.14, 0.7), (0, -0.4, 1.0), (0, -0.53, 1.28), (0, -0.6, 1.46)], [0.14, 0.18, 0.11, 0.075, 0.06], SKIN, B, 13, 11)
        ball(g, c, r, SHIRT, H, 22, 15); tube(g, [(0, -0.68, 1.57), (0, -0.82, 1.53), (0, -0.96, 1.5)], [0.135, 0.1, 0.06], SHIRT, H, 14, 6); tube(g, [(0, -0.66, 1.51), (0, -0.82, 1.475), (0, -0.95, 1.465)], [0.115, 0.083, 0.045], SKIN, H, 12, 6); eyes(g, c, r, 40, 6, 0.05, 24, SHIRT, 1.0)
        for s in (1, -1):
            ball(g, (s * 0.03, -0.995, 1.53), 0.011, DARK, H, 6, 4); g.tube([(s * 0.02, -1.0, 1.478), (s * 0.075, -0.9, 1.478), (s * 0.115, -0.76, 1.5)], [0.006, 0.009, 0.004], DARK, H, 5)
            for x, z, L, u, q in ((0.08, 1.75, 0.52, 0.42, ACCENT), (0.13, 1.7, 0.42, 0.22, SHIRT), (0.17, 1.6, 0.36, 0.05, GLASS)): blade(g, [(s * x, -0.58, z), (s * (x + 0.05), -0.58 + L * 0.5, z + u * 0.35), (s * (x + 0.09), -0.58 + L, z + u)], 0.055, 0.032, (1, 0, 0.3), q, ear(s), 8, 7)
            limb(g, s, "f", (0.16, -0.12, 0.8), (0.21, -0.12, 0.44), (0.2, -0.2), [0.13, 0.08, 0.068], SHIRT, (0.09, 0.125, 0.06), SHIRT, ACCENT, WHITE); limb(g, s, "b", (0.15, 0.45, 0.76), (0.215, 0.54, 0.4), (0.2, 0.46), [0.175, 0.09, 0.066], SHIRT, (0.092, 0.13, 0.06), SHIRT, ACCENT, WHITE)
            for n, y, z in (("f", -0.06, 0.5), ("b", 0.58, 0.46)): blade(g, [(s * 0.22, y, z), (s * 0.29, y + 0.12, z + 0.09), (s * 0.3, y + 0.25, z + 0.26)], 0.06, 0.022, (1, 0, 0), GLASS, legb(s, n), 7, 6)
            o = V(s * 0.14, 0.02, 0.98); W = wingb(s); wrist = V(s * 0.56, 0.2, 1.72); tips = [V(s * 1.22, 0.5, 1.98), V(s * 1.3, 0.58, 1.52), V(s * 1.08, 0.6, 1.12), V(s * 0.68, 0.52, 0.92)]
            for a, b in zip(tips, tips[1:] + [V(s * 0.2, 0.42, 0.84)]): sheet(g, wrist, a, b, GLASS, W)
            sheet(g, o, wrist, V(s * 0.2, 0.42, 0.84), GLASS, W, 0.12)
            tube(g, [o, o.lerp(wrist, 0.5) + V(s * 0.06, 0, -0.02), wrist], [0.085, 0.06, 0.042], SHIRT, W, 10, 6); flame(g, wrist, (s * 0.1, -0.3, 1), 0.18, 0.035, WHITE, W, (0, 0, 0.1))
            for t in tips: tube(g, [wrist, wrist.lerp(t, 0.5) + V(0, 0, 0.05), t], [0.036, 0.026, 0.006], ACCENT, W, 7, 6)
        for y, z, h in ((-0.42, 1.52, 0.17), (-0.3, 1.32, 0.19), (-0.16, 1.14, 0.21), (0.02, 1.03, 0.22), (0.22, 0.98, 0.22), (0.42, 0.9, 0.18)): blade(g, [(0, y, z - 0.04), (0, y + 0.08, z + h * 0.5), (0, y + 0.22, z + h)], 0.065, 0.026, (1, 0, 0), ACCENT, B, 8, 6)
        crystal(g, (0, -0.42, 1.02), (0, -0.47, 1.2), 0.05, GOLD, B); crystal(g, (0, -0.79, 1.68), (0, -0.74, 1.86), 0.036, GOLD, H)
        T = tail(0.95); tube(g, [(0, 0.5, 0.72), (0, 0.82, 0.58), (0, 1.16, 0.52), (0, 1.46, 0.72), (0, 1.5, 1.04), (0, 1.34, 1.2)], [0.15, 0.13, 0.1, 0.078, 0.055, 0.03], SHIRT, T, 13, 13); fluke(g, (0, 1.36, 1.19), -0.1, 1.45, {"tail2": 1})
        for y, z in ((0.72, 0.73), (0.94, 0.66), (1.16, 0.62)): blade(g, [(0, y, z - 0.03), (0, y + 0.07, z + 0.07), (0, y + 0.18, z + 0.13)], 0.05, 0.022, (1, 0, 0), ACCENT, T, 7, 5)
        finish(g, attach, 1.0, ((0.15, -0.72, 1.77), (0.5, -0.8, 0.5)), (0, -0.4, 1.27), 0.145, 28)
    make("aqua_drake_3", 1.0, joints((0, 0.16, 0.74), (0, -0.52, 1.52), (0, -0.79, 1.64), (0.12, -0.56, 1.68), (0.16, -0.12, 0.74), (0.15, 0.45, 0.7), (0, 0.52, 0.71), (0, 0.95, 0.55), (0.14, 0.02, 0.98)), dragon)

    # ================================================================ LEAF GUARDIAN: rusa hijau bertanduk daun
    def antler(g, s, base, k, leaves, flowers=()):
        o = Vector(base); A = [o, o + V(s * 0.08, 0.03, 0.17) * k, o + V(s * 0.22, 0.06, 0.32) * k, o + V(s * 0.27, 0.04, 0.55) * k]; tube(g, A, [0.036 * k ** 0.5, 0.032 * k ** 0.5, 0.026, 0.012], WOOD, H, 8, 8); ends = [A[3]]
        for a, d in (((A[1]), V(s * -0.03, -0.1, 0.24)), ((A[2]), V(s * 0.24, 0.0, 0.1)), ((A[2] * 0.5 + A[3] * 0.5), V(s * -0.12, 0.08, 0.2))): e = a + d * k; tube(g, [a, a.lerp(e, 0.5) + V(0, 0, 0.015), e], [0.026, 0.02, 0.009], WOOD, H, 7, 5); ends.append(e)
        for i, e in enumerate(ends):
            for j in range(leaves): a = -0.9 + 1.8 * (j / max(1, leaves - 1)) if leaves > 1 else 0.0; d = V(math.sin(a + s * 0.35), 0.1 * (j % 2), math.cos(a + s * 0.35)); leaf(g, e - d * 0.02, e + d * (0.21 if leaves < 3 else 0.17) * k ** 0.5, 0.068, LEAF2 if (i + j) % 2 else LEAF, H, (0, -0.03, 0.01))
            if i in flowers: blossom(g, e + V(0, -0.05, 0.0), (0, -1, 0.3), 0.07, H)
    def fawn(g, attach):
        c, r = (0, -0.24, 0.95), (0.265, 0.26, 0.25); ball(g, (0, 0.1, 0.52), (0.165, 0.27, 0.17), SHIRT, B, 18, 12); ball(g, (0, -0.06, 0.5), (0.13, 0.17, 0.155), SKIN, B, 14, 10); tube(g, [(0, -0.05, 0.58), (0, -0.13, 0.72), (0, -0.17, 0.82)], [0.13, 0.1, 0.1], SHIRT, B, 12, 5); tube(g, [(0, -0.12, 0.54), (0, -0.2, 0.68), (0, -0.23, 0.8)], [0.1, 0.07, 0.06], SKIN, B, 10, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.38, 0.87), (0.185, 0.14, 0.145), SKIN, H, 15, 10); ball(g, (0, -0.5, 0.86), (0.095, 0.1, 0.075), SKIN, H, 13, 9); ball(g, (0, -0.597, 0.89), (0.034, 0.02, 0.022), PINK, H, 9, 6); mouth(g, (0, -0.5, 0.86), (0.098, 0.103, 0.078), -26, 36); eyes(g, c, r, 37, 1, 0.074)
        for s in (1, -1):
            patch(g, c, r, s * 58, -22, (0.042, 0.028), 0.012, PINK, H, 0.002); blade(g, [(s * 0.2, -0.17, 1.03), (s * 0.36, -0.12, 1.1), (s * 0.52, -0.05, 1.09)], 0.085, 0.032, (0, -1, 0.5), SHIRT, ear(s), 10, 7, (0.4, 0.9, 1.0, 0.65, 0.04)); blade(g, [(s * 0.23, -0.2, 1.035), (s * 0.36, -0.153, 1.09), (s * 0.48, -0.09, 1.085)], 0.05, 0.02, (0, -1, 0.5), PINK, ear(s), 8, 6, (0.4, 0.9, 1.0, 0.6, 0.04))
            o = V(s * 0.09, -0.2, 1.16); tube(g, [o, o + V(s * 0.05, 0.02, 0.13), o + V(s * 0.13, 0.04, 0.24)], [0.028, 0.024, 0.014], WOOD, H, 8, 6)
            for d, k in ((V(s * 0.26, 0, 0.18), 0.085), (V(s * 0.06, 0, 0.3), 0.085), (V(s * -0.1, -0.03, 0.2), 0.06)): leaf(g, o + V(s * 0.12, 0.04, 0.22), o + V(s * 0.12, 0.04, 0.22) + d, k, LEAF2 if d.z > 0.25 else LEAF, H, (0, -0.03, 0.03))
            limb(g, s, "f", (0.095, -0.07, 0.52), (0.105, -0.07, 0.3), (0.105, -0.09), [0.075, 0.05, 0.045], SHIRT, (0.06, 0.075, 0.05), WOOD, None, None); limb(g, s, "b", (0.1, 0.24, 0.52), (0.12, 0.31, 0.3), (0.115, 0.27), [0.105, 0.054, 0.045], SHIRT, (0.06, 0.075, 0.05), WOOD, None, None); leaf(g, (s * 0.12, 0.33, 0.28), (s * 0.18, 0.46, 0.38), 0.04, LEAF2, legb(s, "b"), (0, 0, 0.03), (1, 0, 0))
        blossom(g, (0.03, -0.41, 1.155), (0.1, -0.8, 0.65), 0.1, H, WHITE)
        for x, y, z in ((0.07, 0.14, 0.675), (-0.06, 0.05, 0.685), (-0.08, 0.24, 0.655), (0.03, 0.28, 0.655)): ball(g, (x, y, z), (0.026, 0.026, 0.014), LEAF2, B, 7, 5)
        for a, L, q in ((0, 0.42, LEAF), (0.55, 0.34, LEAF2), (-0.55, 0.34, LEAF2), (0, 0.27, LEAF2)): d = V(math.sin(a), 0.55 if L > 0.3 else 0.95, 0.85 if L > 0.3 else 0.4); leaf(g, (0, 0.34, 0.58), V(0, 0.34, 0.58) + d * L, 0.09, q, lambda p: {"tail": 1} if p.y < 0.42 else {"tail2": 1}, (0, 0.06, 0), (0, -0.6, 1))
        finish(g, attach, 1.0, ((0.2, -0.33, 1.14), (0.6, -0.7, 0.5)), (0, -0.125, 0.75), 0.112, 22)
    make("leaf_guardian_1", 1.0, joints((0, 0.1, 0.52), (0, -0.15, 0.78), (0, -0.44, 0.955), (0.2, -0.17, 1.03), (0.095, -0.07, 0.48), (0.1, 0.25, 0.48), (0, 0.33, 0.57), (0, 0.42, 0.62)), fawn, look=14, swing=1.05)

    def stag(K, top):
        """Remaja: kaki jenjang, tanduk ranting berdaun, mantel daun. Purba: sayap daun berbunga, surai krem, ekor sulur."""
        def build(g, attach):
            c, r = (0, -0.5, 1.5), (0.195, 0.215, 0.185); ball(g, (0, 0.17, 0.88), (0.175, 0.39, 0.19), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.88), (0.17, 0.18, 0.21), SHIRT, B, 16, 11); ball(g, (0, 0.0, 0.79), (0.13, 0.33, 0.13), SKIN, B, 13, 8)
            tube(g, [(0, -0.14, 0.96), (0, -0.28, 1.16), (0, -0.38, 1.38)], [0.15, 0.105, 0.098], SHIRT, B, 13, 7); tube(g, [(0, -0.24, 0.8), (0, -0.33, 1.0), (0, -0.42, 1.2), (0, -0.47, 1.36)], [0.115, 0.1, 0.072, 0.065], SKIN, B, 12, 7)
            ball(g, c, r, SHIRT, H, 22, 15); ball(g, (0, -0.61, 1.435), (0.14, 0.13, 0.115), SKIN, H, 14, 10); tube(g, [(0, -0.62, 1.45), (0, -0.74, 1.42), (0, -0.83, 1.41)], [0.11, 0.08, 0.058], SKIN, H, 13, 6); ball(g, (0, -0.875, 1.43), (0.034, 0.022, 0.024), PINK if not top else WOOD, H, 9, 6); mouth(g, (0, -0.8, 1.41), (0.068, 0.09, 0.056), -24, 42, 4); eyes(g, c, r, 40, 3, 0.053, 14, SHIRT, 1.12)
            for s in (1, -1):
                blade(g, [(s * 0.14, -0.43, 1.57), (s * 0.29, -0.37, 1.62), (s * 0.44, -0.29, 1.59)], 0.07, 0.027, (0, -1, 0.5), SHIRT, ear(s), 10, 7, (0.4, 0.9, 1.0, 0.65, 0.04)); blade(g, [(s * 0.17, -0.457, 1.572), (s * 0.29, -0.4, 1.612), (s * 0.4, -0.327, 1.588)], 0.04, 0.018, (0, -1, 0.5), PINK, ear(s), 8, 6, (0.4, 0.9, 1.0, 0.6, 0.04))
                antler(g, s, (s * 0.07, -0.46, 1.65), 1.3 if top else 1.0, 3, (0, 2) if top else ())
                limb(g, s, "f", (0.105, -0.13, 0.86), (0.12, -0.11, 0.46), (0.12, -0.14), [0.1, 0.055, 0.042], SHIRT if top else SKIN, (0.058, 0.075, 0.06), WOOD, SKIN if top else None, None, 0.9); limb(g, s, "b", (0.11, 0.42, 0.88), (0.14, 0.54, 0.47), (0.125, 0.45), [0.14, 0.06, 0.043], SHIRT, (0.058, 0.075, 0.06), WOOD, SKIN, None, 0.7)
                for n, y, z in (("f", -0.1, 0.2), ("b", 0.49, 0.22)): leaf(g, (s * 0.14, y, z), (s * 0.22, y + 0.12, z + 0.13), 0.036, LEAF2, legb(s, n), (0, 0, 0.03), (1, -0.3, 0)); leaf(g, (s * 0.14, y, z), (s * 0.17, y + 0.14, z + 0.03), 0.03, LEAF, legb(s, n), (0, 0, 0.02), (1, -0.3, 0))
                n = 6 if top else 4
                for i in range(n):  # mantel daun di bahu; pada bentuk purba menjadi sayap
                    t = i / (n - 1); W = wingb(s); o = V(s * 0.12, -0.02 + 0.1 * t, 1.0 - 0.04 * t); a = math.radians(74 - 88 * t); L = (0.62 - 0.12 * abs(t - 0.4) * 2) if top else 0.32; d = V(s * math.cos(a), 0.55, math.sin(a) * 0.9 + 0.12); leaf(g, o, o + d * L, 0.115 if top else 0.075, LEAF if i % 2 else LEAF2, W, (0, 0.02, 0.07), (s * -0.3, -1, 0.35))
                    if top and i % 2 == 0: leaf(g, o + V(0, -0.03, 0), o + V(0, -0.03, 0) + d * L * 0.62, 0.085, SKIN if i == 2 else LEAF, W, (0, 0.0, 0.05), (s * -0.3, -1, 0.35))
                if top: blossom(g, (s * 0.24, -0.08, 1.03), (s * 0.7, -0.8, 0.3), 0.115, wingb(s)); blossom(g, (s * 0.42, 0.02, 1.22), (s * 0.5, -0.9, 0.3), 0.09, wingb(s))
            blossom(g, (0, -0.63, 1.69), (0, -0.8, 0.6), 0.075, H, WHITE if not top else PINK)
            for i, (y, z) in enumerate(((0.0, 1.1), (0.14, 1.09), (0.28, 1.08), (0.42, 1.05))):
                for s in (1, -1): leaf(g, (0, y, z - 0.03), (s * 0.17, y + 0.17, z + 0.06), 0.07, LEAF if (i + (s > 0)) % 2 else LEAF2, B, (0, 0, 0.05), (0, -0.4, 1))
            if top: fluff(g, (0, -0.3, 1.1), (0.13, 0.13, 0.2), 75, 5, 0.3, 0.075, SKIN, B, 1.2, 7); fluff(g, (0, -0.22, 0.94), (0.15, 0.17, 0.18), 55, 0, 0.27, 0.08, SKIN, B, 1.2, 5)
            T = tail(0.66)
            if top:
                tube(g, [(0, 0.53, 0.95), (0, 0.72, 0.98), (0, 0.9, 0.82), (0, 1.1, 0.72), (0, 1.27, 0.84), (0, 1.2, 0.98)], [0.05, 0.045, 0.036, 0.028, 0.02, 0.01], WOOD, T, 8, 12)
                for y, z, x in ((0.72, 0.99, 1), (0.84, 0.9, -1), (0.96, 0.78, 1), (1.08, 0.73, -1), (1.2, 0.76, 1), (1.24, 0.95, -1)): leaf(g, (0, y, z), (x * 0.2, y + 0.1, z + 0.15), 0.065, LEAF if x > 0 else LEAF2, T, (0, 0, 0.04), (0, -0.5, 1))
                blossom(g, (0, 1.2, 1.0), (0, -0.4, 1), 0.085, {"tail2": 1})
            for a, L, q in ((0, 0.44, LEAF), (0.6, 0.36, LEAF2), (-0.6, 0.36, LEAF2), (0.3, 0.3, LEAF), (-0.3, 0.3, LEAF)): d = V(math.sin(a), 0.7, 0.62); leaf(g, (0, 0.53, 0.97), V(0, 0.53, 0.97) + d * L, 0.08, q, T, (0, 0.03, 0.05), (0, -0.6, 1))
            finish(g, attach, K, ((0.15, -0.58, 1.64), (0.6, -0.7, 0.5)), (0, -0.305, 1.25), 0.115, 28)
        make(f"leaf_guardian_{3 if top else 2}", K, joints((0, 0.14, 0.86), (0, -0.38, 1.36), (0, -0.66, 1.51), (0.14, -0.43, 1.57), (0.105, -0.13, 0.8), (0.11, 0.43, 0.8), (0, 0.52, 0.95), (0, 0.68, 0.98), (0.12, 0.02, 1.0)), build, swing=0.9)
    stag(0.88, False); stag(1.0, True)

    # ================================================================ VOLT LYNX: kucing petir, cambang lebar, ekor sabit
    def crescent(g, pts, w0, w, color=SHIRT, inner=HAIR):
        blade(g, pts, w0, w0 * 0.42, (1, 0, 0), color, w, 10, 12, (0.35, 0.6, 0.9, 1.0, 0.8, 0.05)); q = [Vector(p) for p in pts]; blade(g, [q[0].lerp(q[1], 0.6), q[1].lerp(q[2], 0.55), q[2].lerp(q[3], 0.45)], w0 * 0.4, w0 * 0.5, (1, 0, 0), inner, w, 8, 8, (0.3, 0.9, 1.0, 0.7, 0.05))
    def kit(g, attach):
        c, r = (0, -0.22, 0.78), (0.35, 0.265, 0.255); ball(g, (0, 0.09, 0.36), (0.185, 0.27, 0.18), SHIRT, B, 18, 12); ball(g, (0, -0.1, 0.36), (0.14, 0.13, 0.16), SKIN, B, 14, 9); fluff(g, (0, -0.07, 0.44), (0.13, 0.13, 0.1), 50, -5, 0.13, 0.05, SKIN, B, 0.6, 4)
        ball(g, c, r, SHIRT, H, 24, 16)
        for s in (1, -1): ball(g, (s * 0.058, -0.47, 0.7), (0.078, 0.055, 0.055), SKIN, H, 11, 8)
        ball(g, (0, -0.44, 0.66), (0.075, 0.06, 0.05), SKIN, H, 10, 7); blade(g, [(0.0, -0.53, 0.755), (0, -0.527, 0.735), (0, -0.52, 0.715)], 0.03, 0.02, (0, -1, 0), PINK, H, 7, 4, (1, 0.9, 0.5, 0.1)); mouth(g, (0, -0.45, 0.68), (0.11, 0.085, 0.07), -8, 38, 12); eyes(g, c, r, 32, 4, 0.076, 0, SHIRT, 1.12)
        for s in (1, -1):
            for z, l, q in ((0.8, 0.3, SHIRT), (0.7, 0.34, SKIN), (0.61, 0.24, SKIN)): flame(g, (s * 0.25, -0.2, z), (s, 0.15, -0.35), l, 0.085, q, H, (0, 0, 0.35))
            blade(g, [(s * 0.2, -0.16, 0.93), (s * 0.28, -0.13, 1.08), (s * 0.35, -0.09, 1.26)], 0.13, 0.042, (s * 0.25, -1, 0), SHIRT, ear(s), 11, 7, (0.8, 1.0, 0.85, 0.5, 0.1)); blade(g, [(s * 0.215, -0.205, 0.97), (s * 0.282, -0.175, 1.08), (s * 0.335, -0.135, 1.19)], 0.078, 0.028, (s * 0.25, -1, 0), SKIN, ear(s), 8, 6, (0.7, 1.0, 0.85, 0.45, 0.05)); flame(g, (s * 0.335, -0.095, 1.2), (s * 0.45, 0.1, 1), 0.18, 0.034, GLASS, ear(s), (s * 0.3, 0.1, 0))
            patch(g, c, r, s * 13, 38, (0.014, 0.05), 0.012, GLASS, H, 0.004, s * -12)
            limb(g, s, "f", (0.115, -0.09, 0.36), (0.135, -0.1, 0.2), (0.135, -0.11), [0.082, 0.072, 0.066], SHIRT, (0.092, 0.11, 0.058), HAIR, HAIR, SHIRT, 0.7); limb(g, s, "b", (0.12, 0.24, 0.36), (0.15, 0.28, 0.21), (0.145, 0.25), [0.115, 0.08, 0.066], SHIRT, (0.092, 0.115, 0.058), HAIR, HAIR, SHIRT, 0.7)
            for y, z in ((0.05, 0.5), (0.17, 0.51), (0.28, 0.47)): patch(g, (0, 0.09, 0.36), (0.185, 0.27, 0.18), s * (90 + (y - 0.09) * 260), 38, (0.05, 0.014), 0.012, GLASS, B, 0.002, s * 60)
        patch(g, c, r, 0, 46, (0.016, 0.062), 0.012, GLASS, H, 0.004); crescent(g, [(0, 0.32, 0.42), (0, 0.54, 0.4), (0, 0.76, 0.62), (0, 0.76, 0.96), (0, 0.54, 1.14)], 0.13, tail(0.55)); flame(g, (0, 0.76, 0.84), (0, 1, 0.65), 0.27, 0.075, GOLD, {"tail2": 1}, (0, 0, 0.35))
        finish(g, attach, 1.12, ((0.2, -0.36, 0.98), (0.5, -0.8, 0.5)), (0, -0.09, 0.525), 0.13, 8)
    make("volt_lynx_1", 1.12, joints((0, 0.09, 0.36), (0, -0.12, 0.56), (0, -0.46, 0.79), (0.21, -0.16, 0.95), (0.115, -0.09, 0.32), (0.12, 0.25, 0.32), (0, 0.32, 0.42), (0, 0.55, 0.43)), kit, look=16, swing=1.15)

    def lynx(K, top):
        """Remaja: ramping, kaki gelap bergerigi, loreng pirus. Thunder: badan gelap, surai emas runcing, zirah petir."""
        def build(g, attach):
            c, r = (0, -0.48, 1.05), (0.235, 0.24, 0.195); ball(g, (0, 0.2, 0.66), (0.175, 0.42, 0.19), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.67), (0.18, 0.2, 0.225), SHIRT, B, 16, 11); tube(g, [(0, -0.14, 0.74), (0, -0.28, 0.88), (0, -0.38, 0.99)], [0.17, 0.14, 0.13], SHIRT, B, 13, 6); fluff(g, (0, -0.2, 0.76), (0.15, 0.15, 0.18), 50, 5, 0.22, 0.07, SKIN, B, 1.0, 5)
            ball(g, c, r, SHIRT, H, 24, 16); tube(g, [(0, -0.6, 1.0), (0, -0.7, 0.98), (0, -0.76, 0.975)], [0.12, 0.09, 0.055], SKIN, H, 13, 5); blade(g, [(0, -0.8, 1.02), (0, -0.8, 1.0), (0, -0.785, 0.98)], 0.03, 0.02, (0, -1, 0), PINK if not top else DARK, H, 7, 4, (1, 0.9, 0.5, 0.1)); mouth(g, (0, -0.69, 0.965), (0.088, 0.098, 0.062), -16, 44, 9); eyes(g, c, r, 36, 6, 0.056, 26, SHIRT, 1.0)
            spk = ACCENT if top else SHIRT
            for s in (1, -1):
                for z, l, q in ((1.09, 0.3, spk), (1.0, 0.33, SKIN if not top else ACCENT), (0.92, 0.24, SKIN)): flame(g, (s * 0.17, -0.44, z), (s, 0.55, -0.25), l * (1.15 if top else 1), 0.075, q, H, (0, 0.1, 0.3))
                blade(g, [(s * 0.13, -0.42, 1.18), (s * 0.2, -0.32, 1.36), (s * 0.28, -0.16, 1.58)], 0.095, 0.034, (s * 0.35, -1, 0.35), SHIRT, ear(s), 10, 8, (0.8, 1.0, 0.85, 0.5, 0.06)); blade(g, [(s * 0.14, -0.455, 1.21), (s * 0.205, -0.355, 1.36), (s * 0.268, -0.215, 1.52)], 0.055, 0.022, (s * 0.35, -1, 0.35), HAIR if not top else ACCENT, ear(s), 8, 7, (0.7, 1.0, 0.85, 0.45, 0.05)); flame(g, (s * 0.268, -0.19, 1.52), (s * 0.3, 0.6, 1), 0.26 if top else 0.17, 0.034, GLASS if not top else GOLD, ear(s), (0, 0.4, 0))
                patch(g, c, r, s * 14, 40, (0.012, 0.05), 0.01, GLASS, H, 0.004, s * -12); patch(g, c, r, s * 62, -6, (0.045, 0.012), 0.01, GLASS, H, 0.004, s * 18)
                limb(g, s, "f", (0.11, -0.14, 0.66), (0.125, -0.11, 0.37), (0.125, -0.16), [0.1, 0.066, 0.056], SHIRT, (0.08, 0.115, 0.056), HAIR if not top else ACCENT, HAIR, SHIRT if not top else GOLD, 0.3); limb(g, s, "b", (0.12, 0.46, 0.66), (0.155, 0.56, 0.36), (0.14, 0.47), [0.15, 0.07, 0.054], SHIRT, (0.08, 0.115, 0.056), HAIR if not top else ACCENT, HAIR, SHIRT if not top else GOLD, 0.3)
                for n, y in (("f", -0.11), ("b", 0.53)):  # tepi bergerigi
                    for k in (-1, 0, 1): flame(g, (s * 0.13 + k * 0.045, y - 0.03, 0.3), (k * 0.2, -0.15, 1), 0.13, 0.032, HAIR if not top else ACCENT, legb(s, n), (0, 0, 0.1))
                for az, el, L in ((62, 28, 0.075), (84, 34, 0.085), (106, 30, 0.08), (126, 18, 0.06)): patch(g, (0, 0.2, 0.66), (0.175, 0.42, 0.19), s * az, el, (0.014, L), 0.011, GLASS, B, 0.003, s * 24)
                if top:
                    for y, z, d, L in ((-0.1, 0.82, (0.75, 0.35, 0.7), 0.36), (-0.04, 0.72, (0.95, 0.4, 0.2), 0.3), (0.0, 0.88, (0.5, 0.55, 0.9), 0.32)): blade(g, [(s * 0.12, y, z), V(s * 0.12, y, z) + V(s * d[0], d[1], d[2]) * L * 0.5, V(s * 0.12, y, z) + V(s * d[0], d[1], d[2]) * L], 0.075, 0.03, (0, -1, 0.5), GOLD, B, 6, 5, (0.7, 1.0, 0.7, 0.05))
                    blade(g, [(s * 0.14, 0.4, 0.78), (s * 0.25, 0.52, 0.86), (s * 0.3, 0.68, 1.0)], 0.07, 0.03, (0.5, -1, 0.5), GOLD, B, 6, 5, (0.7, 1.0, 0.7, 0.05))
            if top:
                for i in range(9): a = math.radians(-100 + 200 * i / 8); d = V(math.sin(a) * 0.8, 0.8, math.cos(a) * 0.95 + 0.15); flame(g, (math.sin(a) * 0.11, -0.36, 1.05 + math.cos(a) * 0.12), d, 0.5 - 0.12 * abs(a) / 1.75, 0.085, (ACCENT, GOLD)[i % 2], H, (0, 0.1, 0.35), 0.5)
                for i in range(9): a = math.radians(-115 + 230 * (i) / 8); d = V(math.sin(a) * 0.9, 0.85, math.cos(a) * 0.9); flame(g, (math.sin(a) * 0.12, -0.2, 0.86 + math.cos(a) * 0.1), d, 0.42, 0.085, (GOLD, ACCENT)[i % 2], B, (0, 0.1, 0.35), 0.5)
                for x in (0, 0.06, -0.06): flame(g, (x, -0.6, 1.2), (x * 2, 0.6, 1), 0.36 - abs(x), 0.05, ACCENT if x else GOLD, H, (0, 0.4, 0.2))
                crystal(g, (0, -0.33, 0.72), (0, -0.37, 0.9), 0.05, GLASS, B)
            W = tail(0.84); k = 1.2 if top else 1.0; P = [(0, 0.58, 0.74), (0, 0.8, 0.68), (0, 1.12, 0.86), (0, 1.2, 1.24), (0, 0.98, 1.52)]; P = [(x, 0.58 + (y - 0.58) * k, 0.74 + (z - 0.74) * k) for x, y, z in P]; crescent(g, P, 0.15 * k, W, ACCENT if top else SHIRT, HAIR)
            for z, L in (((0.98, 0.34), (1.16, 0.38), (1.32, 0.34)) if top else ((1.08, 0.28),)): flame(g, (0, 0.58 + 0.56 * k, 0.74 + (z - 0.74) * k), (0, 1, 0.6), L, 0.085, GOLD, {"tail2": 1}, (0, 0, 0.4))
            finish(g, attach, K, ((0.15, -0.62, 1.22), (0.5, -0.8, 0.5)), (0, -0.27, 0.93), 0.15, 34)
        make(f"volt_lynx_{3 if top else 2}", K, joints((0, 0.14, 0.64), (0, -0.36, 0.95), (0, -0.67, 1.075), (0.14, -0.42, 1.2), (0.11, -0.14, 0.6), (0.12, 0.47, 0.6), (0, 0.58, 0.74), (0, 0.84, 0.72)), build, swing=1.15)
    lynx(1.02, False); lynx(1.14, True)

    # ================================================================ TERRA GOLEM: trenggiling batu menjadi golem berlengan besar
    def plates(g, c, r, rows, w, colors, seed, thick=0.05):
        """Tempurung dari lempeng batu yang tumpang tindih."""
        k = 0
        for el, n, a0, a1, size in rows:
            for i in range(n):
                az = a0 + (a1 - a0) * (i / (n - 1) if n > 1 else 0.5); p, q = surf(c, r, az, el); u = V(0, 0, 1).cross(q); u = (u if u.length > 0.1 else V(1, 0, 0)).normalized(); v = q.cross(u); rock(g, p, (size, thick, size * 0.92), colors[k % len(colors)], w, seed + k, 6, 3, Matrix((u, q, v)).transposed(), 0.08); k += 1
    def armor(g, attach):
        c, r = (0, -0.4, 0.5), (0.27, 0.235, 0.225); ball(g, (0, 0.12, 0.42), (0.33, 0.38, 0.3), SKIN, B, 18, 12); sc, sr = (0, 0.16, 0.44), (0.41, 0.46, 0.4); ball(g, sc, tuple(x * 0.95 for x in sr), WOOD, B, 16, 11)
        plates(g, sc, sr, ((84, 1, 0, 0, 0.17), (56, 6, 30, 330, 0.165), (26, 9, 42, 318, 0.165), (0, 9, 52, 308, 0.14)), B, (STONE, WOOD, STONE), 5)
        ball(g, c, r, SKIN, H, 22, 15); ball(g, (0, -0.575, 0.435), (0.12, 0.08, 0.075), WHITE, H, 13, 9); ball(g, (0, -0.64, 0.475), (0.034, 0.02, 0.02), WOOD, H, 8, 6); mouth(g, (0, -0.575, 0.435), (0.123, 0.083, 0.078), -18, 44); eyes(g, c, r, 36, 2, 0.066)
        hc, hr = (0, -0.35, 0.53), (0.31, 0.26, 0.245); plates(g, hc, hr, ((78, 1, 0, 0, 0.14), (50, 5, -110, 110, 0.13)), H, (STONE, WOOD), 40, 0.045)
        for s in (1, -1):
            patch(g, c, r, s * 58, -20, (0.042, 0.028), 0.012, PINK, H, 0.002); rock(g, (s * 0.27, -0.38, 0.56), (0.07, 0.13, 0.16), STONE, ear(s), 60 + s, 6, 4)
            limb(g, s, "f", (0.22, -0.13, 0.36), (0.26, -0.17, 0.2), (0.25, -0.18), [0.12, 0.105, 0.1], SKIN, (0.125, 0.14, 0.07), HAIR, HAIR, WHITE, 0.9); limb(g, s, "b", (0.22, 0.36, 0.34), (0.27, 0.37, 0.2), (0.26, 0.36), [0.13, 0.11, 0.1], SKIN, (0.125, 0.14, 0.07), HAIR, HAIR, WHITE, 0.9)
        leaf(g, (0.05, 0.05, 0.86), (0.13, -0.02, 1.07), 0.055, LEAF, B); leaf(g, (0.05, 0.05, 0.86), (-0.05, 0.08, 1.04), 0.05, LEAF2, B); crystal(g, (-0.14, 0.24, 0.8), (-0.2, 0.3, 1.0), 0.06, GOLD, B)
        for i, (y, z, q) in enumerate(((0.62, 0.3, 0.1), (0.76, 0.25, 0.08), (0.88, 0.24, 0.06))): rock(g, (0, y, z), (q * 1.1, q * 1.1, q * 0.85), (WOOD, STONE)[i % 2], {"tail": 1} if i < 1 else {"tail2": 1}, 80 + i)
        finish(g, attach, 1.25, ((0.2, -0.53, 0.72), (0.5, -0.8, 0.5)), (0, -0.23, 0.42), 0.235, 62)
    make("terra_golem_1", 1.25, joints((0, 0.14, 0.38), (0, -0.24, 0.46), (0, -0.62, 0.507), (0.27, -0.34, 0.6), (0.22, -0.14, 0.32), (0.22, 0.36, 0.32), (0, 0.52, 0.32), (0, 0.7, 0.27)), armor, swing=0.6, look=9)

    def brute(g, attach):
        """Remaja: tempurung berduri kristal, helm batu, ekor beruas."""
        c, r = (0, -0.6, 0.78), (0.225, 0.235, 0.2); ball(g, (0, 0.1, 0.64), (0.34, 0.48, 0.32), SKIN, B, 18, 12); tube(g, [(0, -0.26, 0.7), (0, -0.44, 0.76)], [0.21, 0.17], SKIN, B, 13, 4); sc, sr = (0, 0.16, 0.68), (0.41, 0.52, 0.41); ball(g, sc, tuple(x * 0.95 for x in sr), WOOD, B, 16, 11)
        plates(g, sc, sr, ((84, 1, 0, 0, 0.18), (56, 6, 30, 330, 0.18), (26, 9, 42, 318, 0.18), (0, 9, 56, 304, 0.15)), B, (STONE, WOOD, WOOD), 9)
        ball(g, c, r, SKIN, H, 22, 15); tube(g, [(0, -0.72, 0.72), (0, -0.84, 0.7), (0, -0.89, 0.69)], [0.135, 0.105, 0.075], WHITE, H, 13, 5); ball(g, (0, -0.965, 0.735), (0.04, 0.024, 0.024), WOOD, H, 8, 6); mouth(g, (0, -0.86, 0.69), (0.1, 0.1, 0.07), -20, 48, 5); eyes(g, c, r, 40, 3, 0.054, 22, STONE, 1.05)
        plates(g, (0, -0.55, 0.81), (0.26, 0.24, 0.21), ((80, 1, 0, 0, 0.13), (48, 5, -110, 110, 0.12)), H, (STONE, WOOD), 44, 0.045); crystal(g, (0, -0.66, 0.99), (0, -0.7, 1.2), 0.052, GOLD, H)
        for s in (1, -1):
            blade(g, [(s * 0.19, -0.5, 0.86), (s * 0.32, -0.43, 0.93), (s * 0.42, -0.33, 1.05)], 0.075, 0.03, (0, -1, 0.3), WOOD, ear(s), 9, 6); blade(g, [(s * 0.21, -0.53, 0.865), (s * 0.315, -0.465, 0.92), (s * 0.385, -0.385, 1.0)], 0.043, 0.02, (0, -1, 0.3), LEAF, ear(s), 7, 5)
            limb(g, s, "f", (0.25, -0.18, 0.6), (0.31, -0.23, 0.34), (0.3, -0.24), [0.165, 0.13, 0.115], SKIN, (0.14, 0.16, 0.085), HAIR, HAIR, WHITE, 0.6); limb(g, s, "b", (0.24, 0.46, 0.56), (0.31, 0.48, 0.3), (0.29, 0.46), [0.18, 0.13, 0.115], SKIN, (0.14, 0.16, 0.085), HAIR, HAIR, WHITE, 0.6)
            rock(g, (s * 0.37, -0.2, 0.64), (0.09, 0.15, 0.16), STONE, legb(s, "f"), 70 + s, 6, 4)
            for y, z, x, L in ((-0.08, 0.98, 0.2, 0.26), (0.18, 1.0, 0.22, 0.28), (0.42, 0.92, 0.19, 0.24)): crystal(g, (s * x, y, z), (s * (x + 0.14), y + 0.07, z + L), 0.065, GOLD, B)
        for y, z, L in ((0.0, 1.05, 0.32), (0.24, 1.06, 0.36), (0.48, 0.97, 0.3)): crystal(g, (0, y, z), (0, y + 0.1, z + L), 0.078, GOLD, B)
        for i, (y, z, q) in enumerate(((0.7, 0.5, 0.15), (0.88, 0.42, 0.125), (1.04, 0.4, 0.1), (1.17, 0.45, 0.075))): rock(g, (0, y, z), (q * 1.1, q * 1.1, q * 0.9), (WOOD, STONE)[i % 2], {"tail": 1} if i < 2 else {"tail2": 1}, 90 + i)
        finish(g, attach, 1.08, ((0.17, -0.72, 0.97), (0.5, -0.8, 0.5)), (0, -0.39, 0.7), 0.2, 62)
    make("terra_golem_2", 1.08, joints((0, 0.12, 0.62), (0, -0.42, 0.75), (0, -0.79, 0.79), (0.2, -0.5, 0.88), (0.25, -0.18, 0.54), (0.24, 0.46, 0.5), (0, 0.6, 0.52), (0, 0.96, 0.41)), brute, swing=0.6)

    def titan(g, attach):
        """Titan Golem: bahu dan lengan depan raksasa, kaki belakang pendek, kristal besar di punggung."""
        Q = lambda ax, a: Matrix.Rotation(math.radians(a), 3, ax); rock(g, (0, 0.24, 0.8), (0.36, 0.42, 0.36), WOOD, B, 1, 9, 6); rock(g, (0, -0.14, 1.08), (0.46, 0.38, 0.4), WOOD, B, 2, 9, 6); rock(g, (0, -0.36, 0.92), (0.27, 0.16, 0.25), SKIN, B, 3, 8, 5)
        c, r = (0, -0.58, 1.12), (0.215, 0.215, 0.195); ball(g, c, r, SKIN, H, 18, 12); rock(g, (0, -0.76, 1.03), (0.145, 0.13, 0.095), SKIN, H, 4, 8, 5, None, 0.05); ball(g, (0, -0.885, 1.075), (0.036, 0.022, 0.024), DARK, H, 8, 6); g.tube([(-0.09, -0.86, 0.995), (0, -0.892, 0.985), (0.09, -0.86, 0.995)], [0.006, 0.01, 0.006], DARK, H, 5); eyes(g, c, r, 38, 2, 0.054, 24, STONE, 0.95)
        rock(g, (0, -0.72, 1.25), (0.23, 0.1, 0.07), STONE, H, 6, 8, 4); plates(g, (0, -0.53, 1.14), (0.25, 0.24, 0.21), ((78, 1, 0, 0, 0.14), (44, 5, -120, 120, 0.13)), H, (STONE, WOOD), 21, 0.05)
        for s in (1, -1):
            F, K2 = legb(s, "f"), legb(s, "b"); crystal(g, (s * 0.1, -0.74, 0.96), (s * 0.13, -0.8, 0.76), 0.045, GLASS, H); rock(g, (s * 0.24, -0.5, 1.2), (0.07, 0.11, 0.13), STONE, ear(s), 30 + s); crystal(g, (s * 0.25, -0.48, 1.26), (s * 0.36, -0.42, 1.5), 0.05, GOLD, ear(s))
            rock(g, (s * 0.52, -0.16, 1.18), (0.27, 0.28, 0.25), STONE, F, 11 + s, 8, 5, Q("Y", s * 20)); rock(g, (s * 0.6, -0.22, 0.82), (0.17, 0.18, 0.24), WOOD, F, 14 + s, 7, 5); rock(g, (s * 0.63, -0.32, 0.42), (0.235, 0.25, 0.3), STONE, F, 17 + s, 8, 5); rock(g, (s * 0.63, -0.36, 0.15), (0.225, 0.25, 0.155), WOOD, F, 20 + s, 8, 5)
            for k in (-1, 0, 1): rock(g, (s * 0.63 + k * 0.13, -0.6, 0.1), (0.07, 0.09, 0.09), STONE, F, 50 + k, 6, 4)
            crystal(g, (s * 0.72, -0.1, 1.3), (s * 0.9, -0.02, 1.56), 0.075, GOLD, F); crystal(g, (s * 0.78, -0.28, 0.6), (s * 0.94, -0.18, 0.74), 0.05, GLASS, F)
            rock(g, (s * 0.29, 0.44, 0.6), (0.19, 0.22, 0.23), STONE, K2, 24 + s, 7, 5); rock(g, (s * 0.31, 0.42, 0.29), (0.16, 0.17, 0.2), WOOD, K2, 27 + s, 7, 5); rock(g, (s * 0.31, 0.37, 0.09), (0.175, 0.22, 0.1), STONE, K2, 33 + s, 7, 4)
            for x, y, z, L, q, t in ((0.26, 0.04, 1.4, 0.42, 0.095, GOLD), (0.22, 0.34, 1.1, 0.34, 0.08, GLASS)): crystal(g, (s * x, y, z), (s * (x + 0.16), y + 0.08, z + L), q, t, B)
            rock(g, (s * 0.26, 0.12, 1.32), (0.17, 0.2, 0.12), STONE, B, 36 + s)
        crystal(g, (0, -0.02, 1.42), (0, 0.06, 2.12), 0.135, GLASS, B); crystal(g, (0.12, 0.16, 1.32), (0.18, 0.28, 1.76), 0.09, GOLD, B); crystal(g, (-0.13, 0.18, 1.3), (-0.2, 0.3, 1.68), 0.09, GOLD, B); crystal(g, (0, 0.42, 1.08), (0, 0.6, 1.4), 0.09, GLASS, B); crystal(g, (0, -0.48, 0.86), (0, -0.55, 1.02), 0.065, GOLD, B)
        for x, y, z, q in ((0.35, -0.2, 1.42, 0.13), (-0.44, -0.12, 1.41, 0.12), (0.12, 0.3, 1.2, 0.12)): ball(g, (x, y, z), (q, q, q * 0.4), LEAF, B, 9, 6); ball(g, (x + 0.06, y + 0.05, z + 0.01), (q * 0.7, q * 0.7, q * 0.38), LEAF2, B, 8, 5)
        for i, (y, z, q) in enumerate(((0.68, 0.72, 0.14), (0.86, 0.64, 0.115), (1.0, 0.64, 0.09))): rock(g, (0, y, z), q, (STONE, WOOD)[i % 2], {"tail": 1} if i < 2 else {"tail2": 1}, 90 + i)
        crystal(g, (0, 1.02, 0.67), (0, 1.16, 0.88), 0.07, GOLD, {"tail2": 1}); finish(g, attach, 1.02, ((0.17, -0.7, 1.36), (0.5, -0.8, 0.5)), (0, -0.33, 1.0), 0.3, 70)
    make("terra_golem_3", 1.02, joints((0, 0.2, 0.8), (0, -0.42, 1.08), (0, -0.755, 1.125), (0.22, -0.48, 1.2), (0.5, -0.16, 1.15), (0.28, 0.44, 0.68), (0, 0.6, 0.72), (0, 0.94, 0.64)), titan, swing=0.42)

    # ================================================================ ZEPHYR WOLF: serigala angin bersayap bulu
    def pup(g, attach):
        c, r = (0, -0.18, 0.78), (0.285, 0.265, 0.25); ball(g, (0, 0.09, 0.39), (0.17, 0.25, 0.175), SHIRT, B, 18, 12); fluff(g, (0, -0.07, 0.49), (0.13, 0.12, 0.12), 80, 0, 0.17, 0.065, WHITE, B, 0.8, 7)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.38, 0.7), (0.15, 0.13, 0.11), WHITE, H, 14, 9); tube(g, [(0, -0.4, 0.71), (0, -0.5, 0.695), (0, -0.55, 0.69)], [0.09, 0.066, 0.045], WHITE, H, 12, 5); ball(g, (0, -0.592, 0.715), (0.028, 0.02, 0.021), DARK, H, 9, 6); mouth(g, (0, -0.5, 0.69), (0.075, 0.09, 0.055), -24, 40, 5); eyes(g, c, r, 34, 2, 0.071)
        blade(g, [(0, -0.42, 0.93), (0, -0.34, 1.02), (0, -0.2, 1.05)], 0.1, 0.02, (0, -0.7, 0.8), ACCENT, H, 9, 6, (0.1, 0.8, 1.0, 0.9, 0.5))
        for s in (1, -1):
            patch(g, c, r, s * 56, -20, (0.042, 0.028), 0.012, PINK, H, 0.002); flame(g, (s * 0.21, -0.17, 0.72), (s, 0.3, -0.35), 0.21, 0.07, WHITE, H, (0, 0.1, 0.35))
            blade(g, [(s * 0.13, -0.11, 0.94), (s * 0.29, -0.04, 1.14), (s * 0.44, 0.07, 1.42)], 0.15, 0.036, (s * 0.35, -1, 0.1), ACCENT, ear(s), 12, 8, (0.5, 0.95, 1.0, 0.7, 0.04)); blade(g, [(s * 0.15, -0.15, 0.97), (s * 0.295, -0.08, 1.14), (s * 0.425, 0.025, 1.36)], 0.098, 0.024, (s * 0.35, -1, 0.1), HAIR, ear(s), 9, 7, (0.45, 0.95, 1.0, 0.65, 0.04))
            limb(g, s, "f", (0.095, -0.08, 0.4), (0.105, -0.08, 0.22), (0.105, -0.1), [0.07, 0.054, 0.05], SHIRT, (0.066, 0.09, 0.05), ACCENT, ACCENT, WHITE, 0.6); limb(g, s, "b", (0.1, 0.23, 0.4), (0.125, 0.28, 0.23), (0.12, 0.24), [0.1, 0.062, 0.05], SHIRT, (0.068, 0.095, 0.05), ACCENT, ACCENT, WHITE, 0.6)
            wing(g, s, (s * 0.12, 0.02, 0.52), 0.46, 0.26, (WHITE, GLASS, ACCENT), ((5, 1.0), (4, 0.62)), ACCENT, 0.075, 0.1)
        for x, L, q, y in ((0, 0.27, ACCENT, -0.24), (0.05, 0.2, GLASS, -0.18), (-0.05, 0.2, GLASS, -0.18)): flame(g, (x, y, 0.99), (x * 2, 0.55, 1), L, 0.055, q, H, (0, 0.5, 0.1))
        T = tail(0.5); tube(g, [(0, 0.31, 0.43), (0, 0.48, 0.4), (0, 0.68, 0.5), (0, 0.78, 0.7)], [0.05, 0.095, 0.12, 0.08], WHITE, T, 13, 8)
        for x, d, q in ((0, (0, 0.1, 1), ACCENT), (0.05, (0.45, 0.35, 1), GLASS), (-0.05, (-0.45, 0.35, 1), GLASS)): flame(g, (x, 0.75, 0.62), d, 0.33, 0.085, q, {"tail2": 1}, (0, -0.45, 0.1))
        finish(g, attach, 1.08, ((0.19, -0.32, 0.98), (0.5, -0.8, 0.5)), (0, -0.07, 0.575), 0.118, 10)
    make("zephyr_wolf_1", 1.08, joints((0, 0.09, 0.39), (0, -0.09, 0.58), (0, -0.415, 0.79), (0.15, -0.11, 0.96), (0.095, -0.08, 0.36), (0.1, 0.24, 0.36), (0, 0.3, 0.43), (0, 0.5, 0.41), (0.12, 0.02, 0.52)), pup, look=13, swing=1.05, flap=1.4)

    def gale(K, top):
        """Remaja: sayap lebar dan ekor awan. Tempest: sayap tiga lapis, zirah emas, jambul tinggi, ekor pita berpusar."""
        def build(g, attach):
            c, r = (0, -0.47, 1.29), (0.2, 0.225, 0.185); ball(g, (0, 0.18, 0.74), (0.165, 0.39, 0.18), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.77), (0.17, 0.19, 0.21), SHIRT, B, 16, 11); tube(g, [(0, -0.14, 0.84), (0, -0.27, 1.02), (0, -0.37, 1.2)], [0.15, 0.115, 0.105], SHIRT, B, 13, 7)
            fluff(g, (0, -0.27, 1.04), (0.13, 0.12, 0.18), 100, 8, 0.27, 0.075, WHITE, B, 1.1, 9); fluff(g, (0, -0.19, 0.88), (0.15, 0.15, 0.18), 72, 0, 0.25, 0.08, WHITE, B, 1.1, 7)
            ball(g, c, r, SHIRT, H, 22, 15); tube(g, [(0, -0.6, 1.23), (0, -0.74, 1.2), (0, -0.83, 1.19)], [0.115, 0.08, 0.05], WHITE, H, 13, 6); ball(g, (0, -0.878, 1.21), (0.031, 0.022, 0.022), DARK, H, 9, 6); mouth(g, (0, -0.77, 1.19), (0.072, 0.115, 0.055), -24, 44, 5); eyes(g, c, r, 38, 5, 0.052, 20, SHIRT, 1.05); blade(g, [(0, -0.68, 1.38), (0, -0.6, 1.46), (0, -0.46, 1.48)], 0.085, 0.018, (0, -0.7, 0.8), ACCENT, H, 9, 6, (0.05, 0.7, 1.0, 0.9, 0.5))
            for s in (1, -1):
                for z, l, q in ((1.27, 0.26, ACCENT), (1.18, 0.24, WHITE)): flame(g, (s * 0.14, -0.43, z), (s, 0.7, -0.15), l, 0.06, q, H, (0, 0.2, 0.35))
                e = 1.15 if top else 1; blade(g, [(s * 0.1, -0.4, 1.41), (s * 0.21, -0.3, 1.41 + 0.2 * e), (s * 0.31, -0.13, 1.41 + 0.44 * e)], 0.1, 0.03, (s * 0.35, -1, 0.2), ACCENT, ear(s), 11, 8, (0.5, 0.95, 1.0, 0.65, 0.03)); blade(g, [(s * 0.115, -0.435, 1.435), (s * 0.215, -0.335, 1.41 + 0.19 * e), (s * 0.297, -0.175, 1.41 + 0.38 * e)], 0.06, 0.02, (s * 0.35, -1, 0.2), GOLD if top else SKIN, ear(s), 8, 7, (0.45, 0.95, 1.0, 0.6, 0.03))
                limb(g, s, "f", (0.1, -0.14, 0.76), (0.115, -0.11, 0.42), (0.115, -0.15), [0.095, 0.056, 0.046], ACCENT if not top else SHIRT, (0.066, 0.1, 0.052), ACCENT, ACCENT, WHITE, 0.8); limb(g, s, "b", (0.11, 0.43, 0.75), (0.145, 0.54, 0.42), (0.13, 0.45), [0.14, 0.062, 0.046], SHIRT, (0.066, 0.1, 0.052), ACCENT, ACCENT, WHITE, 0.6)
                for n, y in (("f", -0.1), ("b", 0.52)): flame(g, (s * 0.13, y + 0.03, 0.34), (s * 0.35, 0.9, 0.6), 0.2, 0.045, GLASS, legb(s, n), (0, 0.1, 0.4))
                wing(g, s, (s * 0.12, 0.0, 0.95), 1.08 if top else 0.84, 0.66 if top else 0.48, (WHITE, ACCENT, GLASS) if not top else (WHITE, ACCENT, GLASS), ((9, 1.0), (7, 0.68), (5, 0.42)) if top else ((7, 1.0), (6, 0.66), (4, 0.4)), GOLD if top else ACCENT, 0.115 if top else 0.105, 0.2)
                if top: blade(g, [(s * 0.05, -0.3, 1.02), (s * 0.17, -0.26, 0.93), (s * 0.2, -0.2, 0.76)], 0.07, 0.025, (s * 0.6, -1, 0), GOLD, B, 7, 6, (0.5, 1.0, 0.9, 0.5, 0.05)); blade(g, [(s * 0.14, 0.42, 0.88), (s * 0.19, 0.5, 0.74), (s * 0.17, 0.52, 0.58)], 0.06, 0.024, (s, 0, 0.2), GOLD, legb(s, "b"), 7, 5, (0.5, 1.0, 0.8, 0.05))
            for x, L, q, y in ((0, 0.34, ACCENT, -0.52), (0.05, 0.27, GLASS, -0.46), (-0.05, 0.27, GLASS, -0.46)): flame(g, (x, y, 1.43), (x * 1.6, 0.6, 1), L * (1.35 if top else 1), 0.052, q, H, (0, 0.5, 0.1))
            if top: crystal(g, (0, -0.4, 0.92), (0, -0.46, 1.1), 0.05, GOLD, B); crystal(g, (0, -0.665, 1.43), (0, -0.64, 1.58), 0.028, GOLD, H)
            T = tail(0.78)
            if not top:
                tube(g, [(0, 0.54, 0.8), (0, 0.74, 0.76), (0, 1.02, 0.66), (0, 1.3, 0.72)], [0.055, 0.13, 0.17, 0.1], WHITE, T, 14, 9)
                for x, y, d, L, q in ((0, 1.24, (0, 1, 0.35), 0.38, WHITE), (0.09, 1.1, (0.5, 1, 0.3), 0.34, GLASS), (-0.09, 1.1, (-0.5, 1, 0.3), 0.34, GLASS), (0, 1.02, (0, 0.8, 0.9), 0.34, ACCENT), (0, 1.1, (0, 1, -0.35), 0.28, WHITE)): flame(g, (x, y, 0.72), d, L, 0.1, q, {"tail2": 1}, (0, 0, 0.45))
            else:
                for x, q, k in ((0, WHITE, 1.0), (0.3, GLASS, 0.85), (-0.3, GLASS, 0.85)): P = [V(0, 0.54, 0.8), V(x * 0.4, 0.78, 0.8), V(x, 1.12 * k + 0.05, 0.6), V(x * 1.3, 1.5 * k, 0.66), V(x * 1.2, 1.66 * k, 0.98), V(x * 1.0, 1.46 * k, 1.16), V(x * 0.95, 1.32 * k, 1.02)]; blade(g, P, 0.13 * k, 0.045, (0.5 if x else 0.2, -0.5, 1), q, T, 9, 16, (0.3, 0.7, 1.0, 0.9, 0.7, 0.45, 0.05))
                blade(g, [(0, 0.6, 0.86), (0, 0.8, 0.87), (0, 1.1, 0.69), (0, 1.36, 0.7)], 0.05, 0.05, (0.2, -0.5, 1), GOLD, T, 7, 9, (0.3, 0.9, 1.0, 0.6, 0.05))
            finish(g, attach, K, ((0.14, -0.58, 1.46), (0.5, -0.8, 0.5)), (0, -0.29, 1.1), 0.13, 28)
        make(f"zephyr_wolf_{3 if top else 2}", K, joints((0, 0.14, 0.73), (0, -0.37, 1.18), (0, -0.645, 1.305), (0.11, -0.4, 1.43), (0.1, -0.14, 0.7), (0.11, 0.44, 0.7), (0, 0.53, 0.8), (0, 0.78, 0.76), (0.12, 0.0, 0.95)), build)
    gale(0.92, False); gale(1.02, True)
