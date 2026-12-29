"""Enam Hewan Utama Monster Pals (Fenara, Lutrin, Tunara, Voltki, Batura, Ermira), masing-masing tiga bentuk, dan enam unggas Hewan Hutan. Tiap spesies punya siluet, proporsi, dan gerak sendiri.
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
    def eyes(g, c, r, az, el, k, fierce=0, lid=SHIRT, tall=1.12):
        """Mata: putih, iris berwarna yang besar, pupil, dua kilau, dan garis bulu mata tebal. fierce = kemiringan kelopak (derajat)."""
        for s in (1, -1):
            a = s * az; q = -s * k * 0.1; patch(g, c, r, a, el, (k, k * tall), k * 0.3, WHITE, I, 0, 0, seg=15, rings=9); patch(g, c, r, a, el, (k * 0.84, k * tall * 0.9), k * 0.26, METAL, I, k * 0.1, dx=q, dz=-k * 0.02, seg=14, rings=9); patch(g, c, r, a, el, (k * 0.6, k * tall * 0.68), k * 0.2, DARK, I, k * 0.2, dx=q, dz=k * 0.06, seg=12, rings=7)
            patch(g, c, r, a, el, (k * 0.29, k * 0.34), k * 0.12, WHITE, I, k * 0.33, dx=q + k * 0.24, dz=k * 0.42, seg=9, rings=6); patch(g, c, r, a, el, (k * 0.13, k * 0.15), k * 0.08, WHITE, I, k * 0.3, dx=q - k * 0.28, dz=-k * 0.44, seg=6, rings=5)
            p, n = surf(c, r, a, el); u = V(0, 0, 1).cross(n).normalized(); u = u if u.x > 0 else -u; v = n.cross(u); v = v if v.z > 0 else -v; L = []
            for i in range(8): t = math.radians(12 + 160 * i / 7) if s > 0 else math.radians(168 - 160 * i / 7); L.append(p + u * math.cos(t) * k * 1.04 + v * (math.sin(t) * k * tall * 1.02 + (0.0 if i else k * 0.12)) + n * (k * 0.06 + k * 0.16 * math.sin(t)))
            L.insert(0, L[0] + u * s * k * 0.26 + v * k * 0.16); g.tube(L, [0.002, k * 0.11, k * 0.15, k * 0.16, k * 0.15, k * 0.13, k * 0.1, k * 0.07, 0.002], DARK, I, 6)
            if fierce: patch(g, c, r, a, el, (k * 1.3, k * 0.4), k * 0.5, lid, H, k * 0.13, roll=s * fierce, dz=k * tall * 1.02, seg=12, rings=7)
    def mouth(g, c, r, el, wide, drop=5):
        P = [surf(c, r, a, el - drop * (1 - (a / wide) ** 2))[0] + surf(c, r, a, el)[1] * 0.003 for a in (-wide, -wide * 0.5, 0, wide * 0.5, wide)]; g.tube(P, [0.005, 0.009, 0.01, 0.009, 0.005], DARK, H, 5)
    def limb(g, s, n, hip, knee, foot, r, color, paw, pawcolor, sock=None, toes=WHITE, sockz=0.45):
        """Kaki: paha, lutut, telapak. paw = (lebar, panjang, tinggi)."""
        L = legb(s, n); a, b, c = V(s * hip[0], hip[1], hip[2]), V(s * knee[0], knee[1], knee[2]), V(s * foot[0], foot[1], paw[2] * 1.1); tube(g, [a, b, c], r, color, L, 12, 6); ball(g, a, (r[0] * 1.02, r[0] * 1.12, r[0] * 1.15), color, L, 12, 8)
        if sock is not None: q = b.lerp(c, sockz * 0.5); tube(g, [q, b.lerp(c, 0.75), c], [r[1] * 1.12, r[2] * 1.18, r[2] * 1.15], sock, L, 12, 4)
        ball(g, (s * foot[0], foot[1] - paw[1] * 0.28, paw[2]), paw, pawcolor, L, 12, 7)
        if toes is not None:
            for k in (-1, 0, 1): g.ball((s * foot[0] + k * paw[0] * 0.55, foot[1] - paw[1] * (1.2 if not k else 1.12), paw[2] * 0.62), (paw[0] * 0.3, paw[1] * 0.32, paw[2] * 0.58), toes, L, 8, 6)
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
        for i in range(5): a = i * 1.2566; d = u * math.cos(a) + v * math.sin(a); blade(g, [c, c + d * r * 0.55 + n * r * 0.12, c + d * r * 1.1 + n * r * 0.2], r * 0.42, r * 0.1, n, petal, w, 5, 4, (0.3, 1.0, 0.9, 0.3))
        g.ball(c + n * r * 0.18, r * 0.26, mid, w, 6, 4)
    def leaf(g, a, b, r, color, w, bend=(0, 0, 0.05), normal=(0, -1, 0.2)): a, b = Vector(a), Vector(b); blade(g, [a, a.lerp(b, 0.5) + Vector(bend), b], r, r * 0.16, normal, color, w, 6, 5, (0.12, 0.8, 1.0, 0.6, 0.03), 0.5)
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
        g.v = [Vector(v) * K for v in g.v]; g.paint = [(tuple(x * K for x in c), tuple(x * K for x in q), col) for c, q, col in g.paint]; f = Geo(); blossom(f, flower[0], flower[1], 0.085, None); f.v = [Vector(v) * K for v in f.v]; attach("gender_betina", f, "head")
        m = Geo().torus((0, 0, 0), R, 0.02, PANTS, None, "Z", 20, 6); m.ball((0, -R - 0.012, -0.045), (0.038, 0.026, 0.045), GOLD, None, 9, 6); Q = Matrix.Rotation(math.radians(tilt), 3, "X"); m.v = [(Q @ Vector(v) + Vector(neck)) * K for v in m.v]; attach("gender_jantan", m, "hips")
    def make(path, K, J, build, **style):
        if only and not any(o in path for o in only): return
        creature(f"monsters/{path}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build, fuse={"1": 4200, "2": 5000, "3": 5600}.get(path[-1], 3400 if "pin" in path else 2600), **style)
    def joints(hips, head, eye, ears, front, hind, t1, t2, wings=None):
        J = {"hips": hips, "head": head, "eyes": eye, "tail": t1, "tail2": t2}
        for s, q in ((1, "L"), (-1, "R")):
            J["ear" + q] = (s * ears[0], ears[1], ears[2]); J["f" + q.lower()] = (s * front[0], front[1], front[2]); J["b" + q.lower()] = (s * hind[0], hind[1], hind[2])
            if wings: J["wing" + q] = (s * wings[0], wings[1], wings[2])
        return J

    # ---------------------------------------------------------------- corak yang menempel di kulit
    def hit(g, c, d, meat_only=True):
        """Titik terluar kulit dari pusat c ke arah d: (titik, arah luar, tulang)."""
        from mathutils.bvhtree import BVHTree
        if getattr(g, "bvh", (0,))[0] != (len(g.f), meat_only): F = sorted(g.meat) if meat_only else list(range(len(g.f))); g.bvh = ((len(g.f), meat_only), BVHTree.FromPolygons([Vector(v) for v in g.v], [g.f[k] for k in F]), F)
        reach = Vector(d).length; c, d = Vector(c), Vector(d).normalized(); p, n, k, _ = g.bvh[1].ray_cast(c + d * reach, -d)
        if p is None: return None
        return p, (n if n.dot(d) > 0 else -n), g.w[g.f[g.bvh[2][k]][0]]
    def marks(g, lines, w0, color, sink=0.25, w=None, n=None):
        """Garis di kulit. Tiap garis = daftar (pusat, arah); melancip di kedua ujung."""
        fine = lambda L: [(a[0].lerp(b[0], i / 4), a[1].lerp(b[1], i / 4)) for a, b in zip(L, L[1:]) for i in range(4)] + [L[-1]]; found = [[h for h in (hit(g, c, d) for c, d in fine([(Vector(c), Vector(d)) for c, d in L])) if h] for L in lines]
        for H0 in found:
            if len(H0) < 2: continue
            Q = [p - q * w0 * sink for p, q, _ in H0]; m = len(Q); r = [w0 * (0.12 + 0.88 * math.sin(math.pi * (0.06 + 0.88 * i / (m - 1))) ** 0.7) for i in range(m)]; g.tube(Q, r, color, w or H0[m // 2][2], 6)
    def spots(g, L, color, sink=0.0, seg=9):
        """Bintik: daftar (pusat, arah, lebar, tinggi)."""
        found = [(hit(g, c, d), a, b) for c, d, a, b in L]
        for h, a, b in found:
            if not h: continue
            p, q, w = h; u = V(0, 0, 1).cross(q); u = (u if u.length > 0.1 else V(1, 0, 0)).normalized(); g.ball(p + q * sink, (a, min(a, b) * 0.35, b), color, w, seg, 5, Matrix((u, q, q.cross(u))).transposed())
    around = lambda y, z, a: (V(0, y, z), V(math.sin(math.radians(a)), 0, math.cos(math.radians(a))) * 0.37)  # sekeliling badan; 0 = punggung
    globe = lambda c, az, el: (Vector(c), V(math.sin(math.radians(az)) * math.cos(math.radians(el)), -math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    def blush(g, c, r, az=54, el=-20, k=0.042): [patch(g, c, r, s * az, el, (k, k * 0.6), 0.01, PINK, H, 0.004) for s in (1, -1)]
    def whisk(g, c, k=1.0): [g.tube([(s * c[0], c[1], c[2] - 0.02 * j * k), (s * (c[0] + 0.17 * k), c[1] + 0.03, c[2] + (0.03 - 0.045 * j) * k)], [0.005, 0.0015], DARK, H, 4) for s in (1, -1) for j in range(3)]
    def earflap(g, s, b, m, t, w0, inner, back=None, tuft=None, prof=(0.6, 0.98, 1.0, 0.66, 0.05), out=SHIRT, face=0.5):
        """Telinga tegak: luar, dalam, ujung belakang yang gelap, dan jumbai di pangkal."""
        b, m, t = (V(s * p[0], p[1], p[2]) for p in (b, m, t)); f = V(s * 0.01, -0.04, 0); N = (s * face, -1, 0.15); blade(g, [b, m, t], w0, 0.042, N, out, ear(s), 12, 9, prof); blade(g, [b.lerp(m, 0.12) + f, m + f, t.lerp(m, 0.18) + f], w0 * 0.7, 0.026, N, inner, ear(s), 10, 8, prof)
        if back is not None: blade(g, [b.lerp(m, 0.75) - f * 0.55, m.lerp(t, 0.45) - f * 0.5, t + (t - m) * 0.03], w0 * 0.93, 0.036, N, back, ear(s), 11, 7, (0.25, 0.98, 0.9, 0.6, 0.05))
        if tuft is not None: d = (m - b).normalized(); [flame(g, b.lerp(m, 0.05) + V(s * x, -0.045, 0.0), d + V(s * x * 3, 0, 0), (m - b).length * L, 0.036, tuft, ear(s), (0, 0, 0.1), 0.5, 6, 5) for x, L in ((-0.05, 0.75), (0.0, 0.95), (0.05, 0.7))]
    def brush(g, P, R, W, base, tips, L, n=7, jag=None, tipw=None, seg=13, curl=0.35):
        """Ekor lebat: pangkal ramping, tengah gembung, meruncing seperti lidah api; batas warnanya bergerigi."""
        P = [Vector(p) for p in P]; t = (P[-1] - P[-2]).normalized(); u = t.cross(V(1, 0, 0)); u = (u if u.length > 0.2 else V(0, 1, 0)).normalized(); u = u if u.z > 0 else -u; r = R[-1]; tipw = tipw or W
        P2 = P + [P[-1] + t * L * 0.5 + u * L * 0.05 * curl, P[-1] + t * L * 0.95 + u * L * 0.42 * curl, P[-1] + t * L * 1.22 + u * L * 1.0 * curl]; m = 6 * (len(P2) - 1) + 1; Q = smooth(P2, m); q = [lerp(list(R) + [r * 0.74, r * 0.36, 0.006], i / (m - 1)) for i in range(m)]; k = 6 * (len(P) - 1)
        g.tube(Q[0:k + 1:3], q[0:k + 1:3], base, W, seg); g.tube(Q[k:m:2] + ([Q[-1]] if (m - 1 - k) % 2 else []), q[k:m:2] + ([q[-1]] if (m - 1 - k) % 2 else []), tips[0], tipw, seg)
        def teeth(col, a0, a1, h, w1, off, cnt, wt):
            for i in range(cnt):
                a = 2 * math.pi * (i + off) / cnt; e = k + (a1 if i % 2 else round(a1 * 0.6)); L2 = []
                for z in (k + a0, (2 * k + 2 * a0 + e - k - a0) // 2, e): d = (Q[min(z + 1, m - 1)] - Q[z - 1]).normalized(); x = d.cross(V(1, 0, 0)); x = (x if x.length > 0.2 else V(0, 1, 0)).normalized(); y = d.cross(x); o = x * math.cos(a) + y * math.sin(a); L2.append((Q[z] + o * q[z] * (h - (0.13 if not L2 else 0)), o))
                blade(g, [p for p, _ in L2], w1, w1 * 0.2, L2[1][1], col, wt, 6, 5, (0.9, 0.95, 0.7, 0.4, 0.03))
        w1 = math.pi * r / n * 1.12; teeth(tips[1 % len(tips)] if tips[1 % len(tips)] != tips[0] else jag or base, -2, 9, 0.93, w1, 0.5, n, tipw); teeth(base, -3, 6, 0.99, w1, 0.0, n, W)
    def cheeks(g, c, L, w0, rows): [flame(g, (s * c[0], c[1], z), (s, 0.45, dz), L * k, w0 * k, q, H, (0, 0.15, 0.3), 0.55) for s in (1, -1) for z, dz, k, q in rows]
    def bib(g, y, z, k, color=SKIN, rows=3, down=1.1):
        """Bulu dada lebat yang meruncing ke bawah."""
        for j in range(rows): fluff(g, (0, y + 0.02 * j * k, z - 0.12 * j * k), (0.17 * k * (1 - 0.1 * j), 0.15 * k, 0.17 * k), 62 - 14 * j, 6, 0.27 * k, 0.082 * k, color, B, down, 7 - j)
    def spark(g, P, r, w, color=GLASS): n = len(P); g.tube(P, [r * 0.25 if i in (0, n - 1) else r for i in range(n)], color, w, 5)

    # ================================================================ API: Fenara (fennec) - Tribara (rubah merah) - Pancaflare (serigala); ekor 1, 3, 5
    def fennec(g, attach):
        c, r = (0, -0.18, 0.78), (0.325, 0.295, 0.28); ball(g, (0, 0.1, 0.355), (0.175, 0.26, 0.17), SHIRT, B, 18, 12); ball(g, (0, -0.09, 0.4), (0.15, 0.15, 0.18), SHIRT, B, 14, 10); ball(g, (0, -0.15, 0.4), (0.115, 0.11, 0.15), SKIN, B, 13, 9); fluff(g, (0, -0.12, 0.45), (0.13, 0.13, 0.13), 60, -4, 0.17, 0.065, SKIN, B, 1.1, 6); fluff(g, (0, -0.12, 0.38), (0.12, 0.13, 0.12), 40, -4, 0.15, 0.06, SKIN, B, 1.2, 4)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.265, 0.665), (0.275, 0.215, 0.155), SKIN, H, 20, 12); ball(g, (0, -0.44, 0.7), (0.085, 0.075, 0.058), SKIN, H, 13, 9); ball(g, (0, -0.515, 0.735), (0.026, 0.016, 0.017), HAIR, H, 8, 6); mouth(g, (0, -0.435, 0.7), (0.09, 0.085, 0.06), -14, 44, 9); eyes(g, c, r, 34, -2, 0.09); marks(g, [[globe(c, s * a, e) for a, e in ((20, 30), (32, 36), (46, 34))] for s in (1, -1)], 0.014, ACCENT)
        cheeks(g, (0.26, -0.15), 0.18, 0.075, ((0.76, -0.1, 0.9, SHIRT), (0.69, -0.35, 1.0, SHIRT), (0.62, -0.55, 0.9, SKIN)))
        for s in (1, -1):
            earflap(g, s, (0.16, -0.05, 0.96), (0.315, 0.01, 1.19), (0.45, 0.08, 1.47), 0.175, HAIR, HAIR); [flame(g, (s * 0.3, -0.03, 1.02 + 0.06 * i), (s, 0.1, -0.1 + 0.3 * i), 0.13, 0.045, SHIRT, ear(s), (0, 0, 0.2)) for i in range(2)]
            limb(g, s, "f", (0.105, -0.08, 0.34), (0.12, -0.1, 0.2), (0.12, -0.11), [0.09, 0.075, 0.068], SHIRT, (0.078, 0.098, 0.054), ACCENT, ACCENT, SKIN, 1.0); limb(g, s, "b", (0.115, 0.23, 0.34), (0.135, 0.27, 0.2), (0.135, 0.24), [0.118, 0.082, 0.066], SHIRT, (0.078, 0.1, 0.054), HAIR, HAIR, SKIN, 1.2)
        [flame(g, (x, -0.2, 1.03), (x * 5, 0.35, 1), L, 0.05, SHIRT, H, (0, 0.4, 0.1)) for x, L in ((0, 0.17), (0.05, 0.12), (-0.05, 0.13))]
        brush(g, [(0, 0.28, 0.36), (0, 0.42, 0.32), (0.01, 0.63, 0.36), (0.02, 0.79, 0.56), (0.02, 0.78, 0.78)], [0.055, 0.14, 0.215, 0.235, 0.185], tail(0.55), SHIRT, (SKIN, GOLD), 0.46, 8, ACCENT, {"tail2": 1}); finish(g, attach, 1.08, ((0.24, -0.32, 0.99), (0.5, -0.8, 0.5)), (0, -0.1, 0.555), 0.15, 8)
    make("flare_fox_1", 1.08, joints((0, 0.1, 0.36), (0, -0.1, 0.58), (0, -0.44, 0.765), (0.18, -0.05, 0.95), (0.105, -0.08, 0.32), (0.115, 0.24, 0.32), (0, 0.28, 0.36), (0.01, 0.6, 0.35)), fennec, look=12, swing=1.15)

    def flametails(g, L, w0, fan, o, tips):
        """Ekor-ekor api yang mengembang seperti kipas dari satu pangkal."""
        for i, (deg, k, b) in enumerate(fan):
            a = math.radians(deg); u, z = math.sin(a), math.cos(a); X = V(math.cos(a), 0, -math.sin(a)) * b * 0.1; l = L * k; q = lambda y, h, m: V(u * h * l, o[0] + y * l, o[1] + z * h * l + 0.06 * abs(u) * h * l) + X * m * l
            brush(g, [q(0, 0, 0), q(0.2, 0.05, 0.3), q(0.42, 0.24, 0.8), q(0.54, 0.5, 0.5), q(0.55, 0.7, -0.4)], [w0 * 0.34, w0 * 0.75, w0 * 1.12, w0 * 1.22, w0 * 1.05], tail(o[0] + 0.32), SHIRT, tips, l * 0.4, 6, ACCENT, None, 11, 0.45)
    def firecrest(g, y, z, k):
        """Kobaran di dahi: kuning di depan, jingga dan merah menyapu ke belakang."""
        flame(g, (0, y - 0.1 * k, z - 0.02), (0, -0.55, -0.8), 0.17 * k, 0.06 * k, GOLD, H, (0, 0, 0.1), 0.45)
        for x, dy, L, r0, q in ((0, -0.08, 0.42, 0.1, GOLD), (0.06, -0.05, 0.34, 0.08, GOLD), (-0.06, -0.05, 0.35, 0.08, GOLD), (0.03, 0.02, 0.44, 0.095, ACCENT), (-0.035, 0.03, 0.4, 0.09, ACCENT), (0.0, 0.09, 0.36, 0.09, SHIRT)): flame(g, (x * k, y + dy * k, z), (x * 2.4, 0.55, 1), L * k, r0 * k, q, H, (x * -1.2, -0.1, 0.35), 0.7)
    def redfox(g, attach):
        c, r = (0, -0.41, 1.08), (0.268, 0.262, 0.23); ball(g, (0, 0.18, 0.6), (0.17, 0.38, 0.175), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.64), (0.175, 0.19, 0.21), SHIRT, B, 16, 11); tube(g, [(0, -0.12, 0.72), (0, -0.25, 0.87), (0, -0.33, 0.99)], [0.165, 0.145, 0.14], SHIRT, B, 13, 6); ball(g, (0, -0.2, 0.62), (0.13, 0.135, 0.19), SKIN, B, 14, 10); bib(g, -0.2, 0.82, 1.0); fluff(g, (0, -0.24, 0.94), (0.18, 0.15, 0.14), 75, 0, 0.16, 0.07, SHIRT, B, 0.9, 7)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.48, 0.985), (0.222, 0.2, 0.128), SKIN, H, 18, 11); tube(g, [(0, -0.58, 1.02), (0, -0.7, 0.995), (0, -0.785, 0.99)], [0.115, 0.078, 0.046], SKIN, H, 13, 6); ball(g, (0, -0.825, 1.012), (0.03, 0.02, 0.02), HAIR, H, 9, 6); mouth(g, (0, -0.7, 0.99), (0.085, 0.125, 0.056), -14, 48, 6); eyes(g, c, r, 37, 2, 0.074, 12, SHIRT, 1.02); marks(g, [[globe(c, s * a, e) for a, e in ((14, 24), (26, 28), (42, 24))] for s in (1, -1)], 0.014, SKIN); cheeks(g, (0.2, -0.36), 0.24, 0.085, ((1.05, 0.0, 0.85, SHIRT), (0.98, -0.25, 1.0, SKIN), (0.91, -0.5, 0.85, SKIN)))
        for s in (1, -1): earflap(g, s, (0.13, -0.32, 1.22), (0.235, -0.26, 1.42), (0.32, -0.17, 1.68), 0.125, HAIR, HAIR, SKIN); limb(g, s, "f", (0.115, -0.13, 0.62), (0.13, -0.12, 0.35), (0.13, -0.16), [0.105, 0.07, 0.062], SHIRT, (0.08, 0.11, 0.057), SKIN, SKIN, SKIN, 0.9); limb(g, s, "b", (0.12, 0.4, 0.6), (0.155, 0.49, 0.34), (0.145, 0.41), [0.145, 0.077, 0.06], SHIRT, (0.078, 0.108, 0.055), HAIR, HAIR, SKIN, 0.9)
        firecrest(g, -0.45, 1.29, 1.0); flametails(g, 1.12, 0.135, ((4, 1.06, 1), (58, 1.0, -1), (-52, 0.92, 1)), (0.5, 0.62), (GOLD, ACCENT)); finish(g, attach, 1.0, ((0.2, -0.52, 1.26), (0.5, -0.8, 0.5)), (0, -0.25, 0.9), 0.17, 26)
    make("flare_fox_2", 1.0, joints((0, 0.14, 0.58), (0, -0.29, 0.92), (0, -0.65, 1.088), (0.14, -0.32, 1.23), (0.115, -0.13, 0.56), (0.12, 0.41, 0.56), (0, 0.48, 0.62), (0, 0.8, 0.62)), redfox, swing=1.1)

    def firewolf(g, attach):
        c, r = (0, -0.52, 1.28), (0.255, 0.265, 0.225); ball(g, (0, 0.2, 0.76), (0.2, 0.42, 0.205), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.82), (0.25, 0.25, 0.29), SHIRT, B, 18, 12); tube(g, [(0, -0.14, 0.94), (0, -0.3, 1.08), (0, -0.42, 1.18)], [0.24, 0.205, 0.18], SHIRT, B, 13, 6); ball(g, (0, -0.24, 0.78), (0.17, 0.17, 0.25), SKIN, B, 14, 10); bib(g, -0.26, 1.04, 1.2, SKIN, 4)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.61, 1.19), (0.205, 0.195, 0.125), SKIN, H, 18, 11); tube(g, [(0, -0.7, 1.235), (0, -0.87, 1.205), (0, -0.99, 1.195)], [0.135, 0.092, 0.058], SHIRT, H, 14, 6); tube(g, [(0, -0.68, 1.16), (0, -0.87, 1.155), (0, -0.98, 1.16)], [0.14, 0.09, 0.05], SKIN, H, 13, 6); ball(g, (0, -1.035, 1.215), (0.038, 0.025, 0.027), DARK, H, 9, 6); mouth(g, (0, -0.86, 1.155), (0.096, 0.165, 0.06), -12, 52, 6); eyes(g, c, r, 40, 3, 0.062, 26, SHIRT, 0.92); marks(g, [[globe(c, s * a, e) for a, e in ((12, 18), (26, 27), (46, 28))] for s in (1, -1)], 0.017, SKIN); cheeks(g, (0.19, -0.48), 0.24, 0.085, ((1.2, -0.1, 0.9, SKIN), (1.12, -0.4, 0.95, SKIN)))
        flank = (0, 0.18, 0.76)
        for s in (1, -1):
            earflap(g, s, (0.13, -0.42, 1.44), (0.185, -0.37, 1.6), (0.235, -0.29, 1.8), 0.1, HAIR, HAIR, SKIN); limb(g, s, "f", (0.17, -0.14, 0.78), (0.19, -0.13, 0.43), (0.19, -0.19), [0.155, 0.098, 0.082], SHIRT, (0.1, 0.138, 0.066), SHIRT, None, SKIN, 0.8); limb(g, s, "b", (0.155, 0.47, 0.74), (0.205, 0.58, 0.41), (0.195, 0.49), [0.19, 0.1, 0.078], SHIRT, (0.097, 0.134, 0.064), SHIRT, None, SKIN, 0.8)
            for y0, z0, k in ((-0.02, 0.8, 1.0), (0.2, 0.82, 0.8), (0.44, 0.76, 1.1), (0.52, 0.56, 0.8), (-0.14, 0.6, 0.8)): marks(g, [[(V(0, y0 + dy * k, z0 + dz * k), V(s, 0, 0)) for dy, dz in Z] for Z in (((-0.06, 0.1), (0.0, 0.04), (-0.02, -0.03), (0.03, -0.12)), ((0.09, 0.09), (0.05, 0.03), (0.0, -0.04)))], 0.02 * k, GOLD)
            for n, x, y, z in (("f", 0.19, -0.05, 0.46), ("b", 0.21, 0.63, 0.44)): [flame(g, (s * x, y, z - 0.07 * i), (s * 0.15, 1, 0.55), 0.19 - 0.03 * i, 0.05, (GOLD, SKIN)[i % 2], legb(s, n), (0, 0, 0.3), 0.5) for i in range(3)]
        marks(g, [[around(y + dy, 0.76, s * a) for a, dy in ((6, 0), (24, 0.05), (42, 0.02))] for y in (0.16, 0.32, 0.46) for s in (1, -1)], 0.018, GOLD); firecrest(g, -0.6, 1.47, 0.95)
        for ring, (n, y, z, R, L, w0) in enumerate(((13, -0.37, 1.22, 0.165, 0.38, 0.1), (14, -0.26, 1.09, 0.19, 0.43, 0.11), (14, -0.12, 1.0, 0.195, 0.42, 0.11), (10, 0.02, 0.96, 0.16, 0.32, 0.095))):  # surai api berlapis
            for i in range(n):
                a = 2 * math.pi * (i + 0.5 * (ring % 2)) / n
                if math.cos(a) < -0.5: continue
                flame(g, V(math.sin(a) * R, y, z + math.cos(a) * R * 0.85), V(math.sin(a) * 0.9, 0.85, math.cos(a) * 0.75 - 0.15), L, w0, (GOLD, ACCENT, GOLD, SHIRT)[(i + ring) % 4], B if ring else H, (0, 0.1, 0.25), 0.5)
        flametails(g, 1.42, 0.135, ((14, 1.05, 1), (-26, 0.98, 1), (52, 1.05, -1), (88, 1.0, -1), (-70, 0.95, 1)), (0.55, 0.8), (SKIN, GOLD)); finish(g, attach, 1.06, ((0.2, -0.64, 1.46), (0.5, -0.8, 0.5)), (0, -0.36, 1.1), 0.23, 34)
    make("flare_fox_3", 1.06, joints((0, 0.14, 0.74), (0, -0.38, 1.13), (0, -0.77, 1.29), (0.15, -0.41, 1.46), (0.17, -0.14, 0.72), (0.155, 0.48, 0.7), (0, 0.54, 0.8), (0, 0.87, 0.8)), firewolf)

    # ================================================================ AIR: Lutrin (berang-berang) - Selkara (anjing laut bercangkang) - Elasmora (naga laut)
    def grin(g, y, z, w0, w=H):
        """Mulut terbuka yang ceria."""
        ball(g, (0, y, z), (w0 * 0.62, w0 * 0.5, w0 * 0.34), PINK, w, 10, 7); g.tube([(-w0 * 1.1, y + w0 * 0.55, z + w0 * 0.42), (-w0 * 0.55, y - w0 * 0.22, z + w0 * 0.1), (0, y - w0 * 0.42, z + w0 * 0.24), (w0 * 0.55, y - w0 * 0.22, z + w0 * 0.1), (w0 * 1.1, y + w0 * 0.55, z + w0 * 0.42)], [0.004, 0.009, 0.007, 0.009, 0.004], DARK, w, 5)
    def finear(g, s, o, k, n=3, w=None):
        """Sirip telinga berselaput: jari-jari pendek dan selaput bening."""
        o = V(s * o[0], o[1], o[2]); w = w or ear(s); T = [o + V(s * 0.82 * math.cos(math.radians(a)), 0.5, math.sin(math.radians(a))) * k * L for a, L in ((62, 1.0), (22, 1.08), (-18, 0.85), (-50, 0.6))[:n + 1]]
        for a, b in zip(T, T[1:]): sheet(g, o, a, b, GLASS, w, 0.24, 5, 4, 0.008)
        for t in T: blade(g, [o, o.lerp(t, 0.5) + V(0, -0.012, 0), t], k * 0.1, 0.028, (0, -1, 0.2), SHIRT, w, 7, 5, (1.0, 0.9, 0.7, 0.4, 0.05))
    def paddlefoot(g, s, n, pts, w0, tip=SHIRT, claws=3):
        """Sirip renang: pangkal gemuk, telapak pipih berlekuk jari."""
        L = legb(s, n); P = [V(s * p[0], p[1], p[2]) for p in pts]; tube(g, P[:3], [w0 * 1.05, w0 * 0.82, w0 * 0.42], SHIRT, L, 12, 7); blade(g, P, w0 * 1.5, w0 * 0.42, (0, -0.2, 1), SHIRT, L, 12, 9, (0.45, 0.8, 1.05, 1.1, 0.62)); d = (P[-1] - P[-2]).normalized(); e = d.cross(V(0, 0, 1)).normalized()
        for k in range(claws): x = (k - (claws - 1) / 2) / max(1, (claws - 1) / 2); a = P[-2].lerp(P[-1], 0.45) + e * x * w0 * 0.55 + V(0, 0, w0 * 0.1); blade(g, [a, P[-1] + e * x * w0 * 0.95, P[-1] + d * w0 * (1.15 - 0.3 * abs(x)) + e * x * w0 * 1.15 - V(0, 0, 0.01)], w0 * (0.5 if tip == SHIRT else 0.62), w0 * 0.22, (0, -0.2, 1), tip, L, 8, 5, (0.6, 1.0, 1.0, 0.7, 0.2))
    def otter(g, attach):
        c, r = (0, -0.1, 0.9), (0.35, 0.315, 0.3); tube(g, [(0, 0.13, 0.2), (0, 0.08, 0.36), (0, 0.0, 0.55), (0, -0.05, 0.72)], [0.24, 0.27, 0.205, 0.175], SHIRT, B, 18, 8); ball(g, (0, -0.075, 0.37), (0.19, 0.205, 0.24), SKIN, B, 16, 12); fluff(g, (0, -0.09, 0.58), (0.15, 0.13, 0.13), 50, 0, 0.13, 0.055, SKIN, B, 1.1, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.19, 0.785), (0.3, 0.245, 0.17), SKIN, H, 20, 12); [ball(g, (s * 0.068, -0.4, 0.81), (0.095, 0.08, 0.07), SKIN, H, 13, 9) for s in (1, -1)]; ball(g, (0, -0.478, 0.86), (0.056, 0.032, 0.037), DARK, H, 10, 7); grin(g, -0.43, 0.755, 0.09); eyes(g, c, r, 36, 2, 0.09); blush(g, c, r, 58, -20); whisk(g, (0.14, -0.43, 0.82)); [patch(g, c, r, s * 22, 32, (0.036, 0.022), 0.012, WHITE, H, 0.004, s * -20) for s in (1, -1)]; cheeks(g, (0.27, -0.14), 0.13, 0.06, ((0.78, -0.3, 1.0, SHIRT), (0.7, -0.5, 1.0, SKIN)))
        for y, z, dy, L, w0 in ((-0.24, 1.15, 0.0, 0.21, 0.075), (-0.15, 1.17, 0.12, 0.27, 0.095), (-0.04, 1.17, 0.26, 0.23, 0.085)): blade(g, [(0, y, z - 0.03), (0, y + dy * 0.3, z + L * 0.5), (0, y + dy + 0.04, z + L * 0.92), (0, y + dy + 0.12, z + L * 0.86)], w0, w0 * 0.75, (1, 0, 0), GLASS, H, 11, 8, (0.75, 1.0, 1.0, 0.85, 0.35))
        flame(g, (0, -0.27, 1.17), (0, -0.7, -0.75), 0.15, 0.06, GLASS, H, (0, 0, 0.1), 0.5)
        for s in (1, -1):
            ball(g, (s * 0.31, -0.04, 1.06), (0.078, 0.05, 0.08), SHIRT, ear(s), 11, 8); g.ball((s * 0.325, -0.082, 1.06), (0.045, 0.02, 0.048), ACCENT, ear(s), 9, 6); L = legb(s, "f"); tube(g, [(s * 0.175, -0.02, 0.58), (s * 0.245, -0.1, 0.46), (s * 0.235, -0.22, 0.38)], [0.095, 0.08, 0.062], SHIRT, L, 12, 6); ball(g, (s * 0.225, -0.245, 0.36), (0.066, 0.068, 0.058), SHIRT, L, 10, 7); [g.ball((s * 0.225 + t * 0.036, -0.3, 0.34), (0.022, 0.03, 0.022), SHIRT, L, 7, 5) for t in (-1, 0, 1)]
            limb(g, s, "b", (0.15, 0.08, 0.26), (0.2, 0.0, 0.16), (0.195, -0.09), [0.155, 0.125, 0.1], SHIRT, (0.1, 0.15, 0.05), SHIRT, None, None); [ball(g, (s * 0.195 + t * 0.062, -0.27 - (0.02 if not t else 0), 0.04), (0.043, 0.05, 0.04), SHIRT, legb(s, "b"), 8, 6) for t in (-1, 0, 1)]
        T = tail(0.55); P = [(0, 0.2, 0.2), (0, 0.42, 0.15), (0, 0.64, 0.23), (0, 0.79, 0.44), (0, 0.88, 0.66)]; tube(g, P, [0.17, 0.145, 0.125, 0.11, 0.09], SHIRT, T, 14, 9); blade(g, [(0, 0.77, 0.42), (0, 0.86, 0.62), (0, 0.97, 0.82), (0, 1.12, 0.94)], 0.115, 0.1, (1, 0, 0), GLASS, {"tail2": 1}, 11, 8, (0.75, 1.05, 1.0, 0.6, 0.08)); finish(g, attach, 1.03, ((0.25, -0.28, 1.1), (0.5, -0.8, 0.5)), (0, -0.05, 0.665), 0.18, 6)
    make("aqua_drake_1", 1.03, joints((0, 0.08, 0.33), (0, -0.06, 0.68), (0, -0.4, 0.91), (0.29, -0.04, 1.02), (0.175, -0.03, 0.56), (0.15, 0.06, 0.25), (0, 0.24, 0.19), (0, 0.58, 0.2)), otter, swing=0.62, look=13)

    def seashell(g, c, r, tilt):
        """Cangkang batu laut: lempeng kristal toska dengan bingkai batu."""
        Q = Matrix.Rotation(math.radians(tilt), 3, "X"); c = V(*c); g.ball(c, tuple(x * 0.95 for x in r), STONE, B, 18, 12, Q)
        for i in range(16): a = 2 * math.pi * i / 16; rock(g, c + Q @ V(r[0] * 1.03 * math.sin(a), r[1] * 1.03 * math.cos(a), -r[2] * 0.12), (r[1] * 0.255, 0.07, 0.085), WOOD, B, 40 + i, 6, 4, Q @ Matrix.Rotation(-a, 3, "Z"), 0.03)
        for x, y, k in ((0, 0.02, 0.36), (0, 0.58, 0.32), (0, -0.56, 0.32), (0.56, 0.3, 0.33), (-0.56, 0.3, 0.33), (0.56, -0.3, 0.33), (-0.56, -0.3, 0.33), (0.4, 0.74, 0.24), (-0.4, 0.74, 0.24), (0.4, -0.74, 0.24), (-0.4, -0.74, 0.24), (0.84, 0, 0.26), (-0.84, 0, 0.26)): X, Y = x * r[0], y * r[1]; Z = r[2] * math.sqrt(max(0.05, 1 - x * x - y * y)); n = V(X / r[0] ** 2, Y / r[1] ** 2, Z / r[2] ** 2).normalized(); u = (V(1, 0, 0) - n * n.x).normalized(); v = n.cross(u); rock(g, c + Q @ V(X, Y, Z), (k * r[0] * 1.22, k * r[1] * 1.2, 0.05), LEAF if (x + y) * 10 % 2 < 1 else LEAF2, B, 3 + int(x * 9 + y * 4), 6, 3, Q @ Matrix((u, v, n)).transposed(), 0.04)
    def seal(g, attach):
        c, r = (0, -0.42, 1.02), (0.285, 0.29, 0.262); tube(g, [(0, 0.92, 0.17), (0, 0.62, 0.25), (0, 0.26, 0.36), (0, -0.06, 0.5), (0, -0.25, 0.71), (0, -0.35, 0.92)], [0.12, 0.21, 0.29, 0.285, 0.22, 0.195], SHIRT, B, 20, 13); tube(g, [(0, 0.24, 0.23), (0, -0.1, 0.37), (0, -0.29, 0.58), (0, -0.39, 0.84)], [0.21, 0.235, 0.18, 0.15], SKIN, B, 16, 9)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.52, 0.915), (0.238, 0.22, 0.142), SKIN, H, 18, 11); tube(g, [(0, -0.6, 0.955), (0, -0.74, 0.945)], [0.13, 0.095], SHIRT, H, 13, 4); [ball(g, (s * 0.055, -0.745, 0.925), (0.082, 0.085, 0.064), SKIN, H, 13, 9) for s in (1, -1)]; ball(g, (0, -0.835, 0.98), (0.048, 0.03, 0.032), HAIR, H, 10, 7); mouth(g, (0, -0.74, 0.92), (0.1, 0.11, 0.07), -20, 50, 7); eyes(g, c, r, 38, 3, 0.08, 8, SHIRT, 1.02); whisk(g, (0.12, -0.78, 0.93)); marks(g, [[globe(c, s * a, 30) for a in (18, 28, 40)] for s in (1, -1)], 0.012, ACCENT)
        for dy, L, w0 in ((0.0, 0.3, 0.075), (0.1, 0.22, 0.065), (-0.09, 0.17, 0.05)): blade(g, [(0, -0.46 + dy, 1.24), (0, -0.44 + dy, 1.24 + L * 0.5), (0, -0.36 + dy, 1.24 + L)], w0, w0 * 0.6, (1, 0, 0), ACCENT, H, 10, 7, (0.7, 1.0, 0.8, 0.45, 0.05))
        for s in (1, -1): finear(g, s, (0.245, -0.34, 1.05), 0.25); paddlefoot(g, s, "f", ((0.2, -0.1, 0.46), (0.33, -0.14, 0.27), (0.46, -0.22, 0.1), (0.58, -0.34, 0.05)), 0.125); paddlefoot(g, s, "b", ((0.09, 0.78, 0.18), (0.2, 0.92, 0.13), (0.3, 1.08, 0.075), (0.38, 1.24, 0.05)), 0.095)
        spots(g, [((0, -0.12, 0.42), (s, -0.25, dz), 0.03, 0.036) for s in (1, -1) for dz in (0.1, 0.4)], ACCENT); seashell(g, (0, 0.27, 0.6), (0.36, 0.45, 0.27), -30); g.apart = True; tube(g, [(0, 0.9, 0.17), (0, 1.02, 0.12), (0, 1.12, 0.1)], [0.1, 0.07, 0.03], SHIRT, tail(1.0), 10, 5); g.apart = False; finish(g, attach, 1.12, ((0.21, -0.55, 1.22), (0.5, -0.8, 0.5)), (0, -0.3, 0.815), 0.222, 34)
    make("aqua_drake_2", 1.12, joints((0, 0.14, 0.4), (0, -0.34, 0.88), (0, -0.67, 1.035), (0.25, -0.34, 1.05), (0.21, -0.11, 0.44), (0.1, 0.8, 0.17), (0, 0.9, 0.17), (0, 1.0, 0.13)), seal, swing=0.42, look=13)

    def elasmo(g, attach):
        c, r = (0, -0.75, 1.72), (0.185, 0.22, 0.165); N = [(0, 1.0, 0.27), (0, 0.62, 0.36), (0, 0.2, 0.43), (0, -0.16, 0.5), (0, -0.4, 0.74), (0, -0.47, 1.05), (0, -0.48, 1.34), (0, -0.56, 1.56), (0, -0.68, 1.68)]; tube(g, N, [0.13, 0.215, 0.275, 0.27, 0.195, 0.155, 0.135, 0.125, 0.125], SHIRT, B, 20, 22); tube(g, [(0, 0.5, 0.24), (0, 0.1, 0.27), (0, -0.24, 0.4), (0, -0.5, 0.72), (0, -0.565, 1.06), (0, -0.565, 1.34), (0, -0.63, 1.53)], [0.15, 0.2, 0.2, 0.145, 0.112, 0.095, 0.085], SKIN, B, 15, 15)
        ball(g, c, r, SHIRT, H, 24, 16); tube(g, [(0, -0.82, 1.7), (0, -0.98, 1.65), (0, -1.12, 1.62)], [0.135, 0.1, 0.066], SHIRT, H, 14, 6); tube(g, [(0, -0.8, 1.62), (0, -0.97, 1.585), (0, -1.1, 1.583)], [0.125, 0.09, 0.056], SKIN, H, 13, 6); [g.ball((s * 0.032, -1.175, 1.645), 0.011, DARK, H, 6, 4) for s in (1, -1)]; g.tube([(-0.112, -0.9, 1.61), (-0.064, -1.1, 1.588), (0, -1.165, 1.598), (0.064, -1.1, 1.588), (0.112, -0.9, 1.61)], [0.004, 0.009, 0.007, 0.009, 0.004], DARK, H, 5); eyes(g, c, r, 42, 4, 0.052, 26, SHIRT, 0.92)
        marks(g, [[((0, -0.45 + 0.02 * i, z + 0.1), V(math.sin(math.radians(a)), -math.cos(math.radians(a)), -0.25 - abs(a) * -0.004)) for a in (-46, -24, 0, 24, 46)] for i, z in enumerate((0.72, 0.84, 0.96, 1.08, 1.2, 1.32))], 0.009, GLASS)
        for s in (1, -1):
            for x, y, z, L, up, w0 in ((0.07, -0.7, 1.85, 0.42, 0.42, 0.055), (0.12, -0.66, 1.8, 0.33, 0.24, 0.045), (0.045, -0.82, 1.86, 0.2, 0.24, 0.032)): blade(g, [(s * x, y, z), (s * (x + 0.09), y + L * 0.5, z + up * 0.4), (s * (x + 0.13), y + L * 0.82, z + up * 0.78), (s * (x + 0.1), y + L * 0.92, z + up * 1.15)], w0, w0 * 0.85, (1, 0, 0.35), GLASS, ear(s), 9, 8, (0.95, 1.0, 0.75, 0.4, 0.03))
            finear(g, s, (0.15, -0.66, 1.68), 0.27); finear(g, s, (0.12, -0.55, 1.5), 0.17, 2, B)
            paddlefoot(g, s, "f", ((0.2, -0.12, 0.44), (0.38, -0.2, 0.27), (0.56, -0.34, 0.1), (0.72, -0.52, 0.045)), 0.135, GLASS); paddlefoot(g, s, "b", ((0.17, 0.52, 0.34), (0.33, 0.66, 0.21), (0.47, 0.84, 0.09), (0.58, 1.03, 0.045)), 0.11, GLASS)
            for L in (((0.05, 25), (0.16, 42), (0.28, 30), (0.4, 44), (0.54, 32)), ((0.16, 42), (0.14, 62), (0.26, 74)), ((0.4, 44), (0.38, 62), (0.5, 72)), ((0.28, 30), (0.3, 12)), ((-0.12, 40), (-0.02, 58), (-0.06, 76))): marks(g, [[around(y, 0.42, s * a) for y, a in L]], 0.013, GLASS)
            marks(g, [[((0, -0.42 - 0.05 * (z > 1), z), V(s, dy, 0)) for z, dy in ((0.8, 0.5), (0.92, 0.2), (1.02, 0.5), (1.16, 0.2), (1.28, 0.45), (1.42, 0.25))]], 0.011, GLASS)
            o = V(s * 0.16, 0.0, 0.66); W = wingb(s); wrist = V(s * 0.6, 0.1, 1.24); tips = [V(s * 1.46, 0.3, 1.66), V(s * 1.3, 0.4, 1.08), V(s * 0.96, 0.44, 0.78), V(s * 0.56, 0.42, 0.66)]
            for a, b in zip(tips, tips[1:] + [V(s * 0.2, 0.36, 0.6)]): sheet(g, wrist if a is not tips[3] else o.lerp(wrist, 0.45), a, b, GLASS, W, 0.2, 7, 6)
            sheet(g, o, wrist, tips[3], GLASS, W, 0.05); g.apart = True; tube(g, [o, o.lerp(wrist, 0.5) + V(s * 0.03, 0, -0.03), wrist], [0.1, 0.07, 0.055], SHIRT, W, 10, 7); g.apart = False
            for t in tips: blade(g, [wrist, wrist.lerp(t, 0.5) + V(0, -0.01, 0.06), t], 0.045 if t is tips[0] else 0.034, 0.03, (0, -1, 0.4), SHIRT, W, 7, 7, (1.0, 0.9, 0.75, 0.5, 0.04))
            blade(g, [wrist, wrist + V(s * -0.01, -0.02, 0.1), wrist + V(s * 0.05, -0.03, 0.2)], 0.035, 0.03, (0, -1, 0), GLASS, W, 7, 5, (1, 0.9, 0.7, 0.4, 0.03))
        T = tail(1.35); P = [(0, 0.95, 0.27), (0, 1.25, 0.19), (0, 1.56, 0.24), (0, 1.78, 0.45), (0, 1.86, 0.66)]; tube(g, P, [0.135, 0.11, 0.085, 0.065, 0.045], SHIRT, T, 13, 10)
        for a, b, w0 in (((0, 1.98, 0.92), (0, 1.86, 1.2), 0.12), ((0, 2.02, 0.76), (0, 2.22, 0.86), 0.09), ((0, 1.8, 0.8), (0, 1.62, 0.92), 0.075)): blade(g, [(0, 1.84, 0.58), a, b], w0, 0.024, (1, 0, 0), GLASS, {"tail2": 1}, 9, 8, (0.4, 0.95, 1.0, 0.6, 0.03), 0.5)
        for y, z, dy, dz, h in ((-0.32, 1.56, 1, 0.5, 0.15), (-0.32, 1.4, 1, 0.35, 0.16), (-0.3, 1.22, 1, 0.3, 0.16), (-0.27, 1.04, 1, 0.4, 0.16), (-0.18, 0.86, 1, 0.7, 0.17), (0.0, 0.73, 0.7, 1, 0.17), (0.2, 0.69, 0.7, 1, 0.17), (0.42, 0.62, 0.7, 1, 0.15), (0.64, 0.55, 0.7, 1, 0.13), (0.86, 0.45, 0.7, 1, 0.11), (1.08, 0.33, 0.7, 1, 0.09)): d = V(0, dy, dz).normalized(); o = V(0, y, z) - d * 0.05; blade(g, [o, o + d * h * 0.6 + V(0, 0.0, 0.02), o + d * h * 1.25 + V(0, 0.05, 0.03)], h * 0.42, 0.03, (1, 0, 0), GLASS, B, 8, 5, (1.0, 0.8, 0.5, 0.03))
        finish(g, attach, 1.0, ((0.14, -0.84, 1.86), (0.5, -0.8, 0.5)), (0, -0.48, 1.18), 0.158, 4)
    make("aqua_drake_3", 1.0, joints((0, 0.16, 0.44), (0, -0.6, 1.6), (0, -0.91, 1.73), (0.1, -0.68, 1.78), (0.21, -0.13, 0.42), (0.18, 0.54, 0.32), (0, 0.92, 0.28), (0, 1.35, 0.2), (0.16, 0.0, 0.66)), elasmo, swing=0.5, look=10)

    # ================================================================ DAUN: Tunara (kancil) - Kijora (kijang) - Sylvelk (elk)
    def antler(g, s, base, k, wide, leaves, flowers=()):
        """Tanduk ranting melebar ke samping, tiap ujungnya berdaun."""
        o = Vector(base); A = [o, o + V(s * 0.12 * wide, 0.02, 0.1) * k, o + V(s * 0.32 * wide, 0.05, 0.2) * k, o + V(s * 0.46 * wide, 0.04, 0.42) * k]; tube(g, A, [0.046 * k ** 0.5, 0.04 * k ** 0.5, 0.032, 0.014], WOOD, H, 9, 9); ends = [(A[3], V(s * 0.25, 0, 1))]
        for a, d in ((A[1].lerp(A[2], 0.3), V(s * 0.0, -0.03, 0.26)), (A[2], V(s * 0.24, 0.0, 0.06)), (A[2].lerp(A[3], 0.5), V(s * -0.1, 0.03, 0.17))): e = a + d * k; tube(g, [a, a.lerp(e, 0.5) + V(s * 0.012, 0, 0), e], [0.03, 0.024, 0.01], WOOD, H, 7, 5); ends.append((e, d.normalized()))
        for i, (e, d) in enumerate(ends):
            for j in range(leaves): a = (j - (leaves - 1) / 2) * 0.85; q = V(d.x * math.cos(a) + d.z * math.sin(a), 0.05, d.z * math.cos(a) - d.x * math.sin(a)); leaf(g, e - d * 0.03, e + q * 0.17 * k ** 0.5 * (1 if j == leaves // 2 else 0.78), 0.052, LEAF2 if (i + j) % 2 else LEAF, H, (0, -0.03, 0.01))
            if i in flowers: blossom(g, e + V(0, -0.06, -0.02), (0, -1, 0.3), 0.075, H)
    def deer_ear(g, s, o, k):
        o = V(s * o[0], o[1], o[2]); d = V(s * 0.95, 0.28, 0.22); blade(g, [o, o + d * k * 0.5 + V(0, 0, 0.02), o + d * k], k * 0.3, 0.034, (0, -1, 0.45), SHIRT, ear(s), 10, 8, (0.4, 0.95, 1.0, 0.6, 0.03)); f = V(0, -0.03, 0.005); blade(g, [o + d * k * 0.1 + f, o + d * k * 0.5 + f + V(0, 0, 0.018), o + d * k * 0.88 + f], k * 0.18, 0.022, (0, -1, 0.45), ACCENT, ear(s), 8, 7, (0.4, 0.95, 1.0, 0.6, 0.03))
    def hoof(g, s, n, hip, knee, foot, r, color, low, k):
        """Kaki ruminansia: jenjang, tumit tinggi, kuku belah."""
        L = legb(s, n); a, b, c = V(s * hip[0], hip[1], hip[2]), V(s * knee[0], knee[1], knee[2]), V(s * foot[0], foot[1], 0.1); tube(g, [a, b, c], r, color, L, 12, 8); ball(g, a, (r[0] * 1.05, r[0] * 1.25, r[0] * 1.3), color, L, 12, 8)
        if low is not None: tube(g, [b.lerp(c, 0.25), c], [r[1] * 1.08, r[2] * 1.15], low, L, 11, 4)
        for d in (-1, 1): g.tube([(s * foot[0] + d * 0.026 * k, foot[1] - 0.012, 0.115), (s * foot[0] + d * 0.032 * k, foot[1] - 0.045 * k, 0.0)], [r[2] * 0.8, r[2] * 1.05], HAIR, L, 9)
    def scut(g, y, z, k):
        """Ekor rusa: cokelat di luar, krem di dalam."""
        for x, dy, L, q in ((0, 0.0, 0.3, SHIRT), (0.03, 0.03, 0.27, SKIN), (-0.03, 0.03, 0.27, SKIN), (0, 0.055, 0.25, SKIN), (0.035, -0.02, 0.2, SHIRT), (-0.035, -0.02, 0.2, SHIRT)): flame(g, (x * k, y + dy * k, z), (x * 6, 0.62, 1), L * k, 0.068 * k, q, tail(y + 0.1), (0, -0.05, 0.2), 0.7)
    def fawnspots(g, zc, y0, y1, n, k, rows=((24, 0), (44, 0.5), (64, 0)), color=SKIN): spots(g, [(*around(y0 + (y1 - y0) * (i + o) / n, zc, s * a), 0.02 * k, 0.027 * k) for a, o in rows for i in range(n) for s in (1, -1)], color)
    def chev(g, attach):
        c, r = (0, -0.22, 0.83), (0.29, 0.28, 0.27); tube(g, [(0, -0.1, 0.47), (0, 0.06, 0.48), (0, 0.24, 0.48)], [0.165, 0.19, 0.175], SHIRT, B, 18, 8); tube(g, [(0, -0.09, 0.52), (0, -0.14, 0.62), (0, -0.17, 0.72)], [0.15, 0.13, 0.125], SHIRT, B, 13, 5); ball(g, (0, -0.15, 0.47), (0.115, 0.115, 0.17), SKIN, B, 14, 10); ball(g, (0, 0.1, 0.385), (0.115, 0.22, 0.11), SKIN, B, 13, 8)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.32, 0.715), (0.225, 0.185, 0.13), SKIN, H, 16, 10); ball(g, (0, -0.475, 0.745), (0.09, 0.085, 0.062), SKIN, H, 13, 9); ball(g, (0, -0.56, 0.785), (0.034, 0.02, 0.022), DARK, H, 9, 6); mouth(g, (0, -0.47, 0.745), (0.095, 0.095, 0.064), -14, 44, 9); g.paint += [((s * 0.17, -0.42, 0.82), (0.14, 0.2, 0.15), SKIN) for s in (1, -1)]; eyes(g, c, r, 38, 0, 0.092); blush(g, c, r, 60, -20); [flame(g, (x, -0.24, 1.07), (x * 6 + 0.3, -0.1, 0.8), L, 0.048, SHIRT, H, (0.3, -0.2, -0.3)) for x, L in ((0, 0.13), (0.05, 0.12), (-0.05, 0.12))]; cheeks(g, (0.23, -0.18), 0.11, 0.05, ((0.74, -0.3, 1.0, SHIRT), (0.68, -0.5, 0.9, SKIN)))
        for s in (1, -1):
            earflap(g, s, (0.2, -0.12, 0.98), (0.35, -0.06, 1.12), (0.45, 0.0, 1.27), 0.12, PINK, HAIR, None, (0.5, 0.95, 1.0, 0.7, 0.12))
            o = V(s * 0.09, -0.18, 1.06); m = o + V(s * 0.03, 0.0, 0.13); g.tube(smooth([o, m, m + V(s * -0.035, 0.01, 0.16)], 8), [0.03, 0.03, 0.03, 0.034, 0.042, 0.047, 0.04, 0.012], LEAF2, H, 9); g.tube(smooth([m - V(0, 0, 0.02), m + V(s * 0.06, 0, 0.05), m + V(s * 0.09, 0, 0.13)], 7), [0.024, 0.026, 0.03, 0.036, 0.038, 0.032, 0.01], LEAF2, H, 9)
            hoof(g, s, "f", (0.095, -0.09, 0.44), (0.1, -0.09, 0.25), (0.1, -0.1), [0.078, 0.052, 0.042], SHIRT, SKIN, 0.85); hoof(g, s, "b", (0.11, 0.24, 0.45), (0.12, 0.31, 0.26), (0.115, 0.26), [0.115, 0.056, 0.042], SHIRT, SKIN, 0.85)
        fawnspots(g, 0.48, 0.0, 0.34, 4, 1.0); spots(g, [(*globe(c, az, el), 0.018, 0.024) for az, el in ((168, 50), (190, 58), (176, 32), (198, 36))], SKIN); scut(g, 0.36, 0.55, 0.95); finish(g, attach, 1.12, ((0.19, -0.36, 1.03), (0.6, -0.7, 0.5)), (0, -0.13, 0.63), 0.148, 16)
    make("leaf_guardian_1", 1.12, joints((0, 0.1, 0.47), (0, -0.15, 0.68), (0, -0.46, 0.83), (0.2, -0.11, 0.98), (0.095, -0.09, 0.42), (0.11, 0.25, 0.43), (0, 0.35, 0.54), (0, 0.45, 0.6)), chev, look=15, swing=1.2)

    def leafring(g, c, R, L, w0, rows, w=B, front=0.0, gap=-2.0):
        """Kerah daun yang tersusun seperti genting."""
        for j, (dz, k, n) in enumerate(rows):
            for i in range(n):
                a = 2 * math.pi * (i + 0.5 * (j % 2)) / n; f = max(0, -math.cos(a)); d = V(math.sin(a), math.cos(a) * 0.95, 0)
                if math.cos(a) < gap: continue
                o = V(c[0], c[1], c[2] + dz) + V(d.x * R[0], d.y * R[1], -0.1 * f * k + math.cos(a) * 0.05); leaf(g, o, o + V(d.x * 0.42, d.y * 0.42, -0.95) * L * (k + front * f), w0, (LEAF, LEAF2)[(i + j) % 2], w, d * 0.045, d)
    def cervid(K, top):
        def build(g, attach):
            w = 1.3 if top else 1.0; L0 = 0.98 if top else 0.86; c, r = ((0, -0.54, 1.62), (0.185, 0.215, 0.18)) if top else ((0, -0.42, 1.36), (0.205, 0.22, 0.195)); y, z = c[1], c[2]
            ball(g, (0, 0.2, L0), (0.165 * w, 0.39, 0.18 * w), SHIRT, B, 18, 12); ball(g, (0, -0.12, L0 + 0.02), (0.17 * w, 0.2 * w, 0.21 * w), SHIRT, B, 16, 11); ball(g, (0, 0.05, L0 - 0.1 * w), (0.115 * w, 0.32, 0.105 * w), SKIN, B, 13, 8); tube(g, [(0, -0.14, L0 + 0.08), (0, y * 0.6, L0 + 0.27), (0, y * 0.8, z - 0.12)], [0.165 * w, 0.118 * w, 0.108 * w], SHIRT, B, 13, 7); tube(g, [(0, -0.24 * w, L0 + 0.0), (0, y * 0.76, L0 + 0.2), (0, y * 0.93, z - 0.15)], [0.115 * w, 0.085 * w, 0.075 * w], SKIN, B, 12, 6)
            ball(g, c, r, SHIRT, H, 24, 16); m = 0.0 if not top else -0.05; g.paint += [((s * 0.12, y - 0.18, z - 0.01), (0.1, 0.18, 0.11 if not top else 0.085), SKIN) for s in (1, -1)]; ball(g, (0, y - 0.07, z - 0.1), (0.15, 0.15, 0.09), SKIN, H, 14, 9); tube(g, [(0, y - 0.12, z - 0.05), (0, y - 0.24 + m, z - 0.08), (0, y - 0.33 + m * 1.6, z - 0.09)], [0.122, 0.085, 0.058], SHIRT if top else SKIN, H, 13, 6)
            if top: tube(g, [(0, y - 0.1, z - 0.095), (0, y - 0.28, z - 0.115), (0, y - 0.4, z - 0.115)], [0.115, 0.082, 0.052], SKIN, H, 13, 6)
            ball(g, (0, y - 0.375 + m * 1.75, z - 0.07), (0.036, 0.024, 0.026), DARK, H, 9, 6); mouth(g, (0, y - 0.26 + m * 1.2, z - 0.1), (0.086, 0.12, 0.058), -16, 46, 6); eyes(g, c, r, 42, 3, 0.064 if not top else 0.05, 0 if not top else 16, SHIRT, 1.02 if not top else 0.95)
            for i in range(7): a = (i - 3) * 0.55; leaf(g, (0, y - 0.02, z + r[2] - 0.02), (0.16 * math.sin(a), y - 0.02 - 0.17 * math.cos(a), z + r[2] + 0.02 - 0.05 * math.cos(a)), 0.045, (LEAF2, LEAF)[i % 2], H, (0, 0, 0.06), (0, -0.4, 1))
            for s in (1, -1):
                earflap(g, s, (0.14, y + 0.07, z + 0.09), (0.25, y + 0.11, z + 0.17), (0.35, y + 0.17, z + 0.26), 0.085, PINK, HAIR, SKIN, (0.45, 0.95, 1.0, 0.7, 0.08)); q = 1.25 if top else 1.0
                if not top: antler(g, s, (s * 0.07, y + 0.04, z + 0.16), 1.0, 0.72, 2, ()); [blossom(g, V(s * x, y + 0.02, z + h), (s * 0.2, -1, 0.3), b, H, PINK) for x, h, b in ((0.34, 0.52, 0.085), (0.2, 0.34, 0.07), (0.1, 0.42, 0.055))]
                else:
                    A = [V(s * 0.07, y + 0.05, z + 0.15), V(s * 0.24, y + 0.12, z + 0.32), V(s * 0.46, y + 0.2, z + 0.5), V(s * 0.56, y + 0.22, z + 0.78), V(s * 0.42, y + 0.2, z + 1.04)]; Q = smooth(A, 13); g.tube(Q, [lerp([0.062, 0.056, 0.046, 0.032, 0.008], i / 12) for i in range(13)], WOOD, H, 9)
                    for i, (k, d) in enumerate(((2, (0.0, -0.2, 0.2)), (4, (0.2, -0.12, 0.1)), (6, (0.22, -0.08, 0.2)), (8, (0.2, -0.04, 0.24)), (5, (-0.08, -0.05, 0.3)), (9, (-0.14, -0.05, 0.24)))): o = Q[k]; e = o + V(s * d[0], d[1], d[2]); tube(g, [o, o.lerp(e, 0.5) + V(s * 0.02, -0.02, -0.02), e], [0.036, 0.028, 0.008], WOOD, H, 8, 6); blossom(g, o.lerp(e, 0.7) + V(0, -0.045, 0), (0, -1, 0.3), 0.075, H, PINK); leaf(g, o.lerp(e, 0.35), o.lerp(e, 0.35) + V(s * (0.1 if i % 2 else -0.08), -0.02, 0.14), 0.04, LEAF2, H)
                hoof(g, s, "f", (0.11 * q, -0.13, L0 - 0.05), (0.12 * q, -0.11, L0 * 0.5), (0.12 * q, -0.14), [0.098 * q, 0.056 * q, 0.044 * q], SHIRT, SKIN, 1.05 * q); hoof(g, s, "b", (0.115 * q, 0.44, L0 - 0.02), (0.145 * q, 0.56, L0 * 0.53), (0.13 * q, 0.47), [0.15 * q, 0.062 * q, 0.045 * q], SHIRT, SKIN, 1.05 * q)
                if top: [leaf(g, (s * 0.16, yy, 0.2), (s * 0.2, yy + 0.09, 0.33), 0.035, (LEAF, LEAF2)[i], legb(s, n), (s * 0.03, 0.02, 0)) for n, yy in (("f", -0.06), ("b", 0.54)) for i in range(2)]
            fawnspots(g, L0, 0.02 if not top else 0.12, 0.5, 5 if not top else 4, 1.05 if not top else 1.2, ((22, 0), (40, 0.5), (58, 0)) if not top else ((46, 0), (64, 0.5), (80, 0)), SKIN if not top else GOLD)
            if not top: leafring(g, (0, y * 0.5, L0 + 0.27), (0.125, 0.125), 0.17, 0.07, ((0.05, 0.8, 11), (0.0, 1.0, 12), (-0.055, 1.05, 12)), B, 0.7); scut(g, 0.55, L0 + 0.08, 1.05)
            else:
                bib(g, -0.33, 1.28, 0.95, SKIN, 4, 1.4); leafring(g, (0, -0.24, 1.18), (0.2, 0.17), 0.3, 0.09, ((0.1, 0.8, 12), (0.0, 1.0, 13), (-0.1, 1.05, 13)), B, 0.35, -0.72)
                for i in range(9):  # surai daun dari kepala sampai pinggul
                    t = i / 8; o = V(0, y + 0.13, z + 0.12).lerp(V(0, 0.02, L0 + 0.24), t); [leaf(g, o + V(x * (0.7 + t), 0, -abs(x) * 0.35), o + V(x * (1.6 + 2 * t), 0.16, -0.13 - abs(x)), 0.075, (LEAF, LEAF2)[(i + k) % 2], H if t < 0.12 else B, V(x * 0.3, 0.05, 0.02), (x * 5, 0.7, 0.5)) for k, x in enumerate((0, 0.1, -0.1) if i % 2 else (0.05, -0.05, 0.14, -0.14))]
                for i in range(7): o = V(0, 0.02 + 0.085 * i, L0 + 0.23 - 0.004 * i); [leaf(g, o + V(x * 0.4, 0, -abs(x) * 0.1), o + V(x * 1.35, 0.15, -abs(x) * 0.5 - 0.01), 0.085, (LEAF, LEAF2)[(i + k) % 2], B, (0, 0, 0.05), (x * 2, -0.2, 1)) for k, x in enumerate((0, 0.13, -0.13))]
                for s in (1, -1):
                    W = wingb(s); o = V(s * 0.17, 0.0, L0 + 0.22); wing(g, s, o, 1.2, 0.72, (LEAF, LEAF2, LEAF, LEAF2), ((8, 1.0), (8, 0.9), (6, 0.6), (5, 0.36)), LEAF, 0.12, 0.2)
                    for k, (t, b) in enumerate(((0.3, 0.06), (0.46, 0.085), (0.6, 0.07), (0.76, 0.105), (0.95, 0.11))): p = smooth([o, o + V(s * 0.41, 0.06, 0.36), o + V(s * 0.74, 0.12, 0.62)], 9)[min(8, round(t * 8))]; [blossom(g, p + V(s * 0.03, yy, -0.05), (s * 0.15, yy * 9, 0.25), b, W, PINK) for yy in (-0.095, 0.11)]
                T = tail(1.0); P = [V(0, 0.46, L0 + 0.02), V(0, 0.78, L0 - 0.14), V(0, 1.14, L0 - 0.4), V(0, 1.52, L0 - 0.44), V(0, 1.8, L0 - 0.2), V(0, 1.84, L0 + 0.14)]; g.tube(smooth(P, 16), [lerp([0.18, 0.155, 0.125, 0.095, 0.07, 0.035], i / 15) for i in range(16)], LEAF, T, 11); g.tube([p + V(0, -0.02 - 0.03 * i / 13, -0.042) for i, p in enumerate(smooth(P[:5], 14))], [lerp([0.155, 0.13, 0.1, 0.075, 0.045], i / 13) for i in range(14)], SKIN, T, 10); Q = smooth(P, 18)
                for i in range(0, 16): t = i / 17; d = (Q[i + 1] - Q[max(0, i - 1)]).normalized(); n = V(0, -d.z, d.y); r0 = lerp([0.18, 0.155, 0.125, 0.095, 0.07, 0.035], t); [leaf(g, Q[i] + n * r0 * (0.85 if not x else 0.5) + V(x * r0 * 0.85, 0, 0), Q[i] + n * (r0 * (1.0 if not x else 0.35) + 0.045) + V(x * r0 * 1.35, 0, 0) + d * 0.19, 0.095 - 0.045 * t, (LEAF2, LEAF)[(i + k) % 2], T, n * 0.03, n + V(x * 1.3, 0, 0)) for k, x in enumerate((0,) if i % 2 else (1, -1))]
                for a, L, q2 in ((0, 0.42, LEAF2), (0.7, 0.33, LEAF), (-0.7, 0.33, LEAF), (1.3, 0.22, LEAF2), (-1.3, 0.22, LEAF2)): leaf(g, P[5] - V(0, 0, 0.04), P[5] + V(math.sin(a) * L * 0.5, math.sin(a) * L * 0.8, math.cos(a) * L), 0.13 if abs(a) < 1 else 0.09, q2, {"tail2": 1}, (0, 0, 0.02), (1, -0.6, 0))
                [blossom(g, P[5] + V(s * 0.06, 0.02, h), (s, 0, 0.2), 0.075, {"tail2": 1}, PINK) for s in (1, -1) for h in (0.06, 0.18)]
            finish(g, attach, K, ((0.15, y - 0.1, z + 0.15), (0.6, -0.7, 0.5)), (0, y * 0.66, L0 + 0.32), 0.14 * (1.3 if top else 1), 28)
        L0 = 0.98 if top else 0.86; y, z = (-0.54, 1.62) if top else (-0.42, 1.36); make(f"leaf_guardian_{3 if top else 2}", K, joints((0, 0.14, L0 - 0.02), (0, y * 0.8, z - 0.14), (0, y - 0.18, z + 0.01), (0.14, y + 0.08, z + 0.1), (0.12 if not top else 0.145, -0.13, L0 - 0.08), (0.12 if not top else 0.15, 0.44, L0 - 0.06), (0, 0.52, L0 + 0.08), (0, 0.72 if not top else 1.0, L0 + 0.14 if not top else 0.68), *(((0.17, 0.0, L0 + 0.22),) if top else ())), build, swing=0.95 if not top else 0.8)
    cervid(0.98, False); cervid(1.0, True)

    # ================================================================ LISTRIK: Voltki (kucing pasir) - Caravolt (caracal) - Voltaris (cheetah)
    def zbolt(g, a, b, w0, w, color, core, s):
        """Satu bulu petir dari a ke b: pita bersudut tajam dengan inti neon di kedua sisinya."""
        a, b = Vector(a), Vector(b); u = b - a; L = u.length; u = u / L; f = V(s * 0.25, -1, 0.15); f = (f - u * f.dot(u)).normalized(); n = u.cross(f)
        for col, k, t in ((color, 1.0, 0.026), (core, 0.4, 0.038)):
            rows = []
            for x, y, q in ((0.0, 0.0, 0.5), (0.34, 0.5, 0.95), (0.27, -0.35, 0.95), (0.64, 0.4, 0.8), (0.57, -0.3, 0.7), (1.0, 0.1, 0.02)): c = a + u * (x * L) + n * (y * w0); e = (n * 0.9 - u * 0.42) * (q * w0 * k); h = f * (t if q > 0.1 else 0.006); rows.append([c - e - h, c - e + h, c + e + h, c + e - h])
            k0 = len(g.f); g.grid(rows, col, w, cap0=sum(rows[0], V(0, 0, 0)) / 4, cap1=sum(rows[-1], V(0, 0, 0)) / 4); g.flat.update(range(k0, len(g.f)))
    def catface(g, y, z, k, nose=PINK):
        for s in (1, -1): ball(g, (s * 0.06 * k, y, z), (0.082 * k, 0.062 * k, 0.058 * k), SKIN, H, 12, 9); [g.tube([(s * 0.1 * k, y - 0.03 * k, z + 0.01 - 0.022 * j), (s * 0.27 * k, y - 0.01 * k, z + 0.03 - 0.045 * j)], [0.005, 0.002], DARK, H, 4) for j in range(3)]
        ball(g, (0, y + 0.02 * k, z - 0.045 * k), (0.075 * k, 0.055 * k, 0.04 * k), SKIN, H, 10, 7); blade(g, [(0, y - 0.048 * k, z + 0.062 * k), (0, y - 0.05 * k, z + 0.04 * k), (0, y - 0.045 * k, z + 0.018 * k)], 0.036 * k, 0.022 * k, (0, -1, 0), nose, H, 8, 4, (1, 0.9, 0.5, 0.1)); g.tube([(-0.075 * k, y - 0.045 * k, z - 0.035 * k), (-0.035 * k, y - 0.062 * k, z - 0.048 * k), (0, y - 0.05 * k, z - 0.012 * k), (0.035 * k, y - 0.062 * k, z - 0.048 * k), (0.075 * k, y - 0.045 * k, z - 0.035 * k)], [0.004, 0.008, 0.008, 0.008, 0.004], DARK, H, 5)
    def sandcat(g, attach):
        c, r = (0, -0.18, 0.77), (0.35, 0.29, 0.275); ball(g, (0, 0.1, 0.355), (0.175, 0.26, 0.17), SHIRT, B, 18, 12); ball(g, (0, -0.09, 0.39), (0.15, 0.15, 0.18), SHIRT, B, 14, 10); ball(g, (0, -0.145, 0.38), (0.11, 0.115, 0.16), SKIN, B, 13, 9); fluff(g, (0, -0.1, 0.44), (0.14, 0.14, 0.12), 52, -4, 0.14, 0.058, SKIN, B, 1.0, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.265, 0.665), (0.285, 0.21, 0.15), SKIN, H, 20, 12); catface(g, -0.44, 0.695, 0.92, PINK); eyes(g, c, r, 34, 1, 0.092); [flame(g, (x, -0.2, 1.02), (x * 5, 0.3, 1), L, 0.045, SHIRT, H, (0, 0.3, 0.1)) for x, L in ((0, 0.14), (0.045, 0.1), (-0.045, 0.1))]
        marks(g, [[globe(c, x + dx, e) for dx, e in ((0, 34), (0, 46), (-x * 0.3, 60))] for x in (-20, 0, 20)] + [[globe(c, s * a, e) for a, e in L] for s in (1, -1) for L in (((62, 2), (74, -2), (88, -2)), ((60, -14), (72, -20), (84, -22)))], 0.021, HAIR); marks(g, [[around(y + dy, 0.36, s * a) for a, dy in ((8, 0), (30, 0.03), (54, 0.02))] for y in (0.1, 0.19, 0.28) for s in (1, -1)], 0.018, HAIR); spots(g, [(*globe(c, s * 20, 26), 0.02, 0.014) for s in (1, -1)], SKIN)
        for s in (1, -1):
            cheeks(g, (0.29, -0.14), 0.16, 0.07, ((0.72, -0.1, 0.9, SHIRT), (0.64, -0.4, 1.0, SKIN))) if s > 0 else None; earflap(g, s, (0.2, -0.09, 0.94), (0.3, -0.05, 1.13), (0.385, 0.01, 1.34), 0.155, PINK, HAIR, SKIN, (0.9, 1.0, 0.8, 0.45, 0.06)); blade(g, [(s * 0.337, -0.045, 1.22), (s * 0.36, -0.03, 1.28), (s * 0.39, 0.0, 1.36)], 0.075, 0.05, (s * 0.5, -1, 0.15), HAIR, ear(s), 9, 5, (0.8, 0.8, 0.5, 0.06))
            limb(g, s, "f", (0.11, -0.08, 0.34), (0.125, -0.1, 0.2), (0.125, -0.11), [0.09, 0.076, 0.07], SHIRT, (0.082, 0.1, 0.055), SKIN, SKIN, SKIN, 1.7); limb(g, s, "b", (0.12, 0.23, 0.34), (0.14, 0.27, 0.2), (0.14, 0.24), [0.12, 0.084, 0.07], SHIRT, (0.082, 0.102, 0.055), SKIN, SKIN, SKIN, 1.7)
            for n, x, y in (("f", 0.122, -0.1), ("b", 0.14, 0.262)): marks(g, [[((s * x, y, zz + 0.012 * (k % 2)), V(math.sin(math.radians(a)), -math.cos(math.radians(a)), 0)) for k, a in enumerate((s * 20, s * 55, s * 90, s * 125))] for zz in (0.24, 0.185)], 0.016, HAIR, 0.5, legb(s, n))
        T = tail(0.5); g.apart = True; tube(g, [(0, 0.3, 0.4), (0, 0.4, 0.43), (0, 0.48, 0.5)], [0.042, 0.04, 0.042], ACCENT, T, 9, 4); g.apart = False; C = ((0.44, 0.43), (0.62, 0.62), (0.54, 0.7), (0.8, 0.9), (0.7, 0.99), (1.08, 1.34)); D = (0.62, -0.78)
        for col, k, e in ((GOLD, 1.0, 0.032), (GLASS, 0.26, 0.04)):
            rows = [[V(q, yy - D[0] * h * k * 1, zz - D[1] * h * k) if p < 0 else V(q, yy + D[0] * h * k, zz + D[1] * h * k) for p, q in ((-1, -e), (-1, e), (1, e), (1, -e))] for (yy, zz), h in zip(C, (0.045, 0.085, 0.1, 0.13, 0.15, 0.006))]; k0 = len(g.f); g.grid(rows, col, T, cap0=sum(rows[0], V(0, 0, 0)) / 4, cap1=sum(rows[-1], V(0, 0, 0)) / 4); g.flat.update(range(k0, len(g.f)))
        finish(g, attach, 1.08, ((0.22, -0.34, 0.99), (0.5, -0.8, 0.5)), (0, -0.09, 0.545), 0.15, 8)
    make("volt_lynx_1", 1.08, joints((0, 0.09, 0.36), (0, -0.1, 0.57), (0, -0.44, 0.78), (0.21, -0.08, 0.95), (0.11, -0.08, 0.32), (0.12, 0.24, 0.32), (0, 0.3, 0.4), (0, 0.5, 0.52)), sandcat, look=16, swing=1.2)

    def cat(K, top):
        def build(g, attach):
            c, r = ((0, -0.62, 1.15), (0.205, 0.22, 0.185)) if top else ((0, -0.45, 1.1), (0.22, 0.225, 0.195)); L0 = 0.84 if top else 0.74; y, z = c[1], c[2]
            tube(g, [(0, 0.54, L0), (0, 0.32, L0 + 0.01), (0, 0.1, L0 - 0.02), (0, -0.12, L0 - 0.01), (0, -0.27, L0 + 0.06)], [0.15, 0.158, 0.158, 0.19 if not top else 0.225, 0.15], SHIRT, B, 18, 11); tube(g, [(0, -0.16, L0 + 0.07), (0, y * 0.7, L0 + 0.17), (0, y * 0.88, z - 0.08)], [0.175, 0.14, 0.13], SHIRT, B, 13, 6); tube(g, [(0, 0.3, L0 - 0.11), (0, -0.14, L0 - 0.11), (0, -0.33, L0 + 0.05), (0, y * 0.88, z - 0.17)], [0.1, 0.135, 0.11, 0.085], SKIN, B, 13, 9); fluff(g, (0, -0.28, L0 + 0.12), (0.13, 0.12, 0.15), 52, 5, 0.19, 0.068, SKIN, B, 1.1, 6); fluff(g, (0, -0.27, L0 + 0.02), (0.12, 0.12, 0.14), 36, 5, 0.18, 0.065, SKIN, B, 1.2, 4)
            ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, y - 0.08, z - 0.08), (0.17, 0.165, 0.1), SKIN, H, 16, 10); m = 0.03 if top else 0.0; tube(g, [(0, y - 0.12, z - 0.025), (0, y - 0.2 - m, z - 0.04)], [0.12, 0.095], SHIRT, H, 12, 4); catface(g, y - 0.235 - m, z - 0.055, 0.86, HAIR if top else PINK); eyes(g, c, r, 38, 4, 0.06, 18 if not top else 28, SHIRT, 0.95); cheeks(g, (0.165, y + 0.04), 0.17, 0.065, ((z - 0.05, -0.2, 0.9, SHIRT), (z - 0.11, -0.5, 1.0, SKIN)))
            bc = L0
            for s in (1, -1):
                g.paint.append(((s * 0.1, y - 0.18, z + 0.05), (0.05, 0.08, 0.035), SKIN))
                if top:  # garis air mata, telinga bulat kecil
                    marks(g, [[globe(c, s * a, e) for a, e in ((26, -6), (22, -20), (25, -34), (30, -44))]], 0.014, HAIR); earflap(g, s, (0.13, y + 0.06, z + 0.13), (0.185, y + 0.09, z + 0.21), (0.225, y + 0.13, z + 0.29), 0.078, SKIN, HAIR, None, (0.95, 1.0, 0.9, 0.6, 0.15))
                else:
                    earflap(g, s, (0.115, y + 0.07, z + 0.14), (0.175, y + 0.1, z + 0.31), (0.225, y + 0.16, z + 0.51), 0.092, PINK, HAIR, SKIN, (0.95, 1.0, 0.8, 0.45, 0.06)); t = V(s * 0.225, y + 0.16, z + 0.47)
                    for x, L in ((0.0, 0.26), (0.35, 0.2), (-0.3, 0.17)): flame(g, t, (s * (0.2 + x), 0.25, 1), L, 0.024, HAIR, ear(s), (s * -0.3, 0.2, 0.1))
                    p = V(s * 0.19, y + 0.155, z + 0.33); zbolt(g, p, p + V(s * 0.035, 0.03, 0.14), 0.045, ear(s), GOLD, WHITE, s); marks(g, [[globe(c, s * a, e) for a, e in L] for L in (((50, 8), (64, 8), (80, 4)), ((48, -8), (62, -14), (76, -16)))], 0.014, HAIR)
                toe = HAIR if top else SKIN; limb(g, s, "f", (0.125, -0.14, L0 - 0.02), (0.13, -0.12, 0.4), (0.13, -0.17), [0.112 if not top else 0.125, 0.066, 0.056], SHIRT, (0.078, 0.112, 0.054), SKIN if not top else SHIRT, SKIN if not top else SHIRT, toe, 1.4); limb(g, s, "b", (0.125, 0.48, L0), (0.16, 0.6, 0.41), (0.145, 0.49), [0.165, 0.072, 0.056], SHIRT, (0.078, 0.112, 0.053), SKIN if not top else SHIRT, SKIN if not top else SHIRT, toe, 1.4)
            marks(g, [[globe(c, x, e) for e in (26, 42, 60, 80)] for x in ((-24, -9, 9, 24) if not top else ())], 0.014, HAIR)
            if not top:
                S = [[around(yy + dy, bc, s * a) for a, dy in Z] for s in (1, -1) for yy, Z in ((-0.12, ((10, 0), (30, 0.04), (38, -0.01), (62, 0.05))), (0.02, ((8, 0), (28, 0.05), (36, -0.01), (58, 0.04), (66, 0.0), (86, 0.05))), (0.16, ((8, 0), (30, 0.04), (38, 0.0), (64, 0.05))), (0.3, ((8, 0), (28, 0.05), (36, 0.0), (60, 0.05), (68, 0.01), (88, 0.06))), (0.44, ((8, 0), (30, 0.05), (52, 0.04))))]
                marks(g, S, 0.034, GOLD, 0.62); marks(g, S, 0.026, HAIR, 0.1)
                for s in (1, -1): Z = [[((0, yy + dy, zz + dz), V(s, 0, 0)) for dy, dz in ((-0.03, 0.09), (0.03, 0.03), (-0.02, 0.0), (0.04, -0.09))] for yy, zz in ((-0.13, 0.62), (0.5, 0.66), (0.57, 0.5))]; marks(g, Z, 0.028, GOLD, 0.62); marks(g, Z, 0.02, HAIR, 0.1)
            else:
                R = random.Random(7); marks(g, [[around(yy + dy, bc, s * a) for a, dy in ((6, 0), (20, 0.05), (36, 0.03))] for s in (1, -1) for yy in (-0.08, 0.04, 0.16, 0.28, 0.4, 0.5)], 0.021, HAIR)
                spots(g, [((0, yy + R.uniform(-0.02, 0.02) + 0.045 * (j % 2), zz), V(s, 0, 0.12), 0.019 + R.random() * 0.007, 0.028 + R.random() * 0.01) for s in (1, -1) for j, zz in enumerate((L0 + 0.06, L0 - 0.02, L0 - 0.1)) for yy in (-0.2, -0.1, 0.0, 0.1, 0.2, 0.3, 0.4, 0.5)] + [((s * 0.13, yy, zz), V(s, -0.35 + 0.5 * (k % 2), 0), 0.015, 0.022) for s in (1, -1) for yy, base in ((-0.13, 0.62), (0.56, 0.6)) for k, zz in enumerate((base, base - 0.09, base - 0.18, base - 0.27))], HAIR); spots(g, [(*globe(c, s * a, e), 0.011, 0.015) for s in (1, -1) for a, e in ((14, 34), (26, 42), (10, 50), (62, 12), (70, 0), (58, 26))], HAIR); spots(g, [((0, y * 0.75 + 0.02 * k, L0 + 0.17 + 0.06 * k), V(s, 0.15, 0.1), 0.017, 0.026) for s in (1, -1) for k in range(3)], HAIR)
                for i in range(14): t = i / 13; yy = y - 0.05 + (0.12 - y) * t; zz = z + 0.17 - (z + 0.17 - L0 - 0.19) * min(1, t * 1.15); L = 0.44 * (1 - 0.45 * t); [flame(g, (x, yy, zz - abs(x) * 0.35), (x * 5, 0.85, 1 - 0.2 * t), L * (1 - abs(x) * 1.8), 0.072, q2, H if t < 0.25 else B, (0, 0.12 if i % 2 else 0.35, 0.05), 0.45, 6, 5) for x, q2 in ((0, GOLD), (0.07, GOLD if i % 2 else SKIN), (-0.07, GOLD if i % 2 else SKIN))]
                for s in (1, -1):  # busur listrik yang menari di sekitar badan
                    for A in (((0.25, -0.05, 1.05), (0.33, 0.08, 1.12), (0.27, 0.14, 1.0), (0.38, 0.28, 1.06), (0.3, 0.36, 0.94), (0.36, 0.5, 0.98)), ((0.27, -0.2, 0.86), (0.34, -0.1, 0.76), (0.27, -0.05, 0.7), (0.36, 0.1, 0.62), (0.29, 0.18, 0.58)), ((0.24, 0.4, 0.8), (0.33, 0.5, 0.72), (0.27, 0.56, 0.62), (0.36, 0.66, 0.5), (0.27, 0.7, 0.4)), ((0.22, -0.22, 0.5), (0.3, -0.16, 0.4), (0.22, -0.2, 0.32), (0.31, -0.26, 0.2))): P = [V(s * p[0], p[1], p[2]) for p in A]; spark(g, P, 0.016, B); spark(g, [P[2], P[2] + V(s * 0.08, 0.05, 0.09), P[2] + V(s * 0.06, 0.11, 0.15)], 0.011, B)
            T = tail(0.84); P = [(0, 0.54, L0 + 0.04), (0, 0.76, L0 - 0.12), (0, 1.02, L0 - 0.24), (0, 1.26, L0 - 0.1), (0, 1.34, L0 + 0.16)] if not top else [(0, 0.54, L0 + 0.04), (0, 0.84, L0 - 0.16), (0, 1.2, L0 - 0.3), (0, 1.54, L0 - 0.14), (0, 1.68, L0 + 0.18)]; Q = smooth(P, 17); g.apart = True; tube(g, P, [0.076, 0.07, 0.066, 0.066, 0.062], SHIRT, T, 12, 15); g.apart = False
            for k in range(2, 15, 2): d = Q[k + 1] - Q[k]; g.tube([Q[k] - d * (0.14 + 0.016 * k), Q[k] + d * (0.14 + 0.016 * k)], [0.0755, 0.074], HAIR, T, 12)
            flame(g, Vector(P[-1]) - V(0, 0, 0.09), (0, 0.05, 1), 0.3, 0.085, HAIR, {"tail2": 1}, (0, -0.2, 0.1), 0.95)
            if top: [flame(g, Vector(P[-1]) + V(x, dy, 0.06), (x * 4, 0.1 + dy * 3, 1), L, 0.065, q, {"tail2": 1}, (0, -0.4, 0.1), 0.7) for x, dy, L, q in ((0, 0, 0.46, GOLD), (0.045, 0.02, 0.33, SKIN), (-0.045, 0.02, 0.33, SKIN), (0, 0.06, 0.34, GOLD), (0, -0.05, 0.28, GOLD))]
            else: [zbolt(g, Vector(P[-1]) + V(x * 0.3, 0.0, 0.13), Vector(P[-1]) + V(x, 0.03, 0.31), 0.04, {"tail2": 1}, GOLD, WHITE, 1) for x in (0.1, -0.1)]
            finish(g, attach, K, ((0.15, y - 0.12, z + 0.15), (0.5, -0.8, 0.5)), (0, y * 0.68, L0 + 0.16), 0.155, 34)
        L0 = 0.84 if top else 0.74; y, z = (-0.62, 1.15) if top else (-0.45, 1.1); make(f"volt_lynx_{3 if top else 2}", K, joints((0, 0.14, L0), (0, y * 0.78, z - 0.13), (0, y - 0.18, z + 0.013), (0.13, y + 0.07, z + 0.14), (0.125, -0.14, L0 - 0.08), (0.125, 0.48, L0 - 0.06), (0, 0.55, L0 + 0.03), (0, 0.84, L0 - 0.15)), build, swing=1.25)
    cat(1.0, False); cat(1.12, True)

    # ================================================================ TANAH: Batura (kura-kura darat) - Armadix (armadillo) - Gorilith (gorila bercangkang)
    def plates(g, c, r, rows, w, colors, seed, thick=0.05, jit=0.05, seg=6):
        """Tempurung dari lempeng batu besar yang tumpang tindih."""
        k = 0
        for el, n, a0, a1, size in rows:
            for i in range(n):
                az = a0 + (a1 - a0) * (i / (n - 1) if n > 1 else 0.5); p, q = surf(c, r, az, el); u = V(0, 0, 1).cross(q); u = (u if u.length > 0.1 else V(1, 0, 0)).normalized(); v = q.cross(u); rock(g, p, (size, thick, size * 0.92), colors[k % len(colors)], w, seed + k, seg, 3, Matrix((u, q, v)).transposed(), jit); k += 1
    def pillar(g, s, n, x, y, z, k, color=SKIN, claws=WOOD, size=1.0):
        limb(g, s, n, (x, y, z), (x + 0.04 * k, y - 0.02, z * 0.55), (x + 0.03 * k, y - 0.05), [0.155 * k, 0.125 * k, 0.118 * k], color, (0.128 * k, 0.145 * k, 0.075 * k), color, None, None, 1.0)
        for t in (-1, 0, 1): b = V(s * (x + 0.03 * k) + t * 0.08 * k, y - 0.05 - 0.16 * k - (0.015 * k if not t else 0), 0.055 * k); blade(g, [b, b + V(t * 0.012, -0.055 * k * size, 0.012), b + V(t * 0.02, -0.13 * k * size, -0.035 * k)], 0.044 * k, 0.05 * k, (0, 0, 1), claws, legb(s, n), 8, 5, (0.9, 1.0, 0.85, 0.5, 0.1))
    def slab(g, C, U, F, N, a, b, h, color, w, seed=0):
        """Lempeng batu persegi yang bersudut miring. C pusat, U dan F arah lebar dan panjang, N arah luar."""
        R = random.Random(seed); j = lambda: R.uniform(0.93, 1.05); L = [C + U * a * p * j() + F * b * q * j() for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; T = [C + U * a * 0.78 * p + F * b * 0.78 * q + N * h * j() for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; k0 = len(g.f); g.add([x - N * h * 0.7 for x in L] + L + T, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 9, 8), (5, 6, 10, 9), (6, 7, 11, 10), (7, 4, 8, 11), (8, 9, 10, 11), (3, 2, 1, 0)], color, w); g.flat.update(range(k0, len(g.f)))
    def armband(g, y, zc, w0, h, d, n, a0, a1, seed, colors=(STONE, WOOD), tilt=0.0, w=B, thick=0.05):
        """Satu baris zirah melintang dari beberapa lempeng."""
        Q = Matrix.Rotation(tilt, 3, "X"); step = (a1 - a0) / n
        for i in range(n):
            t = math.radians(a0 + step * (i + 0.5)); p = V(w0 * math.sin(t), 0, h * math.cos(t)); N = V(math.sin(t) / w0, 0, math.cos(t) / h).normalized(); U = V(N.z, 0, -N.x); a = math.hypot(w0 * math.cos(t), h * math.sin(t)) * math.radians(step) * 0.5; slab(g, V(0, y, zc) + Q @ p, Q @ U, Q @ (V(0, 1, 0) + N * 0.16), Q @ N, a * 1.06, d * 0.62, thick, colors[(i * 3 + seed) % 4 == 1], w, seed * 31 + i)
    def moss(g, P, k, w=B):
        for i, p in enumerate(P): p = Vector(p); g.ball(p, (0.062 * k, 0.062 * k, 0.03 * k), LEAF if i % 2 else LEAF2, w, 8, 5); o = V(p.x, p.y, 0).normalized(); [leaf(g, p, p + V(o.x + math.cos(a) * 0.7, o.y + math.sin(a) * 0.7, 0.55) * 0.08 * k, 0.026 * k, (LEAF2, LEAF)[j % 2], w, (0, 0, 0.02), (0, -0.4, 1)) for j, a in enumerate((0.3, 2.3, 4.4))]
    def tortoise(g, attach):
        c, r = (0, -0.5, 0.66), (0.27, 0.27, 0.25); ball(g, (0, 0.08, 0.33), (0.3, 0.37, 0.17), SKIN, B, 18, 11); tube(g, [(0, -0.2, 0.36), (0, -0.34, 0.47), (0, -0.42, 0.57)], [0.17, 0.155, 0.15], SKIN, B, 13, 6); sc, sr = (0, 0.12, 0.42), (0.4, 0.46, 0.44); rock(g, sc, tuple(x * 0.97 for x in sr), HAIR, B, 2, 12, 8, None, 0.01); plates(g, sc, sr, ((88, 1, 0, 0, 0.23), (50, 6, 0, 300, 0.245), (16, 10, 18, 342, 0.175)), B, (STONE, STONE, WOOD), 5, 0.055, 0.03)
        for i in range(18): a = 2 * math.pi * i / 18; d = V(math.sin(a), math.cos(a), 0); slab(g, V(0.43 * d.x, 0.12 + 0.49 * d.y, 0.36), V(d.y, -d.x, 0), V(d.x * 0.5, d.y * 0.5, -0.86), V(d.x * 0.86, d.y * 0.86, 0.5), 0.084, 0.07, 0.04, STONE if i % 3 else WOOD, B, i)
        ball(g, c, r, SKIN, H, 22, 15); ball(g, (0, -0.7, 0.6), (0.135, 0.105, 0.09), SKIN, H, 14, 9); [g.ball((s * 0.03, -0.798, 0.645), 0.009, DARK, H, 5, 4) for s in (1, -1)]; mouth(g, (0, -0.69, 0.59), (0.145, 0.115, 0.09), -12, 60, 11); eyes(g, c, r, 40, 1, 0.082)
        for az, el, a, b in ((0, 62, 0.1, 0.085), (55, 48, 0.085, 0.08), (-55, 48, 0.085, 0.08), (110, 42, 0.085, 0.08), (-110, 42, 0.085, 0.08), (180, 55, 0.09, 0.085), (95, 8, 0.07, 0.08), (-95, 8, 0.07, 0.08), (18, 32, 0.05, 0.05), (-18, 32, 0.05, 0.05)): p, q = surf(c, r, az, el); u = V(0, 0, 1).cross(q).normalized(); rock(g, p - q * 0.006, (a, 0.017, b), ACCENT, H, int(az + el), 6, 3, Matrix((u, q, q.cross(u))).transposed(), 0.06)
        for s in (1, -1):
            pillar(g, s, "f", 0.25, -0.2, 0.33, 0.95); pillar(g, s, "b", 0.25, 0.36, 0.32, 0.92); [rock(g, (s * (0.36 - 0.012 * i), yy - 0.02 * (i % 2), 0.27 - 0.075 * i), (0.022, 0.055, 0.045), ACCENT, legb(s, n), i, 6, 3, None, 0.08) for n, yy in (("f", -0.24), ("b", 0.32)) for i in range(3)]; moss(g, [(s * 0.24, -0.47, 0.57)], 0.8, H)
        moss(g, [(0.42 * math.sin(math.radians(a)), 0.12 + 0.475 * math.cos(math.radians(a)), 0.425) for a in (62, 78, 96, 150, 168, 188, 262, 280, 300, 20, -14)] + [(0.1, 0.38, 0.8)], 0.95); [g.tube([V(*sc) + V(*(sr[k] * 1.075 * p[k] for k in range(3))) for p in L], [0.004, 0.011, 0.01, 0.003], DARK, B, 5) for L in (((0.1, 0.1, 0.99), (0.2, 0.2, 0.97), (0.24, 0.34, 0.93), (0.36, 0.42, 0.86)), ((-0.12, 0.3, 0.95), (-0.24, 0.32, 0.93), (-0.28, 0.46, 0.87), (-0.4, 0.5, 0.8)))]; g.apart = True; tube(g, [(0, 0.5, 0.3), (0, 0.62, 0.27), (0, 0.75, 0.3)], [0.08, 0.055, 0.015], SKIN, tail(0.62), 9, 5); g.apart = False; finish(g, attach, 1.16, ((0.19, -0.64, 0.86), (0.5, -0.8, 0.5)), (0, -0.33, 0.47), 0.18, 48)
    make("terra_golem_1", 1.16, joints((0, 0.1, 0.36), (0, -0.36, 0.53), (0, -0.72, 0.665), (0.24, -0.44, 0.7), (0.25, -0.2, 0.3), (0.25, 0.36, 0.29), (0, 0.5, 0.3), (0, 0.62, 0.27)), tortoise, swing=0.55, look=10)

    def arma(g, attach):
        c, r = (0, -0.6, 0.62), (0.2, 0.26, 0.195); tube(g, [(0, 0.62, 0.42), (0, 0.3, 0.48), (0, -0.05, 0.48), (0, -0.34, 0.5)], [0.2, 0.29, 0.29, 0.21], SKIN, B, 18, 10); tube(g, [(0, -0.3, 0.52), (0, -0.48, 0.58)], [0.195, 0.165], SKIN, B, 13, 4); rock(g, (0, 0.14, 0.55), (0.35, 0.58, 0.375), WOOD, B, 1, 14, 8, None, 0.01)
        for i, (y, z, w0, h, d, n) in enumerate(((-0.36, 0.55, 0.27, 0.3, 0.13, 8), (-0.24, 0.56, 0.33, 0.37, 0.15, 9), (-0.1, 0.56, 0.365, 0.415, 0.15, 9), (0.03, 0.56, 0.38, 0.43, 0.12, 9), (0.14, 0.56, 0.385, 0.435, 0.12, 9), (0.25, 0.555, 0.38, 0.425, 0.12, 9), (0.36, 0.545, 0.365, 0.405, 0.12, 9), (0.47, 0.53, 0.335, 0.37, 0.13, 8), (0.58, 0.51, 0.285, 0.315, 0.14, 7), (0.67, 0.48, 0.21, 0.235, 0.13, 6))): armband(g, y, z, w0, h, d, n, -112, 112, i, (STONE, WOOD), -0.35 if i < 2 else 0.0 if i < 7 else 0.3 + 0.2 * (i - 7))
        ball(g, c, r, SKIN, H, 22, 15); tube(g, [(0, -0.72, 0.58), (0, -0.88, 0.525), (0, -0.99, 0.5)], [0.14, 0.092, 0.06], SKIN, H, 14, 6); g.ball((0, -1.035, 0.515), (0.046, 0.03, 0.04), PINK, H, 10, 7); [g.ball((s * 0.02, -1.062, 0.52), 0.008, DARK, H, 5, 4) for s in (1, -1)]; mouth(g, (0, -0.87, 0.51), (0.096, 0.15, 0.068), -20, 58, 5); eyes(g, c, r, 48, 0, 0.068, 0, SKIN, 1.05)
        plates(g, (0, -0.57, 0.64), (0.212, 0.27, 0.2), ((86, 1, 0, 0, 0.125), (52, 5, -72, 72, 0.105), (60, 3, 120, 240, 0.12), (30, 2, -18, 18, 0.075)), H, (STONE, STONE, WOOD), 30, 0.035, 0.04); [slab(g, V(0, yy, zz), V(1, 0, 0), V(0, -0.94, -0.34), V(0, -0.34, 0.94), a, 0.062, 0.022, STONE, H, 9 + i) for i, (yy, zz, a) in enumerate(((-0.79, 0.64, 0.085), (-0.885, 0.59, 0.066)))]
        for s in (1, -1):
            earflap(g, s, (0.13, -0.47, 0.78), (0.19, -0.44, 0.92), (0.215, -0.38, 1.06), 0.08, PINK, None, None, (0.7, 1.0, 0.98, 0.65, 0.12), SKIN, 0.35); pillar(g, s, "f", 0.235, -0.24, 0.42, 1.0, HAIR, SKIN, 1.7); pillar(g, s, "b", 0.23, 0.46, 0.38, 0.95, HAIR, SKIN, 1.0)
            for n, yy, x0 in (("f", -0.29, 0.385), ("b", 0.42, 0.37)): [rock(g, (s * (x0 - 0.014 * i - 0.05 * abs(dy) * 4), yy + dy, 0.33 - 0.075 * i), (0.024, 0.05, 0.045), ACCENT if (i + k) % 3 else STONE, legb(s, n), i + k, 6, 3, None, 0.08) for i in range(4) for k, dy in enumerate((-0.06, 0.045))]
        Q = smooth([(0, 0.7, 0.42), (0, 0.92, 0.32), (0, 1.16, 0.22), (0, 1.42, 0.2)], 10)
        for i in range(9): k0 = len(g.f); q = 0.145 * (1 - i / 9.6); d = Q[i + 1] - Q[i]; g.tube([Q[i] - d * 0.1, Q[i] + d * 0.75, Q[i] + d * 1.12], [q * 0.92, q * 1.02, q * 0.7], STONE if i % 2 else WOOD, {"tail": 1} if i < 4 else {"tail2": 1}, 9); g.flat.update(range(k0, len(g.f)))
        finish(g, attach, 1.12, ((0.13, -0.7, 0.82), (0.5, -0.8, 0.5)), (0, -0.44, 0.57), 0.185, 66)
    make("terra_golem_2", 1.12, joints((0, 0.12, 0.48), (0, -0.46, 0.57), (0, -0.8, 0.62), (0.13, -0.46, 0.8), (0.235, -0.24, 0.38), (0.23, 0.46, 0.34), (0, 0.7, 0.42), (0, 1.04, 0.27)), arma, swing=0.62, look=10)

    def gorilla(g, attach):
        Q = lambda ax, a: Matrix.Rotation(math.radians(a), 3, ax); tube(g, [(0, 0.5, 0.58), (0, 0.32, 0.74), (0, 0.06, 1.0), (0, -0.18, 1.22)], [0.26, 0.3, 0.35, 0.34], HAIR, B, 18, 9); ball(g, (0, -0.28, 1.0), (0.29, 0.2, 0.28), HAIR, B, 16, 11)
        for x, z, a, b, rr in ((0.155, 1.13, 0.17, 0.125, 8), (-0.155, 1.13, 0.17, 0.125, -8), (0.1, 0.94, 0.105, 0.075, 0), (-0.1, 0.94, 0.105, 0.075, 0), (0.09, 0.81, 0.095, 0.07, 0), (-0.09, 0.81, 0.095, 0.07, 0)): rock(g, (x, -0.42 + (1.13 - z) * 0.18, z), (a, 0.085, b), SKIN, B, int(z * 50), 7, 4, Q("Y", rr), 0.06)
        c, r = (0, -0.56, 1.46), (0.205, 0.205, 0.225); tube(g, [(0, -0.28, 1.27), (0, -0.44, 1.4)], [0.23, 0.19], HAIR, B, 13, 4); ball(g, c, r, HAIR, H, 22, 15); ball(g, (0, -0.66, 1.42), (0.16, 0.12, 0.15), SKIN, H, 16, 11); ball(g, (0, -0.72, 1.335), (0.148, 0.115, 0.098), SKIN, H, 15, 10); rock(g, (0, -0.71, 1.525), (0.175, 0.075, 0.045), HAIR, H, 4, 8, 4, None, 0.05); ball(g, (0, -0.785, 1.42), (0.055, 0.05, 0.06), HAIR, H, 10, 7)
        [g.ball((s * 0.03, -0.832, 1.405), (0.017, 0.01, 0.014), DARK, H, 6, 4) for s in (1, -1)]; g.tube([(-0.1, -0.79, 1.305), (-0.05, -0.832, 1.32), (0, -0.842, 1.322), (0.05, -0.832, 1.32), (0.1, -0.79, 1.305)], [0.005, 0.011, 0.011, 0.011, 0.005], DARK, H, 5); [blade(g, [(s * 0.062, -0.825, 1.312), (s * 0.065, -0.84, 1.345), (s * 0.068, -0.835, 1.38)], 0.017, 0.015, (0, -1, 0), WHITE, H, 7, 4, (1, 0.9, 0.5, 0.05)) for s in (1, -1)]; eyes(g, (0, -0.66, 1.445), (0.163, 0.125, 0.15), 33, 6, 0.045, 26, HAIR, 0.88)
        for i, (x, y, z, a, b, h, rr) in enumerate(((0, -0.56, 1.7, 0.13, 0.15, 0.11, 0), (0, -0.49, 1.79, 0.095, 0.13, 0.12, 0), (0.115, -0.54, 1.62, 0.09, 0.16, 0.11, 30), (-0.115, -0.54, 1.62, 0.09, 0.16, 0.11, -30), (0.185, -0.5, 1.48, 0.06, 0.14, 0.12, 12), (-0.185, -0.5, 1.48, 0.06, 0.14, 0.12, -12), (0.175, -0.56, 1.34, 0.055, 0.12, 0.08, -8), (-0.175, -0.56, 1.34, 0.055, 0.12, 0.08, 8), (0, -0.38, 1.6, 0.15, 0.1, 0.15, 0))): rock(g, (x, y, z), (a, b, h), STONE if i % 3 else WOOD, H, 60 + i, 7, 4, Q("Y", rr), 0.07)
        [ball(g, (s * 0.225, -0.58, 1.44), (0.03, 0.05, 0.06), HAIR, ear(s), 9, 7) for s in (1, -1)]
        sc, sr = (0, 0.14, 1.06), (0.4, 0.44, 0.38); rock(g, sc, tuple(x * 0.96 for x in sr), HAIR, B, 2, 11, 7, Q("X", 36), 0.02); plates(g, sc, sr, ((80, 1, 0, 0, 0.2), (56, 6, 50, 310, 0.18), (28, 8, 60, 300, 0.16), (2, 7, 80, 280, 0.155), (-24, 5, 105, 255, 0.15)), B, (STONE, STONE, WOOD), 15, 0.06, 0.05)
        for i, (el, k) in enumerate(((78, 0.1), (56, 0.125), (34, 0.115), (12, 0.095), (-10, 0.08), (-30, 0.065))): p, q = surf(sc, sr, 180, el); crystal(g, p - q * 0.02, p + q * k * 1.5 + V(0, 0, k * 0.5), k * 0.72, GLASS, B)
        for s in (1, -1):
            F, K2 = legb(s, "f"), legb(s, "b"); tube(g, [(s * 0.38, -0.18, 1.24), (s * 0.56, -0.22, 1.0), (s * 0.6, -0.32, 0.68), (s * 0.58, -0.46, 0.22)], [0.25, 0.2, 0.165, 0.15], HAIR, F, 15, 10)
            for i, (x, y, z, k, a) in enumerate(((0.5, -0.18, 1.36, (0.21, 0.25, 0.12), 22), (0.62, -0.18, 1.24, (0.18, 0.25, 0.12), 48), (0.68, -0.2, 1.08, (0.14, 0.22, 0.11), 74), (0.52, -0.38, 1.22, (0.16, 0.09, 0.15), 14), (0.54, 0.02, 1.2, (0.17, 0.09, 0.16), 14))): rock(g, (s * x, y, z), k, STONE if i % 2 == 0 else WOOD, F, 11 + i + s, 7, 4, Q("Y", s * a), 0.06)
            for j, (y, z, R, h, n) in enumerate(((-0.35, 0.64, 0.225, 0.17, 7), (-0.41, 0.47, 0.205, 0.13, 7), (-0.45, 0.32, 0.185, 0.11, 7))):  # sarung lengan batu
                for i in range(n): a = 2 * math.pi * (i + 0.5 * (j % 2)) / n; d = V(math.sin(a), math.cos(a), 0); rock(g, V(s * 0.59, y, z) + d * R * (0.92 - 0.04 * j), (R * 0.52, 0.055, h * (0.78 + 0.3 * (j == 0 and i % 2))), STONE if (i + j) % 3 else WOOD, F, i + j * 9, 6, 3, Matrix((V(d.y, -d.x, 0), d, V(d.x * 0.22, d.y * 0.22, 1).normalized())).transposed(), 0.08)
            ball(g, (s * 0.58, -0.5, 0.17), (0.16, 0.15, 0.135), HAIR, F, 13, 9); [ball(g, (s * 0.58 + k * 0.078, -0.605, 0.1), (0.045, 0.082, 0.085), HAIR, F, 9, 7) for k in (-1.5, -0.5, 0.5, 1.5)]; [rock(g, (s * 0.58 + k * 0.1, -0.56, 0.22), (0.055, 0.07, 0.05), STONE, F, 3 + int(k * 2), 6, 3) for k in (-1, 0, 1)]
            for a, b, q in (((0.52, -0.14, 1.42), (0.62, -0.08, 1.86), 0.115), ((0.68, -0.18, 1.28), (0.88, -0.14, 1.46), 0.065), ((0.72, -0.24, 1.1), (0.9, -0.26, 1.18), 0.048), ((0.6, -0.36, 1.24), (0.68, -0.52, 1.32), 0.052), ((0.56, 0.06, 1.3), (0.66, 0.22, 1.44), 0.055), ((0.72, -0.26, 0.68), (0.84, -0.14, 1.02), 0.072), ((0.74, -0.34, 0.56), (0.9, -0.3, 0.68), 0.04)): crystal(g, (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), q, GLASS, F)
            limb(g, s, "b", (0.22, 0.42, 0.56), (0.3, 0.36, 0.32), (0.3, 0.28), [0.23, 0.165, 0.14], HAIR, (0.14, 0.19, 0.08), HAIR, None, HAIR)
            for i, (x, y, z, k) in enumerate(((0.38, 0.4, 0.58, (0.08, 0.17, 0.14)), (0.3, 0.24, 0.52, (0.13, 0.07, 0.13)), (0.42, 0.34, 0.3, (0.06, 0.12, 0.13)), (0.3, 0.2, 0.28, (0.12, 0.06, 0.12)), (0.32, 0.5, 0.32, (0.11, 0.06, 0.13)))): rock(g, (s * x, y, z), k, STONE if i % 2 == 0 else WOOD, K2, 33 + i + s, 7, 4, None, 0.06)
        finish(g, attach, 1.0, ((0.16, -0.72, 1.66), (0.5, -0.8, 0.5)), (0, -0.38, 1.29), 0.25, 40)
    make("terra_golem_3", 1.0, joints((0, 0.24, 0.8), (0, -0.4, 1.34), (0, -0.77, 1.458), (0.2, -0.52, 1.44), (0.4, -0.18, 1.24), (0.22, 0.42, 0.54), (0, 0.66, 0.6), (0, 0.76, 0.58)), gorilla, swing=0.45)

    # ================================================================ ANGIN: Ermira (cerpelai salju) - Arctira (rubah arktik) - Borealup (serigala arktik)
    plume = lambda n: ((n, 0.94), (n, 1.08), (n, 0.88), (n - 1, 0.6), (n - 2, 0.36))
    def ermine(g, attach):
        c, r = (0, -0.3, 0.79), (0.285, 0.275, 0.262); tube(g, [(0, 0.44, 0.33), (0, 0.22, 0.37), (0, -0.04, 0.4), (0, -0.18, 0.5), (0, -0.25, 0.64)], [0.155, 0.19, 0.17, 0.155, 0.145], SHIRT, B, 18, 11); fluff(g, (0, -0.17, 0.56), (0.14, 0.13, 0.13), 62, -4, 0.16, 0.065, WHITE, B, 1.0, 7); fluff(g, (0, -0.17, 0.48), (0.13, 0.13, 0.13), 44, -4, 0.15, 0.06, WHITE, B, 1.1, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.41, 0.7), (0.2, 0.16, 0.115), WHITE, H, 16, 10); ball(g, (0, -0.54, 0.725), (0.092, 0.08, 0.062), WHITE, H, 13, 9); g.ball((0, -0.622, 0.765), (0.034, 0.02, 0.023), WOOD, H, 9, 6); mouth(g, (0, -0.535, 0.72), (0.097, 0.09, 0.066), -14, 46, 9); eyes(g, c, r, 37, 1, 0.084); blush(g, c, r, 58, -20); whisk(g, (0.12, -0.55, 0.735), 0.9); [patch(g, c, r, s * 20, 28, (0.022, 0.014), 0.01, ACCENT, H, 0.004) for s in (1, -1)]; [flame(g, (x, -0.33, 1.03), (x * 5, 0.15, 1), L, 0.045, WHITE, H, (0.2, 0.3, 0.1)) for x, L in ((0, 0.14), (0.045, 0.1), (-0.045, 0.1))]; cheeks(g, (0.22, -0.26), 0.12, 0.055, ((0.74, -0.2, 0.9, WHITE), (0.67, -0.5, 1.0, WHITE)))
        for s in (1, -1):
            ball(g, (s * 0.215, -0.24, 1.0), (0.098, 0.052, 0.1), SHIRT, ear(s), 13, 9); g.ball((s * 0.222, -0.282, 1.0), (0.063, 0.024, 0.067), PINK, ear(s), 11, 7); [flame(g, (s * (0.165 + 0.03 * i), -0.3, 0.95), (s * 0.4, -0.1, 1), 0.09, 0.024, WHITE, ear(s)) for i in range(2)]
            limb(g, s, "f", (0.1, -0.13, 0.36), (0.115, -0.15, 0.2), (0.115, -0.17), [0.085, 0.072, 0.066], SHIRT, (0.076, 0.095, 0.052), ACCENT, SHIRT, WHITE, 0.9); limb(g, s, "b", (0.125, 0.36, 0.32), (0.155, 0.36, 0.19), (0.15, 0.3), [0.14, 0.092, 0.07], SHIRT, (0.08, 0.112, 0.052), SHIRT, None, WHITE, 0.9); wing(g, s, (s * 0.13, 0.06, 0.52), 0.46, 0.28, (WHITE, GLASS, WHITE, WHITE), ((6, 0.94), (6, 1.1), (6, 0.86), (5, 0.52)), WHITE, 0.075, 0.12)
        brush(g, [(0, 0.44, 0.32), (0, 0.6, 0.24), (0, 0.8, 0.27), (0, 0.93, 0.45)], [0.09, 0.105, 0.12, 0.105], tail(0.68), WHITE, (ACCENT, ACCENT), 0.4, 6, WHITE, {"tail2": 1}, 12, 0.35); finish(g, attach, 1.12, ((-0.18, -0.46, 1.0), (-0.5, -0.8, 0.5)), (0, -0.23, 0.625), 0.153, 22)
    make("zephyr_wolf_1", 1.12, joints((0, 0.1, 0.37), (0, -0.24, 0.65), (0, -0.55, 0.795), (0.21, -0.24, 0.96), (0.1, -0.13, 0.34), (0.125, 0.36, 0.3), (0, 0.44, 0.32), (0, 0.7, 0.25), (0.13, 0.06, 0.52)), ermine, look=15, swing=1.05, flap=1.4)

    def canid(K, top):
        def build(g, attach):
            c, r = ((0, -0.54, 1.36), (0.225, 0.24, 0.2)) if top else ((0, -0.42, 1.12), (0.245, 0.245, 0.215)); y, z = c[1], c[2]; L0 = 0.86 if top else 0.7; w = 1.15 if top else 1.0
            ball(g, (0, 0.18, L0), (0.17 * w, 0.4, 0.178 * w), SHIRT, B, 18, 12); ball(g, (0, -0.12, L0 + 0.03), (0.18 * w, 0.2 * w, 0.215 * w), SHIRT, B, 16, 11); tube(g, [(0, -0.13, L0 + 0.1), (0, y * 0.6, L0 + 0.26), (0, y * 0.82, z - 0.1)], [0.18 * w, 0.152 * w, 0.145 * w], SHIRT, B, 13, 7); ball(g, (0, -0.21 * w, L0 + 0.06), (0.125 * w, 0.125 * w, 0.17 * w), WHITE, B, 13, 9); bib(g, y * 0.52, L0 + 0.29, (1.0 if not top else 0.95) * w, WHITE, 3 if not top else 2)
            ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, y - 0.085, z - 0.08), (0.19, 0.18, 0.115), WHITE, H, 17, 11); m = 0.12 if top else 0.0; tube(g, [(0, y - 0.17, z - 0.045), (0, y - 0.29 - m * 0.6, z - 0.075), (0, y - 0.37 - m, z - 0.08)], [0.12, 0.082 if not top else 0.095, 0.05 if not top else 0.066], WHITE, H, 13, 6); g.ball((0, y - 0.41 - m * 1.12, z - 0.052), (0.034 if not top else 0.044, 0.024, 0.026 if not top else 0.032), DARK, H, 10, 7); mouth(g, (0, y - 0.3 - m * 0.7, z - 0.082), (0.086 if not top else 0.101, 0.12 + m * 0.4, 0.058), -14, 48, 6); eyes(g, c, r, 38, 2, 0.066 if not top else 0.055, 12 if not top else 28, SHIRT, 1.0 if not top else 0.88); marks(g, [[globe(c, s * a, e) for a, e in ((16, 24), (24, 28), (34, 27))] for s in (1, -1)], 0.013, WHITE)
            cheeks(g, (0.17, y + 0.04), 0.23 * w, 0.082 * w, ((z - 0.02, 0.0, 0.8, SHIRT), (z - 0.09, -0.3, 1.0, WHITE), (z - 0.15, -0.6, 0.85, WHITE))); [flame(g, (x, y - 0.03, z + r[2] - 0.01), (x * 5, 0.5, 1), L, 0.045, WHITE, H, (0, 0.4, 0.1)) for x, L in ((0, 0.14), (0.045, 0.1), (-0.045, 0.1))]
            if top:  # surai putih berlapis dengan semburat biru
                for ring, (n, yy, zz, R, L, w0) in enumerate(((11, -0.4, 1.32, 0.15, 0.3, 0.085), (12, -0.3, 1.2, 0.17, 0.34, 0.095), (12, -0.18, 1.1, 0.185, 0.33, 0.095))):
                    for i in range(n):
                        a = 2 * math.pi * (i + 0.5 * (ring % 2)) / n
                        if math.cos(a) > -0.55: flame(g, V(math.sin(a) * R, yy, zz + math.cos(a) * R * 0.85), V(math.sin(a) * 0.7, 0.75, math.cos(a) * 0.4 - 0.45), L, w0, ACCENT if (i * 5 + ring) % 4 == 0 else WHITE, B if ring else H, (0, 0.05, 0.1), 0.5, 7, 6)
            for s in (1, -1):
                earflap(g, s, (0.12, y + 0.06, z + 0.14), (0.175, y + 0.1, z + 0.28), (0.225, y + 0.16, z + 0.46), 0.108 if not top else 0.092, HAIR, ACCENT if not top else None, WHITE, (0.9, 1.0, 0.82, 0.48, 0.05))
                sock = ACCENT if not top else WHITE; limb(g, s, "f", (0.12 * w, -0.13, L0), (0.135 * w, -0.13, L0 * 0.56), (0.135 * w, -0.17), [0.115 * w, 0.074 * w, 0.064 * w], SHIRT, (0.08 * w, 0.112 * w, 0.056 * w), sock, sock, sock if not top else HAIR, 0.6); limb(g, s, "b", (0.125 * w, 0.43, L0 - 0.02), (0.165 * w, 0.54, L0 * 0.55), (0.155 * w, 0.45), [0.16 * w, 0.082 * w, 0.063 * w], SHIRT, (0.079 * w, 0.112 * w, 0.055 * w), sock, sock, sock if not top else HAIR, 0.6)
                wing(g, s, (s * 0.14, 0.03, L0 + 0.2), 1.36 if top else 0.98, 0.84 if top else 0.6, (WHITE, GLASS, WHITE, SHIRT, WHITE), plume(9 if top else 7), WHITE, 0.125 if top else 0.105, 0.22)
            if top:  # mahkota dan kalung zirah emas bertatah kristal
                for s in (1, -1): P = [hit(g, *globe(c, s * a, e)) for a, e in ((0, 30), (14, 38), (32, 36), (52, 40), (76, 44))]; g.tube([p + q * 0.012 for p, q, _ in P], [0.02, 0.021, 0.019, 0.016, 0.006], GOLD, H, 7); p, q, _ = P[2]; blade(g, [p + q * 0.01, p + q * 0.03 + V(s * 0.01, 0, 0.05), p + q * 0.02 + V(s * 0.03, 0.02, 0.11)], 0.018, 0.012, q, GOLD, H, 6, 4, (1, 0.9, 0.5, 0.05))
                p, q, _ = hit(g, *globe(c, 0, 36)); crystal(g, p + q * 0.02 - V(0, 0.0, 0.05), p + q * 0.03 + V(0, 0.02, 0.1), 0.034, GOLD, H, 4); crystal(g, p + q * 0.045 - V(0, 0, 0.03), p + q * 0.05 + V(0, 0.012, 0.055), 0.022, GLASS, H, 4)
                rim = [V(0.0, -0.5, 0.86), V(0.14, -0.475, 0.95), V(0.27, -0.36, 1.05), V(0.32, -0.19, 1.17), V(0.26, -0.02, 1.29)]
                for s in (1, -1):
                    L = smooth([V(s * p.x, p.y, p.z) for p in rim], 11); blade(g, L, 0.07, 0.034, (s * 0.5, -1, 0.35), GOLD, B, 9, 11, (1.0, 1.1, 1.15, 1.0, 0.7, 0.25)); g.tube([p + V(s * 0.012, -0.022, 0.035) for p in L], [0.014] * 10 + [0.004], GOLD, B, 6)
                    for k, h in ((3, 0.12), (5, 0.15), (7, 0.17)): blade(g, [L[k], L[k] + V(s * 0.06, 0.02, h * 0.4), L[k] + V(s * 0.07, 0.07, h)], 0.035, 0.016, (s * 0.6, -1, 0), GOLD, B, 7, 5, (1, 0.9, 0.6, 0.05))
                    crystal(g, L[2] + V(s * 0.012, -0.035, -0.035), L[2] + V(s * 0.012, -0.035, 0.05), 0.026, GLASS, B, 4)
                crystal(g, (0, -0.52, 0.98), (0, -0.5, 0.66), 0.085, GOLD, B, 4); crystal(g, (0, -0.59, 0.92), (0, -0.575, 0.78), 0.04, GLASS, B, 4)
            if not top: brush(g, [(0, 0.54, L0 + 0.03), (0, 0.76, L0 - 0.13), (0, 1.04, L0 - 0.22), (0, 1.3, L0 - 0.1)], [0.075, 0.13, 0.165, 0.135], tail(0.84), SHIRT, (WHITE, WHITE), 0.42, 7, WHITE, {"tail2": 1}, 13, 0.45)
            else:
                brush(g, [(0, 0.54, L0 + 0.03), (0, 0.8, L0 - 0.14), (0, 1.16, L0 - 0.26), (0, 1.5, L0 - 0.16)], [0.085, 0.15, 0.185, 0.15], tail(0.84), WHITE, (WHITE, ACCENT, WHITE), 0.52, 8, ACCENT, {"tail2": 1}, 14, 0.45); Q = smooth([(0, 0.54, L0 + 0.03), (0, 0.8, L0 - 0.14), (0, 1.16, L0 - 0.26), (0, 1.5, L0 - 0.16)], 10)
                for i in range(1, 9): [flame(g, Q[i] + V(x * 0.09, 0, 0.05), (x * 0.5, 1, -0.15), 0.3, 0.075, ACCENT if (i + k) % 3 == 0 else WHITE, tail(0.84), (0, 0, 0.15), 0.5, 7, 5) for k, x in enumerate((1, -1, 0))]
            finish(g, attach, K, ((0.17, y - 0.12, z + 0.17), (0.5, -0.8, 0.5)), (0, y * 0.74, z - 0.2), 0.185 * (1.1 if top else 1), 30)
        y, z, L0 = (-0.54, 1.36, 0.86) if top else (-0.42, 1.12, 0.7); make(f"zephyr_wolf_{3 if top else 2}", K, joints((0, 0.14, L0), (0, y * 0.76, z - 0.14), (0, y - 0.2, z + 0.007), (0.13, y + 0.08, z + 0.14), (0.13, -0.13, L0 - 0.06), (0.135, 0.44, L0 - 0.06), (0, 0.54, L0 + 0.02), (0, 0.84, L0 - 0.16), (0.14, 0.03, L0 + 0.2)), build)
    canid(1.0, False); canid(1.0, True)

    # ================================================================ HEWAN HUTAN: enam unggas. Dasar: Kiwora, Pinguard, Swalvolt; persilangan: Kiwipin, Kiwivolt, Volpin
    ruff = lambda g, c, r, rows, L, w0, color, w, down=0.75: [(lambda pq: flame(g, pq[0] - pq[1] * w0 * 0.55, pq[1] + V(0, 0.15, -down), L * (0.85 + 0.3 * ((i * 7 + j) % 3) / 2), w0, color, w, (0, 0, -0.1), 0.5, 5, 4))(surf(c, r, a0 + (a1 - a0) * (i + 0.5 * (j % 2)) / n, el)) for j, (el, n, a0, a1) in enumerate(rows) for i in range(n)]
    def claw(g, s, x, y, z, r, color, toe=0.11, back=True):
        """Kaki burung: tulang ramping dengan jari di depan dan satu di belakang."""
        L = legb(s, "b"); g.tube([(s * x * 0.92, y + 0.03, z), (s * x, y + 0.02, z * 0.5), (s * x, y, 0.035)], [r * 1.25, r, r * 1.05], color, L, 8)
        for t in (-0.55, 0, 0.55): e = V(s * x + toe * math.sin(t), y - toe * math.cos(t) * 1.15, 0.016); g.tube([(s * x, y, 0.034), V(s * x, y, 0.036).lerp(e, 0.55) + V(0, 0, 0.012), e], [r * 0.95, r * 0.78, r * 0.3], color, L, 7)
        if back: g.tube([(s * x, y, 0.032), (s * x, y + toe * 0.65, 0.016)], [r * 0.8, r * 0.3], color, L, 6)
    def webfoot(g, s, x, y):
        L = legb(s, "b"); g.ball((s * x, y - 0.07, 0.035), (0.092, 0.125, 0.036), GOLD, L, 12, 6); g.tube([(s * x * 0.95, y, 0.14), (s * x, y - 0.01, 0.035)], [0.062, 0.05], GOLD, L, 9)
        for t in (-0.45, 0, 0.45): g.ball((s * x + 0.13 * math.sin(t), y - 0.07 - 0.115 * math.cos(t), 0.03), (0.034, 0.048, 0.027), GOLD, L, 7, 5)
    def longbeak(g, y, z, k=1.0):
        """Paruh kiwi: panjang, ramping, dan melengkung ke bawah."""
        P = [V(0, y + 0.07, z), V(0, y - 0.1 * k, z - 0.015 * k), V(0, y - 0.26 * k, z - 0.075 * k), V(0, y - 0.42 * k, z - 0.19 * k)]; g.tube(smooth(P, 9), [0.07, 0.056, 0.044, 0.037, 0.032, 0.028, 0.024, 0.019, 0.008], WOOD, H, 10); g.tube([p + V(0, 0.004, -0.0) + V(s * 0, 0, 0) for p, s in zip(smooth([P[0] + V(0, 0, -0.03), P[1] + V(0, 0, -0.036), P[2] + V(0, 0, -0.026)], 6), range(6))], [0.05, 0.042, 0.034, 0.027, 0.02, 0.012], HAIR, H, 8)
        for s in (1, -1): g.ball((s * 0.03, y - 0.075 * k, z + 0.022), (0.007, 0.014, 0.007), DARK, H, 5, 4)
    def spark(g, P, r, w, color=GOLD): n = len(P); g.tube(P, [r * 0.25 if i in (0, n - 1) else r for i in range(n)], color, w, 5)
    def birdtag(g, attach, K, neck, R, tilt, glass=()):
        """Ukuran akhir, bagian kaca (perisai air tembus pandang), dan kalung tanda pendamping."""
        g.v = [Vector(v) * K for v in g.v]; g.paint = [(tuple(x * K for x in c), tuple(x * K for x in q), col) for c, q, col in g.paint]
        for name, m, bone in glass: m.v = [Vector(v) * K for v in m.v]; attach(name, m, bone)
        m = Geo().torus((0, 0, 0), R, 0.02, PANTS, None, "Z", 20, 6); m.ball((0, -R - 0.012, -0.04), (0.036, 0.026, 0.042), GOLD, None, 9, 6); Q = Matrix.Rotation(math.radians(tilt), 3, "X"); m.v = [(Q @ Vector(v) + Vector(neck)) * K for v in m.v]; attach("tanda_pendamping", m, "hips")

    def kiwi(volt):
        def build(g, attach):
            """Kiwora: bola bulu tanpa sayap, berpunggung daun dan kuncup. Kiwivolt: badan yang sama, bulunya mencuat karena listrik."""
            bc, br, c, r = (0, 0.1, 0.43), (0.31, 0.36, 0.29), (0, -0.17, 0.83), (0.255, 0.245, 0.235); ball(g, bc, br, SHIRT, B, 20, 14); ball(g, (0, -0.05, 0.6), (0.235, 0.225, 0.2), SHIRT, B, 16, 11); ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.1, 0.36), (0.23, 0.2, 0.2), SKIN if volt else SHIRT, B, 14, 10); longbeak(g, c[1] - 0.24, c[2] - 0.02); eyes(g, c, r, 43, 4, 0.07)
            if volt: g.paint += [((0, -0.36, 0.77), (0.24, 0.21, 0.19), SKIN), ((0, -0.24, 0.52), (0.19, 0.18, 0.2), SKIN)]
            k = 1.45 if volt else 1.0; ruff(g, bc, br, ((-38, 12, 0, 360), (-12, 14, 0, 360), (12, 12, 20, 340)), 0.115 * k, 0.062, SHIRT, B, 0.9 if not volt else 0.1); ruff(g, c, r, ((-30, 9, 65, 295), (0, 7, 85, 275), (30, 6, 100, 260)), 0.09 * k, 0.05, SHIRT, H, 0.8 if not volt else -0.1); [flame(g, (x, -0.14, 1.03), (x * 3, 0.7, 0.9), 0.13 * k, 0.045, SHIRT, H, (0, 0.3, 0.1)) for x in (-0.06, 0, 0.06)]
            if volt: fluff(g, (0, -0.1, 0.5), (0.22, 0.2, 0.22), 60, 0, 0.17, 0.062, SKIN, B, 0.8, 7); fluff(g, (0, -0.08, 0.4), (0.24, 0.22, 0.22), 50, -8, 0.16, 0.062, SKIN, B, 0.8, 5)
            for j, (el, n, a0, a1) in enumerate(((8, 7, 100, 260), (30, 6, 108, 252), (52, 5, 115, 245), (74, 3, 130, 230))):  # mantel daun
                for i in range(n): p, q = surf(bc, br, a0 + (a1 - a0) * i / (n - 1), el); leaf(g, p + q * 0.008, p + q * 0.06 + V(q.x * 0.05, 0.09, -0.1 + 0.03 * j), 0.062, (LEAF, LEAF2)[(i + j) % 2], B, q * 0.035, q)
            buds = ((-0.1, 0.24, 0.68, 0.17, 0.052, PINK), (0.07, 0.3, 0.64, 0.22, 0.06, WHITE), (0.02, 0.14, 0.7, 0.13, 0.042, PINK)) if not volt else ((-0.08, 0.2, 0.69, 0.14, 0.05, WHITE), (0.09, 0.26, 0.66, 0.17, 0.075, PINK))
            for i, (x, y, z, h, b, q) in enumerate(buds):
                o, e = V(x, y, z - 0.02), V(x * 1.5, y + 0.07, z + h); g.tube([o, o.lerp(e, 0.5) + V(0, 0.02, 0), e], [0.016, 0.014, 0.012], LEAF, B, 7); leaf(g, o.lerp(e, 0.4), o.lerp(e, 0.4) + V(0.1 * (-1) ** i, 0.02, 0.05), 0.032, LEAF2, B)
                if volt and i: blossom(g, e, (0.3, -0.75, 0.55), 0.085, B, q)
                else: g.ball(e + V(0, 0, b * 0.8), (b * 0.8, b * 0.8, b * 1.15), q, B, 9, 7); [leaf(g, e, e + V(b * 0.95 * math.cos(a), b * 0.95 * math.sin(a), b * 1.3), b * 0.5, LEAF2 if a > 5 else q, B, (b * 0.3 * math.cos(a), b * 0.3 * math.sin(a), 0), (math.cos(a), math.sin(a), 0.2)) for a in (0.4, 1.66, 2.9, 4.17, 5.4)]
            for s in (1, -1):
                ball(g, (s * 0.14, 0.08, 0.24), (0.115, 0.14, 0.12), SHIRT, legb(s, "b"), 11, 8); claw(g, s, 0.14, 0.03, 0.2, 0.027, WOOD, 0.115)
                if volt:
                    for a, L, q, w0 in ((0, 0.34, GOLD, 0.06), (0.3, 0.25, GLASS, 0.05), (-0.32, 0.24, ACCENT, 0.05)): flame(g, (s * 0.15, -0.12, 0.99), (s * (0.62 + a), 0.35, 1), L, w0, q, ear(s), (s * -0.1, 0.25, 0.1), 0.5)
                    o = V(s * 0.27, 0.0, 0.52)
                    for i, (a, L) in enumerate(((8, 0.36), (-16, 0.35), (-40, 0.3), (-64, 0.23))): d = V(s * 0.45 * math.cos(math.radians(a)), 0.85 * math.cos(math.radians(a)), math.sin(math.radians(a))); blade(g, [o, o + d * L * 0.5 + V(s * 0.03, 0, 0), o + d * L], 0.06, 0.02, (s, -0.4, 0.2), ACCENT if i % 2 else SHIRT, wingb(s), 7, 5, (0.6, 1.0, 0.95, 0.6, 0.05), 0.3); blade(g, [o + d * L * 0.55 + V(s * 0.022, 0, 0), o + d * L * 0.85 + V(s * 0.012, 0, 0), o + d * L * 1.2], 0.055, 0.024, (s, -0.4, 0.2), GOLD, wingb(s), 7, 5, (0.4, 1.0, 0.8, 0.5, 0.04), 0.4)
                    spark(g, [(s * 0.17, -0.27, 0.42), (s * 0.2, -0.27, 0.35), (s * 0.15, -0.3, 0.33), (s * 0.19, -0.27, 0.25)], 0.01, B, WHITE)
            if volt: T = tail(0.62); zbolt(g, (0, 0.42, 0.46), (0, 0.86, 1.0), 0.13, {"tail2": 1}, GOLD, WHITE, 1); [flame(g, (x, 0.4, 0.44), (x * 6, 1, 0.35 + abs(x) * 3), 0.27, 0.06, q, {"tail": 1}, (0, 0, 0.3)) for x, q in ((0, GOLD), (0.06, SHIRT), (-0.06, SHIRT), (0.03, ACCENT))]
            else: [flame(g, (x, 0.42, 0.42), (x * 5, 1, -0.5), 0.13, 0.05, SHIRT, {"tail": 1}) for x in (-0.05, 0, 0.05)]
            birdtag(g, attach, 1.08, (0, -0.115, 0.67), 0.25, 22)
        return build
    KJ = joints((0, 0.08, 0.36), (0, -0.12, 0.64), (0, -0.41, 0.84), (0.15, -0.12, 0.98), (0.26, 0.0, 0.5), (0.14, 0.06, 0.27), (0, 0.4, 0.42), (0, 0.44, 0.48)); make("kiwora", 1.08, KJ, kiwi(False), swing=1.15, look=12, beak=True)
    make("kiwivolt", 1.08, {**KJ, "wingL": (0.27, 0.0, 0.52), "wingR": (-0.27, 0.0, 0.52)}, kiwi(True), hop=True, look=14, beak=True, flap=0.9)

    def shieldgeo(s, sharp):
        """Perisai kristal air: lempeng bersegi yang menonjol di tengah, ditempel di luar sirip."""
        m = Geo(); O = [(0.27, 0.66), (0.42, 0.78), (0.6, 0.64), (0.63, 0.4), (0.5, 0.12), (0.36, 0.3)] if not sharp else [(0.27, 0.7), (0.45, 0.68), (0.64, 0.42), (0.74, 0.06), (0.5, 0.2), (0.36, 0.38)]; cx, cz = (0.45, 0.47) if not sharp else (0.5, 0.42); k0 = len(m.f)
        at = lambda x, z, d: V(s * x, 0.02 - 0.07 * math.cos((x - 0.27) * 3.2) + d, z); mid = [at(cx + (x - cx) * 0.62, cz + (z - cz) * 0.62, -0.055) for x, z in O]; rim, back = [at(x, z, 0.0) for x, z in O], [at(x, z, 0.03) for x, z in O]; f, b = at(cx, cz, -0.062), at(cx, cz, 0.05); n = len(O)
        m.add([f, b] + mid + rim + back, [q for i in range(n) for j in [(i + 1) % n] for q in ((0, 2 + i, 2 + j), (2 + i, 2 + n + i, 2 + n + j, 2 + j), (2 + n + i, 2 + 2 * n + i, 2 + 2 * n + j, 2 + n + j), (1, 2 + 2 * n + j, 2 + 2 * n + i))], GLASS, None); m.flat.update(range(k0, len(m.f)))
        for x, z, q in ((0.68, 0.7, 0.022), (0.71, 0.56, 0.015), (0.3, 0.84, 0.016), (0.62, 0.16, 0.018)) if not sharp else ((0.66, 0.62, 0.017),): m.ball((s * x, -0.02, z), (q, q, q * 1.4), GLASS, None, 7, 6)
        return m
    def penguin(kind):
        def build(g, attach):
            """Pinguard: badan buah pir berperisai air. Kiwipin: hijau, berparuh panjang, berbunga. Volpin: bermahkota dan berekor petir."""
            c, r = (0, -0.03, 0.98), (0.285, 0.265, 0.255); ball(g, (0, 0.03, 0.35), (0.325, 0.29, 0.31), SHIRT, B, 22, 15); tube(g, [(0, 0.03, 0.4), (0, 0.01, 0.62), (0, -0.01, 0.84)], [0.3, 0.255, 0.225], SHIRT, B, 18, 6); ball(g, (0, -0.095, 0.37), (0.262, 0.215, 0.275), WHITE, B, 18, 13); ball(g, (0, -0.115, 0.6), (0.2, 0.165, 0.2), WHITE, B, 14, 10); ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.1, 0.88), (0.235, 0.205, 0.14), WHITE, H, 18, 11)
            g.paint += [((0, -0.26, 0.64), (0.19, 0.17, 0.2), WHITE)] + [((s * 0.128, -0.24, 0.985), (0.125, 0.2, 0.135), WHITE) for s in (1, -1)]; eyes(g, c, r, 33, 1, 0.068 if kind != "volt" else 0.066, 26 if kind == "volt" else 0, SHIRT, 1.15)
            if kind == "kiwi": longbeak(g, -0.27, 0.92, 0.95)
            else: g.tube([(0, -0.25, 0.915), (0, -0.33, 0.915), (0, -0.405, 0.885)], [0.066, 0.05, 0.008], GOLD, H, 10, 0.75); g.tube([(0, -0.25, 0.885), (0, -0.32, 0.878), (0, -0.365, 0.873)], [0.052, 0.036, 0.008], WOOD, H, 9, 0.7)
            for s in (1, -1):
                patch(g, c, r, s * 57, -19, (0.045, 0.028), 0.01, PINK, H, 0.004); webfoot(g, s, 0.14, -0.05); W = legb(s, "f"); blade(g, [(s * 0.21, 0.03, 0.72), (s * 0.36, 0.03, 0.56), (s * 0.46, 0.01, 0.33 if kind != "volt" else 0.26)], 0.105, 0.042, (s * 0.75, -0.55, 0.45), SHIRT, W, 10, 8, (0.8, 1.0, 0.9, 0.6, 0.12) if kind != "volt" else (0.8, 1.0, 0.75, 0.4, 0.03)); blade(g, [(s * 0.25, -0.0, 0.64), (s * 0.35, -0.0, 0.52), (s * 0.42, -0.015, 0.36)], 0.066, 0.024, (s * 0.75, -0.55, 0.45), WHITE if kind == "kiwi" else ACCENT, W, 8, 6, (0.4, 1.0, 0.9, 0.5, 0.06))
                if kind == "volt": [spark(g, [(s * (0.34 + dx), -0.115, z), (s * (0.43 + dx), -0.13, z - 0.03), (s * (0.38 + dx), -0.13, z - 0.1), (s * (0.5 + dx), -0.12, z - 0.13), (s * (0.46 + dx), -0.12, z - 0.21), (s * (0.57 + dx), -0.1, z - 0.27)], 0.012, W) for dx, z in ((0.0, 0.68), (0.08, 0.52))]
            T = tail(0.4)
            if kind == "water": [flame(g, (x, -0.02, 1.19), (x * 5, 0.55, 1), L, 0.045, SHIRT, H, (x * 3, 0.5, -0.1)) for x, L in ((0, 0.18), (0.035, 0.13), (-0.035, 0.12))]; flame(g, (0, 0.24, 0.2), (0, 1, -0.05), 0.24, 0.09, SHIRT, T, (0, 0, 0.35), 0.45)
            elif kind == "kiwi":
                ruff(g, c, r, ((-20, 8, 80, 280), (15, 8, 80, 280), (48, 6, 60, 300)), 0.11, 0.052, SHIRT, H, 0.5); ruff(g, (0, 0.03, 0.42), (0.31, 0.28, 0.31), ((-20, 9, 80, 280), (15, 9, 80, 280)), 0.12, 0.06, SHIRT, B, 0.9); fluff(g, (0, -0.1, 0.62), (0.18, 0.16, 0.17), 55, 0, 0.12, 0.05, WHITE, B, 0.9, 5); [flame(g, (x, -0.05, 1.2), (x * 3, 0.6, 0.9), 0.13, 0.045, SHIRT, H, (0, 0.3, 0.1)) for x in (-0.05, 0, 0.05)]; flame(g, (0, 0.24, 0.2), (0, 1, 0.0), 0.24, 0.09, SHIRT, T, (0, 0, 0.35), 0.45)
                for a, L, q in ((0.2, 0.26, LEAF2), (0.95, 0.27, LEAF), (1.75, 0.24, LEAF2), (2.4, 0.17, LEAF)): o = V(0.17, -0.09, 1.17); leaf(g, o, o + V(math.sin(a) * L, 0.02, math.cos(a) * L), 0.068, q, ear(1), (0, 0.03, 0.02))
                blossom(g, (0.18, -0.15, 1.17), (0.45, -1, 0.45), 0.105, ear(1), PINK); blossom(g, (-0.17, -0.12, 1.19), (-0.45, -0.9, 0.6), 0.08, ear(-1), PINK); leaf(g, (-0.17, -0.08, 1.18), (-0.3, -0.05, 1.29), 0.045, LEAF2, ear(-1))
            else:  # mahkota petir dan ekor bercabang
                for x, L, q, w0, y in ((0, 0.42, GOLD, 0.075, -0.13), (0.1, 0.34, GOLD, 0.06, -0.07), (-0.1, 0.34, GOLD, 0.06, -0.07), (0.055, 0.3, SHIRT, 0.075, -0.02), (-0.055, 0.3, SHIRT, 0.075, -0.02), (0.19, 0.27, SHIRT, 0.065, -0.03), (-0.19, 0.27, SHIRT, 0.065, -0.03), (0.17, 0.3, GOLD, 0.05, -0.05), (-0.17, 0.3, GOLD, 0.05, -0.05)): flame(g, (x, y, 1.19 - abs(x) * 0.5), (x * 4.4, 0.42, 1), L, w0, q, H, (0, 0.25, 0.1), 0.5)
                flame(g, (0, -0.2, 1.17), (0, -0.85, -0.55), 0.16, 0.055, GOLD, H, (0, 0, -0.2), 0.4)
                for s in (1, -1): flame(g, (s * 0.05, -0.27, 1.05), (s * 0.9, 0.2, 0.62), 0.27, 0.036, GLASS, H, (0, 0.1, 0.2), 0.5); flame(g, (s * 0.24, 0.02, 0.96), (s, 0.6, -0.25), 0.18, 0.07, SHIRT, H)
                fluff(g, (0, -0.1, 0.66), (0.19, 0.165, 0.16), 65, 0, 0.17, 0.062, WHITE, B, 0.9, 7); fluff(g, (0, -0.1, 0.6), (0.19, 0.17, 0.17), 40, 0, 0.17, 0.06, WHITE, B, 0.9, 4); flame(g, (0, 0.24, 0.24), (0, 1, 0.0), 0.26, 0.1, SHIRT, T, (0, 0, 0.35), 0.45); zbolt(g, (0.03, 0.34, 0.32), (0.34, 0.66, 0.98), 0.12, {"tail2": 1}, GOLD, WHITE, 1); zbolt(g, (-0.03, 0.34, 0.28), (-0.24, 0.66, 0.6), 0.09, {"tail2": 1}, GOLD, WHITE, -1)
            birdtag(g, attach, 1.04, (0, -0.02, 0.765), 0.25, 4, [(f"kaca_{'lr'[s < 0]}", shieldgeo(s, kind == "volt"), "f" + "lr"[s < 0]) for s in (1, -1)])
        return build
    PJ = joints((0, 0.03, 0.3), (0, -0.01, 0.78), (0, -0.27, 0.985), (0.17, -0.09, 1.16), (0.22, 0.03, 0.7), (0.14, 0.0, 0.17), (0, 0.24, 0.22), (0, 0.36, 0.3))
    for name, kind in (("pinguard", "water"), ("kiwipin", "kiwi"), ("volpin", "volt")): make(name, 1.04, PJ, penguin(kind), swing=0.75, look=12, waddle=True, beak=kind == "kiwi")

    def swallow(g, attach):
        """Swalvolt: layang-layang yang selalu terbang; sayap lebar bertepi neon dan ekor bercabang dua dari petir."""
        c, r = (0, -0.22, 1.13), (0.232, 0.222, 0.21); tube(g, [(0, 0.42, 0.7), (0, 0.24, 0.8), (0, 0.02, 0.9), (0, -0.14, 1.02)], [0.07, 0.165, 0.205, 0.17], SHIRT, B, 18, 9); tube(g, [(0, 0.3, 0.7), (0, 0.12, 0.77), (0, -0.06, 0.88), (0, -0.19, 1.0)], [0.075, 0.15, 0.17, 0.13], ACCENT, B, 16, 8); ball(g, (0, -0.13, 0.9), (0.12, 0.1, 0.13), SKIN, B, 12, 8); fluff(g, (0, -0.11, 0.95), (0.14, 0.12, 0.13), 58, 0, 0.15, 0.052, SKIN, B, 0.9, 6)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.29, 1.04), (0.185, 0.165, 0.115), ACCENT, H, 16, 10); g.paint += [((s * 0.115, -0.38, 1.12), (0.11, 0.17, 0.115), ACCENT) for s in (1, -1)]; eyes(g, c, r, 36, 1, 0.069)
        g.tube([(0, -0.4, 1.085), (0, -0.48, 1.08), (0, -0.55, 1.05)], [0.058, 0.042, 0.007], WOOD, H, 10, 0.75); g.tube([(0, -0.4, 1.04), (0, -0.46, 1.015), (0, -0.505, 1.0)], [0.045, 0.034, 0.008], WOOD, H, 9, 0.7); g.ball((0, -0.445, 1.05), (0.034, 0.05, 0.018), PINK, H, 8, 5)
        for x, L, q, w0 in ((0, 0.42, GOLD, 0.066), (0.04, 0.3, GOLD, 0.05), (-0.04, 0.3, GOLD, 0.05), (0.09, 0.24, SHIRT, 0.055), (-0.09, 0.24, SHIRT, 0.055)): flame(g, (x, -0.25, 1.3 - abs(x) * 0.4), (x * 5, 0.6, 1), L, w0, q, H, (0, 0.3, 0.05), 0.5)
        flame(g, (0, -0.33, 1.3), (0, -0.8, -0.7), 0.15, 0.048, GOLD, H, (0, 0, -0.1), 0.4)
        for s in (1, -1):
            for z, L in ((1.26, 0.27), (1.2, 0.21)): flame(g, (s * 0.15, -0.25, z), (s, 0.5, 0.55), L, 0.042, GLASS, ear(s), (0, 0.1, 0.25), 0.5)
            wing(g, s, (s * 0.15, 0.0, 0.98), 0.98, 0.5, (SHIRT, GLASS, SHIRT, GOLD), ((7, 0.98), (7, 1.12), (7, 0.93), (6, 0.46)), SHIRT, 0.095, 0.16)
            L = legb(s, "b"); g.tube([(s * 0.08, 0.1, 0.68), (s * 0.095, 0.06, 0.58), (s * 0.1, 0.02, 0.54)], [0.036, 0.024, 0.024], HAIR, L, 8); [g.tube([(s * 0.1, 0.02, 0.54), (s * 0.1 + 0.055 * t, -0.05, 0.53), (s * 0.1 + 0.07 * t, -0.075, 0.485)], [0.022, 0.018, 0.006], HAIR, L, 6) for t in (-0.8, 0, 0.8)]
            T = {"tail": 1} if s > 0 else {"tail2": 1}; blade(g, [(s * 0.03, 0.36, 0.74), (s * 0.1, 0.56, 0.66), (s * 0.22, 0.86, 0.5)], 0.062, 0.022, (0, -0.5, 1), SHIRT, T, 7, 6, (0.6, 1.0, 0.8, 0.45, 0.03), 0.4); zbolt(g, (s * 0.04, 0.4, 0.755), (s * 0.27, 1.0, 0.44), 0.1, T, GOLD, GLASS, s)
        birdtag(g, attach, 1.05, (0, -0.13, 1.0), 0.187, 40)
    make("swalvolt", 1.05, joints((0, 0.05, 0.86), (0, -0.14, 1.0), (0, -0.42, 1.13), (0.15, -0.22, 1.24), (0.15, -0.02, 0.8), (0.08, 0.1, 0.7), (0, 0.38, 0.74), (0, 0.4, 0.74), (0.15, 0.0, 0.98)), swallow, look=12, fly=0.5)
