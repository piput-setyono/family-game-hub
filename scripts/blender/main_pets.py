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

    # ================================================================ API: Fenara (fennec) - Tribara (rubah merah) - Pancaflare (serigala); ekor 1, 3, 5
    def fox_ear(g, s, base, mid, tip, w, rim=True, inner=HAIR):
        b, m, t = (V(s * p[0], p[1], p[2]) for p in (base, mid, tip)); f = V(s * 0.012, -0.045, 0.0); N = (s * 0.55, -1, 0.25)
        blade(g, [b, m, t], w, 0.045, N, SHIRT, ear(s), 12, 8, (0.6, 0.98, 1.0, 0.66, 0.03)); blade(g, [b.lerp(m, 0.18) + f, m + f, t.lerp(m, 0.16) + f], w * 0.68, 0.03, N, inner, ear(s), 10, 7, (0.45, 0.95, 1.0, 0.62, 0.03))
        if rim:
            d = (t - b).normalized(); q = V(s * 0.5, 0.2, -0.75)
            for k, col, L in ((0.3, ACCENT, 0.2), (0.48, GOLD, 0.2), (0.64, ACCENT, 0.17)): flame(g, b.lerp(t, k) + q * w * 0.62, d + q * 0.55, L, 0.052, col, ear(s), (0, 0, 0.35), 0.5, 7, 6)
    def crest(g, y, z, k, w=H):
        """Jambul api di dahi: kuning di tengah, jingga di luar."""
        for x, L, r, q, dy in ((0, 0.4, 0.1, GOLD, -0.05), (0.075, 0.33, 0.085, ACCENT, 0.0), (-0.08, 0.36, 0.085, ACCENT, 0.0), (0.03, 0.44, 0.085, SHIRT, 0.06), (-0.035, 0.3, 0.075, GOLD, 0.07)): flame(g, (x * k, y + dy * k, z), (x * 2.2, 0.5, 1), L * k, r * k, q, w, (x * 1.5, 0.45, 0.1), 0.62)
        flame(g, (0, y - 0.1 * k, z + 0.03), (0, -0.75, -0.65), 0.13 * k, 0.055 * k, GOLD, w, (0, 0, 0.1), 0.5)
    def fire_tail(g, a, L, w0, bend, i, o=(0.5, 0.62), wide=True):
        """Satu ekor api: pita S yang berujung lidah api. a = condong dari tegak (radian)."""
        u, z = math.sin(a), math.cos(a); X = V(math.cos(a), 0, -math.sin(a)) * bend; q = lambda y, h, k: V(u * h, o[0] + y, o[1] + z * h * 0.95 + 0.1 * abs(u) * h) + X * k
        P = [q(0, 0, 0), q(0.24 * L, 0.05 * L, 0.02), q(0.5 * L, 0.22 * L, 0.06), q(0.64 * L, 0.52 * L, 0.02), q(0.6 * L, 0.84 * L, -0.1), q(0.74 * L, 1.06 * L, -0.02)]; W = tail(o[0] + 0.3); N = (u * 0.3 + 0.12, -0.7, z * 0.4)
        blade(g, P, w0, w0 * 0.55, N, SHIRT if i % 2 == 0 else ACCENT, W, 11, 13, (0.3, 0.75, 1.0, 1.0, 0.72, 0.03), 0.8); blade(g, [p + V(0, -w0 * 0.26, w0 * 0.2) for p in P[1:]], w0 * 0.62, w0 * 0.34, N, GOLD, W, 8, 11, (0.1, 0.7, 1.0, 0.75, 0.03), 0.8); blade(g, [p + V(u * 0.03, w0 * 0.28, w0 * 0.28) for p in P[2:]], w0 * 0.56, w0 * 0.32, N, ACCENT if i % 2 == 0 else GOLD, W, 8, 9, (0.1, 0.8, 1.0, 0.7, 0.03), 0.8)
        for k, r0 in ((2, 0.6), (3, 0.62), (4, 0.46)): flame(g, P[k], (P[min(k + 1, 5)] - P[k - 1]).normalized() * 0.7 - X * 0.75, 0.3 * L, w0 * r0, (ACCENT, GOLD, SHIRT)[(i + k) % 3], W, X * 0.3, 0.5)
    def fennec(g, attach):
        c, r = (0, -0.2, 0.76), (0.325, 0.29, 0.275); ball(g, (0, 0.09, 0.34), (0.19, 0.27, 0.185), SHIRT, B, 18, 12); ball(g, (0, -0.1, 0.36), (0.165, 0.16, 0.19), SKIN, B, 14, 10); fluff(g, (0, -0.08, 0.43), (0.16, 0.16, 0.13), 60, -8, 0.16, 0.065, SKIN, B, 0.9, 6)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.285, 0.66), (0.27, 0.23, 0.165), SKIN, H, 20, 12); tube(g, [(0, -0.4, 0.685), (0, -0.52, 0.67), (0, -0.585, 0.665)], [0.11, 0.072, 0.042], SKIN, H, 13, 5); ball(g, (0, -0.625, 0.69), (0.03, 0.02, 0.02), DARK, H, 8, 6); mouth(g, (0, -0.51, 0.665), (0.08, 0.095, 0.055), -16, 44, 7); eyes(g, c, r, 34, -2, 0.092)
        for s in (1, -1):
            b, m, t = V(s * 0.17, -0.06, 0.92), V(s * 0.38, 0.0, 1.14), V(s * 0.56, 0.08, 1.52); f = V(s * 0.012, -0.05, 0); N = (s * 0.5, -1, 0.2); blade(g, [b, m, t], 0.215, 0.045, N, SHIRT, ear(s), 13, 9, (0.55, 0.95, 1.0, 0.72, 0.04)); blade(g, [b.lerp(m, 0.16) + f, m + f, t.lerp(m, 0.2) + f], 0.15, 0.03, N, HAIR, ear(s), 11, 8, (0.45, 0.95, 1.0, 0.66, 0.04))
            for k, q, L, x in ((0.86, GOLD, 0.26, 0.0), (0.8, ACCENT, 0.2, 0.05), (0.8, ACCENT, 0.2, -0.05)): flame(g, m.lerp(t, k) + V(s * x, 0, 0), (s * 0.45 + x * 4, 0.15, 1), L, 0.06, q, ear(s), (0, 0.2, 0.1), 0.5)
            flame(g, (s * 0.26, -0.15, 0.69), (s, 0.25, -0.4), 0.19, 0.075, SKIN, H, (0, 0.1, 0.35)); limb(g, s, "f", (0.11, -0.08, 0.32), (0.125, -0.1, 0.19), (0.125, -0.11), [0.09, 0.075, 0.068], SHIRT, (0.08, 0.1, 0.055), SHIRT, None, SKIN); limb(g, s, "b", (0.12, 0.23, 0.32), (0.14, 0.26, 0.19), (0.14, 0.23), [0.12, 0.082, 0.068], SHIRT, (0.08, 0.104, 0.055), SHIRT, None, SKIN)
        crest(g, -0.24, 0.98, 0.62); T = tail(0.55); tube(g, [(0, 0.28, 0.35), (0.02, 0.46, 0.31), (0.04, 0.72, 0.4), (0.04, 0.88, 0.66), (0.02, 0.86, 0.92)], [0.07, 0.17, 0.26, 0.255, 0.16], SHIRT, T, 16, 10)
        for i in range(9): a = i * 0.698; d = V(math.cos(a), 0.9 * math.sin(a), 0); flame(g, V(0.04, 0.87, 0.76) + d * 0.17, d * 0.35 + V(0, -0.05, 1), 0.4 - 0.04 * (i % 2), 0.11, (ACCENT, GOLD)[i % 2], {"tail2": 1}, d * -0.45, 0.6)
        flame(g, (0.03, 0.86, 0.9), (0, -0.05, 1), 0.42, 0.13, GOLD, {"tail2": 1}, (0, -0.25, 0.1), 0.8); finish(g, attach, 1.06, ((0.24, -0.33, 0.97), (0.5, -0.8, 0.5)), (0, -0.09, 0.53), 0.14, 8)
    make("flare_fox_1", 1.06, joints((0, 0.1, 0.35), (0, -0.1, 0.56), (0, -0.45, 0.745), (0.19, -0.06, 0.94), (0.11, -0.08, 0.3), (0.12, 0.24, 0.3), (0, 0.27, 0.35), (0.02, 0.55, 0.33)), fennec, look=12, swing=1.15)

    def redfox(g, attach):
        """Tribara: rubah merah ramping, tiga ekor api."""
        c, r = (0, -0.41, 1.17), (0.265, 0.265, 0.225); ball(g, (0, 0.18, 0.66), (0.18, 0.4, 0.19), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.7), (0.185, 0.2, 0.225), SHIRT, B, 16, 11); tube(g, [(0, -0.12, 0.78), (0, -0.25, 0.94), (0, -0.33, 1.07)], [0.17, 0.145, 0.14], SHIRT, B, 13, 6); ball(g, (0, -0.21, 0.69), (0.14, 0.14, 0.2), SKIN, B, 14, 10); fluff(g, (0, -0.22, 0.88), (0.16, 0.15, 0.17), 58, 10, 0.27, 0.085, SKIN, B, 1.1, 7); fluff(g, (0, -0.21, 0.74), (0.15, 0.16, 0.17), 42, 0, 0.23, 0.08, SKIN, B, 1.1, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.49, 1.085), (0.215, 0.2, 0.125), SKIN, H, 18, 11); tube(g, [(0, -0.6, 1.1), (0, -0.75, 1.075), (0, -0.87, 1.07)], [0.115, 0.075, 0.042], SKIN, H, 13, 6); ball(g, (0, -0.91, 1.095), (0.032, 0.022, 0.022), DARK, H, 9, 6); mouth(g, (0, -0.76, 1.068), (0.08, 0.14, 0.055), -14, 48, 6); eyes(g, c, r, 37, 2, 0.07, 16, SHIRT, 1.0)
        for s in (1, -1):
            for z, l, q in ((1.13, 0.25, SHIRT), (1.05, 0.26, SKIN), (0.99, 0.17, SKIN)): flame(g, (s * 0.18, -0.36, z), (s, 0.5, -0.25), l, 0.08, q, H, (0, 0.2, 0.35))
            fox_ear(g, s, (0.13, -0.32, 1.32), (0.22, -0.25, 1.52), (0.29, -0.15, 1.78), 0.115, True); limb(g, s, "f", (0.12, -0.13, 0.68), (0.135, -0.12, 0.38), (0.135, -0.16), [0.108, 0.07, 0.058], SHIRT, (0.074, 0.106, 0.055), HAIR, HAIR, SKIN, 0.8); limb(g, s, "b", (0.125, 0.42, 0.66), (0.16, 0.51, 0.37), (0.15, 0.43), [0.15, 0.076, 0.057], SHIRT, (0.074, 0.106, 0.053), HAIR, HAIR, SKIN, 0.8)
            for i in range(3): flame(g, (s * (0.12 + 0.02 * i), -0.18 + 0.07 * i, 0.98 - 0.06 * i), (s * 0.6, 0.75, 0.1 - 0.25 * i), 0.3, 0.085, (GOLD, ACCENT, SHIRT)[i], B, (0, 0.1, 0.3), 0.5)
        crest(g, -0.47, 1.35, 1.0)
        for i in range(4): flame(g, (0, -0.3 + 0.09 * i, 1.32 - 0.13 * i), (0, 0.8, 0.8), 0.3, 0.075, (ACCENT, GOLD)[i % 2], H if i < 2 else B, (0, 0.2, 0.2), 0.6)
        for i, (a, b) in enumerate(((0, 1), (46, -1), (-46, 1))): fire_tail(g, math.radians(a), 1.2 if not i else 1.08, 0.165, b, i, (0.5, 0.68))
        finish(g, attach, 0.98, ((0.19, -0.53, 1.35), (0.5, -0.8, 0.5)), (0, -0.25, 0.98), 0.16, 26)
    make("flare_fox_2", 0.98, joints((0, 0.14, 0.64), (0, -0.29, 1.0), (0, -0.65, 1.178), (0.14, -0.32, 1.32), (0.12, -0.13, 0.62), (0.125, 0.43, 0.62), (0, 0.5, 0.68), (0, 0.8, 0.68)), redfox, swing=1.1)

    def firewolf(g, attach):
        """Pancaflare: serigala api berotot, surai tebal, lima ekor yang mengembang seperti kipas."""
        c, r = (0, -0.52, 1.24), (0.275, 0.28, 0.235); ball(g, (0, 0.2, 0.74), (0.215, 0.42, 0.22), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.8), (0.275, 0.26, 0.3), SHIRT, B, 18, 12); tube(g, [(0, -0.14, 0.92), (0, -0.3, 1.06), (0, -0.42, 1.15)], [0.25, 0.215, 0.19], SHIRT, B, 13, 6); ball(g, (0, -0.24, 0.76), (0.18, 0.18, 0.25), SKIN, B, 14, 10)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.61, 1.15), (0.215, 0.2, 0.13), SKIN, H, 18, 11); tube(g, [(0, -0.7, 1.19), (0, -0.88, 1.165), (0, -1.02, 1.16)], [0.15, 0.108, 0.07], SHIRT, H, 14, 6); tube(g, [(0, -0.68, 1.12), (0, -0.88, 1.115), (0, -1.01, 1.12)], [0.15, 0.098, 0.055], SKIN, H, 13, 6); ball(g, (0, -1.075, 1.185), (0.044, 0.028, 0.03), DARK, H, 9, 6); mouth(g, (0, -0.88, 1.115), (0.104, 0.175, 0.062), -12, 52, 6); eyes(g, c, r, 40, 3, 0.064, 26, SHIRT, 0.92)
        for s in (1, -1):
            blade(g, [(s * 0.14, -0.42, 1.4), (s * 0.19, -0.37, 1.54), (s * 0.24, -0.29, 1.72)], 0.1, 0.042, (s * 0.35, -1, 0.1), SHIRT, ear(s), 11, 8, (0.85, 1.0, 0.85, 0.5, 0.04)); blade(g, [(s * 0.15, -0.46, 1.43), (s * 0.192, -0.412, 1.54), (s * 0.23, -0.34, 1.66)], 0.06, 0.028, (s * 0.35, -1, 0.1), HAIR, ear(s), 9, 7, (0.8, 1.0, 0.8, 0.45, 0.04)); flame(g, (s * 0.2, -0.32, 1.56), (s * 0.4, 0.5, 1), 0.3, 0.05, GOLD, ear(s), (0, 0.3, 0.1), 0.5)
            limb(g, s, "f", (0.18, -0.14, 0.76), (0.2, -0.13, 0.42), (0.2, -0.19), [0.165, 0.105, 0.088], SHIRT, (0.108, 0.145, 0.07), HAIR, HAIR, SKIN, 0.8); limb(g, s, "b", (0.165, 0.47, 0.72), (0.215, 0.58, 0.4), (0.205, 0.49), [0.2, 0.108, 0.084], SHIRT, (0.104, 0.14, 0.067), HAIR, HAIR, SKIN, 0.8)
            for n, x, y, z in (("f", 0.22, -0.15, 0.36), ("b", 0.23, 0.55, 0.34)):
                for k in range(4): a = -1.0 + 0.9 * k; flame(g, (s * (x - 0.02 + 0.07 * math.sin(a)), y - 0.05 * math.cos(a), z), (s * 0.4 * math.sin(a), 0.25 - 0.35 * math.cos(a), 1), 0.23, 0.058, (GOLD, ACCENT)[k % 2], legb(s, n), (0, 0.1, 0.1), 0.5)
        crest(g, -0.6, 1.43, 1.0)
        for ring, (n, y, z, R, L, w0) in enumerate(((13, -0.36, 1.16, 0.17, 0.42, 0.105), (14, -0.24, 1.02, 0.2, 0.48, 0.115), (14, -0.08, 0.96, 0.2, 0.46, 0.115), (9, 0.1, 0.92, 0.16, 0.36, 0.1))):  # surai api berlapis
            for i in range(n): a = 2 * math.pi * (i + 0.5 * (ring % 2)) / n; low = math.cos(a) < -0.45; d = V(math.sin(a), 0.75 if not low else -0.05, math.cos(a) * 0.9); flame(g, V(math.sin(a) * R, y - (0.06 if low else 0), z + math.cos(a) * R * 0.85), d, L * (0.8 if low else 1), w0, SKIN if low and ring < 2 else (GOLD, ACCENT, SHIRT)[(i + ring) % 3], B if ring else H, (0, 0.2, 0.25 if not low else -0.1), 0.5)
        for i, (a, L, b) in enumerate(((0, 1.62, 1), (37, 1.54, -1), (-37, 1.54, 1), (76, 1.4, 1), (-76, 1.4, -1))): fire_tail(g, math.radians(a), L, 0.205, b, i, (0.56, 0.76))
        finish(g, attach, 1.08, ((0.2, -0.66, 1.43), (0.5, -0.8, 0.5)), (0, -0.36, 1.06), 0.24, 34)
    make("flare_fox_3", 1.08, joints((0, 0.14, 0.72), (0, -0.38, 1.1), (0, -0.77, 1.25), (0.15, -0.41, 1.42), (0.18, -0.14, 0.7), (0.165, 0.48, 0.68), (0, 0.56, 0.76), (0, 0.86, 0.76)), firewolf)

    # ================================================================ AIR: Lutrin (berang-berang) - Selkara (anjing laut) - Elasmora (elasmosaurus)
    def splash(g, P, w0, W, tip=GLASS):
        """Ujung ekor air: biru tua menjadi biru muda dan putih."""
        P = [Vector(p) for p in P]; blade(g, P, w0, w0 * 0.55, (0.25, -0.5, 1), tip, W, 11, 10, (0.8, 1.0, 0.92, 0.6, 0.03), 0.4)
        for s in (1, -1): blade(g, [P[0] + V(s * w0 * 0.5, 0, 0), P[1] + V(s * w0 * 0.8, 0.02, 0), P[2] + V(s * w0 * 0.95, 0.05, -0.02)], w0 * 0.55, w0 * 0.3, (s * 0.4, -0.5, 1), WHITE if s > 0 else tip, W, 8, 7, (0.6, 1.0, 0.8, 0.03), 0.4)
    def fish_ear(g, s, o, k, n=3):
        o = V(s * o[0], o[1], o[2])
        for i in range(n): a = math.radians(48 - 44 * i); d = V(s * math.cos(a), 0.35, math.sin(a)); L = k * (1.0, 1.08, 0.8)[i]; blade(g, [o, o + d * L * 0.55, o + d * L], k * 0.27, 0.026, (0, -1, 0.2), SHIRT if i != 1 else GLASS, ear(s), 9, 7, (0.6, 1.0, 0.85, 0.05)); blade(g, [o + d * L * 0.15 + V(0, -0.02, 0), o + d * L * 0.5 + V(0, -0.022, 0), o + d * L * 0.85 + V(0, -0.015, 0)], k * 0.13, 0.02, (0, -1, 0.2), GLASS if i != 1 else WHITE, ear(s), 7, 6, (0.4, 1.0, 0.8, 0.05))
    def topfin(g, y, z, k):
        """Jambul sirip dua helai yang condong ke belakang."""
        blade(g, [(0, y - 0.02 * k, z - 0.02), (0, y - 0.03 * k, z + 0.14 * k), (0, y + 0.06 * k, z + 0.27 * k), (0, y + 0.2 * k, z + 0.36 * k)], 0.1 * k, 0.085 * k, (1, 0, 0), GLASS, H, 11, 9, (0.8, 1.0, 0.8, 0.45, 0.03)); blade(g, [(0, y + 0.1 * k, z - 0.02), (0, y + 0.14 * k, z + 0.1 * k), (0, y + 0.27 * k, z + 0.17 * k), (0, y + 0.4 * k, z + 0.16 * k)], 0.085 * k, 0.075 * k, (1, 0, 0), SHIRT, H, 10, 9, (0.8, 1.0, 0.8, 0.45, 0.03))
    def grin(g, y, z, w0, w=H):
        """Mulut terbuka yang ceria."""
        ball(g, (0, y, z), (w0 * 0.62, w0 * 0.5, w0 * 0.34), PINK, w, 10, 7); g.tube([(-w0 * 1.1, y + w0 * 0.55, z + w0 * 0.42), (-w0 * 0.55, y - w0 * 0.22, z + w0 * 0.1), (0, y - w0 * 0.42, z + w0 * 0.24), (w0 * 0.55, y - w0 * 0.22, z + w0 * 0.1), (w0 * 1.1, y + w0 * 0.55, z + w0 * 0.42)], [0.004, 0.009, 0.007, 0.009, 0.004], DARK, w, 5)
    def paddle(g, P, w0, W):
        """Ekor dayung pipih dengan ujung bercahaya."""
        P = [Vector(p) for p in P]; blade(g, P, w0, w0 * 0.3, (0, -0.5, 1), SHIRT, W, 12, 9, (0.55, 0.85, 1.0, 1.0, 0.5)); blade(g, [P[-2].lerp(P[-1], 0.2) + V(0, 0, 0.012), P[-1], P[-1] + (P[-1] - P[-2]) * 0.55], w0 * 1.02, w0 * 0.33, (0, -0.5, 1), GLASS, W, 12, 7, (0.7, 1.0, 0.95, 0.5, 0.05), 0.5)
        for s in (1, -1): blade(g, [P[1] + V(s * w0 * 0.3, 0, w0 * 0.24), P[2] + V(s * w0 * 0.42, 0, w0 * 0.26), P[-1] + V(s * w0 * 0.4, 0, w0 * 0.22)], w0 * 0.1, w0 * 0.12, (0, -0.5, 1), GLASS, W, 6, 6, (0.2, 1.0, 1.0, 0.3))
    def otter(g, attach):
        c, r = (0, -0.1, 0.9), (0.355, 0.32, 0.3); tube(g, [(0, 0.12, 0.2), (0, 0.07, 0.37), (0, 0.0, 0.57), (0, -0.05, 0.72)], [0.25, 0.285, 0.225, 0.18], SHIRT, B, 18, 8); ball(g, (0, -0.08, 0.38), (0.21, 0.21, 0.25), SKIN, B, 16, 12)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.2, 0.785), (0.31, 0.245, 0.165), SKIN, H, 20, 12)
        for s in (1, -1): ball(g, (s * 0.07, -0.41, 0.81), (0.1, 0.085, 0.072), SKIN, H, 13, 9); g.tube([(s * 0.13, -0.45, 0.81), (s * 0.24, -0.45, 0.825)], [0.005, 0.002], DARK, H, 4); g.tube([(s * 0.13, -0.45, 0.785), (s * 0.24, -0.445, 0.775)], [0.005, 0.002], DARK, H, 4)
        ball(g, (0, -0.495, 0.86), (0.055, 0.032, 0.036), HAIR, H, 10, 7); grin(g, -0.44, 0.755, 0.085); eyes(g, c, r, 36, 2, 0.092); topfin(g, -0.14, 1.16, 0.72)
        for s in (1, -1):
            blade(g, [(s * 0.29, -0.05, 1.0), (s * 0.37, -0.03, 1.06), (s * 0.41, 0.0, 1.11)], 0.075, 0.035, (s * 0.4, -1, 0), SHIRT, ear(s), 9, 6, (0.8, 1.0, 0.95, 0.6)); ball(g, (s * 0.36, -0.075, 1.05), (0.04, 0.02, 0.04), GLASS, ear(s), 8, 5); L = legb(s, "f"); tube(g, [(s * 0.19, -0.02, 0.58), (s * 0.28, -0.08, 0.47), (s * 0.3, -0.18, 0.37)], [0.105, 0.09, 0.07], SHIRT, L, 12, 6); ball(g, (s * 0.3, -0.2, 0.35), (0.075, 0.08, 0.066), SHIRT, L, 10, 7); limb(g, s, "b", (0.15, 0.05, 0.27), (0.2, 0.0, 0.16), (0.2, -0.07), [0.155, 0.13, 0.105], SHIRT, (0.115, 0.16, 0.055), SHIRT, None, WHITE)
        T = tail(0.52); tube(g, [(0, 0.2, 0.2), (0, 0.4, 0.13), (0, 0.56, 0.13)], [0.18, 0.13, 0.09], SHIRT, T, 13, 6); paddle(g, [(0, 0.46, 0.13), (0, 0.68, 0.15), (0, 0.9, 0.27), (0, 1.05, 0.46)], 0.185, T); finish(g, attach, 1.03, ((0.25, -0.28, 1.1), (0.5, -0.8, 0.5)), (0, -0.05, 0.645), 0.185, 6)
    make("aqua_drake_1", 1.03, joints((0, 0.08, 0.33), (0, -0.06, 0.68), (0, -0.4, 0.91), (0.29, -0.04, 1.0), (0.19, -0.03, 0.56), (0.15, 0.05, 0.25), (0, 0.24, 0.19), (0, 0.52, 0.13)), otter, swing=0.62, look=13)

    def flipper(g, s, n, pts, w0, color=SHIRT):
        """Sirip renang berjari: pipih, menapak di tanah."""
        L = legb(s, n); P = [V(s * p[0], p[1], p[2]) for p in pts]; tube(g, [P[0], P[1]], [w0 * 0.95, w0 * 0.75], color, L, 12, 4); blade(g, P, w0 * 1.15, w0 * 0.36, (0, -0.25, 1), color, L, 12, 9, (0.7, 0.85, 1.0, 1.0, 0.45)); blade(g, [P[1].lerp(P[-1], 0.35) + V(0, 0, w0 * 0.1), P[-1].lerp(P[-2], 0.2) + V(0, 0, w0 * 0.08), P[-1] + (P[-1] - P[-2]) * 0.3], w0 * 0.95, w0 * 0.3, (0, -0.25, 1), GLASS, L, 11, 7, (0.4, 0.95, 1.0, 0.8, 0.3))
        d = (P[-1] - P[-2]).normalized(); e = d.cross(V(0, 0, 1)).normalized()
        for k in (-1, 0, 1): g.ball(P[-1] + d * w0 * 0.42 + e * k * w0 * 0.55 + V(0, 0, 0.0), (w0 * 0.15, w0 * 0.15, w0 * 0.11), WHITE, L, 6, 4)
    def shell(g, sc, sr, tilt, w=B):
        Q = Matrix.Rotation(math.radians(tilt), 3, "X"); sc = V(*sc); g.ball(sc, sr, STONE, w, 18, 12, Q); g.tube([sc + Q @ V(sr[0] * 1.05 * math.cos(a), sr[1] * 1.05 * math.sin(a), -sr[2] * 0.15) for a in [2 * math.pi * i / 20 for i in range(21)]], [sr[0] * 0.13] * 21, WOOD, w, 7)
        for x, y, k in ((0, 0, 0.42), (0, 0.58, 0.34), (0, -0.58, 0.34), (0.55, 0.3, 0.35), (-0.55, 0.3, 0.35), (0.55, -0.3, 0.35), (-0.55, -0.3, 0.35)): X, Y = x * sr[0], y * sr[1]; Z = sr[2] * math.sqrt(max(0.05, 1 - x * x - y * y)); n = V(X / sr[0] ** 2, Y / sr[1] ** 2, Z / sr[2] ** 2).normalized(); u = V(1, 0, 0); u = (u - n * u.dot(n)).normalized(); v = n.cross(u); rock(g, sc + Q @ V(X, Y, Z), (k * sr[0], k * sr[1], 0.036), LEAF, w, 3, 6, 3, Q @ Matrix((u, v, n)).transposed(), 0.02)
    def seal(g, attach):
        """Selkara: anjing laut padat bersandar pada sirip depannya, bercangkang batu laut."""
        c, r = (0, -0.42, 0.98), (0.3, 0.3, 0.265); tube(g, [(0, 0.86, 0.24), (0, 0.58, 0.31), (0, 0.24, 0.38), (0, -0.08, 0.5), (0, -0.27, 0.7), (0, -0.36, 0.88)], [0.15, 0.25, 0.335, 0.31, 0.24, 0.205], SHIRT, B, 20, 13); tube(g, [(0, 0.3, 0.22), (0, -0.08, 0.36), (0, -0.3, 0.58), (0, -0.4, 0.8)], [0.24, 0.27, 0.205, 0.16], SKIN, B, 16, 9)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.52, 0.875), (0.25, 0.225, 0.145), SKIN, H, 18, 11)
        for s in (1, -1): ball(g, (s * 0.065, -0.71, 0.9), (0.095, 0.09, 0.07), SKIN, H, 13, 9); [g.tube([(s * 0.12, -0.75, 0.9 - 0.025 * k), (s * 0.27, -0.74, 0.92 - 0.05 * k)], [0.005, 0.002], DARK, H, 4) for k in range(3)]
        ball(g, (0, -0.795, 0.955), (0.052, 0.032, 0.034), HAIR, H, 10, 7); grin(g, -0.73, 0.845, 0.08); eyes(g, c, r, 37, 3, 0.082, 10, SHIRT, 1.02); topfin(g, -0.46, 1.2, 0.72)
        for s in (1, -1):
            for a, k, q in ((26, 0.62, SHIRT), (6, 0.54, GLASS), (-16, 0.42, SHIRT)): o = V(s * 0.25, -0.34, 0.98); d = V(s * 0.6, 0.85, math.sin(math.radians(a)) * 1.1).normalized(); blade(g, [o, o + d * k * 0.5 + V(s * 0.03, 0, 0.01), o + d * k], 0.085, 0.026, (s * 0.6, -0.5, 0.5), q, ear(s), 9, 8, (0.5, 0.9, 1.0, 0.65, 0.04))
            flipper(g, s, "f", ((0.22, -0.1, 0.42), (0.36, -0.14, 0.24), (0.5, -0.2, 0.09), (0.64, -0.3, 0.055)), 0.135); flipper(g, s, "b", ((0.12, 0.7, 0.24), (0.24, 0.8, 0.16), (0.34, 0.92, 0.08), (0.42, 1.06, 0.055)), 0.1)
        shell(g, (0, 0.27, 0.6), (0.31, 0.39, 0.23), -10); T = tail(1.02); tube(g, [(0, 0.78, 0.26), (0, 1.0, 0.22), (0, 1.22, 0.3), (0, 1.34, 0.52), (0, 1.27, 0.72)], [0.17, 0.14, 0.115, 0.095, 0.075], SHIRT, T, 14, 10); splash(g, [(0, 1.3, 0.64), (0, 1.2, 0.86), (0, 1.08, 0.96), (0, 0.92, 0.98)], 0.15, {"tail2": 1}); finish(g, attach, 1.12, ((0.21, -0.55, 1.19), (0.5, -0.8, 0.5)), (0, -0.3, 0.77), 0.235, 34)
    make("aqua_drake_2", 1.12, joints((0, 0.14, 0.4), (0, -0.34, 0.84), (0, -0.67, 0.998), (0.25, -0.34, 0.98), (0.24, -0.11, 0.4), (0.14, 0.72, 0.22), (0, 0.84, 0.24), (0, 1.04, 0.22)), seal, swing=0.42, look=13)

    def elasmo(g, attach):
        """Elasmora: elasmosaurus berleher sangat panjang, sayap sirip transparan, kaki berkristal es."""
        c, r = (0, -0.86, 2.02), (0.2, 0.235, 0.17); N = [(0, 0.62, 0.62), (0, 0.3, 0.7), (0, -0.08, 0.72), (0, -0.4, 0.9), (0, -0.56, 1.2), (0, -0.56, 1.52), (0, -0.62, 1.8), (0, -0.78, 1.97)]; tube(g, N, [0.21, 0.32, 0.315, 0.225, 0.165, 0.138, 0.125, 0.125], SHIRT, B, 20, 20); tube(g, [(0, 0.3, 0.5), (0, -0.12, 0.54), (0, -0.48, 0.78), (0, -0.66, 1.18), (0, -0.655, 1.52), (0, -0.72, 1.76)], [0.23, 0.25, 0.165, 0.105, 0.088, 0.08], SKIN, B, 15, 15)
        ball(g, c, r, SHIRT, H, 24, 16); tube(g, [(0, -0.92, 2.0), (0, -1.08, 1.95), (0, -1.22, 1.93)], [0.145, 0.105, 0.064], SHIRT, H, 14, 6); tube(g, [(0, -0.9, 1.92), (0, -1.07, 1.885), (0, -1.21, 1.893)], [0.13, 0.092, 0.05], SKIN, H, 13, 6)
        for s in (1, -1): ball(g, (s * 0.032, -1.275, 1.955), 0.011, DARK, H, 6, 4)
        g.tube([(-0.115, -1.0, 1.915), (-0.06, -1.2, 1.897), (0, -1.265, 1.908), (0.06, -1.2, 1.897), (0.115, -1.0, 1.915)], [0.004, 0.009, 0.007, 0.009, 0.004], DARK, H, 5); eyes(g, c, r, 42, 4, 0.054, 22, SHIRT, 0.95)
        for s in (1, -1):
            for x, z, L, u, w0, q in ((0.07, 2.13, 0.52, 0.36, 0.065, ACCENT), (0.06, 2.135, 0.42, 0.31, 0.038, WHITE), (0.13, 2.08, 0.42, 0.16, 0.055, GLASS), (0.15, 2.0, 0.34, 0.0, 0.055, SHIRT)): blade(g, [(s * x, -0.84, z), (s * (x + 0.05), -0.84 + L * 0.5, z + u * 0.42), (s * (x + 0.08), -0.84 + L, z + u)], w0, 0.038, (1, 0, 0.35), q, ear(s), 9, 8, (0.8, 1.0, 0.75, 0.03))
            limb(g, s, "f", (0.24, -0.16, 0.62), (0.34, -0.22, 0.34), (0.35, -0.32), [0.18, 0.13, 0.11], SHIRT, (0.15, 0.2, 0.065), SHIRT, None, WHITE); limb(g, s, "b", (0.23, 0.44, 0.58), (0.33, 0.46, 0.32), (0.34, 0.4), [0.19, 0.13, 0.105], SHIRT, (0.145, 0.19, 0.062), SHIRT, None, WHITE)
            for n, x, y, z, d, L in (("f", 0.4, -0.2, 0.42, (0.7, 0.35, 1), 0.36), ("f", 0.42, -0.28, 0.28, (0.8, 0.0, 0.7), 0.26), ("f", 0.36, -0.36, 0.3, (0.2, -0.4, 1), 0.24), ("f", 0.36, -0.1, 0.52, (0.5, 0.7, 0.9), 0.3), ("b", 0.4, 0.5, 0.4, (0.6, 0.5, 1), 0.34), ("b", 0.41, 0.42, 0.27, (0.8, 0.1, 0.7), 0.25), ("b", 0.36, 0.34, 0.3, (0.2, -0.3, 1), 0.22)): crystal(g, (s * x, y, z - 0.05), V(s * x, y, z) + V(s * d[0], d[1], d[2]).normalized() * L, 0.062, GLASS, legb(s, n), 5)
            o = V(s * 0.2, 0.1, 0.96); W = wingb(s); wrist = V(s * 0.72, 0.14, 1.5); tips = [V(s * 1.18, 0.34, 1.86), V(s * 1.46, 0.46, 1.5), V(s * 1.42, 0.52, 1.1), V(s * 1.12, 0.52, 0.8)]
            for a, b in zip(tips, tips[1:] + [V(s * 0.3, 0.52, 0.86)]): sheet(g, o.lerp(wrist, 0.55), a, b, GLASS, W, 0.16)
            tubeW = o.lerp(wrist, 0.55); g.apart = True; tube(g, [o, tubeW, wrist, tips[0]], [0.12, 0.075, 0.05, 0.014], SHIRT, W, 10, 9); g.apart = False
            for t in tips[1:]: blade(g, [tubeW, tubeW.lerp(t, 0.5) + V(0, -0.01, 0.04), t], 0.042, 0.026, (0, -1, 0.4), SHIRT, W, 7, 7, (0.9, 0.9, 0.8, 0.5, 0.04))
        shell(g, (0, 0.2, 0.92), (0.24, 0.32, 0.14), 4)
        for y, z, h in ((-0.4, 1.32, 0.17), (-0.42, 1.55, 0.16), (-0.5, 1.8, 0.14), (-0.28, 1.1, 0.18), (0.58, 0.84, 0.16)): blade(g, [(0, y, z - 0.03), (0, y + 0.08, z + h * 0.45), (0, y + 0.2, z + h)], 0.07, 0.035, (1, 0, 0), GLASS, B, 8, 6)
        crystal(g, (0, -1.0, 2.08), (0, -0.94, 2.26), 0.034, GOLD, H); T = tail(1.0); tube(g, [(0, 0.58, 0.6), (0, 0.9, 0.46), (0, 1.24, 0.4), (0, 1.56, 0.54), (0, 1.66, 0.82)], [0.21, 0.165, 0.125, 0.09, 0.06], SHIRT, T, 14, 12); splash(g, [(0, 1.64, 0.76), (0, 1.6, 1.0), (0, 1.46, 1.16), (0, 1.26, 1.2)], 0.17, {"tail2": 1}); finish(g, attach, 0.92, ((0.14, -0.94, 2.16), (0.5, -0.8, 0.5)), (0, -0.56, 1.4), 0.15, 6)
    make("aqua_drake_3", 0.92, joints((0, 0.16, 0.68), (0, -0.62, 1.86), (0, -1.02, 2.032), (0.1, -0.8, 2.1), (0.24, -0.16, 0.56), (0.23, 0.44, 0.54), (0, 0.62, 0.58), (0, 1.0, 0.43), (0.2, 0.1, 0.96)), elasmo, swing=0.7, look=10)

    # ================================================================ DAUN: Tunara (kancil) - Kijora (kijang) - Sylvelk (elk)
    def antler(g, s, base, k, wide, leaves, flowers=()):
        """Tanduk ranting melebar ke samping, tiap ujungnya berdaun."""
        o = Vector(base); A = [o, o + V(s * 0.12 * wide, 0.02, 0.1) * k, o + V(s * 0.32 * wide, 0.05, 0.2) * k, o + V(s * 0.46 * wide, 0.04, 0.42) * k]; tube(g, A, [0.046 * k ** 0.5, 0.04 * k ** 0.5, 0.032, 0.014], WOOD, H, 9, 9); ends = [(A[3], V(s * 0.25, 0, 1))]
        for a, d in ((A[1].lerp(A[2], 0.3), V(s * 0.0, -0.03, 0.26)), (A[2], V(s * 0.24, 0.0, 0.06)), (A[2].lerp(A[3], 0.5), V(s * -0.1, 0.03, 0.17))): e = a + d * k; tube(g, [a, a.lerp(e, 0.5) + V(s * 0.012, 0, 0), e], [0.03, 0.024, 0.01], WOOD, H, 7, 5); ends.append((e, d.normalized()))
        for i, (e, d) in enumerate(ends):
            for j in range(leaves): a = (j - (leaves - 1) / 2) * 0.85; q = V(d.x * math.cos(a) + d.z * math.sin(a), 0.05, d.z * math.cos(a) - d.x * math.sin(a)); leaf(g, e - d * 0.03, e + q * 0.25 * k ** 0.5 * (1 if j == leaves // 2 else 0.78), 0.075, LEAF2 if (i + j) % 2 else LEAF, H, (0, -0.03, 0.01))
            if i in flowers: blossom(g, e + V(0, -0.06, -0.02), (0, -1, 0.3), 0.075, H)
    def deer_ear(g, s, o, k):
        o = V(s * o[0], o[1], o[2]); d = V(s * 0.95, 0.28, 0.22); blade(g, [o, o + d * k * 0.5 + V(0, 0, 0.02), o + d * k], k * 0.3, 0.034, (0, -1, 0.45), SHIRT, ear(s), 10, 8, (0.4, 0.95, 1.0, 0.6, 0.03)); f = V(0, -0.03, 0.005); blade(g, [o + d * k * 0.1 + f, o + d * k * 0.5 + f + V(0, 0, 0.018), o + d * k * 0.88 + f], k * 0.18, 0.022, (0, -1, 0.45), ACCENT, ear(s), 8, 7, (0.4, 0.95, 1.0, 0.6, 0.03))
    def hoof(g, s, n, hip, knee, foot, r, color, low, k):
        """Kaki ruminansia: jenjang, tumit tinggi, kuku belah."""
        L = legb(s, n); a, b, c = V(s * hip[0], hip[1], hip[2]), V(s * knee[0], knee[1], knee[2]), V(s * foot[0], foot[1], 0.1); tube(g, [a, b, c], r, color, L, 12, 8); ball(g, a, (r[0] * 1.05, r[0] * 1.25, r[0] * 1.3), color, L, 12, 8)
        if low is not None: tube(g, [b.lerp(c, 0.25), c], [r[1] * 1.08, r[2] * 1.15], low, L, 11, 4)
        for d in (-1, 1): g.tube([(s * foot[0] + d * 0.026 * k, foot[1] - 0.012, 0.115), (s * foot[0] + d * 0.032 * k, foot[1] - 0.045 * k, 0.0)], [r[2] * 0.78, r[2] * 1.0], WOOD, L, 9)
    def chev(g, attach):
        """Tunara: kancil mungil, punggung melengkung, kaki setipis ranting, dua tunas di kepala."""
        c, r = (0, -0.24, 0.8), (0.285, 0.275, 0.255); tube(g, [(0, -0.1, 0.46), (0, 0.06, 0.49), (0, 0.24, 0.48)], [0.175, 0.215, 0.185], SHIRT, B, 18, 8); ball(g, (0, 0.14, 0.47), (0.2, 0.25, 0.195), SHIRT, B, 16, 11); tube(g, [(0, -0.08, 0.5), (0, -0.14, 0.6), (0, -0.17, 0.7)], [0.155, 0.13, 0.125], SHIRT, B, 13, 5); ball(g, (0, -0.13, 0.44), (0.125, 0.135, 0.16), SKIN, B, 14, 10); ball(g, (0, 0.1, 0.37), (0.13, 0.24, 0.12), SKIN, B, 13, 8)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.35, 0.695), (0.2, 0.18, 0.125), SKIN, H, 16, 10); tube(g, [(0, -0.42, 0.73), (0, -0.54, 0.705), (0, -0.6, 0.7)], [0.11, 0.08, 0.05], SKIN, H, 13, 5); ball(g, (0, -0.645, 0.725), (0.034, 0.02, 0.022), WOOD, H, 9, 6); mouth(g, (0, -0.53, 0.7), (0.085, 0.095, 0.058), -16, 42, 7); eyes(g, c, r, 40, 0, 0.096)
        for s in (1, -1): g.paint.append(((s * 0.2, -0.44, 0.78), (0.13, 0.22, 0.14), SKIN))
        for s in (1, -1):
            blade(g, [(s * 0.2, -0.14, 0.94), (s * 0.31, -0.09, 1.04), (s * 0.38, -0.04, 1.13)], 0.095, 0.035, (s * 0.4, -1, 0.3), SHIRT, ear(s), 10, 7, (0.6, 1.0, 0.95, 0.6, 0.15)); blade(g, [(s * 0.215, -0.175, 0.955), (s * 0.31, -0.125, 1.035), (s * 0.365, -0.08, 1.1)], 0.055, 0.022, (s * 0.4, -1, 0.3), ACCENT, ear(s), 8, 6, (0.6, 1.0, 0.95, 0.55, 0.1))
            o = V(s * 0.085, -0.2, 1.02); e = o + V(s * 0.09, 0.02, 0.17); tube(g, [o, o + V(s * 0.035, 0, 0.09), e], [0.036, 0.03, 0.02], WOOD, H, 8, 5); leaf(g, e - V(0, 0, 0.03), e + V(s * 0.13, 0.02, 0.13), 0.055, LEAF2, H, (0, -0.02, 0.01)); leaf(g, o + V(s * 0.03, 0, 0.07), o + V(s * -0.05, -0.02, 0.2), 0.04, LEAF, H, (0, -0.02, 0))
            g.ball(e + V(0, -0.01, 0.035), (0.045, 0.045, 0.058), PINK if s > 0 else WHITE, H, 9, 7); [leaf(g, e - V(0, 0, 0.01), e + V(0.05 * math.cos(q), 0.05 * math.sin(q), 0.045), 0.024, LEAF2, H, (0, 0, 0)) for q in (0.5, 2.6, 4.7)]
            hoof(g, s, "f", (0.1, -0.09, 0.42), (0.105, -0.09, 0.24), (0.105, -0.1), [0.075, 0.046, 0.038], SHIRT, SKIN, 0.85); hoof(g, s, "b", (0.115, 0.24, 0.44), (0.125, 0.31, 0.25), (0.12, 0.26), [0.115, 0.05, 0.038], SHIRT, SKIN, 0.85); patch(g, (0, 0.14, 0.47), (0.2, 0.25, 0.195), s * 90, 34, (0.028, 0.022), 0.012, LEAF2, B, 0.002)
            for x, z in ((66, 48), (112, 46), (84, 62)): patch(g, (0, 0.14, 0.47), (0.2, 0.25, 0.195), s * x, z, (0.024, 0.02), 0.012, SKIN, B, 0.002)
        blade(g, [(0, -0.16, 1.05), (0, -0.33, 1.05), (0, -0.46, 0.93)], 0.075, 0.028, (0, -0.8, 0.6), LEAF2, H, 9, 7, (0.4, 1.0, 0.8, 0.03))
        for a, L, w0, q in ((0.0, 0.3, 0.09, LEAF2), (0.7, 0.23, 0.07, LEAF), (-0.7, 0.23, 0.07, LEAF)): d = V(math.sin(a) * 0.7, 0.7, 0.75); leaf(g, (0, 0.34, 0.54), V(0, 0.34, 0.54) + d * L, w0, q, lambda p: {"tail": 1} if p.y < 0.43 else {"tail2": 1}, (0, 0.05, -0.01), (0, -0.6, 1))
        finish(g, attach, 1.14, ((0.19, -0.38, 0.99), (0.6, -0.7, 0.5)), (0, -0.13, 0.615), 0.14, 16)
    make("leaf_guardian_1", 1.14, joints((0, 0.1, 0.47), (0, -0.15, 0.66), (0, -0.46, 0.8), (0.2, -0.14, 0.94), (0.1, -0.09, 0.4), (0.115, 0.25, 0.42), (0, 0.33, 0.53), (0, 0.43, 0.58)), chev, look=15, swing=1.2)

    def cervid(K, top):
        """Kijora: kijang tinggi atletis bersurai daun. Sylvelk: elk raksasa bertanduk masif dan bersayap daun."""
        def build(g, attach):
            w = 1.42 if top else 1.0; c, r = ((0, -0.62, 1.52), (0.225, 0.255, 0.205)) if top else ((0, -0.5, 1.5), (0.205, 0.225, 0.19)); L0 = 0.98 if top else 0.94
            ball(g, (0, 0.2, L0), (0.17 * w, 0.4, 0.185 * w), SHIRT, B, 18, 12); ball(g, (0, -0.12, L0 + 0.02), (0.175 * w, 0.21 * w, 0.215 * w), SHIRT, B, 16, 11); ball(g, (0, 0.05, L0 - 0.1 * w), (0.12 * w, 0.32, 0.11 * w), SKIN, B, 13, 8); y, z = c[1], c[2]
            if top: ball(g, (0, -0.06, 1.2), (0.2, 0.24, 0.2), SHIRT, B, 16, 10)
            tube(g, [(0, -0.14, L0 + 0.08), (0, y * 0.58, L0 + 0.3), (0, y * 0.78, z - 0.12)], [0.165 * w, 0.12 * w, 0.11 if not top else 0.15], SHIRT, B, 13, 7); tube(g, [(0, -0.26 * (1.2 if top else 1), L0 + 0.02), (0, y * 0.72, L0 + 0.22), (0, y * 0.88, z - 0.15)], [0.12 * w, 0.09 * w, 0.075 if not top else 0.11], SKIN, B, 12, 6)
            ball(g, c, r, SHIRT, H, 24, 16); m = 0.0 if not top else -0.06; [g.paint.append(((s * 0.12, y - 0.2, z - 0.03), (0.105, 0.2, 0.115), SKIN)) for s in (1, -1)]
            tube(g, [(0, y - 0.12, z - 0.045), (0, y - 0.27 + m * 0.6, z - 0.08), (0, y - 0.38 + m, z - 0.095)], [0.125 if not top else 0.145, 0.088 if not top else 0.11, 0.06 if not top else 0.085], SKIN if not top else SHIRT, H, 13, 6)
            if top: tube(g, [(0, y - 0.1, z - 0.11), (0, y - 0.3, z - 0.135), (0, y - 0.43, z - 0.125)], [0.13, 0.1, 0.07], SKIN, H, 13, 6)
            ball(g, (0, y - 0.43 + m * 1.35, z - 0.075), (0.038 if not top else 0.052, 0.024, 0.026 if not top else 0.034), WOOD, H, 9, 6); mouth(g, (0, y - 0.3 + m, z - 0.095), (0.09 if not top else 0.112, 0.13, 0.062 if not top else 0.09), -18, 46, 6); eyes(g, c, r, 42, 3, 0.062, 10 if not top else 18, SHIRT, 1.0)
            blade(g, [(0, y + 0.06, z + 0.2), (0, y - 0.13, z + 0.185), (0, y - 0.24, z + 0.07)], 0.06, 0.025, (0, -0.8, 0.6), LEAF2, H, 9, 7, (0.4, 1.0, 0.8, 0.03))
            for i in range(6 if top else 5): t = i / 5; leaf(g, (0, y + 0.13 + 0.42 * t, z + 0.12 - (z - L0 - 0.12) * t), (0, y + 0.36 + 0.5 * t, z + 0.17 - (z - L0 - 0.1) * t), 0.095, LEAF if i % 2 else LEAF2, B if i else H, (0, 0.02, 0.06), (1, 0, 0.3))
            for s in (1, -1):
                deer_ear(g, s, (0.15, y + 0.08, z + 0.08), 0.28 if not top else 0.31)
                if not top: antler(g, s, (s * 0.07, y + 0.05, z + 0.17), 0.98, 0.72, 3, (0, 2))
                else:  # tanduk elk: batang menyapu ke samping belakang dengan banyak cabang
                    A = [V(s * 0.08, y + 0.05, z + 0.17), V(s * 0.32, y + 0.12, z + 0.32), V(s * 0.62, y + 0.24, z + 0.5), V(s * 0.8, y + 0.34, z + 0.82), V(s * 0.76, y + 0.4, z + 1.14)]; Q = smooth(A, 13); g.tube(Q, [lerp([0.07, 0.066, 0.056, 0.04, 0.012], i / 12) for i in range(13)], WOOD, H, 9)
                    for i, (k, d) in enumerate(((1, (0.02, -0.34, 0.16)), (3, (0.1, -0.34, 0.24)), (5, (0.26, -0.24, 0.22)), (7, (0.34, -0.12, 0.2)), (9, (0.3, -0.06, 0.24)), (10, (-0.16, -0.05, 0.3)), (6, (-0.06, -0.06, 0.36)))):
                        o = Q[k]; e = o + V(s * d[0], d[1], d[2]); tube(g, [o, o.lerp(e, 0.5) + V(0, -0.02, -0.02), e], [0.046, 0.034, 0.01], WOOD, H, 8, 6)
                        for j in (-1, 0, 1): dd = (e - o).normalized(); leaf(g, o.lerp(e, 0.72 + 0.12 * j), e + V(s * 0.07 * j, 0, 0.1 - 0.04 * abs(j)) + dd * 0.08, 0.062, LEAF2 if (i + j) % 2 else LEAF, H, (0, -0.02, 0.02))
                        if i in (1, 3, 5): blossom(g, o.lerp(e, 0.4) + V(0, -0.05, 0.02), (0, -1, 0.35), 0.082, H, PINK if i != 3 else WHITE)
                    leaf(g, Q[-2], Q[-1] + V(s * 0.03, 0, 0.17), 0.075, LEAF2, H)
                q = 1.36 if top else 1.0; hoof(g, s, "f", (0.115 * q, -0.13, L0 - 0.05), (0.125 * q, -0.11, 0.48), (0.125 * q, -0.14), [0.1 * q, 0.056 * q, 0.043 * q], SHIRT, SKIN, 1.05 * q); hoof(g, s, "b", (0.12 * q, 0.44, L0 - 0.02), (0.15 * q, 0.56, 0.5), (0.135 * q, 0.47), [0.155 * q, 0.062 * q, 0.044 * q], SHIRT, SKIN, 1.05 * q)
                for i in range(6): a = 0.5 * (i % 3); leaf(g, (s * 0.135 * w, 0.32 + 0.09 * (i % 3), L0 + 0.02 - 0.12 * (i // 3)), (s * (0.19 * w), 0.5 + 0.09 * (i % 3), L0 - 0.08 - 0.12 * (i // 3)), 0.075, LEAF if i % 2 else LEAF2, legb(s, "b"), (s * 0.04, 0, 0.02), (s, -0.2, 0.3))
                for i in range(5): leaf(g, (0, -0.02 + 0.12 * i, L0 + 0.165 * w), (s * 0.19 * w, 0.14 + 0.12 * i, L0 + 0.1 * w), 0.08, LEAF if (i + (s > 0)) % 2 else LEAF2, B, (0, 0, 0.06), (0, -0.4, 1))
                if top:
                    W = wingb(s); o = V(s * 0.2, 0.0, 1.22)
                    for ring, (n, L, a0, a1, w0) in enumerate(((8, 1.12, 72, -22, 0.165), (7, 0.76, 66, -26, 0.135), (5, 0.48, 58, -20, 0.11))):
                        for i in range(n): t = i / (n - 1); a = math.radians(a0 + (a1 - a0) * t); l = L * (1 - 0.3 * t); d = V(s * math.cos(a), 0.24 + 0.1 * t, math.sin(a) * 0.95 + 0.1); p = o + V(s * 0.05 * ring, 0.05 * t - 0.04 * ring, -0.12 * t); leaf(g, p, p + d * l, w0, (LEAF, LEAF2, SKIN if i % 2 else PINK)[ring] if ring == 2 or i % 2 else (LEAF2, LEAF)[ring], W, (0, 0.02, 0.1), (s * -0.25, -1, 0.3))
                    for x, yy, zz, k, q2 in ((0.5, -0.02, 1.5, 0.15, PINK), (0.72, 0.06, 1.3, 0.12, WHITE), (0.3, -0.14, 1.24, 0.13, PINK), (0.56, 0.0, 1.14, 0.1, PINK)): blossom(g, (s * x, yy, zz), (s * 0.3, -0.95, 0.25), k, W, q2)
            if not top: blossom(g, (-0.12, y - 0.1, z + 0.2), (-0.2, -1, 0.4), 0.08, H, WHITE)
            else: fluff(g, (0, -0.42, 1.24), (0.17, 0.14, 0.2), 80, 2, 0.34, 0.1, SKIN, B, 1.2, 8); fluff(g, (0, -0.32, 1.06), (0.21, 0.19, 0.2), 62, 0, 0.34, 0.11, SKIN, B, 1.3, 7)
            T = tail(0.72 if not top else 1.0)
            if top:  # ekor naga: panjang, menebal di pangkal, berduri daun, berujung daun lebar
                P = [V(0, 0.46, L0 + 0.02), V(0, 0.78, L0 - 0.14), V(0, 1.14, L0 - 0.38), V(0, 1.52, L0 - 0.42), V(0, 1.82, L0 - 0.2), V(0, 1.92, L0 + 0.14)]; tube(g, P, [0.2, 0.17, 0.135, 0.1, 0.07, 0.04], SHIRT, T, 14, 16); tube(g, [p + V(0, -0.015, -0.045) for p in P[:5]], [0.165, 0.14, 0.11, 0.08, 0.05], SKIN, T, 12, 13); Q = smooth(P, 13)
                for i in range(1, 12): t = i / 12; d = (Q[i + 1] - Q[i - 1]).normalized(); n = V(0, -d.z, d.y); r0 = 0.17 * (1 - t) + 0.045; leaf(g, Q[i] + n * r0 * 0.7, Q[i] + n * (r0 + 0.2 - 0.07 * t) + d * 0.13, 0.075 - 0.02 * t, LEAF2 if i % 2 else LEAF, T, (0, 0, 0.01), (1, 0, 0))
                for a, L, q in ((0, 0.46, LEAF2), (0.75, 0.38, LEAF), (-0.75, 0.38, LEAF), (1.45, 0.26, LEAF2), (-1.45, 0.26, LEAF2)): leaf(g, P[5] - V(0, 0, 0.04), P[5] + V(math.sin(a) * L, -0.05 * L, math.cos(a) * L + 0.02), 0.12 if abs(a) < 1 else 0.085, q, {"tail2": 1}, (0, -0.03, 0.02), (0, -1, 0.2))
                blossom(g, P[5] + V(0, -0.07, 0.02), (0, -1, 0.3), 0.09, {"tail2": 1}, PINK); blossom(g, Q[6] + V(0.09, 0, 0.09), (0.8, 0, 0.6), 0.07, T, WHITE); blossom(g, Q[3] + V(-0.12, 0, 0.12), (-0.8, 0, 0.6), 0.08, T, PINK)
            else:
                for a, u, L, q in ((0, 0.75, 0.38, LEAF2), (0.6, 0.45, 0.34, LEAF), (-0.6, 0.45, 0.34, LEAF), (0, -0.2, 0.4, LEAF), (0.4, -0.3, 0.32, LEAF2), (-0.4, -0.3, 0.32, LEAF2)): d = V(math.sin(a), 0.75, u); leaf(g, (0, 0.56, L0 + 0.07), V(0, 0.56, L0 + 0.07) + d * L, 0.095, q, T, (0, 0.03, 0.06), (0, -0.6, 1))
            finish(g, attach, K, ((0.15, y - 0.1, z + 0.14), (0.6, -0.7, 0.5)), (0, y * 0.66, L0 + 0.26), 0.13 * (1.35 if top else 1), 28)
        z = 1.52 if top else 1.5; y = -0.62 if top else -0.5; make(f"leaf_guardian_{3 if top else 2}", K, joints((0, 0.14, 0.92), (0, y * 0.8, z - 0.14), (0, y - 0.18, z + 0.01), (0.15, y + 0.08, z + 0.08), (0.13 if not top else 0.16, -0.13, 0.88), (0.13 if not top else 0.17, 0.44, 0.9), (0, 0.56, 1.0), (0, 0.72 if not top else 1.0, 1.02 if not top else 0.68), (0.2, 0.0, 1.22)), build, swing=0.95 if not top else 0.8)
    cervid(0.88, False); cervid(1.0, True)

    # ================================================================ LISTRIK: Voltki (kucing pasir) - Caravolt (caracal) - Voltaris (cheetah)
    def bolt(g, C, W0, n, w, color, core=None, thick=0.045):
        """Ekor petir: pita bersudut di bidang samping, dengan inti neon yang lebih tebal. C = titik (y, z), n = arah lebarnya."""
        for k, (col, a, t) in enumerate(((color, 1.0, thick), (core, 0.42, thick * 1.35)) if core is not None else ((color, 1.0, thick),)):
            rows = []
            for (y, z), q in zip(C, W0): L, R = V(0, y - n[0] * q * a, z - n[1] * q * a), V(0, y + n[0] * q * a, z + n[1] * q * a); e = t if q > 0.02 else 0.008; rows.append([L + V(-e, 0, 0), L + V(e, 0, 0), R + V(e, 0, 0), R + V(-e, 0, 0)])
            k0 = len(g.f); g.grid(rows, col, w, cap0=sum(rows[0], V(0, 0, 0)) / 4, cap1=sum(rows[-1], V(0, 0, 0)) / 4); g.flat.update(range(k0, len(g.f)))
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
    def zap(g, c, r, az, el, k, roll, w, col=GLASS):
        """Garis petir kecil di kulit."""
        t = math.radians(roll); Q = []
        for x, z in ((-0.3, 1.0), (0.34, 0.36), (-0.3, 0.12), (0.34, -0.36), (-0.12, -1.0)): u, v = x * math.cos(t) - z * math.sin(t), x * math.sin(t) + z * math.cos(t); p, q = surf(c, r, az + math.degrees(u * k / max(r[0], r[1]) * 1.15), el + math.degrees(v * k / max(r[0], r[2]) * 1.15)); Q.append(p + q * 0.006)
        g.tube(Q, [0.003, k * 0.12, k * 0.12, k * 0.12, 0.003], col, w, 6)
    def sandcat(g, attach):
        """Voltki: kucing pasir, kepala lebar, telinga besar jauh ke samping, gelang gelap di kaki."""
        c, r = (0, -0.2, 0.74), (0.38, 0.28, 0.265); ball(g, (0, 0.09, 0.34), (0.195, 0.27, 0.185), SHIRT, B, 18, 12); ball(g, (0, -0.1, 0.35), (0.16, 0.16, 0.185), SKIN, B, 14, 10); fluff(g, (0, -0.07, 0.42), (0.16, 0.15, 0.12), 55, -6, 0.13, 0.06, SKIN, B, 0.7, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.28, 0.645), (0.32, 0.215, 0.155), SKIN, H, 20, 12); catface(g, -0.46, 0.675, 1.0); eyes(g, c, r, 33, 2, 0.092)
        for s in (1, -1):
            for z, l, q in ((0.72, 0.2, SHIRT), (0.63, 0.24, SKIN)): flame(g, (s * 0.3, -0.16, z), (s, 0.2, -0.3), l, 0.08, q, H, (0, 0, 0.35))
            b, m, t = V(s * 0.24, -0.1, 0.9), V(s * 0.37, -0.06, 1.06), V(s * 0.5, 0.0, 1.27); f = V(s * 0.01, -0.045, 0); N = (s * 0.35, -1, 0.1); blade(g, [b, m, t], 0.185, 0.045, N, SHIRT, ear(s), 12, 8, (0.95, 1.0, 0.8, 0.45, 0.08)); blade(g, [b.lerp(m, 0.15) + f, m + f, t.lerp(m, 0.3) + f], 0.12, 0.03, N, SKIN, ear(s), 10, 7, (0.9, 1.0, 0.8, 0.4, 0.05)); blade(g, [m.lerp(t, 0.5), m.lerp(t, 0.8), t + V(s * 0.03, 0.01, 0.06)], 0.1, 0.055, N, HAIR, ear(s), 10, 6, (1.0, 0.85, 0.55, 0.06))
            patch(g, c, r, s * 15, 44, (0.016, 0.06), 0.012, HAIR, H, 0.004, s * -14); patch(g, c, r, s * 66, 0, (0.06, 0.014), 0.012, HAIR, H, 0.004, s * 12); zap(g, (0, 0.09, 0.34), (0.195, 0.27, 0.185), s * 108, 34, 0.085, s * 20, B)
            limb(g, s, "f", (0.12, -0.08, 0.31), (0.135, -0.1, 0.19), (0.135, -0.11), [0.095, 0.082, 0.074], SHIRT, (0.088, 0.105, 0.056), SHIRT, None, SKIN); limb(g, s, "b", (0.13, 0.23, 0.31), (0.15, 0.26, 0.19), (0.15, 0.23), [0.125, 0.088, 0.074], SHIRT, (0.088, 0.108, 0.056), SHIRT, None, SKIN)
            for n, x, y in (("f", 0.135, -0.1), ("b", 0.15, 0.25)): g.torus((s * x, y, 0.17), 0.075, 0.02, HAIR, legb(s, n), "Z", 14, 6)
        patch(g, c, r, 0, 50, (0.018, 0.07), 0.012, HAIR, H, 0.004); T = tail(0.52); g.apart = True; tube(g, [(0, 0.28, 0.38), (0, 0.4, 0.38), (0, 0.5, 0.42)], [0.05, 0.05, 0.05], SHIRT, T, 10, 5); g.apart = False
        bolt(g, ((0.42, 0.36), (0.72, 0.6), (0.58, 0.7), (0.94, 0.96), (0.76, 1.06), (1.18, 1.46)), (0.06, 0.13, 0.13, 0.155, 0.13, 0.004), (0.55, -0.83), T, HAIR, GLASS, 0.05); bolt(g, ((0.4, 0.42), (0.7, 0.66), (0.56, 0.76), (0.92, 1.02), (0.74, 1.12), (1.12, 1.5)), (0.03, 0.05, 0.05, 0.06, 0.05, 0.004), (0.55, -0.83), T, GOLD, None, 0.04); finish(g, attach, 1.08, ((0.22, -0.34, 0.95), (0.5, -0.8, 0.5)), (0, -0.09, 0.525), 0.145, 8)
    make("volt_lynx_1", 1.08, joints((0, 0.09, 0.35), (0, -0.1, 0.55), (0, -0.44, 0.75), (0.26, -0.1, 0.92), (0.12, -0.08, 0.29), (0.13, 0.24, 0.29), (0, 0.28, 0.38), (0, 0.52, 0.43)), sandcat, look=16, swing=1.2)

    def cat(K, top):
        """Caravolt: caracal ramping bertelinga jambul hitam. Voltaris: cheetah hitam-kuning berpinggang ramping dan bersurai petir."""
        def build(g, attach):
            c, r = ((0, -0.56, 1.24), (0.215, 0.225, 0.19)) if top else ((0, -0.46, 1.13), (0.235, 0.235, 0.2)); L0 = 0.86 if top else 0.76; y, z = c[1], c[2]
            tube(g, [(0, 0.52, L0), (0, 0.32, L0 + 0.02), (0, 0.1, L0 - 0.02), (0, -0.12, L0 - 0.02), (0, -0.26, L0 + 0.06)], [0.15, 0.17 if not top else 0.155, 0.165 if not top else 0.175, 0.205 if not top else 0.245, 0.15], SHIRT, B, 18, 11); tube(g, [(0, -0.16, L0 + 0.08), (0, y * 0.72, L0 + 0.2), (0, y * 0.88, z - 0.08)], [0.18, 0.135, 0.13], SHIRT, B, 13, 6); tube(g, [(0, 0.2, L0 - 0.13), (0, -0.14, L0 - 0.13), (0, -0.32, L0 + 0.06)], [0.1, 0.15, 0.11], SKIN, B, 13, 7)
            ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, y - 0.08, z - 0.08), (0.175, 0.17, 0.105), SKIN, H, 16, 10); tube(g, [(0, y - 0.12, z - 0.03), (0, y - 0.2, z - 0.045)], [0.12, 0.095], SHIRT, H, 12, 4); catface(g, y - 0.235, z - 0.055, 0.86, DARK); eyes(g, c, r, 38, 4, 0.06, 22 if not top else 28, SHIRT, 0.9)
            for s in (1, -1):
                if top:  # garis air mata cheetah dan telinga kecil bulat
                    P = [surf(c, r, s * a, e)[0] + surf(c, r, s * a, e)[1] * 0.006 for a, e in ((27, -8), (24, -22), (27, -36))]; g.tube(P, [0.008, 0.014, 0.006], GLASS, H, 5); blade(g, [(s * 0.14, y + 0.06, z + 0.13), (s * 0.2, y + 0.09, z + 0.22), (s * 0.235, y + 0.13, z + 0.31)], 0.08, 0.036, (s * 0.4, -1, 0.1), HAIR, ear(s), 10, 7, (0.95, 1.0, 0.85, 0.5, 0.1)); blade(g, [(s * 0.147, y + 0.025, z + 0.145), (s * 0.2, y + 0.055, z + 0.215), (s * 0.228, y + 0.095, z + 0.28)], 0.046, 0.022, (s * 0.4, -1, 0.1), ACCENT, ear(s), 8, 6, (0.9, 1.0, 0.8, 0.4, 0.05))
                else:
                    b, m, t = V(s * 0.13, y + 0.08, z + 0.15), V(s * 0.19, y + 0.12, z + 0.35), V(s * 0.245, y + 0.2, z + 0.6); f = V(s * 0.01, -0.042, 0); N = (s * 0.3, -1, 0.15); blade(g, [b, m, t], 0.095, 0.038, N, SHIRT, ear(s), 11, 8, (0.95, 1.0, 0.8, 0.5, 0.06)); blade(g, [b.lerp(m, 0.15) + f, m + f, t.lerp(m, 0.2) + f], 0.058, 0.025, N, HAIR, ear(s), 9, 7, (0.9, 1.0, 0.8, 0.45, 0.05)); blade(g, [m.lerp(t, 0.55), m.lerp(t, 0.85), t + V(s * 0.05, 0.07, 0.1), t + V(s * 0.12, 0.18, 0.13)], 0.05, 0.04, N, HAIR, ear(s), 8, 8, (1.0, 0.9, 0.7, 0.4, 0.04), 0.5); flame(g, t - V(0, 0, 0.04), (s * 0.2, 0.3, 1), 0.2, 0.026, HAIR, ear(s), (s * 0.3, 0.2, 0)); e = t + V(s * 0.1, 0.15, 0.1); zbolt(g, e, e + V(s * 0.13, 0.06, 0.25), 0.062, ear(s), GOLD, GLASS, s)
                flame(g, (s * 0.17, y + 0.05, z - 0.06), (s, 0.45, -0.3), 0.22, 0.075, SKIN if not top else ACCENT, H, (0, 0.1, 0.3)); q = 1.0; sock = HAIR
                limb(g, s, "f", (0.13, -0.14, L0 - 0.02), (0.135, -0.12, 0.42), (0.135, -0.17), [0.115 if not top else 0.13, 0.066, 0.054], SHIRT, (0.076, 0.112, 0.053), sock if not top else ACCENT, sock, SKIN if not top else GOLD, 0.6); limb(g, s, "b", (0.13, 0.48, L0), (0.165, 0.6, 0.42), (0.15, 0.49), [0.165 if not top else 0.175, 0.072, 0.054], SHIRT, (0.076, 0.112, 0.052), sock if not top else ACCENT, sock, SKIN if not top else GOLD, 0.6)
                for n, x, yy in (("f", 0.135, -0.145), ("b", 0.16, 0.56)): L = legb(s, n); P = [V(s * (x + 0.066), yy, 0.66), V(s * (x + 0.07), yy + 0.045, 0.55), V(s * (x + 0.066), yy - 0.03, 0.5), V(s * (x + 0.066), yy + 0.03, 0.38), V(s * (x + 0.058), yy - 0.03, 0.33), V(s * (x + 0.055), yy + 0.01, 0.2)]; g.tube(P, [0.008, 0.018, 0.016, 0.018, 0.014, 0.004], GLASS, L, 5); [flame(g, (s * x + k * 0.045, yy - 0.02, 0.34), (k * 0.15, -0.05, 1), 0.17, 0.038, sock if not top else ACCENT, L, (0, 0, 0.1), 0.45) for k in (-1, 0, 1)]
                bc, br = (0, 0.24, L0), (0.17, 0.36, 0.17)
                for az, el, k, rl in ((62, 18, 0.13, 30), (95, 26, 0.15, 20), (128, 16, 0.12, 10)): zap(g, bc, br, s * az, el, k, s * rl, B)
                zap(g, c, r, s * 20, 40, 0.06, s * -14, H)
                if top:
                    for i, (yy, zz, d, L) in enumerate(((-0.2, L0 + 0.14, (0.85, 0.3, 0.45), 0.34), (-0.1, L0 + 0.04, (0.95, 0.45, 0.05), 0.32), (-0.04, L0 + 0.18, (0.6, 0.7, 0.7), 0.34))): blade(g, [(s * 0.15, yy, zz), V(s * 0.15, yy, zz) + V(s * d[0], d[1], d[2]) * L * 0.5, V(s * 0.15, yy, zz) + V(s * d[0], d[1], d[2]) * L], 0.085, 0.036, (s * 0.3, -1, 0.4), (GOLD, ACCENT)[i % 2], B, 6, 6, (0.8, 1.0, 0.7, 0.03))
                    for az, el in ((70, -8), (88, 2), (108, -6), (52, 6), (120, 30), (76, 50)): patch(g, bc, br, s * az, el, (0.026, 0.022), 0.013, ACCENT, B, 0.003)
            if top:  # surai petir tajam dari dahi sampai punggung
                for i in range(13): t = i / 12; yy = y - 0.03 + (0.5 - y) * t; zz = z + 0.17 - (z + 0.17 - L0 - 0.16) * min(1, t * 1.9); L = 0.52 * (1 - 0.55 * t); [flame(g, (x * (1 - 0.3 * t), yy, zz - abs(x) * 0.35), (x * 5, 0.75, 1), L * (1 - abs(x) * 1.6), 0.075 * (1 - 0.3 * t), q2, H if t < 0.18 else B, (0, 0.15 if i % 2 else 0.4, 0.05), 0.45, 6, 5) for x, q2 in ((0, GOLD if i % 2 else ACCENT), (0.075, ACCENT if i % 2 else GOLD), (-0.075, ACCENT if i % 2 else GOLD))]
                for i in range(7): a = math.radians(-105 + 35 * i); d = V(math.sin(a) * 0.9, 0.8, math.cos(a) * 0.8); flame(g, (math.sin(a) * 0.15, y + 0.1, z - 0.03 + math.cos(a) * 0.12), d, 0.42, 0.085, (GOLD, ACCENT)[i % 2], H, (0, 0.2, 0.2), 0.45, 6, 5)
            else: fluff(g, (0, -0.27, L0 + 0.12), (0.14, 0.13, 0.15), 52, 5, 0.2, 0.07, SKIN, B, 1.0, 6)
            T = tail(0.82)
            if not top:  # ekor caracal: berbulu halus, bergelang neon, berujung gelap
                P = [(0, 0.54, L0 + 0.04), (0, 0.74, L0 - 0.1), (0, 0.98, L0 - 0.12), (0, 1.18, L0 + 0.06), (0, 1.22, L0 + 0.32)]; tube(g, P, [0.075, 0.07, 0.068, 0.066, 0.06], SHIRT, T, 12, 12); flame(g, (0, 1.22, L0 + 0.24), (0, -0.12, 1), 0.36, 0.088, HAIR, {"tail2": 1}, (0, -0.25, 0.1), 0.95); [zbolt(g, (x * 0.4, 1.17, L0 + 0.5), (x, 1.17 + y, L0 + z), w0, {"tail2": 1}, GOLD, GLASS, 1) for x, y, z, w0 in ((0.0, -0.1, 0.84, 0.075), (0.15, 0.03, 0.72, 0.05), (-0.15, 0.03, 0.72, 0.05))]
                Q = smooth(P, 13); [g.tube([Q[k] - (Q[k + 1] - Q[k]) * 0.16, Q[k] + (Q[k + 1] - Q[k]) * 0.16], [0.078, 0.078], GLASS, T, 12) for k in (6, 8, 10)]
            else:  # ekor cheetah: sangat panjang, bergelang kuning, berujung kuas
                P = [(0, 0.54, L0 + 0.04), (0, 0.82, L0 - 0.16), (0, 1.16, L0 - 0.26), (0, 1.5, L0 - 0.08), (0, 1.62, L0 + 0.28), (0, 1.5, L0 + 0.56)]; tube(g, P, [0.085, 0.076, 0.07, 0.066, 0.064, 0.058], SHIRT, T, 12, 16); flame(g, (0, 1.53, L0 + 0.48), (0, -0.45, 1), 0.4, 0.095, GOLD, {"tail2": 1}, (0, -0.35, 0.05), 0.95)
                Q = smooth(P, 17); [g.tube([Q[k] - (Q[k + 1] - Q[k]) * 0.22, Q[k] + (Q[k + 1] - Q[k]) * 0.22], [0.08, 0.08], ACCENT if k % 4 else GLASS, T, 12) for k in (6, 8, 10, 12, 14)]
                for s in (1, -1):  # sayap petir: tulang petir dengan bulu-bulu petir yang mengembang
                    W = wingb(s); o = V(s * 0.15, 0.0, L0 + 0.2); wrist = o + V(s * 0.3, 0.05, 0.29); zbolt(g, o, o + V(s * 0.52, 0.1, 0.68), 0.11, W, ACCENT, GLASS, s)
                    for k, (t, d) in enumerate(((0.92, (1.02, 0.2, 0.7)), (0.76, (1.08, 0.26, 0.3)), (0.58, (0.98, 0.3, -0.04)), (0.38, (0.78, 0.32, -0.26)), (0.18, (0.54, 0.32, -0.36)))): p = o.lerp(wrist, t) + V(0, 0.02 + 0.012 * k, 0); zbolt(g, p, p + V(s * d[0], d[1], d[2]) * 0.55, 0.1 - 0.008 * k, W, GOLD if k % 2 == 0 else ACCENT, GLASS, s)
                    for t in (0.1, 0.45, 0.85): crystal(g, o.lerp(wrist, t), o.lerp(wrist, t) + V(s * -0.04, -0.08, 0.11), 0.03, GLASS, W)
            finish(g, attach, K, ((0.15, y - 0.12, z + 0.15), (0.5, -0.8, 0.5)), (0, y * 0.66, L0 + 0.19), 0.15, 34)
        L0 = 0.86 if top else 0.76; y, z = (-0.56, 1.24) if top else (-0.46, 1.13); make(f"volt_lynx_{3 if top else 2}", K, joints((0, 0.14, L0), (0, y * 0.78, z - 0.13), (0, y - 0.18, z + 0.013), (0.14, y + 0.07, z + 0.14), (0.13, -0.14, L0 - 0.08), (0.13, 0.48, L0 - 0.06), (0, 0.56, L0 + 0.02), (0, 0.84, L0 - 0.12), *(((0.15, 0.0, L0 + 0.2),) if top else ())), build, swing=1.25)
    cat(0.98, False); cat(1.08, True)

    # ================================================================ TANAH: Batura (kura-kura darat) - Armadix (armadillo) - Gorilith (gorila bercangkang)
    def plates(g, c, r, rows, w, colors, seed, thick=0.05, jit=0.05, seg=6):
        """Tempurung dari lempeng batu besar yang tumpang tindih."""
        k = 0
        for el, n, a0, a1, size in rows:
            for i in range(n):
                az = a0 + (a1 - a0) * (i / (n - 1) if n > 1 else 0.5); p, q = surf(c, r, az, el); u = V(0, 0, 1).cross(q); u = (u if u.length > 0.1 else V(1, 0, 0)).normalized(); v = q.cross(u); rock(g, p, (size, thick, size * 0.92), colors[k % len(colors)], w, seed + k, seg, 3, Matrix((u, q, v)).transposed(), jit); k += 1
    def stub(g, s, n, x, y, z, k, color=SKIN):
        limb(g, s, n, (x, y, z), (x + 0.04 * k, y - 0.02, z * 0.55), (x + 0.03 * k, y - 0.05), [0.15 * k, 0.125 * k, 0.115 * k], color, (0.13 * k, 0.15 * k, 0.075 * k), HAIR, HAIR, None, 1.0)
        for t in (-1, 0, 1): ball(g, (s * (x + 0.03 * k) + t * 0.078 * k, y - 0.05 - 0.2 * k - (0.012 * k if not t else 0), 0.045 * k), (0.042 * k, 0.05 * k, 0.045 * k), SKIN, legb(s, n), 8, 6)
    def tortoise(g, attach):
        """Batura: tempurung batu tinggi yang retak dan berlumut, kaki pilar, kepala bulat polos."""
        c, r = (0, -0.5, 0.62), (0.27, 0.26, 0.245); ball(g, (0, 0.08, 0.33), (0.31, 0.37, 0.18), SKIN, B, 18, 11); tube(g, [(0, -0.2, 0.36), (0, -0.34, 0.46), (0, -0.42, 0.54)], [0.17, 0.15, 0.15], SKIN, B, 13, 6); sc, sr = (0, 0.12, 0.42), (0.41, 0.46, 0.46); rock(g, sc, tuple(x * 0.965 for x in sr), HAIR, B, 2, 12, 8, None, 0.01); plates(g, sc, sr, ((88, 1, 0, 0, 0.19), (52, 6, 0, 300, 0.2), (17, 9, 20, 340, 0.165)), B, (STONE, WOOD, STONE), 5, 0.05, 0.03)
        for i in range(16): a = 2 * math.pi * i / 16; rock(g, (0.425 * math.sin(a), 0.12 + 0.48 * math.cos(a), 0.375), (0.1, 0.06, 0.065), WOOD if i % 2 else STONE, B, 60 + i, 6, 4, Matrix.Rotation(-a, 3, "Z"), 0.04)
        ball(g, c, r, SKIN, H, 22, 15); ball(g, (0, -0.7, 0.555), (0.13, 0.095, 0.08), SKIN, H, 14, 9); [ball(g, (s * 0.028, -0.79, 0.595), 0.009, DARK, H, 5, 4) for s in (1, -1)]; mouth(g, (0, -0.7, 0.545), (0.134, 0.1, 0.082), -14, 50, 9); eyes(g, c, r, 38, 1, 0.084)
        for x, z2, k in ((0, 80, 0.09), (0.0, 48, 0.07)): p, q = surf(c, r, 0, z2); rock(g, p, (k, k * 0.8, 0.025), STONE, H, 9, 6, 3, Matrix.Rotation(math.radians(20 if z2 > 60 else 48), 3, "X"), 0.03)
        for s in (1, -1):
            patch(g, c, r, s * 62, -22, (0.045, 0.028), 0.012, ACCENT, H, 0.002); ball(g, (s * 0.26, -0.44, 0.66), (0.03, 0.045, 0.045), SKIN, ear(s), 8, 6); stub(g, s, "f", 0.25, -0.2, 0.31, 0.92); stub(g, s, "b", 0.25, 0.36, 0.3, 0.92)
        for i, (a, z2) in enumerate(((40, 0.44), (62, 0.5), (118, 0.46), (150, 0.44), (-50, 0.46), (-75, 0.5), (-130, 0.46), (-160, 0.44))): a = math.radians(a); p = V(0.43 * math.sin(a), 0.12 + 0.48 * math.cos(a), z2); g.ball(p, (0.085, 0.085, 0.04), LEAF if i % 2 else LEAF2, B, 9, 5); leaf(g, p, p + V(math.sin(a) * 0.15, math.cos(a) * 0.15, 0.1), 0.05, LEAF2 if i % 2 else LEAF, B, (0, 0, 0.03), (0, -0.4, 1))
        leaf(g, (0.03, 0.1, 0.88), (0.13, 0.08, 1.08), 0.06, LEAF2, B); leaf(g, (0.03, 0.1, 0.88), (-0.07, 0.12, 1.04), 0.05, LEAF, B); crystal(g, (-0.2, 0.2, 0.78), (-0.3, 0.26, 0.96), 0.055, GLASS, B); crystal(g, (-0.14, 0.3, 0.78), (-0.18, 0.4, 0.91), 0.04, GLASS, B); tube(g, [(0, 0.5, 0.3), (0, 0.62, 0.27), (0, 0.72, 0.29)], [0.075, 0.05, 0.02], SKIN, tail(0.62), 9, 5); finish(g, attach, 1.16, ((0.19, -0.64, 0.81), (0.5, -0.8, 0.5)), (0, -0.33, 0.45), 0.175, 48)
    make("terra_golem_1", 1.16, joints((0, 0.1, 0.36), (0, -0.36, 0.5), (0, -0.72, 0.624), (0.24, -0.44, 0.66), (0.25, -0.2, 0.28), (0.25, 0.36, 0.27), (0, 0.5, 0.3), (0, 0.62, 0.27)), tortoise, swing=0.55, look=10)

    def arma(g, attach):
        """Armadix: armadillo kekar, zirah batu bersegmen, cakar penggali besar."""
        c, r = (0, -0.62, 0.68), (0.215, 0.27, 0.2); tube(g, [(0, 0.62, 0.42), (0, 0.3, 0.52), (0, -0.05, 0.53), (0, -0.34, 0.54)], [0.2, 0.3, 0.3, 0.22], SKIN, B, 18, 10); tube(g, [(0, -0.3, 0.56), (0, -0.48, 0.63)], [0.2, 0.17], SKIN, B, 13, 4)
        def band(y, z, w0, h, d, col, seed, tilt=0.0):
            """Satu segmen zirah: busur batu melintang."""
            n = 13; rows = []; Q = Matrix.Rotation(tilt, 3, "X")
            for e, k in ((-d * 0.5, 0.93), (-d * 0.42, 1.0), (d * 0.36, 1.045), (d * 0.5, 0.97)): rows.append([V(0, y, z) + Q @ V(math.cos(a) * w0 * k * (1 + 0.012 * ((i * 7 + seed) % 3)), e, math.sin(a) * h * k) for i, a in enumerate(math.radians(-24 + 228 * i / (n - 1)) for i in range(n))])
            k0 = len(g.f); inner = [[V(p.x * 0.9, p.y, z + (p.z - z) * 0.9) for p in reversed(q)] for q in rows]; g.grid([a + b for a, b in zip(rows, inner)], col, B); [g.add(a + b, [tuple(range(2 * n))[::1]], col, B) for a, b in ((rows[0], inner[0]), (rows[-1], inner[-1]))]; g.flat.update(range(k0, len(g.f)))
        for i, (y, z, w0, h, d, col) in enumerate(((-0.27, 0.56, 0.32, 0.34, 0.3, STONE), (-0.07, 0.56, 0.36, 0.39, 0.15, WOOD), (0.05, 0.56, 0.37, 0.405, 0.15, STONE), (0.17, 0.56, 0.37, 0.405, 0.15, WOOD), (0.29, 0.55, 0.36, 0.39, 0.15, STONE), (0.48, 0.52, 0.335, 0.36, 0.32, WOOD))): band(y, z, w0, h, d, col, i, 0.0 if i < 5 else -0.25)
        plates(g, (0, 0.52, 0.52), (0.31, 0.3, 0.34), ((58, 3, 120, 240, 0.14), (22, 5, 110, 250, 0.15)), B, (STONE, WOOD), 7, 0.05, 0.03)
        ball(g, c, r, SKIN, H, 22, 15); tube(g, [(0, -0.74, 0.64), (0, -0.92, 0.58), (0, -1.05, 0.55)], [0.145, 0.092, 0.058], SKIN, H, 14, 6); ball(g, (0, -1.105, 0.565), (0.042, 0.024, 0.036), ACCENT, H, 9, 6); mouth(g, (0, -0.92, 0.565), (0.095, 0.16, 0.07), -20, 54, 5); eyes(g, c, r, 46, 1, 0.066, 12, STONE, 0.98); plates(g, (0, -0.58, 0.7), (0.225, 0.27, 0.2), ((62, 1, 0, 0, 0.15), (86, 1, 0, 0, 0.13), (52, 2, -70, 70, 0.11)), H, (STONE, WOOD, STONE, STONE), 30, 0.035, 0.03); rock(g, (0, -0.86, 0.7), (0.07, 0.12, 0.024), STONE, H, 8, 6, 3, Matrix.Rotation(math.radians(22), 3, "X"), 0.03)
        for s in (1, -1):
            blade(g, [(s * 0.13, -0.46, 0.84), (s * 0.19, -0.42, 0.98), (s * 0.23, -0.35, 1.13)], 0.08, 0.036, (s * 0.35, -1, 0.1), SKIN, ear(s), 10, 7, (0.7, 1.0, 0.95, 0.6, 0.1)); blade(g, [(s * 0.137, -0.495, 0.87), (s * 0.19, -0.455, 0.98), (s * 0.222, -0.395, 1.08)], 0.048, 0.022, (s * 0.35, -1, 0.1), ACCENT, ear(s), 8, 6, (0.7, 1.0, 0.9, 0.55, 0.08))
            limb(g, s, "f", (0.24, -0.26, 0.42), (0.3, -0.3, 0.24), (0.3, -0.34), [0.165, 0.135, 0.12], SKIN, (0.13, 0.13, 0.08), HAIR, HAIR, None, 0.6); limb(g, s, "b", (0.23, 0.48, 0.38), (0.28, 0.46, 0.22), (0.28, 0.4), [0.18, 0.13, 0.115], SKIN, (0.125, 0.16, 0.075), HAIR, HAIR, SKIN, 0.6)
            for k, L in ((-1.5, 0.2), (-0.5, 0.29), (0.5, 0.29), (1.5, 0.2)): x = s * 0.3 + k * 0.062; blade(g, [(x, -0.42, 0.1), (x * 1.0 + k * 0.012, -0.42 - L * 0.55, 0.12), (x + k * 0.02, -0.42 - L, 0.015)], 0.04, 0.034, (1, 0, 0), SKIN, legb(s, "f"), 7, 6, (0.9, 1.0, 0.8, 0.5, 0.05))
            rock(g, (s * 0.35, -0.24, 0.45), (0.075, 0.14, 0.14), STONE, legb(s, "f"), 70 + s, 6, 4); rock(g, (s * 0.35, 0.48, 0.4), (0.075, 0.16, 0.14), WOOD, legb(s, "b"), 72 + s, 6, 4)
            for y, z, L in ((-0.05, 0.88, 0.13), (0.29, 0.86, 0.12)): crystal(g, (s * 0.2, y, z - 0.03), (s * 0.28, y + 0.03, z + L), 0.045, GLASS, B)
        for y, z, L in ((-0.24, 0.88, 0.16), (0.05, 0.95, 0.2), (0.32, 0.92, 0.17)): crystal(g, (0, y, z - 0.03), (0, y + 0.06, z + L), 0.055, GLASS, B)
        for i, (y, z, q) in enumerate(((0.78, 0.36, 0.135), (0.93, 0.28, 0.112), (1.07, 0.23, 0.09), (1.19, 0.22, 0.068), (1.29, 0.24, 0.045))): rock(g, (0, y, z), (q, q * 0.95, q), (STONE, WOOD)[i % 2], {"tail": 1} if i < 2 else {"tail2": 1}, 90 + i, 8, 4, None, 0.03)
        finish(g, attach, 1.12, ((0.13, -0.72, 0.87), (0.5, -0.8, 0.5)), (0, -0.44, 0.61), 0.185, 66)
    make("terra_golem_2", 1.12, joints((0, 0.12, 0.5), (0, -0.46, 0.62), (0, -0.82, 0.685), (0.13, -0.45, 0.86), (0.24, -0.26, 0.38), (0.23, 0.48, 0.34), (0, 0.66, 0.4), (0, 1.0, 0.26)), arma, swing=0.62, look=10)

    def gorilla(g, attach):
        """Gorilith: gorila raksasa bertumpu pada buku jari, punggung bercangkang, kristal biru di bahu dan punggung."""
        Q = lambda ax, a: Matrix.Rotation(math.radians(a), 3, ax); tube(g, [(0, 0.5, 0.56), (0, 0.3, 0.72), (0, 0.04, 0.98), (0, -0.2, 1.2)], [0.27, 0.32, 0.38, 0.36], HAIR, B, 18, 9); ball(g, (0, -0.3, 1.02), (0.3, 0.22, 0.28), SKIN, B, 16, 11); [ball(g, (s * 0.14, -0.42, 1.08), (0.17, 0.12, 0.13), SKIN, B, 13, 9) for s in (1, -1)]
        c, r = (0, -0.58, 1.42), (0.215, 0.215, 0.225); tube(g, [(0, -0.3, 1.24), (0, -0.46, 1.36)], [0.24, 0.2], HAIR, B, 13, 4); ball(g, c, r, HAIR, H, 22, 15); ball(g, (0, -0.52, 1.58), (0.14, 0.19, 0.13), HAIR, H, 14, 9); ball(g, (0, -0.68, 1.4), (0.165, 0.125, 0.155), SKIN, H, 16, 11); ball(g, (0, -0.74, 1.31), (0.15, 0.12, 0.1), SKIN, H, 15, 10); ball(g, (0, -0.72, 1.495), (0.18, 0.085, 0.05), HAIR, H, 13, 8)
        for s in (1, -1): ball(g, (s * 0.035, -0.845, 1.365), (0.032, 0.022, 0.024), HAIR, H, 8, 6); ball(g, (s * 0.225, -0.53, 1.42), (0.035, 0.055, 0.065), SKIN, ear(s), 9, 7)
        g.tube([(-0.1, -0.815, 1.29), (-0.05, -0.857, 1.28), (0, -0.865, 1.284), (0.05, -0.857, 1.28), (0.1, -0.815, 1.29)], [0.005, 0.01, 0.01, 0.01, 0.005], DARK, H, 5); eyes(g, (0, -0.68, 1.42), (0.168, 0.13, 0.15), 33, 6, 0.047, 24, HAIR, 0.92); rock(g, (0, -0.6, 1.66), (0.13, 0.17, 0.06), STONE, H, 5, 7, 4, Q("X", 24), 0.04)
        # cangkang punggung
        sc, sr = (0, 0.12, 1.08), (0.43, 0.46, 0.4); rock(g, sc, tuple(x * 0.96 for x in sr), WOOD, B, 2, 11, 7, Q("X", 36), 0.02); plates(g, sc, sr, ((84, 1, 0, 0, 0.21), (52, 6, 60, 300, 0.2), (18, 7, 74, 286, 0.19), (-14, 5, 105, 255, 0.17)), B, (STONE, WOOD, STONE), 15, 0.06, 0.04)
        for s in (1, -1):
            F, K2 = legb(s, "f"), legb(s, "b"); tube(g, [(s * 0.4, -0.2, 1.24), (s * 0.6, -0.24, 1.0), (s * 0.64, -0.34, 0.66), (s * 0.61, -0.48, 0.2)], [0.27, 0.225, 0.19, 0.165], HAIR, F, 15, 10)
            for i, (x, y, z, k, col, a) in enumerate(((0.52, -0.2, 1.33, (0.25, 0.28, 0.15), STONE, 24), (0.64, -0.2, 1.16, (0.2, 0.26, 0.15), WOOD, 44), (0.71, -0.24, 0.96, (0.15, 0.22, 0.14), STONE, 66), (0.7, -0.34, 0.66, (0.19, 0.23, 0.15), STONE, 80), (0.69, -0.4, 0.48, (0.2, 0.24, 0.14), WOOD, 84), (0.6, -0.55, 0.58, (0.16, 0.1, 0.2), STONE, 0))): rock(g, (s * x, y, z), k, col, F, 11 + i + s, 8, 5, Q("Y", s * a) if a else None, 0.05)
            ball(g, (s * 0.61, -0.52, 0.17), (0.17, 0.16, 0.14), HAIR, F, 13, 9)
            for k in (-1.5, -0.5, 0.5, 1.5): ball(g, (s * 0.61 + k * 0.082, -0.63, 0.1), (0.046, 0.085, 0.085), SKIN, F, 9, 7)
            crystal(g, (s * 0.52, -0.12, 1.4), (s * 0.68, -0.02, 1.92), 0.125, GLASS, F); crystal(g, (s * 0.66, -0.16, 1.3), (s * 0.9, -0.08, 1.6), 0.085, GLASS, F); crystal(g, (s * 0.42, -0.2, 1.42), (s * 0.44, -0.18, 1.74), 0.07, GLASS, F); crystal(g, (s * 0.78, -0.32, 0.72), (s * 0.95, -0.24, 0.9), 0.055, GLASS, F)
            limb(g, s, "b", (0.24, 0.42, 0.56), (0.32, 0.34, 0.32), (0.32, 0.26), [0.24, 0.18, 0.15], HAIR, (0.15, 0.2, 0.085), HAIR, None, SKIN); rock(g, (s * 0.38, 0.38, 0.56), (0.1, 0.18, 0.17), STONE, K2, 33 + s, 7, 5, None, 0.04)
        crystal(g, (0, 0.06, 1.4), (0, 0.16, 2.16), 0.165, GLASS, B); crystal(g, (0.19, 0.18, 1.34), (0.32, 0.34, 1.86), 0.11, GLASS, B); crystal(g, (-0.19, 0.18, 1.34), (-0.32, 0.34, 1.8), 0.11, GLASS, B); crystal(g, (0, 0.38, 1.2), (0, 0.66, 1.62), 0.11, GLASS, B); crystal(g, (0.16, 0.48, 1.04), (0.28, 0.74, 1.3), 0.075, GLASS, B); crystal(g, (-0.16, 0.48, 1.04), (-0.28, 0.74, 1.3), 0.075, GLASS, B); crystal(g, (0.1, -0.02, 1.42), (0.15, -0.06, 1.72), 0.06, GOLD, B)
        for x, y, z, q in ((0.34, 0.1, 1.4, 0.1), (-0.3, 0.3, 1.32, 0.1)): g.ball((x, y, z), (q, q, q * 0.4), LEAF, B, 9, 6)
        rock(g, (0, 0.72, 0.56), (0.09, 0.1, 0.09), STONE, {"tail": 1}, 90, 7, 5, None, 0.05); rock(g, (0, 0.82, 0.52), (0.06, 0.07, 0.06), WOOD, {"tail2": 1}, 91, 7, 5, None, 0.05); finish(g, attach, 1.0, ((0.16, -0.72, 1.62), (0.5, -0.8, 0.5)), (0, -0.4, 1.25), 0.27, 40)
    make("terra_golem_3", 1.0, joints((0, 0.24, 0.8), (0, -0.4, 1.32), (0, -0.78, 1.434), (0.2, -0.52, 1.42), (0.42, -0.2, 1.24), (0.24, 0.42, 0.54), (0, 0.66, 0.58), (0, 0.77, 0.54)), gorilla, swing=0.45)

    # ================================================================ ANGIN: Ermira (cerpelai salju) - Arctira (rubah arktik) - Borealup (serigala arktik)
    def long_ear(g, s, b, m, t, w0, out, inn, tip=None):
        b, m, t = (V(s * p[0], p[1], p[2]) for p in (b, m, t)); f = V(s * 0.012, -0.04, 0); N = (s * 0.5, -1, 0.2); blade(g, [b, m, t], w0, 0.036, N, out, ear(s), 12, 9, (0.55, 0.95, 1.0, 0.7, 0.04)); blade(g, [b.lerp(m, 0.16) + f, m + f, t.lerp(m, 0.16) + f], w0 * 0.64, 0.024, N, inn, ear(s), 10, 8, (0.45, 0.95, 1.0, 0.64, 0.03))
        if tip is not None: flame(g, t.lerp(m, 0.12), t - m, 0.18, w0 * 0.4, tip, ear(s), (0, 0.1, 0), 0.4)
    def ermine(g, attach):
        """Ermira: cerpelai panjang dan rendah, telinga melengkung, sayap mungil."""
        c, r = (0, -0.4, 0.74), (0.27, 0.27, 0.235); tube(g, [(0, 0.5, 0.33), (0, 0.24, 0.37), (0, -0.06, 0.36), (0, -0.24, 0.46), (0, -0.33, 0.6)], [0.135, 0.17, 0.165, 0.155, 0.14], SHIRT, B, 18, 11); tube(g, [(0, 0.3, 0.27), (0, -0.08, 0.27), (0, -0.3, 0.42), (0, -0.39, 0.58)], [0.11, 0.125, 0.115, 0.105], SKIN, B, 13, 8); fluff(g, (0, -0.28, 0.52), (0.13, 0.12, 0.1), 80, -4, 0.14, 0.065, WHITE, B, 0.8, 7)
        ball(g, c, r, SKIN, H, 24, 16); [g.paint.append(((0, -0.26, 0.93), (0.2, 0.36, 0.12), SHIRT))]; ball(g, (0, -0.52, 0.665), (0.18, 0.15, 0.105), SKIN, H, 16, 10); ball(g, (0, -0.635, 0.68), (0.085, 0.085, 0.056), SKIN, H, 13, 9); ball(g, (0, -0.72, 0.712), (0.03, 0.02, 0.02), HAIR, H, 8, 6); mouth(g, (0, -0.635, 0.675), (0.088, 0.09, 0.06), -16, 42, 8); eyes(g, c, r, 36, -1, 0.084)
        for s in (1, -1):
            long_ear(g, s, (0.14, -0.32, 0.9), (0.27, -0.2, 1.12), (0.5, -0.02, 1.27), 0.1, SHIRT, HAIR, ACCENT); flame(g, (s * 0.2, -0.36, 0.66), (s, 0.3, -0.35), 0.18, 0.07, SKIN, H, (0, 0.1, 0.35)); limb(g, s, "f", (0.105, -0.2, 0.32), (0.12, -0.21, 0.19), (0.12, -0.22), [0.082, 0.068, 0.062], SHIRT, (0.074, 0.095, 0.05), ACCENT, ACCENT, WHITE, 0.9); limb(g, s, "b", (0.11, 0.42, 0.31), (0.13, 0.45, 0.19), (0.13, 0.41), [0.108, 0.074, 0.062], SHIRT, (0.074, 0.098, 0.05), ACCENT, ACCENT, WHITE, 0.9); wing(g, s, (s * 0.13, 0.0, 0.48), 0.5, 0.3, (WHITE, GLASS, ACCENT), ((6, 1.0), (5, 0.66), (3, 0.4)), ACCENT, 0.08, 0.1)
        for x, L, q in ((0, 0.24, ACCENT), (0.045, 0.18, GLASS), (-0.045, 0.18, GLASS)): flame(g, (x, -0.42, 0.95), (x * 2, 0.6, 1), L, 0.05, q, H, (0, 0.5, 0.1))
        T = tail(0.74); tube(g, [(0, 0.5, 0.34), (0, 0.7, 0.33), (0, 0.92, 0.42), (0, 1.04, 0.62)], [0.06, 0.085, 0.105, 0.09], SHIRT, T, 13, 8); splash(g, [(0, 1.0, 0.54), (0, 1.06, 0.74), (0, 1.0, 0.92), (0, 0.86, 1.02)], 0.105, {"tail2": 1}, ACCENT); finish(g, attach, 1.12, ((-0.18, -0.52, 0.92), (-0.5, -0.8, 0.5)), (0, -0.31, 0.58), 0.135, 32)
    make("zephyr_wolf_1", 1.12, joints((0, 0.1, 0.36), (0, -0.34, 0.6), (0, -0.62, 0.738), (0.15, -0.31, 0.91), (0.105, -0.2, 0.3), (0.11, 0.42, 0.29), (0, 0.48, 0.34), (0, 0.76, 0.35), (0.13, 0.0, 0.48)), ermine, look=15, swing=1.1, flap=1.4)

    def canid(K, top):
        """Arctira: rubah arktik berbulu leher tebal dan ekor mengembang. Borealup: serigala arktik berhias emas tipis, bersayap raksasa."""
        def build(g, attach):
            c, r = ((0, -0.56, 1.32), (0.25, 0.265, 0.215)) if top else ((0, -0.44, 1.14), (0.265, 0.26, 0.225)); y, z = c[1], c[2]; L0 = 0.8 if top else 0.66; w = 1.18 if top else 1.0
            ball(g, (0, 0.18, L0), (0.18 * w, 0.4, 0.19 * w), SHIRT, B, 18, 12); ball(g, (0, -0.12, L0 + 0.04), (0.2 * w, 0.21 * w, 0.23 * w), SHIRT, B, 16, 11); tube(g, [(0, -0.13, L0 + 0.12), (0, y * 0.6, L0 + 0.28), (0, y * 0.82, z - 0.1)], [0.19 * w, 0.165 * w, 0.16], SHIRT, B, 13, 7)
            for ring, (yy, zz, R, L, w0, q) in enumerate(((y * 0.72, z - 0.17, 0.155, 0.3, 0.1, WHITE), (y * 0.52, L0 + 0.25, 0.17 * w, 0.33, 0.11, SHIRT), (y * 0.34, L0 + 0.12, 0.18 * w, 0.33, 0.11, WHITE))):  # bulu leher tebal
                for i in range(12): a = 2 * math.pi * (i + 0.5 * (ring % 2)) / 12; low = -math.cos(a); d = V(math.sin(a), 0.45 - 0.45 * max(0, low), math.cos(a) * 0.5 - 0.45); flame(g, V(math.sin(a) * R, yy - 0.05 * max(0, low), zz + math.cos(a) * R * 0.8), d, L * (1.15 if low > 0.4 else 0.85), w0, q if low > -0.6 else ACCENT if ring else SHIRT, B, (0, 0.05, -0.1), 0.5, 7, 5)
            ball(g, c, r, SHIRT, H, 24, 16); g.paint.append(((0, y + 0.12, z + 0.17), (0.15, 0.34, 0.12), ACCENT)); ball(g, (0, y - 0.09, z - 0.08), (0.2, 0.19, 0.12), SKIN, H, 17, 11); m = 0.12 if top else 0.0; tube(g, [(0, y - 0.18, z - 0.045), (0, y - 0.31 - m * 0.6, z - 0.07), (0, y - 0.4 - m, z - 0.075)], [0.125, 0.086 if not top else 0.1, 0.052 if not top else 0.068], SKIN, H, 13, 6); ball(g, (0, y - 0.445 - m * 1.12, z - 0.045), (0.034 if not top else 0.042, 0.023, 0.024 if not top else 0.029), HAIR, H, 9, 6); mouth(g, (0, y - 0.32 - m * 0.7, z - 0.077), (0.09 if not top else 0.104, 0.125 + m * 0.4, 0.06), -14, 48, 6); eyes(g, c, r, 38, 2, 0.068 if not top else 0.062, 14 if not top else 24, SHIRT, 0.98)
            for s in (1, -1):
                for zz, l, q in ((z - 0.03, 0.26, SHIRT), (z - 0.12, 0.25, WHITE)): flame(g, (s * 0.18, y + 0.05, zz), (s, 0.5, -0.3), l, 0.085, q, H, (0, 0.2, 0.35))
                long_ear(g, s, (0.14, y + 0.08, z + 0.13), (0.22, y + 0.15, z + 0.3), (0.31 if not top else 0.28, y + 0.27, z + (0.54 if not top else 0.52)), 0.12 if not top else 0.105, SHIRT if not top else ACCENT, ACCENT if not top else SKIN, None if top else GLASS)
                limb(g, s, "f", (0.13 * w, -0.13, L0), (0.145 * w, -0.13, L0 * 0.56), (0.145 * w, -0.17), [0.13 * w, 0.082 * w, 0.07 * w], SHIRT, (0.086 * w, 0.118 * w, 0.058 * w), ACCENT, ACCENT, WHITE, 0.9); limb(g, s, "b", (0.135 * w, 0.43, L0 - 0.02), (0.175 * w, 0.53, L0 * 0.55), (0.165 * w, 0.44), [0.17 * w, 0.088 * w, 0.068 * w], SHIRT, (0.085 * w, 0.118 * w, 0.057 * w), ACCENT, ACCENT, WHITE, 0.9)
                for n, yy in (("f", -0.13), ("b", 0.5)): [flame(g, (s * 0.15 * w + k * 0.055, yy - 0.01, L0 * 0.4), (k * 0.2, 0.15, 1), 0.2, 0.045, ACCENT, legb(s, n), (0, 0.1, 0.1), 0.45) for k in (-1, 0, 1)]
                wing(g, s, (s * 0.15, 0.03, L0 + 0.22), 1.34 if top else 0.98, 0.84 if top else 0.56, (WHITE, GLASS, ACCENT), ((10, 1.0), (9, 0.72), (7, 0.46)) if top else ((8, 1.0), (7, 0.7), (5, 0.44)), WHITE, 0.135 if top else 0.118, 0.22)
                if top:  # ornamen emas tipis: garis lengan sayap, dada, dan dahi
                    o = V(s * 0.15, 0.0, L0 + 0.24); g.tube(smooth([o, o + V(s * 0.46, 0.04, 0.44), o + V(s * 0.83, 0.1, 0.74)], 9), [0.03, 0.03, 0.028, 0.026, 0.024, 0.022, 0.02, 0.016, 0.005], GOLD, wingb(s), 6)
                    for P in ([(0.0, -0.47, 1.0), (0.15, -0.4, 1.08), (0.23, -0.26, 1.2)], [(0.0, -0.45, 0.9), (0.12, -0.39, 0.96), (0.2, -0.27, 1.05)]): g.tube(smooth([(s * p[0], p[1] - 0.03, p[2]) for p in P], 7), [0.02, 0.024, 0.024, 0.022, 0.018, 0.012, 0.004], GOLD, B, 6)
                    P = [surf(c, r, s * a, e)[0] + surf(c, r, s * a, e)[1] * 0.012 for a, e in ((0, 44), (22, 52), (52, 50), (80, 40))]; g.tube(P, [0.016, 0.016, 0.013, 0.004], GOLD, H, 6)
            if top: crystal(g, (0, -0.5, 1.06), (0, -0.5, 0.86), 0.05, GOLD, B); p, n = surf(c, r, 0, 46); crystal(g, p - n * 0.01, p + n * 0.05 + V(0, 0.03, 0.12), 0.032, GOLD, H)
            for x, L, q in ((0, 0.32, ACCENT), (0.055, 0.25, GLASS), (-0.055, 0.25, GLASS)): flame(g, (x, y - 0.02, z + 0.17), (x * 1.6, 0.7, 1), L * (1.15 if top else 1), 0.062, q, H, (0, 0.5, 0.1))
            T = tail(0.82)
            if not top:
                tube(g, [(0, 0.52, L0 + 0.05), (0, 0.74, L0 - 0.02), (0, 1.02, L0 + 0.06), (0, 1.2, L0 + 0.3)], [0.08, 0.18, 0.255, 0.2], WHITE, T, 15, 9)
                for i in range(12): a = 2 * math.pi * i / 12; d = V(math.cos(a), 0.55 * math.sin(a), 0); flame(g, V(0, 1.12, L0 + 0.2) + d * 0.17, d * 0.55 + V(0, 0.12, 1), 0.44, 0.115, (WHITE, GLASS, WHITE, ACCENT)[i % 4], {"tail2": 1}, d * -0.4, 0.6)
                for i in range(8): a = 2 * math.pi * i / 8; d = V(math.cos(a), 0, math.sin(a)); flame(g, V(0, 0.86, L0 + 0.02) + d * 0.16, d * 0.5 + V(0, 1, 0.3), 0.32, 0.11, WHITE, T, (0, 0, 0.3), 0.6)
            else:
                P = [V(0, 0.54, L0 + 0.06), V(0, 0.84, L0 - 0.1), V(0, 1.2, L0 - 0.22), V(0, 1.56, L0 - 0.06), V(0, 1.7, L0 + 0.3), V(0, 1.52, L0 + 0.58), V(0, 1.3, L0 + 0.52)]; tube(g, P[:5], [0.09, 0.15, 0.18, 0.16, 0.12], WHITE, T, 14, 13); splash(g, P[3:], 0.17, {"tail2": 1}, GLASS)
                for i in range(12): t = i / 11; q = smooth(P, 14)[2 + i]; flame(g, q, (0.35 * (-1) ** i, 0.9 - 0.9 * t, 0.15 + 0.9 * t), 0.34, 0.105, (WHITE, ACCENT, WHITE, GLASS)[i % 4], T, (0, 0, 0.3), 0.5)
            finish(g, attach, K, ((0.17, y - 0.12, z + 0.17), (0.5, -0.8, 0.5)), (0, y * 0.74, z - 0.2), 0.2, 30)
        y, z, L0 = (-0.56, 1.32, 0.8) if top else (-0.44, 1.14, 0.66); make(f"zephyr_wolf_{3 if top else 2}", K, joints((0, 0.14, L0), (0, y * 0.76, z - 0.14), (0, y - 0.21, z + 0.007), (0.15, y + 0.1, z + 0.14), (0.14, -0.13, L0 - 0.06), (0.145, 0.44, L0 - 0.06), (0, 0.52, L0 + 0.04), (0, 0.82, L0 - 0.02), (0.15, 0.03, L0 + 0.22)), build)
    canid(1.0, False); canid(1.02, True)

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
