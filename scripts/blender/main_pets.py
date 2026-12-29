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
        creature(f"monsters/{path}.glb", {k: tuple(x * K for x in v) for k, v in J.items()}, build, fuse={"1": 4200, "2": 5000, "3": 5600}[path[-1]], **style)
    def joints(hips, head, eye, ears, front, hind, t1, t2, wings=None):
        J = {"hips": hips, "head": head, "eyes": eye, "tail": t1, "tail2": t2}
        for s, q in ((1, "L"), (-1, "R")):
            J["ear" + q] = (s * ears[0], ears[1], ears[2]); J["f" + q.lower()] = (s * front[0], front[1], front[2]); J["b" + q.lower()] = (s * hind[0], hind[1], hind[2])
            if wings: J["wing" + q] = (s * wings[0], wings[1], wings[2])
        return J

    # ================================================================ FLARE FOX: rubah api; bentuk dewasa berekor tujuh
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
    def cub(g, attach):
        c, r = (0, -0.2, 0.79), (0.345, 0.3, 0.29)
        ball(g, (0, 0.09, 0.35), (0.205, 0.285, 0.195), SHIRT, B, 18, 12); ball(g, (0, -0.1, 0.37), (0.18, 0.165, 0.2), SKIN, B, 14, 10); fluff(g, (0, -0.08, 0.44), (0.17, 0.165, 0.14), 62, -8, 0.17, 0.07, SKIN, B, 0.9, 6)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.275, 0.685), (0.3, 0.245, 0.175), SKIN, H, 20, 12); ball(g, (0, -0.47, 0.7), (0.095, 0.075, 0.058), SKIN, H, 13, 9); ball(g, (0, -0.545, 0.735), (0.026, 0.018, 0.018), PINK, H, 8, 6); mouth(g, (0, -0.47, 0.695), (0.1, 0.08, 0.062), -18, 40, 9)
        eyes(g, c, r, 33, -3, 0.092)
        for s in (1, -1):
            flame(g, (s * 0.28, -0.16, 0.72), (s, 0.25, -0.4), 0.2, 0.08, SHIRT, H, (0, 0.1, 0.35)); fox_ear(g, s, (0.19, -0.08, 0.95), (0.4, -0.01, 1.12), (0.6, 0.08, 1.4), 0.165)
            limb(g, s, "f", (0.12, -0.08, 0.32), (0.135, -0.1, 0.19), (0.135, -0.11), [0.1, 0.083, 0.076], SHIRT, (0.088, 0.105, 0.058), SHIRT, None, SKIN); limb(g, s, "b", (0.13, 0.24, 0.32), (0.15, 0.27, 0.19), (0.15, 0.24), [0.13, 0.09, 0.076], SHIRT, (0.088, 0.11, 0.058), SHIRT, None, SKIN)
        crest(g, -0.24, 1.02, 0.9)
        T = tail(0.55); P = [(0, 0.3, 0.36), (0.02, 0.48, 0.33), (0.05, 0.74, 0.43), (0.05, 0.9, 0.72)]; tube(g, P, [0.07, 0.17, 0.255, 0.25], SHIRT, T, 16, 9); tube(g, [(0.05, 0.82, 0.55), (0.05, 0.92, 0.78), (0.03, 0.9, 1.02), (-0.02, 0.8, 1.22)], [0.235, 0.24, 0.16, 0.03], SKIN, T, 16, 9)
        for i in range(9): a = i * 0.698; o = V(0.05 + 0.2 * math.cos(a), 0.86 - 0.05 * math.sin(a), 0.66 + 0.2 * math.sin(a) * 0.5); flame(g, o + V(0.03 * math.cos(a), 0.12 * abs(math.sin(a)) * (1 if math.sin(a) < 0 else -1), 0), (0.12 * math.cos(a), 0.1, 1), 0.27, 0.085, SHIRT, {"tail2": 1}, (-0.25 * math.cos(a), -0.05, 0.1), 0.45, 7, 6)
        finish(g, attach, 1.05, ((0.27, -0.33, 1.0), (0.5, -0.8, 0.5)), (0, -0.09, 0.545), 0.145, 8)
    make("flare_fox_1", 1.05, joints((0, 0.1, 0.36), (0, -0.1, 0.58), (0, -0.45, 0.775), (0.21, -0.08, 0.98), (0.12, -0.08, 0.3), (0.13, 0.25, 0.3), (0, 0.29, 0.36), (0.02, 0.55, 0.35)), cub, look=11, swing=1.15)

    def fox(K, top):
        """Remaja: tudung bulu merah dan ekor api besar. Inferno: tujuh ekor api, surai krem lebat."""
        def build(g, attach):
            c, r = (0, -0.4, 1.12), (0.3, 0.29, 0.25); ball(g, (0, 0.18, 0.6), (0.225, 0.4, 0.225), SHIRT, B, 18, 12); ball(g, (0, -0.13, 0.64), (0.225, 0.22, 0.25), SHIRT, B, 16, 11); tube(g, [(0, -0.12, 0.72), (0, -0.25, 0.88), (0, -0.32, 1.0)], [0.2, 0.18, 0.17], SHIRT, B, 13, 6); ball(g, (0, -0.24, 0.62), (0.165, 0.15, 0.22), SKIN, B, 14, 10)
            fluff(g, (0, -0.22, 0.82), (0.2, 0.17, 0.17), 60, 14, 0.3, 0.1, SKIN, B, 1.0, 7); fluff(g, (0, -0.22, 0.68), (0.18, 0.17, 0.18), 46, 0, 0.27, 0.095, SKIN, B, 1.1, 5)
            if top: fluff(g, (0, -0.28, 0.92), (0.2, 0.17, 0.12), 72, 0, 0.36, 0.1, SKIN, B, 1.0, 8)
            ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.49, 1.025), (0.25, 0.225, 0.145), SKIN, H, 18, 11); tube(g, [(0, -0.58, 1.045), (0, -0.7, 1.03), (0, -0.78, 1.03)], [0.13, 0.085, 0.048], SKIN, H, 13, 6); ball(g, (0, -0.828, 1.055), (0.03, 0.022, 0.022), PINK, H, 9, 6); mouth(g, (0, -0.7, 1.025), (0.09, 0.12, 0.06), -14, 46, 7)
            eyes(g, c, r, 35, 1, 0.076, 16 if not top else 22, SHIRT, 1.0)
            for s in (1, -1):
                for z, l, q in ((1.08, 0.27, SHIRT), (0.99, 0.27, SKIN), (0.93, 0.18, SKIN)): flame(g, (s * 0.21, -0.36, z), (s, 0.5, -0.25), l * (1.2 if top else 1), 0.085, q, H, (0, 0.2, 0.35))
                fox_ear(g, s, (0.16, -0.3, 1.27), (0.31, -0.2, 1.43 if not top else 1.46), (0.46, -0.06, 1.74 if not top else 1.82), 0.145)
                if top: flame(g, (s * 0.2, -0.24, 1.34), (s * 0.45, 0.45, 1), 0.52, 0.07, SKIN, ear(s), (0, 0.35, 0.1), 0.6); flame(g, (s * 0.26, -0.2, 1.36), (s * 0.7, 0.4, 0.8), 0.4, 0.06, ACCENT, ear(s), (0, 0.3, 0.2), 0.6)
                limb(g, s, "f", (0.15, -0.13, 0.6), (0.17, -0.13, 0.34), (0.17, -0.17), [0.13, 0.092, 0.08], SHIRT, (0.095, 0.125, 0.062), SHIRT, None, SKIN); limb(g, s, "b", (0.145, 0.42, 0.57), (0.185, 0.5, 0.32), (0.175, 0.43), [0.17, 0.098, 0.075], SHIRT, (0.094, 0.125, 0.06), SHIRT, None, SKIN)
                for i in range(4): a = math.radians(-20 + 42 * i); flame(g, (s * (0.1 + 0.09 * math.sin(a)), -0.17 + 0.05 * i, 0.94 - 0.055 * i), (s * 0.85, -0.1 + 0.32 * i, -0.75), 0.32, 0.105, HAIR if i % 2 else SHIRT, B, (0, 0.1, -0.1), 0.45)
                if top:
                    for n, x, y, z in (("f", 0.2, -0.16, 0.34), ("f", 0.23, -0.12, 0.24), ("b", 0.21, 0.47, 0.3), ("b", 0.24, 0.5, 0.2)): flame(g, (s * x, y, z), (s * 0.35, 0.35, 1), 0.2, 0.055, GOLD if z < 0.28 else ACCENT, legb(s, n), (0, 0.2, 0.1))
            crest(g, -0.46, 1.31, 1.12 if not top else 1.3)
            if top:  # tujuh ekor api, melebar seperti kipas
                for i, (a, L, bend) in enumerate(((0, 1.5, 1), (27, 1.42, -1), (-27, 1.42, 1), (54, 1.32, 1), (-54, 1.32, -1), (84, 1.2, -1), (-84, 1.2, 1))):
                    a = math.radians(a); u, z = math.sin(a), math.cos(a); X = V(math.cos(a), 0, -math.sin(a)) * bend; q = lambda y, h, k: V(u * h, 0.5 + y, 0.62 + z * h * 0.95 + 0.1 * abs(u) * h) + X * k
                    P = [q(0, 0, 0), q(0.24 * L, 0.05 * L, 0.02), q(0.52 * L, 0.22 * L, 0.06), q(0.66 * L, 0.52 * L, 0.02), q(0.62 * L, 0.84 * L, -0.1), q(0.76 * L, 1.06 * L, -0.02)]; W = tail(0.8); N = (u * 0.3 + 0.12, -0.7, z * 0.4)
                    blade(g, P, 0.185, 0.085, N, (SHIRT, ACCENT, ACCENT, SHIRT, SHIRT, ACCENT, ACCENT)[i], W, 10, 13, (0.3, 0.7, 1.0, 1.0, 0.72, 0.03), 0.8); blade(g, [p + V(u * 0.03, 0.05, 0.05) for p in P[2:]], 0.1, 0.055, N, ACCENT if i % 2 else GOLD, W, 8, 9, (0.1, 0.8, 1.0, 0.7, 0.03), 0.8); blade(g, [p + V(0, -0.05, 0.035) for p in P[1:]], 0.11, 0.055, N, GOLD, W, 8, 11, (0.1, 0.7, 1.0, 0.75, 0.03), 0.8)
                    for k, w0 in ((2, 0.1), (3, 0.1), (4, 0.075)): flame(g, P[k], (P[min(k + 1, 5)] - P[k - 1]).normalized() * 0.7 - X * 0.75, 0.36, w0, (ACCENT, GOLD, SHIRT)[(i + k) % 3], W, X * 0.3, 0.5)
            else:
                W = tail(0.78); tube(g, [(0, 0.5, 0.62), (0, 0.7, 0.6), (0, 0.98, 0.72), (0, 1.12, 1.0), (0, 1.04, 1.24)], [0.075, 0.18, 0.27, 0.23, 0.1], SHIRT, W, 15, 9)
                for i, (x, y, z, d, L, w0, col) in enumerate(((0, 1.1, 1.12, (0, -0.1, 1), 0.62, 0.15, ACCENT), (0.13, 1.08, 1.02, (0.45, 0.05, 1), 0.5, 0.13, SHIRT), (-0.13, 1.08, 1.02, (-0.45, 0.05, 1), 0.5, 0.13, SHIRT), (0, 1.2, 0.98, (0, 0.55, 1), 0.52, 0.14, ACCENT), (0.12, 1.16, 0.82, (0.5, 0.7, 0.7), 0.42, 0.12, ACCENT), (-0.12, 1.16, 0.82, (-0.5, 0.7, 0.7), 0.42, 0.12, ACCENT), (0, 1.02, 1.14, (0, -0.5, 1), 0.5, 0.12, GOLD), (0.08, 0.98, 0.98, (0.25, -0.35, 1), 0.44, 0.11, GOLD), (-0.08, 0.98, 0.98, (-0.25, -0.35, 1), 0.44, 0.11, GOLD), (0, 1.12, 0.66, (0, 1, 0.25), 0.36, 0.13, SHIRT), (0.17, 0.96, 0.72, (0.8, 0.45, 0.6), 0.32, 0.11, ACCENT), (-0.17, 0.96, 0.72, (-0.8, 0.45, 0.6), 0.32, 0.11, ACCENT))): flame(g, (x, y, z), d, L, w0, col, {"tail2": 1}, (x, -0.3, 0.25), 0.7)
            finish(g, attach, K, ((0.22, -0.52, 1.32), (0.5, -0.8, 0.5)), (0, -0.25, 0.93), 0.185, 24)
        make(f"flare_fox_{3 if top else 2}", K, joints((0, 0.14, 0.58), (0, -0.28, 0.94), (0, -0.66, 1.125), (0.18, -0.29, 1.29), (0.15, -0.13, 0.55), (0.145, 0.43, 0.54), (0, 0.5, 0.62), (0, 0.8, 0.64)), build)
    fox(0.96, False); fox(1.12, True)

    # ================================================================ AQUA DRAKE: berang-berang air, bercangkang, lalu naga bersayap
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
    def otter(g, attach):
        """Bayi: berdiri tegak, perut putih besar, tangan pendek di samping."""
        c, r = (0, -0.1, 0.93), (0.35, 0.32, 0.3); tube(g, [(0, 0.1, 0.22), (0, 0.06, 0.38), (0, 0.0, 0.58), (0, -0.05, 0.74)], [0.23, 0.265, 0.215, 0.17], SHIRT, B, 18, 8); ball(g, (0, -0.075, 0.4), (0.195, 0.2, 0.25), SKIN, B, 16, 12)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.2, 0.815), (0.305, 0.245, 0.165), SKIN, H, 20, 12); ball(g, (0, -0.39, 0.84), (0.135, 0.115, 0.085), SKIN, H, 14, 10); ball(g, (0, -0.505, 0.89), (0.052, 0.03, 0.032), HAIR, H, 10, 7); grin(g, -0.445, 0.785, 0.085); eyes(g, c, r, 35, 2, 0.092)
        topfin(g, -0.14, 1.19, 0.85)
        for s in (1, -1):
            fish_ear(g, s, (0.29, -0.04, 0.87), 0.24); L = legb(s, "f"); tube(g, [(s * 0.18, -0.02, 0.61), (s * 0.27, -0.07, 0.5), (s * 0.31, -0.14, 0.36)], [0.1, 0.088, 0.066], SHIRT, L, 12, 6); ball(g, (s * 0.31, -0.155, 0.335), (0.07, 0.072, 0.07), SHIRT, L, 10, 7)
            limb(g, s, "b", (0.14, 0.05, 0.28), (0.18, 0.0, 0.16), (0.18, -0.06), [0.15, 0.125, 0.1], SHIRT, (0.108, 0.15, 0.062), SHIRT, None, WHITE)
        T = tail(0.5); tube(g, [(0, 0.2, 0.22), (0, 0.42, 0.14), (0, 0.66, 0.17), (0, 0.84, 0.36), (0, 0.88, 0.56)], [0.19, 0.17, 0.145, 0.12, 0.09], SHIRT, T, 14, 10); splash(g, [(0, 0.86, 0.48), (0, 0.9, 0.7), (0, 1.02, 0.86), (0, 1.2, 0.95)], 0.15, {"tail2": 1})
        finish(g, attach, 1.02, ((0.24, -0.28, 1.13), (0.5, -0.8, 0.5)), (0, -0.05, 0.665), 0.175, 6)
    make("aqua_drake_1", 1.02, joints((0, 0.08, 0.34), (0, -0.06, 0.7), (0, -0.4, 0.94), (0.29, -0.04, 0.87), (0.19, -0.03, 0.58), (0.14, 0.05, 0.26), (0, 0.24, 0.2), (0, 0.5, 0.15)), otter, swing=0.62, look=12)

    def seal(g, attach):
        """Remaja: berang-berang air bercangkang batu di punggung, bertelinga sirip."""
        c, r = (0, -0.4, 1.22), (0.29, 0.28, 0.255); tube(g, [(0, 0.46, 0.46), (0, 0.24, 0.54), (0, -0.04, 0.64), (0, -0.2, 0.86), (0, -0.3, 1.08)], [0.23, 0.29, 0.28, 0.205, 0.17], SHIRT, B, 18, 12); tube(g, [(0, 0.1, 0.4), (0, -0.14, 0.54), (0, -0.28, 0.8), (0, -0.35, 1.02)], [0.18, 0.23, 0.165, 0.13], SKIN, B, 14, 9)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.5, 1.115), (0.245, 0.22, 0.145), SKIN, H, 18, 11); ball(g, (0, -0.68, 1.14), (0.12, 0.13, 0.08), SKIN, H, 14, 9); ball(g, (0, -0.802, 1.19), (0.05, 0.03, 0.03), HAIR, H, 10, 7); grin(g, -0.735, 1.085, 0.085); eyes(g, c, r, 36, 2, 0.076, 12, SHIRT, 1.0); topfin(g, -0.44, 1.43, 0.85)
        for s in (1, -1):
            fish_ear(g, s, (0.23, -0.3, 1.22), 0.33); limb(g, s, "f", (0.19, -0.12, 0.62), (0.26, -0.17, 0.36), (0.25, -0.24), [0.15, 0.118, 0.1], SHIRT, (0.12, 0.155, 0.075), GLASS, GLASS, WHITE, 1.3); limb(g, s, "b", (0.19, 0.4, 0.46), (0.25, 0.37, 0.26), (0.24, 0.32), [0.2, 0.13, 0.1], SHIRT, (0.115, 0.15, 0.07), GLASS, GLASS, WHITE, 1.3)
        # tempurung: kubah berlempeng dengan bibir terang
        sc, sr, Q = V(0, 0.27, 0.77), (0.27, 0.33, 0.2), Matrix.Rotation(math.radians(-20), 3, "X"); g.ball(sc, sr, STONE, B, 18, 12, Q); rim = [sc + Q @ V(0.285 * math.cos(a), 0.345 * math.sin(a), -0.03) for a in [2 * math.pi * i / 18 for i in range(19)]]; g.tube(rim, [0.038] * 19, WOOD, B, 7)
        for x, y, k in ((0, 0, 0.12), (0, 0.19, 0.095), (0, -0.19, 0.095), (0.15, 0.1, 0.095), (-0.15, 0.1, 0.095), (0.15, -0.1, 0.095), (-0.15, -0.1, 0.095)): z = 0.2 * math.sqrt(max(0.05, 1 - (x / 0.27) ** 2 - (y / 0.33) ** 2)); n = V(x / 0.27 ** 2, y / 0.33 ** 2, z / 0.2 ** 2).normalized(); u = V(1, 0, 0); u = (u - n * u.dot(n)).normalized(); v = n.cross(u); rock(g, sc + Q @ V(x, y, z), (k, k, 0.034), LEAF, B, 3, 6, 3, Q @ Matrix((u, v, n)).transposed(), 0.02)
        T = tail(0.86); tube(g, [(0, 0.48, 0.42), (0, 0.76, 0.32), (0, 1.02, 0.4), (0, 1.17, 0.66), (0, 1.12, 0.92)], [0.22, 0.19, 0.16, 0.13, 0.1], SHIRT, T, 14, 10); splash(g, [(0, 1.14, 0.82), (0, 1.06, 1.08), (0, 0.96, 1.2), (0, 0.78, 1.24)], 0.17, {"tail2": 1})
        finish(g, attach, 0.98, ((0.21, -0.52, 1.42), (0.5, -0.8, 0.5)), (0, -0.24, 0.95), 0.2, 30)
    make("aqua_drake_2", 0.98, joints((0, 0.16, 0.54), (0, -0.29, 1.03), (0, -0.62, 1.235), (0.23, -0.3, 1.22), (0.19, -0.12, 0.58), (0.19, 0.4, 0.44), (0, 0.5, 0.41), (0, 0.86, 0.35)), seal, swing=0.8)

    def dragon(g, attach):
        """Tidal Dragon: naga gagah berleher kokoh, sayap berjari, dan kristal air di bahu serta kaki."""
        c, r = (0, -0.6, 1.6), (0.235, 0.26, 0.205); tube(g, [(0, 0.54, 0.7), (0, 0.26, 0.76), (0, -0.06, 0.84), (0, -0.28, 1.08), (0, -0.4, 1.32), (0, -0.5, 1.52)], [0.2, 0.27, 0.29, 0.215, 0.165, 0.155], SHIRT, B, 18, 14); tube(g, [(0, 0.2, 0.58), (0, -0.16, 0.7), (0, -0.4, 1.0), (0, -0.49, 1.26), (0, -0.56, 1.44)], [0.16, 0.225, 0.15, 0.115, 0.1], SKIN, B, 14, 11)
        ball(g, c, r, SHIRT, H, 24, 16); tube(g, [(0, -0.68, 1.57), (0, -0.84, 1.53), (0, -0.98, 1.51)], [0.165, 0.118, 0.07], SHIRT, H, 14, 6); tube(g, [(0, -0.62, 1.485), (0, -0.82, 1.46), (0, -0.975, 1.468)], [0.17, 0.108, 0.055], SKIN, H, 13, 6); ball(g, (0, -1.03, 1.535), (0.045, 0.026, 0.028), HAIR, H, 9, 6); g.tube([(-0.12, -0.8, 1.485), (-0.06, -0.97, 1.468), (0, -1.02, 1.478), (0.06, -0.97, 1.468), (0.12, -0.8, 1.485)], [0.004, 0.009, 0.007, 0.009, 0.004], DARK, H, 5); eyes(g, c, r, 41, 3, 0.062, 24, SHIRT, 0.95)
        for s in (1, -1):
            # tanduk mahkota: gelap di luar, terang di dalam
            for x, z, L, u, w0, q in ((0.1, 1.74, 0.62, 0.42, 0.075, SHIRT), (0.085, 1.745, 0.5, 0.36, 0.045, WHITE), (0.16, 1.68, 0.44, 0.2, 0.06, ACCENT), (0.18, 1.6, 0.36, 0.05, 0.06, SHIRT)): blade(g, [(s * x, -0.62, z), (s * (x + 0.045), -0.62 + L * 0.5, z + u * 0.42), (s * (x + 0.06), -0.62 + L, z + u)], w0, 0.045, (1, 0, 0.35), q, ear(s), 9, 8, (0.8, 1.0, 0.75, 0.03))
            blade(g, [(s * 0.17, -0.5, 1.6), (s * 0.34, -0.38, 1.66), (s * 0.44, -0.24, 1.76)], 0.075, 0.03, (0, -1, 0.3), SHIRT, ear(s), 9, 7); blade(g, [(s * 0.19, -0.53, 1.6), (s * 0.33, -0.42, 1.655), (s * 0.41, -0.3, 1.73)], 0.045, 0.02, (0, -1, 0.3), GLASS, ear(s), 8, 6)
            limb(g, s, "f", (0.2, -0.12, 0.8), (0.255, -0.13, 0.45), (0.25, -0.22), [0.18, 0.118, 0.098], SHIRT, (0.12, 0.155, 0.075), SHIRT, None, WHITE); limb(g, s, "b", (0.19, 0.45, 0.74), (0.265, 0.52, 0.4), (0.25, 0.42), [0.225, 0.13, 0.095], SHIRT, (0.12, 0.155, 0.072), SHIRT, None, WHITE)
            for n, x, y, z, d, L in (("f", 0.33, -0.14, 0.92, (0.5, 0.3, 1), 0.3), ("f", 0.36, -0.1, 0.8, (0.7, 0.3, 0.7), 0.24), ("f", 0.32, -0.18, 0.34, (0.35, 0.15, 1), 0.27), ("f", 0.29, -0.28, 0.32, (0.1, -0.15, 1), 0.2), ("b", 0.34, 0.5, 0.44, (0.35, 0.3, 1), 0.3), ("b", 0.31, 0.4, 0.36, (0.2, -0.15, 1), 0.23)): blade(g, [(s * x, y, z - 0.08), V(s * x, y, z) + V(s * d[0], d[1], d[2]).normalized() * L * 0.4, V(s * x, y, z) + V(s * d[0], d[1], d[2]).normalized() * L], 0.07, 0.035, (s, -0.4, 0), GLASS, legb(s, n), 6, 6, (0.5, 1.0, 0.85, 0.03))
            o = V(s * 0.17, 0.06, 1.04); W = wingb(s); wrist = V(s * 0.6, 0.22, 1.86); tips = [V(s * 1.24, 0.56, 1.72), V(s * 1.26, 0.62, 1.34), V(s * 1.06, 0.62, 1.04), V(s * 0.68, 0.54, 0.9)]
            for a, b in zip(tips, tips[1:] + [V(s * 0.24, 0.42, 0.9)]): sheet(g, wrist, a, b, GLASS, W, 0.24)
            sheet(g, o, wrist, V(s * 0.24, 0.42, 0.9), GLASS, W, 0.12); g.apart = True; tube(g, [o, o.lerp(wrist, 0.45) + V(s * 0.1, 0, -0.04), wrist], [0.115, 0.08, 0.06], SHIRT, W, 10, 7); g.apart = False; flame(g, wrist, (s * -0.35, -0.2, 0.6), 0.2, 0.05, SHIRT, W, (0, 0, 0.1))
            for t in tips: blade(g, [wrist, wrist.lerp(t, 0.55) + V(0, -0.01, 0.07), t], 0.062, 0.03, (0, -1, 0.3), SHIRT, W, 8, 7, (0.7, 0.8, 1.0, 0.75, 0.03)); d = (t - wrist).normalized(); flame(g, wrist.lerp(t, 0.72), d + V(0, 0, -0.45), 0.3, 0.055, SHIRT, W, (0, 0, -0.1), 0.35)
        for y, z, h in ((-0.4, 1.48, 0.2), (-0.27, 1.27, 0.22), (-0.1, 1.12, 0.22), (0.4, 0.95, 0.2), (0.56, 0.84, 0.18)): blade(g, [(0, y, z - 0.04), (0, y + 0.1, z + h * 0.5), (0, y + 0.25, z + h)], 0.085, 0.045, (1, 0, 0), ACCENT, B, 8, 6)
        crystal(g, (0, -0.76, 1.71), (0, -0.7, 1.9), 0.038, GOLD, H)
        T = tail(0.95); tube(g, [(0, 0.52, 0.68), (0, 0.84, 0.5), (0, 1.18, 0.44), (0, 1.48, 0.66), (0, 1.5, 0.98), (0, 1.32, 1.12)], [0.2, 0.18, 0.15, 0.125, 0.1, 0.06], SHIRT, T, 14, 13); splash(g, [(0, 1.46, 1.0), (0, 1.28, 1.16), (0, 1.04, 1.12), (0, 0.92, 0.98)], 0.15, {"tail2": 1})
        for y, z, d in ((1.44, 0.54, (0, 1, 0.3)), (1.58, 0.8, (0, 0.8, 0.8)), (1.22, 0.36, (0, 0.9, -0.35))): flame(g, (0, y, z), d, 0.28, 0.08, GLASS, T, (0, 0, 0.3), 0.4)
        finish(g, attach, 1.0, ((0.17, -0.7, 1.78), (0.5, -0.8, 0.5)), (0, -0.36, 1.27), 0.185, 28)
    make("aqua_drake_3", 1.0, joints((0, 0.16, 0.74), (0, -0.48, 1.5), (0, -0.79, 1.61), (0.12, -0.55, 1.68), (0.2, -0.12, 0.76), (0.19, 0.45, 0.7), (0, 0.54, 0.67), (0, 0.95, 0.47), (0.17, 0.06, 1.04)), dragon)

    # ================================================================ LEAF GUARDIAN: rusa hijau bertanduk daun
    def antler(g, s, base, k, wide, leaves, flowers=()):
        """Tanduk ranting melebar ke samping, tiap ujungnya berdaun."""
        o = Vector(base); A = [o, o + V(s * 0.12 * wide, 0.02, 0.1) * k, o + V(s * 0.32 * wide, 0.05, 0.2) * k, o + V(s * 0.46 * wide, 0.04, 0.42) * k]; tube(g, A, [0.046 * k ** 0.5, 0.04 * k ** 0.5, 0.032, 0.014], WOOD, H, 9, 9); ends = [(A[3], V(s * 0.25, 0, 1))]
        for a, d in ((A[1].lerp(A[2], 0.3), V(s * 0.0, -0.03, 0.26)), (A[2], V(s * 0.24, 0.0, 0.06)), (A[2].lerp(A[3], 0.5), V(s * -0.1, 0.03, 0.17))): e = a + d * k; tube(g, [a, a.lerp(e, 0.5) + V(s * 0.012, 0, 0), e], [0.03, 0.024, 0.01], WOOD, H, 7, 5); ends.append((e, d.normalized()))
        for i, (e, d) in enumerate(ends):
            for j in range(leaves): a = (j - (leaves - 1) / 2) * 0.85; q = V(d.x * math.cos(a) + d.z * math.sin(a), 0.05, d.z * math.cos(a) - d.x * math.sin(a)); leaf(g, e - d * 0.03, e + q * 0.25 * k ** 0.5 * (1 if j == leaves // 2 else 0.78), 0.075, LEAF2 if (i + j) % 2 else LEAF, H, (0, -0.03, 0.01))
            if i in flowers: blossom(g, e + V(0, -0.06, -0.02), (0, -1, 0.3), 0.075, H)
    def deer_ear(g, s, o, k):
        o = V(s * o[0], o[1], o[2]); d = V(s * 0.95, 0.28, 0.22); blade(g, [o, o + d * k * 0.5 + V(0, 0, 0.02), o + d * k], k * 0.3, 0.034, (0, -1, 0.45), SHIRT, ear(s), 10, 8, (0.4, 0.95, 1.0, 0.6, 0.03)); f = V(0, -0.03, 0.005); blade(g, [o + d * k * 0.1 + f, o + d * k * 0.5 + f + V(0, 0, 0.018), o + d * k * 0.88 + f], k * 0.18, 0.022, (0, -1, 0.45), ACCENT, ear(s), 8, 7, (0.4, 0.95, 1.0, 0.6, 0.03))
    def fawn(g, attach):
        c, r = (0, -0.18, 0.86), (0.325, 0.29, 0.285); ball(g, (0, 0.09, 0.38), (0.19, 0.26, 0.19), SHIRT, B, 18, 12); tube(g, [(0, -0.03, 0.42), (0, -0.1, 0.58), (0, -0.13, 0.7)], [0.17, 0.145, 0.14], SHIRT, B, 13, 5); ball(g, (0, -0.1, 0.43), (0.155, 0.155, 0.21), SKIN, B, 14, 10)
        ball(g, c, r, SHIRT, H, 24, 16)
        for s in (1, -1): g.paint.append(((s * 0.17, -0.42, 0.8), (0.165, 0.3, 0.19), SKIN))
        ball(g, (0, -0.27, 0.735), (0.24, 0.215, 0.145), SKIN, H, 16, 10); ball(g, (0, -0.44, 0.76), (0.09, 0.075, 0.058), SKIN, H, 13, 9); ball(g, (0, -0.515, 0.798), (0.036, 0.02, 0.022), WOOD, H, 9, 6); mouth(g, (0, -0.44, 0.755), (0.094, 0.08, 0.062), -16, 40, 9); eyes(g, c, r, 34, -3, 0.093)
        blade(g, [(0, -0.12, 1.15), (0, -0.33, 1.13), (0, -0.46, 0.98)], 0.085, 0.03, (0, -0.8, 0.6), LEAF2, H, 9, 7, (0.4, 1.0, 0.8, 0.03)); blade(g, [(0, -0.2, 1.13), (0.02, -0.1, 1.2), (0.03, 0.02, 1.2)], 0.075, 0.03, (0, -0.3, 1), LEAF2, H, 8, 6)
        for s in (1, -1):
            deer_ear(g, s, (0.24, -0.09, 0.98), 0.37); o = V(s * 0.11, -0.13, 1.1); e = o + V(s * 0.17, 0.02, 0.2); tube(g, [o, o + V(s * 0.09, 0, 0.09), e], [0.04, 0.034, 0.022], WOOD, H, 8, 6); leaf(g, e - V(s * 0.02, 0, 0.03), e + V(s * 0.17, 0.0, 0.3), 0.105, LEAF, H, (s * 0.05, -0.03, 0.0)); leaf(g, o + V(s * 0.09, 0, 0.09), o + V(s * 0.08, -0.02, 0.38), 0.075, LEAF2, H, (s * 0.02, -0.03, 0)); tube(g, [e, e + V(s * 0.08, 0, 0.14)], [0.018, 0.008], WOOD, H, 6, 3)
            limb(g, s, "f", (0.115, -0.07, 0.36), (0.125, -0.08, 0.21), (0.125, -0.1), [0.095, 0.08, 0.073], SHIRT, (0.082, 0.098, 0.058), SHIRT, None, SKIN); limb(g, s, "b", (0.125, 0.22, 0.36), (0.145, 0.25, 0.21), (0.14, 0.22), [0.125, 0.085, 0.073], SHIRT, (0.082, 0.1, 0.058), SHIRT, None, SKIN)
        blossom(g, (0.17, -0.27, 1.2), (0.15, -1, 0.3), 0.12, H)
        for a, L, w0, q in ((0.0, 0.5, 0.15, LEAF2), (0.75, 0.34, 0.115, LEAF), (-0.75, 0.34, 0.115, LEAF), (0.0, 0.3, 0.11, LEAF)): d = V(math.sin(a) * 0.7, 0.55 if L > 0.4 else 0.85, 0.9 if L > 0.4 else 0.35); leaf(g, (0, 0.28, 0.4), V(0, 0.28, 0.4) + d * L, w0, q, lambda p: {"tail": 1} if p.y < 0.4 else {"tail2": 1}, (0, 0.11, -0.03), (0, -0.6, 1))
        finish(g, attach, 1.03, ((-0.2, -0.3, 1.08), (-0.6, -0.7, 0.5)), (0, -0.1, 0.62), 0.155, 14)
    make("leaf_guardian_1", 1.03, joints((0, 0.1, 0.4), (0, -0.11, 0.66), (0, -0.43, 0.845), (0.24, -0.09, 0.98), (0.115, -0.07, 0.34), (0.125, 0.23, 0.34), (0, 0.28, 0.42), (0, 0.4, 0.5)), fawn, look=14, swing=1.1)

    def stag(K, top):
        """Remaja: kaki krem jenjang bertepi hijau. Purba: kokoh, surai krem, sayap daun berbunga."""
        def build(g, attach):
            w = 1.24 if top else 1.0; c, r = (0, -0.46, 1.46), (0.245, 0.25, 0.225); ball(g, (0, 0.17, 0.85), (0.185 * w, 0.37, 0.2 * w), SHIRT, B, 18, 12); ball(g, (0, -0.11, 0.87), (0.19 * w, 0.19 * w, 0.225 * w), SHIRT, B, 16, 11); ball(g, (0, -0.17, 0.86), (0.15 * w, 0.17 * w, 0.21), SKIN, B, 14, 10); tube(g, [(0, -0.13, 0.96), (0, -0.25, 1.14), (0, -0.34, 1.32)], [0.175 * w, 0.13 * w, 0.125], SHIRT, B, 13, 7); tube(g, [(0, -0.26, 0.9), (0, -0.33, 1.08), (0, -0.4, 1.28)], [0.14, 0.105, 0.095], SKIN, B, 12, 6)
            ball(g, c, r, SHIRT, H, 24, 16)
            for s in (1, -1): g.paint.append(((s * 0.13, -0.66, 1.42), (0.125, 0.24, 0.145), SKIN))
            ball(g, (0, -0.52, 1.365), (0.18, 0.19, 0.115), SKIN, H, 15, 10); tube(g, [(0, -0.62, 1.4), (0, -0.74, 1.375), (0, -0.82, 1.372)], [0.115, 0.08, 0.052], SKIN, H, 13, 6); ball(g, (0, -0.868, 1.4), (0.036, 0.022, 0.023), WOOD, H, 9, 6); mouth(g, (0, -0.75, 1.37), (0.083, 0.11, 0.058), -16, 46, 6); eyes(g, c, r, 37, 0, 0.066, 12 if not top else 18, SHIRT, 1.0)
            blade(g, [(0, -0.4, 1.68), (0, -0.6, 1.66), (0, -0.72, 1.53)], 0.07, 0.028, (0, -0.8, 0.6), LEAF2, H, 9, 7, (0.4, 1.0, 0.8, 0.03)); fluff(g, (0, -0.3, 1.56), (0.18, 0.14, 0.12), 0, 0, 0.01, 0.01, SHIRT, H, 0, 1)
            for i in range(4): leaf(g, (0, -0.3 + 0.03 * i, 1.6 - 0.13 * i), (0, -0.08 + 0.06 * i, 1.62 - 0.15 * i), 0.09, LEAF if i % 2 else LEAF2, B if i > 1 else H, (0, 0.02, 0.05), (1, 0, 0.3))
            for s in (1, -1):
                deer_ear(g, s, (0.18, -0.37, 1.55), 0.3); antler(g, s, (s * 0.08, -0.4, 1.64), 1.2 if top else 1.02, 1.0 if not top else 1.12, 3, (1, 3) if top else ())
                if top:
                    limb(g, s, "f", (0.165, -0.12, 0.84), (0.185, -0.13, 0.46), (0.185, -0.18), [0.15, 0.1, 0.085], SHIRT, (0.1, 0.13, 0.068), SHIRT, None, SKIN); limb(g, s, "b", (0.165, 0.42, 0.82), (0.21, 0.52, 0.45), (0.195, 0.43), [0.19, 0.105, 0.082], SHIRT, (0.1, 0.13, 0.066), SHIRT, None, SKIN)
                else:
                    limb(g, s, "f", (0.125, -0.12, 0.84), (0.14, -0.12, 0.47), (0.14, -0.15), [0.12, 0.074, 0.056], SKIN, (0.068, 0.085, 0.06), LEAF, None, LEAF); limb(g, s, "b", (0.13, 0.4, 0.84), (0.165, 0.5, 0.47), (0.15, 0.42), [0.165, 0.08, 0.056], SHIRT, (0.068, 0.085, 0.06), LEAF, SKIN, LEAF, 0.35)
                    for n, y in (("f", -0.12), ("b", 0.46)):
                        for k in (-1, 0, 1): flame(g, (s * 0.145 + k * 0.055, y - 0.02 + abs(k) * 0.03, 0.7 if n == "f" else 0.5), (k * 0.12, -0.05, -1), 0.24 - 0.04 * abs(k), 0.055, SHIRT, legb(s, n), (0, 0, 0), 0.4)
                for n, y, z in (("f", -0.13, 0.16), ("b", 0.46, 0.18)): leaf(g, (s * 0.17 * w, y, z), (s * 0.25 * w, y + 0.1, z + 0.15), 0.045, LEAF2 if top else LEAF, legb(s, n), (0, 0, 0.03), (1, -0.3, 0))
                if top:  # sayap daun berbunga di bahu
                    W = wingb(s)
                    for i in range(7): t = i / 6; o = V(s * 0.17, -0.02 + 0.09 * t, 1.02 - 0.06 * t); a = math.radians(66 - 104 * t); L = 0.72 - 0.16 * abs(t - 0.35) * 2; d = V(s * math.cos(a), 0.4, math.sin(a) * 0.9 + 0.1); leaf(g, o, o + d * L, 0.135, LEAF if i % 2 else LEAF2, W, (0, 0.03, 0.08), (s * -0.3, -1, 0.35))
                    for t, L, q in ((0.15, 0.46, PINK), (0.45, 0.5, SKIN), (0.75, 0.44, PINK)): a = math.radians(66 - 104 * t); d = V(s * math.cos(a), 0.36, math.sin(a) * 0.9 + 0.1); leaf(g, V(s * 0.17, -0.06, 1.0), V(s * 0.17, -0.06, 1.0) + d * L, 0.09, q, W, (0, 0.0, 0.06), (s * -0.3, -1, 0.35))
                    blossom(g, (s * 0.44, -0.02, 1.16), (s * 0.4, -0.9, 0.25), 0.135, W); blossom(g, (s * 0.27, -0.2, 0.86), (s * 0.7, -0.75, 0.1), 0.115, legb(s, "f")); blossom(g, (s * 0.46, 0.08, 0.92), (s * 0.5, -0.85, 0.1), 0.1, W)
            if not top: blossom(g, (-0.13, -0.55, 1.72), (-0.1, -1, 0.35), 0.095, H)
            else:
                fluff(g, (0, -0.3, 1.18), (0.15, 0.14, 0.2), 78, 6, 0.34, 0.09, SKIN, B, 1.2, 8); fluff(g, (0, -0.24, 1.0), (0.18, 0.18, 0.2), 60, 0, 0.36, 0.1, SKIN, B, 1.3, 7); fluff(g, (0, -0.22, 0.86), (0.17, 0.19, 0.2), 38, -4, 0.34, 0.1, SKIN, B, 1.4, 4)
                for s in (1, -1):
                    for i in range(3): leaf(g, (s * 0.17, -0.18 + 0.05 * i, 1.12 - 0.12 * i), (s * 0.27, -0.26 + 0.09 * i, 0.82 - 0.12 * i), 0.08, LEAF if i % 2 else SHIRT, B, (s * 0.03, -0.02, 0), (s * 0.7, -0.7, 0.2))
            T = tail(0.66)
            if top:
                tube(g, [(0, 0.5, 0.84), (0, 0.74, 0.72), (0, 1.0, 0.44), (0, 1.26, 0.34), (0, 1.42, 0.5), (0, 1.32, 0.66)], [0.1, 0.1, 0.09, 0.075, 0.055, 0.02], SHIRT, T, 10, 12)
                for y, z, x in ((0.7, 0.78, 1), (0.84, 0.68, -1), (0.98, 0.54, 1), (1.12, 0.46, -1), (1.24, 0.42, 1), (1.36, 0.48, -1), (1.4, 0.6, 1)): leaf(g, (x * 0.03, y, z), (x * 0.24, y + 0.16, z + 0.14), 0.095, LEAF if x > 0 else LEAF2, T, (0, 0, 0.05), (0, -0.5, 1))
                blossom(g, (0.05, 1.16, 0.56), (0.2, -0.5, 1), 0.12, {"tail2": 1}, WHITE); blossom(g, (-0.05, 1.34, 0.68), (-0.2, -0.4, 1), 0.1, {"tail2": 1}, WHITE)
            for a, u, L, q in ((0, 0.75, 0.46, LEAF2), (0.6, 0.55, 0.42, LEAF), (-0.6, 0.55, 0.42, LEAF), (0.35, 0.1, 0.42, LEAF2), (-0.35, 0.1, 0.42, LEAF2), (0, -0.35, 0.48, LEAF), (0.5, -0.45, 0.4, LEAF), (-0.5, -0.45, 0.4, LEAF)):
                if top and u < 0: continue
                d = V(math.sin(a), 0.75, u); leaf(g, (0, 0.5, 0.94), V(0, 0.5, 0.94) + d * L, 0.105, q, T, (0, 0.03, 0.07), (0, -0.6, 1))
            finish(g, attach, K, ((0.17, -0.56, 1.63), (0.6, -0.7, 0.5)), (0, -0.28, 1.2), 0.15 * (1.12 if top else 1), 28)
        make(f"leaf_guardian_{3 if top else 2}", K, joints((0, 0.14, 0.84), (0, -0.34, 1.3), (0, -0.67, 1.46), (0.18, -0.37, 1.55), (0.14, -0.12, 0.8), (0.14, 0.41, 0.8), (0, 0.5, 0.9), (0, 0.68, 0.86), (0.17, 0.02, 1.0)), build, swing=0.9)
    stag(0.9, False); stag(1.02, True)

    # ================================================================ VOLT LYNX: kucing petir; ekor sabit, bukan zig-zag
    def crescent(g, P, w0, w, color=SHIRT, inner=HAIR):
        P = [Vector(p) for p in P]; blade(g, P, w0, w0 * 0.5, (1, 0, 0), color, w, 11, 13, (0.35, 0.7, 1.0, 1.0, 0.75, 0.03), 0.3); m = sum(P, V(0, 0, 0)) / len(P); blade(g, [p.lerp(m, 0.2) for p in P[1:-1]], w0 * 0.62, w0 * 0.4, (1, 0, 0), inner, w, 9, 9, (0.1, 0.9, 1.0, 0.7, 0.04), 0.3)
    def kit(g, attach):
        c, r = (0, -0.19, 0.78), (0.345, 0.295, 0.285); ball(g, (0, 0.09, 0.35), (0.205, 0.275, 0.2), SHIRT, B, 18, 12); ball(g, (0, -0.1, 0.37), (0.17, 0.165, 0.2), SKIN, B, 14, 10); fluff(g, (0, -0.07, 0.45), (0.16, 0.15, 0.12), 55, -6, 0.13, 0.06, SKIN, B, 0.7, 5)
        ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.27, 0.68), (0.3, 0.235, 0.17), SKIN, H, 20, 12); ball(g, (0, -0.45, 0.705), (0.1, 0.075, 0.06), SKIN, H, 13, 9); ball(g, (0, -0.525, 0.742), (0.027, 0.018, 0.018), PINK, H, 8, 6); mouth(g, (0, -0.45, 0.7), (0.104, 0.08, 0.063), -18, 40, 9); eyes(g, c, r, 33, -2, 0.092)
        for s in (1, -1):
            for z, l, q in ((0.79, 0.24, SHIRT), (0.69, 0.27, SKIN), (0.61, 0.18, SKIN)): flame(g, (s * 0.25, -0.15, z), (s, 0.25, -0.3), l, 0.085, q, H, (0, 0, 0.35))
            blade(g, [(s * 0.17, -0.1, 0.98), (s * 0.24, -0.06, 1.18), (s * 0.29, 0.0, 1.44)], 0.115, 0.045, (s * 0.3, -1, 0.1), SHIRT, ear(s), 11, 8, (0.7, 1.0, 0.95, 0.62, 0.1)); blade(g, [(s * 0.18, -0.145, 1.02), (s * 0.24, -0.108, 1.17), (s * 0.28, -0.058, 1.34)], 0.07, 0.028, (s * 0.3, -1, 0.1), ACCENT, ear(s), 9, 7, (0.6, 1.0, 0.9, 0.5, 0.04)); flame(g, (s * 0.28, -0.01, 1.36), (s * 0.35, 0.15, 1), 0.27, 0.052, GLASS, ear(s), (s * 0.2, 0.1, 0))
            patch(g, c, r, s * 14, 42, (0.016, 0.055), 0.012, GLASS, H, 0.004, s * -14)
            limb(g, s, "f", (0.125, -0.08, 0.32), (0.14, -0.1, 0.19), (0.14, -0.11), [0.1, 0.085, 0.078], SHIRT, (0.09, 0.105, 0.058), SHIRT, None, SKIN); limb(g, s, "b", (0.135, 0.23, 0.32), (0.155, 0.26, 0.19), (0.155, 0.23), [0.13, 0.092, 0.078], SHIRT, (0.09, 0.11, 0.058), SHIRT, None, SKIN)
            flame(g, (s * 0.13, 0.03, 0.55), (s * 0.55, 0.8, 0.35), 0.24, 0.085, GOLD, B, (0, 0.1, 0.3)); flame(g, (s * 0.09, 0.12, 0.53), (s * 0.4, 0.9, 0.45), 0.22, 0.08, SHIRT, B, (0, 0.1, 0.3)); patch(g, (0, 0.09, 0.35), (0.205, 0.275, 0.2), s * 118, 30, (0.015, 0.06), 0.012, GLASS, B, 0.003, s * 30)
        patch(g, c, r, 0, 48, (0.02, 0.07), 0.012, GLASS, H, 0.004); T = tail(0.55); crescent(g, [(0, 0.28, 0.4), (0, 0.5, 0.36), (0, 0.76, 0.5), (0, 0.86, 0.82), (0, 0.72, 1.1), (0, 0.5, 1.24)], 0.155, T); flame(g, (0, 0.86, 0.78), (0, 1, 0.7), 0.34, 0.1, GOLD, {"tail2": 1}, (0, 0, 0.35), 0.5); flame(g, (0, 0.82, 0.98), (0, 0.8, 1), 0.28, 0.085, GOLD, {"tail2": 1}, (0, 0, 0.35), 0.5)
        finish(g, attach, 1.05, ((0.2, -0.33, 1.02), (0.5, -0.8, 0.5)), (0, -0.09, 0.545), 0.15, 8)
    make("volt_lynx_1", 1.05, joints((0, 0.09, 0.36), (0, -0.1, 0.57), (0, -0.44, 0.77), (0.18, -0.1, 1.0), (0.125, -0.08, 0.3), (0.135, 0.24, 0.3), (0, 0.28, 0.4), (0, 0.55, 0.38)), kit, look=16, swing=1.2)

    def lynx(K, top):
        """Remaja: ramping, kaki gelap bertepi petir. Thunder: badan gelap, surai emas menyapu ke belakang, zirah runcing, cakar emas."""
        def build(g, attach):
            w = 1.2 if top else 1.0; c, r = (0, -0.46, 1.1), (0.27, 0.265, 0.225); ball(g, (0, 0.2, 0.66), (0.185 * w, 0.4, 0.195 * w), SHIRT, B, 18, 12); ball(g, (0, -0.12, 0.68), (0.2 * w, 0.21 * w, 0.24 * w), SHIRT, B, 16, 11); tube(g, [(0, -0.13, 0.76), (0, -0.26, 0.9), (0, -0.36, 1.02)], [0.19 * w, 0.155 * w, 0.15], SHIRT, B, 13, 6); ball(g, (0, -0.2, 0.66), (0.15, 0.17 * w, 0.21), HAIR if top else SKIN, B, 14, 10); fluff(g, (0, -0.23, 0.84), (0.16, 0.15, 0.16), 55, 5, 0.25, 0.085, SKIN if not top else GOLD, B, 1.0, 6)
            ball(g, c, r, SHIRT, H, 24, 16); ball(g, (0, -0.54, 1.01), (0.22, 0.2, 0.125), SKIN, H, 18, 11); tube(g, [(0, -0.62, 1.03), (0, -0.74, 1.015), (0, -0.83, 1.015)], [0.12, 0.085, 0.052], SKIN, H, 13, 6); ball(g, (0, -0.878, 1.042), (0.032, 0.022, 0.022), PINK if not top else DARK, H, 9, 6); grin(g, -0.78, 0.975, 0.07); eyes(g, c, r, 37, 2, 0.07, 18 if not top else 28, SHIRT, 0.95)
            for s in (1, -1):
                for z, l, q in ((1.1, 0.27, SHIRT if not top else GOLD), (1.0, 0.27, SKIN if not top else ACCENT), (0.93, 0.19, SKIN)): flame(g, (s * 0.2, -0.4, z), (s, 0.55, -0.2), l * (1.25 if top else 1), 0.085, q, H, (0, 0.1, 0.3))
                blade(g, [(s * 0.13, -0.36, 1.27), (s * 0.2, -0.2, 1.47), (s * 0.27, 0.05, 1.68)], 0.105, 0.042, (s * 0.5, -0.9, 0.55), SHIRT if not top else HAIR, ear(s), 11, 9, (0.7, 1.0, 1.0, 0.7, 0.04)); blade(g, [(s * 0.145, -0.4, 1.3), (s * 0.21, -0.25, 1.46), (s * 0.255, -0.08, 1.6)], 0.062, 0.028, (s * 0.5, -0.9, 0.55), ACCENT, ear(s), 9, 7, (0.6, 1.0, 0.9, 0.5, 0.04))
                if not top: blade(g, [(s * 0.225, -0.13, 1.52), (s * 0.255, -0.02, 1.63), (s * 0.29, 0.12, 1.74)], 0.09, 0.05, (s * 0.5, -0.9, 0.55), HAIR, ear(s), 9, 7, (0.95, 1.0, 0.75, 0.04))
                patch(g, c, r, s * 16, 44, (0.018, 0.07), 0.012, GLASS if top else HAIR, H, 0.004, s * -16)
                f = ACCENT if top else HAIR; limb(g, s, "f", (0.14 * w, -0.13, 0.65), (0.155 * w, -0.13, 0.37), (0.155 * w, -0.18), [0.125 * w, 0.085 * w, 0.072 * w], SHIRT, (0.085 * w, 0.12 * w, 0.06 * w), HAIR if top else SKIN, HAIR, GOLD if top else HAIR, 0.25); limb(g, s, "b", (0.14 * w, 0.44, 0.64), (0.185 * w, 0.54, 0.36), (0.17 * w, 0.45), [0.17 * w, 0.09 * w, 0.07 * w], SHIRT, (0.085 * w, 0.12 * w, 0.058 * w), HAIR if top else SKIN, HAIR, GOLD if top else HAIR, 0.25)
                for n, y in (("f", -0.14), ("b", 0.52)):  # tepi petir di kaki
                    for k in (-1, 0, 1): flame(g, (s * 0.16 * w + k * 0.055 * w, y - 0.03, 0.32), (k * 0.2, -0.1, 1), 0.2, 0.045, f, legb(s, n), (0, 0, 0.1), 0.45); flame(g, (s * 0.16 * w + k * 0.05 * w, y - 0.05, 0.24), (k * 0.1, -0.1, -1), 0.15, 0.045, SHIRT if not top else ACCENT, legb(s, n), (0, 0, 0), 0.45)
                if top:
                    for k in range(3): x = (k - 1) * 0.07; crystal(g, (s * 0.186 + x, -0.27, 0.06), (s * 0.186 + x * 1.15, -0.42, 0.035), 0.045, GOLD, legb(s, "f"), 6); crystal(g, (s * 0.204 + x, 0.37, 0.06), (s * 0.204 + x * 1.15, 0.24, 0.035), 0.04, GOLD, legb(s, "b"), 6)
                    for y, z, d, L, q in ((-0.18, 0.92, (0.8, -0.1, 0.55), 0.36, GOLD), (-0.1, 0.84, (0.95, 0.25, 0.25), 0.4, ACCENT), (-0.02, 0.94, (0.6, 0.55, 0.8), 0.42, GOLD), (-0.14, 0.76, (0.85, 0.0, -0.45), 0.34, GOLD), (0.02, 0.8, (0.8, 0.6, -0.1), 0.34, ACCENT)): blade(g, [(s * 0.14, y, z), V(s * 0.14, y, z) + V(s * d[0], d[1], d[2]) * L * 0.5, V(s * 0.14, y, z) + V(s * d[0], d[1], d[2]) * L], 0.1, 0.045, (s * 0.3, -1, 0.4), q, B, 6, 6, (0.8, 1.0, 0.7, 0.03))
                    for y, z in ((0.4, 0.86), (0.48, 0.72)): blade(g, [(s * 0.17, y, z), (s * 0.3, y + 0.09, z + 0.05), (s * 0.36, y + 0.24, z + 0.16)], 0.085, 0.04, (0.5, -1, 0.5), GOLD, B, 6, 6, (0.7, 1.0, 0.7, 0.03))
                else:
                    for az, el, L in ((66, 24, 0.09), (92, 32, 0.1), (118, 22, 0.09)): patch(g, (0, 0.2, 0.66), (0.185, 0.4, 0.195), s * az, el, (0.022, L), 0.013, GLASS if az != 92 else HAIR, B, 0.003, s * 26)
                    leaf(g, (s * 0.08, -0.32, 0.86), (s * 0.17, -0.3, 0.62), 0.05, GLASS, B, (0, -0.03, 0), (s * 0.4, -1, 0))
            if top:  # surai petir besar
                for i in range(11): a = math.radians(-105 + 21 * i); d = V(math.sin(a) * 0.62, 0.95, math.cos(a) * 0.75 + 0.35); L = 0.82 - 0.26 * abs(a) / 1.8; flame(g, (math.sin(a) * 0.14, -0.38, 1.12 + math.cos(a) * 0.13), d, L, 0.11, (GOLD, ACCENT)[i % 2], H, (0, 0.0, 0.3 if i % 3 else -0.05), 0.5)
                for i in range(9): a = math.radians(-120 + 30 * i); d = V(math.sin(a) * 0.8, 0.95, math.cos(a) * 0.7 + 0.1); flame(g, (math.sin(a) * 0.15, -0.24, 0.95 + math.cos(a) * 0.12), d, 0.56, 0.11, (ACCENT, GOLD)[i % 2], B, (0, 0.0, 0.3), 0.5)
                for x, L in ((0, 0.46), (0.07, 0.36), (-0.07, 0.36)): flame(g, (x, -0.54, 1.29), (x * 2.5, 0.55, 1), L, 0.07, GOLD if not x else ACCENT, H, (0, 0.4, 0.1))
            W = tail(0.84); k = 1.22 if top else 1.05; P = [V(0, 0.58 + (y - 0.58) * k, 0.72 + (z - 0.72) * k) for y, z in ((0.56, 0.72), (0.8, 0.62), (1.14, 0.7), (1.32, 1.02), (1.2, 1.36), (0.92, 1.42), (0.86, 1.6), (1.12, 1.74))]; crescent(g, P, 0.19 * k, W, ACCENT if top else SHIRT, HAIR)
            for i, (n, L) in enumerate(((3, 0.36), (4, 0.42), (5, 0.32)) if top else ((4, 0.3), (5, 0.26))): flame(g, P[n], (0, 0.5 if n < 5 else -0.7, 1), L * k, 0.1 * k, GOLD, {"tail2": 1}, (0, 0.3, 0.2), 0.45)
            finish(g, attach, K, ((0.17, -0.6, 1.29), (0.5, -0.8, 0.5)), (0, -0.25, 0.96), 0.175 * (1.06 if top else 1), 34)
        make(f"volt_lynx_{3 if top else 2}", K, joints((0, 0.14, 0.64), (0, -0.33, 0.97), (0, -0.69, 1.12), (0.14, -0.35, 1.28), (0.14, -0.13, 0.6), (0.14, 0.45, 0.6), (0, 0.57, 0.72), (0, 0.84, 0.66)), build, swing=1.15)
    lynx(0.98, False); lynx(1.1, True)

    # ================================================================ TERRA GOLEM: trenggiling batu bertudung menjadi golem berlengan raksasa
    def plates(g, c, r, rows, w, colors, seed, thick=0.05, jit=0.05, seg=6):
        """Tempurung dari lempeng batu besar yang tumpang tindih."""
        k = 0
        for el, n, a0, a1, size in rows:
            for i in range(n):
                az = a0 + (a1 - a0) * (i / (n - 1) if n > 1 else 0.5); p, q = surf(c, r, az, el); u = V(0, 0, 1).cross(q); u = (u if u.length > 0.1 else V(1, 0, 0)).normalized(); v = q.cross(u); rock(g, p, (size, thick, size * 0.92), colors[k % len(colors)], w, seed + k, seg, 3, Matrix((u, q, v)).transposed(), jit); k += 1
    def stub(g, s, n, x, y, z, k, color=SKIN):
        limb(g, s, n, (x, y, z), (x + 0.04 * k, y - 0.02, z * 0.55), (x + 0.03 * k, y - 0.05), [0.15 * k, 0.125 * k, 0.115 * k], color, (0.13 * k, 0.15 * k, 0.075 * k), HAIR, HAIR, None, 1.0)
        for t in (-1, 0, 1): ball(g, (s * (x + 0.03 * k) + t * 0.078 * k, y - 0.05 - 0.2 * k - (0.012 * k if not t else 0), 0.045 * k), (0.042 * k, 0.05 * k, 0.045 * k), SKIN, legb(s, n), 8, 6)
    def armor(g, attach):
        """Bayi: tempurung kubah dan tudung batu; wajahnya mengintip di bawahnya."""
        c, r = (0, -0.41, 0.53), (0.275, 0.245, 0.235); ball(g, (0, 0.08, 0.37), (0.28, 0.35, 0.22), SKIN, B, 18, 12); tube(g, [(0, -0.12, 0.4), (0, -0.28, 0.48)], [0.22, 0.2], SKIN, B, 13, 4)
        sc, sr = (0, 0.17, 0.5), (0.36, 0.4, 0.36); rock(g, sc, tuple(x * 0.97 for x in sr), WOOD, B, 2, 11, 7, None, 0.02); plates(g, sc, sr, ((86, 1, 0, 0, 0.21), (50, 6, 30, 330, 0.215), (16, 8, 48, 312, 0.21)), B, (STONE, STONE, WOOD), 5, 0.055, 0.015)
        for i in range(9): a = math.radians(50 + 260 * i / 8); p, q = surf(sc, (0.4, 0.44, 0.36), math.degrees(a), -14); rock(g, p, (0.13, 0.07, 0.07), WOOD if i % 2 else STONE, B, 60 + i, 6, 4, Matrix.Rotation(a, 3, "Z"), 0.06)
        ball(g, c, r, SKIN, H, 22, 15); ball(g, (0, -0.6, 0.49), (0.1, 0.075, 0.06), SKIN, H, 13, 9); ball(g, (0, -0.675, 0.525), (0.026, 0.016, 0.016), ACCENT, H, 8, 6); mouth(g, (0, -0.6, 0.485), (0.104, 0.08, 0.064), -16, 42, 9); eyes(g, c, r, 35, -6, 0.08)
        # tudung: kubah besar menutup dahi, pinggirnya menebal
        hc, hr = V(0, -0.31, 0.68), (0.345, 0.325, 0.275); rock(g, hc, hr, STONE, H, 8, 12, 7, Matrix.Rotation(math.radians(10), 3, "X"), 0.02)
        for az, el, k in ((-62, 34, 0.15), (0, 52, 0.17), (62, 34, 0.15), (-128, 34, 0.15), (128, 34, 0.15)): plates(g, hc, hr, ((el, 1, az, az, k),), H, (STONE,), 41 + int(az), 0.05, 0.03, 6)
        rim = [V(0.35 * math.sin(a), -0.33 - 0.31 * math.cos(a), 0.6 + 0.075 * math.cos(a) - 0.1 * abs(math.sin(a)) ** 3) for a in [math.radians(-125 + 25 * i) for i in range(11)]]; k0 = len(g.f); g.tube(rim, [0.03, 0.046, 0.05, 0.048, 0.046, 0.046, 0.046, 0.048, 0.05, 0.046, 0.03], WOOD, H, 7); g.flat.update(range(k0, len(g.f)))
        for s in (1, -1): rock(g, (s * 0.29, -0.33, 0.52), (0.075, 0.13, 0.17), STONE, ear(s), 80 + s, 7, 5, None, 0.05); stub(g, s, "f", 0.2, -0.15, 0.3, 0.88); stub(g, s, "b", 0.2, 0.3, 0.28, 0.85)
        leaf(g, (0.1, -0.02, 0.88), (0.2, 0.0, 1.13), 0.075, LEAF2, B)
        for x, y, z, d in ((0.3, 0.42, 0.42, (0.5, 0.5, 0.35)), (0.24, 0.5, 0.38, (0.15, 0.75, 0.3)), (-0.3, 0.42, 0.42, (-0.5, 0.5, 0.35)), (0.34, 0.36, 0.36, (0.75, 0.25, 0.1))): leaf(g, (x, y, z), V(x, y, z) + V(*d) * 0.32, 0.075, LEAF if x > 0.27 else LEAF2, B, (0, 0, 0.04), (0, -0.4, 1))
        for i, (y, z, q) in enumerate(((0.56, 0.3, 0.1), (0.68, 0.26, 0.075))): rock(g, (0, y, z), q, (WOOD, STONE)[i % 2], {"tail": 1} if i < 1 else {"tail2": 1}, 80 + i)
        finish(g, attach, 1.18, ((0.24, -0.5, 0.86), (0.5, -0.8, 0.5)), (0, -0.2, 0.41), 0.24, 62)
    make("terra_golem_1", 1.18, joints((0, 0.1, 0.36), (0, -0.24, 0.48), (0, -0.62, 0.507), (0.29, -0.3, 0.6), (0.2, -0.15, 0.28), (0.2, 0.3, 0.26), (0, 0.48, 0.32), (0, 0.63, 0.28)), armor, swing=0.6, look=9)

    def brute(g, attach):
        """Remaja: helm batu berpelindung dahi, telinga batu, punggung berduri batu."""
        c, r = (0, -0.56, 0.86), (0.265, 0.26, 0.24); ball(g, (0, 0.1, 0.6), (0.31, 0.44, 0.29), SKIN, B, 18, 12); tube(g, [(0, -0.22, 0.64), (0, -0.42, 0.76)], [0.27, 0.23], SKIN, B, 13, 4); sc, sr = (0, 0.18, 0.7), (0.37, 0.46, 0.37); rock(g, sc, tuple(x * 0.97 for x in sr), WOOD, B, 3, 11, 7, None, 0.02); plates(g, sc, sr, ((52, 6, 30, 330, 0.2), (16, 8, 50, 310, 0.2)), B, (WOOD, HAIR), 9, 0.07, 0.07)
        ball(g, c, r, SKIN, H, 22, 15); tube(g, [(0, -0.68, 0.8), (0, -0.82, 0.77), (0, -0.92, 0.765)], [0.17, 0.13, 0.085], SKIN, H, 14, 5); ball(g, (0, -0.995, 0.805), (0.038, 0.022, 0.02), ACCENT, H, 8, 6); mouth(g, (0, -0.86, 0.755), (0.118, 0.14, 0.075), -14, 50, 7); eyes(g, c, r, 40, 0, 0.074, 0, STONE, 0.95)
        hc, hr = V(0, -0.5, 0.95), (0.3, 0.29, 0.22); rock(g, hc, hr, WOOD, H, 4, 10, 6, Matrix.Rotation(math.radians(12), 3, "X"), 0.03); rock(g, (0, -0.75, 1.0), (0.15, 0.1, 0.05), WOOD, H, 5, 7, 4, Matrix.Rotation(math.radians(42), 3, "X"), 0.04)
        for s in (1, -1):
            rock(g, (s * 0.17, -0.735, 0.985), (0.13, 0.055, 0.045), WOOD, H, 12 + s, 7, 4, Matrix.Rotation(math.radians(s * -20), 3, "Y") @ Matrix.Rotation(math.radians(s * 24), 3, "Z"), 0.04)
            o = V(s * 0.24, -0.42, 0.96); d = V(s * 0.75, 0.35, 0.42); blade(g, [o, o + d * 0.2, o + d * 0.42], 0.125, 0.045, (0, -1, 0.45), STONE, ear(s), 6, 6, (0.6, 1.0, 0.75, 0.04)); blade(g, [o + d * 0.04 + V(0, -0.035, 0), o + d * 0.2 + V(0, -0.04, 0), o + d * 0.35 + V(0, -0.03, 0)], 0.08, 0.03, (0, -1, 0.45), LEAF, ear(s), 6, 5, (0.5, 1.0, 0.75, 0.04))
            stub(g, s, "f", 0.25, -0.19, 0.56, 1.14); stub(g, s, "b", 0.25, 0.42, 0.5, 1.1); rock(g, (s * 0.37, -0.2, 0.52), (0.085, 0.14, 0.16), STONE, legb(s, "f"), 70 + s, 6, 4); rock(g, (s * 0.3, -0.24, 0.72), (0.14, 0.17, 0.15), HAIR, B, 74 + s, 7, 5)
            for y, z, x, L, q in ((-0.02, 0.95, 0.2, 0.24, STONE), (0.2, 0.98, 0.24, 0.26, STONE), (0.42, 0.88, 0.22, 0.24, STONE), (0.1, 0.78, 0.35, 0.18, GOLD), (0.34, 0.74, 0.35, 0.18, GOLD)): crystal(g, (s * x, y, z - 0.05), (s * (x + 0.16), y + 0.12, z + L), 0.115, q, B, 5)
        for y, z, L, k, q in ((-0.06, 1.0, 0.3, 0.13, GOLD), (0.14, 1.06, 0.36, 0.16, STONE), (0.36, 1.02, 0.32, 0.15, GOLD), (0.56, 0.86, 0.26, 0.12, STONE)): crystal(g, (0, y, z - 0.06), (0, y + 0.16, z + L), k, q, B, 5)
        crystal(g, (0, -0.52, 1.13), (0, -0.44, 1.42), 0.075, GOLD, H, 5); crystal(g, (0, -0.7, 1.05), (0, -0.7, 1.22), 0.045, GOLD, H, 5); leaf(g, (0.33, 0.06, 0.8), (0.46, -0.04, 0.92), 0.06, LEAF2, B)
        for i, (y, z, q) in enumerate(((0.66, 0.5, 0.16), (0.84, 0.46, 0.14), (0.98, 0.54, 0.115), (1.04, 0.7, 0.085))): rock(g, (0, y, z), (q, q * 1.1, q), (WOOD, STONE)[i % 2], {"tail": 1} if i < 2 else {"tail2": 1}, 90 + i); crystal(g, (0, y + 0.06, z + 0.02), (0, y + 0.2, z + 0.2), q * 0.55, STONE if i % 2 == 0 else GOLD, {"tail": 1} if i < 2 else {"tail2": 1}, 5)
        finish(g, attach, 1.05, ((0.2, -0.68, 1.08), (0.5, -0.8, 0.5)), (0, -0.36, 0.72), 0.265, 60)
    make("terra_golem_2", 1.05, joints((0, 0.12, 0.6), (0, -0.4, 0.8), (0, -0.78, 0.86), (0.24, -0.42, 0.96), (0.25, -0.19, 0.5), (0.25, 0.42, 0.46), (0, 0.56, 0.5), (0, 0.9, 0.48)), brute, swing=0.6)

    def titan(g, attach):
        """Titan Golem: bungkuk, bahu bersusun batu, sarung tangan batu raksasa, kristal biru di punggung dan rahang."""
        Q = lambda ax, a: Matrix.Rotation(math.radians(a), 3, ax); ball(g, (0, 0.26, 0.72), (0.3, 0.32, 0.32), HAIR, B, 14, 10); rock(g, (0, 0.2, 0.98), (0.4, 0.4, 0.36), WOOD, B, 1, 10, 6, None, 0.05); rock(g, (0, -0.14, 1.2), (0.48, 0.4, 0.36), WOOD, B, 2, 10, 6, None, 0.05)
        for i, (z, k) in enumerate(((1.02, 0.25), (0.84, 0.23), (0.68, 0.19))): rock(g, (0, -0.36 + 0.09 * i, z), (k, 0.14, 0.13), SKIN if i % 2 else STONE, B, 3 + i, 7, 4, Q("X", 16), 0.04)
        c, r = (0, -0.66, 1.18), (0.235, 0.24, 0.215); ball(g, c, r, SKIN, H, 20, 13); tube(g, [(0, -0.78, 1.12), (0, -0.92, 1.07), (0, -1.0, 1.05)], [0.16, 0.13, 0.095], SKIN, H, 13, 5); rock(g, (0, -0.93, 1.13), (0.14, 0.15, 0.06), WOOD, H, 6, 8, 4, Q("X", 12), 0.04); ball(g, (0, -1.08, 1.125), (0.042, 0.022, 0.024), DARK, H, 8, 6); g.tube([(-0.12, -0.94, 1.03), (0, -1.09, 1.03), (0.12, -0.94, 1.03)], [0.005, 0.01, 0.005], DARK, H, 5); eyes(g, c, r, 42, 1, 0.062, 26, WOOD, 0.9)
        rock(g, (0, -0.6, 1.3), (0.27, 0.27, 0.19), WOOD, H, 7, 10, 6, Q("X", 14), 0.04); rock(g, (0, -0.82, 1.27), (0.13, 0.13, 0.055), STONE, H, 9, 7, 4, Q("X", 38), 0.04); crystal(g, (0, -0.94, 1.0), (0, -1.0, 0.76), 0.085, GLASS, H); crystal(g, (0, -0.62, 1.42), (0, -0.52, 1.84), 0.11, GLASS, H); crystal(g, (0, -0.8, 1.34), (0, -0.78, 1.52), 0.055, GOLD, H)
        for s in (1, -1):
            F, K2 = legb(s, "f"), legb(s, "b"); crystal(g, (s * 0.1, -0.9, 1.0), (s * 0.13, -0.96, 0.82), 0.05, GLASS, H); rock(g, (s * 0.15, -0.86, 1.23), (0.12, 0.05, 0.04), WOOD, H, 14 + s, 7, 4, Q("Y", s * -22) @ Q("Z", s * 26), 0.04)
            o = V(s * 0.21, -0.54, 1.24); blade(g, [o, o + V(s * 0.13, 0.06, 0.02), o + V(s * 0.25, 0.14, 0.13)], 0.07, 0.035, (0, -1, 0.4), SKIN, ear(s), 7, 6, (0.6, 1.0, 0.75, 0.04)); crystal(g, (s * 0.14, -0.54, 1.42), (s * 0.24, -0.44, 1.64), 0.06, GOLD, ear(s))
            # bahu bersusun, lengan, sarung tangan, kepalan
            rock(g, (s * 0.5, -0.16, 1.3), (0.27, 0.3, 0.22), STONE, F, 11 + s, 8, 5, Q("Y", s * 18), 0.05); rock(g, (s * 0.6, -0.18, 1.1), (0.24, 0.27, 0.16), STONE, F, 21 + s, 8, 5, Q("Y", s * 26), 0.05); crystal(g, (s * 0.64, -0.06, 1.34), (s * 0.84, 0.04, 1.6), 0.09, STONE, F, 5); ball(g, (s * 0.58, -0.22, 0.86), (0.14, 0.15, 0.2), HAIR, F, 12, 8)
            rock(g, (s * 0.62, -0.32, 0.66), (0.24, 0.26, 0.17), STONE, F, 17 + s, 8, 5, None, 0.05); rock(g, (s * 0.64, -0.36, 0.42), (0.265, 0.285, 0.19), STONE, F, 27 + s, 8, 5, None, 0.05); rock(g, (s * 0.63, -0.35, 0.54), (0.225, 0.245, 0.07), WOOD, F, 37 + s, 8, 4, None, 0.03)
            for y, z in ((-0.3, 0.7), (-0.32, 0.46)): crystal(g, (s * 0.8, y, z), (s * 1.0, y + 0.12, z + 0.2), 0.075, STONE, F, 5)
            rock(g, (s * 0.62, -0.42, 0.18), (0.18, 0.18, 0.15), SKIN, F, 20 + s, 9, 6, None, 0.03)
            for k in (-1, 0, 1): rock(g, (s * 0.62 + k * 0.115, -0.58, 0.13), (0.065, 0.085, 0.1), SKIN, F, 50 + k, 7, 5, None, 0.03)
            limb(g, s, "b", (0.23, 0.34, 0.62), (0.28, 0.32, 0.34), (0.28, 0.27), [0.23, 0.19, 0.16], HAIR, (0.17, 0.2, 0.09), HAIR, None, None)
            for t in (-1, 0, 1): ball(g, (s * 0.28 + t * 0.1, 0.27 - 0.27, 0.055), (0.052, 0.06, 0.055), SKIN, K2, 8, 6)
            rock(g, (s * 0.3, 0.16, 0.42), (0.11, 0.07, 0.12), STONE, K2, 33 + s, 7, 4, None, 0.04); rock(g, (s * 0.27, 0.12, 1.36), (0.2, 0.24, 0.14), STONE, B, 36 + s, 7, 5, Q("Y", s * 20), 0.05)
        rock(g, (0, 0.0, 1.5), (0.22, 0.22, 0.09), WOOD, B, 40, 8, 4, None, 0.04); crystal(g, (0, 0.0, 1.46), (0, 0.05, 2.26), 0.165, GLASS, B); crystal(g, (0.17, 0.14, 1.42), (0.27, 0.24, 1.8), 0.085, GOLD, B); crystal(g, (-0.17, 0.14, 1.42), (-0.27, 0.24, 1.74), 0.085, GOLD, B)
        for y, z, L in ((0.34, 1.22, 0.3), (0.52, 1.0, 0.28)): crystal(g, (0, y, z), (0, y + 0.2, z + L), 0.13, STONE, B, 5)
        for x, y, z, q in ((0.34, -0.26, 1.5, 0.1), (-0.4, -0.18, 1.49, 0.1)): g.ball((x, y, z), (q, q, q * 0.4), LEAF, B, 9, 6)
        for i, (y, z, q) in enumerate(((0.62, 0.62, 0.13), (0.78, 0.55, 0.11), (0.9, 0.56, 0.085))): rock(g, (0, y, z), q, (STONE, WOOD)[i % 2], {"tail": 1} if i < 2 else {"tail2": 1}, 90 + i, 7, 5, None, 0.05)
        finish(g, attach, 1.02, ((0.2, -0.76, 1.42), (0.5, -0.8, 0.5)), (0, -0.4, 1.1), 0.29, 66)
    make("terra_golem_3", 1.02, joints((0, 0.24, 0.74), (0, -0.46, 1.16), (0, -0.86, 1.19), (0.2, -0.53, 1.26), (0.48, -0.16, 1.24), (0.23, 0.34, 0.6), (0, 0.55, 0.64), (0, 0.84, 0.56)), titan, swing=0.42)

    # ================================================================ ZEPHYR WOLF: makhluk angin bersayap; tudung biru, wajah putih
    def pup(g, attach):
        c, r = (0, -0.17, 0.76), (0.315, 0.285, 0.275); ball(g, (0, 0.09, 0.35), (0.19, 0.265, 0.19), SHIRT, B, 18, 12); ball(g, (0, -0.08, 0.37), (0.165, 0.175, 0.2), SKIN, B, 14, 10); fluff(g, (0, -0.07, 0.47), (0.16, 0.14, 0.12), 80, -4, 0.17, 0.075, WHITE, B, 0.8, 7)
        ball(g, c, r, SHIRT, H, 24, 16)
        for s in (1, -1): g.paint.append(((s * 0.16, -0.4, 0.71), (0.165, 0.3, 0.2), SKIN))
        ball(g, (0, -0.25, 0.655), (0.24, 0.21, 0.15), SKIN, H, 16, 10); ball(g, (0, -0.43, 0.68), (0.085, 0.08, 0.055), SKIN, H, 13, 9); ball(g, (0, -0.51, 0.712), (0.028, 0.018, 0.018), WOOD, H, 8, 6); mouth(g, (0, -0.43, 0.675), (0.088, 0.085, 0.058), -16, 40, 9); eyes(g, c, r, 34, -2, 0.087)
        for s in (1, -1):
            flame(g, (s * 0.25, -0.14, 0.68), (s, 0.3, -0.35), 0.21, 0.085, SKIN, H, (0, 0.1, 0.35)); b, m, t = V(s * 0.17, -0.06, 0.94), V(s * 0.36, 0.02, 1.18), V(s * 0.52, 0.12, 1.55); f = V(s * 0.012, -0.045, 0); N = (s * 0.5, -1, 0.2); blade(g, [b, m, t], 0.155, 0.04, N, SHIRT, ear(s), 12, 9, (0.5, 0.95, 1.0, 0.7, 0.03)); blade(g, [b.lerp(m, 0.15) + f, m + f, t.lerp(m, 0.12) + f], 0.105, 0.026, N, HAIR, ear(s), 10, 8, (0.45, 0.95, 1.0, 0.66, 0.03))
            limb(g, s, "f", (0.115, -0.07, 0.33), (0.125, -0.09, 0.2), (0.125, -0.1), [0.09, 0.076, 0.068], SHIRT, (0.08, 0.1, 0.055), SHIRT, None, WHITE); limb(g, s, "b", (0.125, 0.23, 0.33), (0.145, 0.26, 0.2), (0.145, 0.23), [0.12, 0.084, 0.068], SHIRT, (0.08, 0.104, 0.055), SHIRT, None, WHITE)
            wing(g, s, (s * 0.15, 0.04, 0.5), 0.66, 0.36, (WHITE, GLASS, SHIRT), ((6, 1.0), (5, 0.66), (3, 0.4)), SHIRT, 0.09, 0.12)
        blade(g, [(0, -0.12, 1.02), (0, -0.05, 1.17), (0, 0.08, 1.32)], 0.095, 0.045, (1, 0, 0), SHIRT, H, 10, 8, (0.8, 1.0, 0.7, 0.03)); blade(g, [(0, -0.02, 1.0), (0, 0.07, 1.1), (0, 0.2, 1.17)], 0.08, 0.04, (1, 0, 0), GLASS, H, 9, 7, (0.8, 1.0, 0.7, 0.03)); patch(g, c, r, 0, 44, (0.055, 0.11), 0.016, ACCENT, H, 0.002)
        T = tail(0.5); tube(g, [(0, 0.29, 0.38), (0, 0.46, 0.34), (0, 0.66, 0.43)], [0.06, 0.12, 0.14], SHIRT, T, 13, 6); splash(g, [(0, 0.6, 0.38), (0, 0.76, 0.54), (0, 0.84, 0.76), (0, 0.78, 0.96)], 0.15, {"tail2": 1}, WHITE)
        finish(g, attach, 1.05, ((-0.2, -0.3, 0.98), (-0.5, -0.8, 0.5)), (0, -0.08, 0.54), 0.145, 10)
    make("zephyr_wolf_1", 1.05, joints((0, 0.09, 0.36), (0, -0.09, 0.56), (0, -0.41, 0.75), (0.18, -0.06, 0.96), (0.115, -0.07, 0.3), (0.125, 0.24, 0.3), (0, 0.29, 0.38), (0, 0.5, 0.36), (0.15, 0.04, 0.5)), pup, look=13, swing=1.05, flap=1.4)

    def gale(K, top):
        """Remaja: tudung biru, telinga ganda, ekor putih panjang. Tempest: zirah dada emas, sayap tiga lapis, ekor pita."""
        def build(g, attach):
            c, r = (0, -0.44, 1.3), (0.245, 0.25, 0.22); legs = ACCENT if top else SHIRT; ball(g, (0, 0.18, 0.72), (0.18, 0.38, 0.19), SHIRT, B, 18, 12); ball(g, (0, -0.11, 0.76), (0.195, 0.2, 0.225), SHIRT, B, 16, 11); tube(g, [(0, -0.13, 0.84), (0, -0.25, 1.0), (0, -0.33, 1.18)], [0.18, 0.145, 0.135], SKIN, B, 13, 7); ball(g, (0, -0.17, 0.74), (0.155, 0.175, 0.22), SKIN, B, 14, 10)
            fluff(g, (0, -0.25, 1.02), (0.16, 0.14, 0.16), 100, 6, 0.28, 0.09, WHITE, B, 1.0, 9); fluff(g, (0, -0.2, 0.88), (0.17, 0.17, 0.18), 66, 0, 0.27, 0.095, WHITE, B, 1.1, 6)
            hood = ACCENT if top else SHIRT; ball(g, c, r, hood, H, 24, 16)
            for s in (1, -1): g.paint.append(((s * 0.13, -0.64, 1.26), (0.125, 0.24, 0.15), SKIN))
            ball(g, (0, -0.49, 1.2), (0.19, 0.19, 0.12), SKIN, H, 16, 10); tube(g, [(0, -0.6, 1.24), (0, -0.72, 1.215), (0, -0.81, 1.21)], [0.115, 0.08, 0.05], SKIN, H, 13, 6); ball(g, (0, -0.857, 1.236), (0.03, 0.021, 0.021), WOOD, H, 9, 6); mouth(g, (0, -0.74, 1.208), (0.083, 0.115, 0.058), -16, 46, 6); eyes(g, c, r, 37, 1, 0.067, 14 if not top else 20, hood, 1.0)
            for s in (1, -1):
                for z, l, q in ((1.27, 0.26, hood), (1.17, 0.27, WHITE), (1.1, 0.2, WHITE)): flame(g, (s * 0.17, -0.38, z), (s, 0.6, -0.2), l, 0.075, q, H, (0, 0.2, 0.35))
                e = 1.12 if top else 1.0; f = V(s * 0.012, -0.042, 0)
                for b, m, t, w0, q in (((0.13, -0.33, 1.44), (0.25, -0.2, 1.6), (0.36, -0.02, 1.86 * e - 0.05), 0.105, ACCENT if top else SKIN), ((0.19, -0.29, 1.36), (0.36, -0.14, 1.42), (0.53, 0.04, 1.54), 0.085, GOLD if top else ACCENT)): b, m, t = (V(s * p[0], p[1], p[2]) for p in (b, m, t)); N = (s * 0.5, -1, 0.35); blade(g, [b, m, t], w0, 0.036, N, hood, ear(s), 11, 8, (0.55, 0.98, 1.0, 0.66, 0.03)); blade(g, [b.lerp(m, 0.2) + f, m + f, t.lerp(m, 0.2) + f], w0 * 0.6, 0.024, N, GOLD if top else ACCENT, ear(s), 9, 7, (0.45, 0.95, 1.0, 0.6, 0.03))
                limb(g, s, "f", (0.13, -0.13, 0.76), (0.145, -0.13, 0.43), (0.145, -0.17), [0.125, 0.078, 0.066], legs, (0.082, 0.115, 0.058), SKIN if top else legs, SKIN if top else None, GOLD if not top else WHITE, 0.8); limb(g, s, "b", (0.135, 0.42, 0.74), (0.175, 0.52, 0.42), (0.16, 0.43), [0.165, 0.084, 0.064], SHIRT, (0.082, 0.115, 0.056), legs, legs, GOLD if not top else WHITE, 0.6)
                for n, y in (("f", -0.13), ("b", 0.5)):
                    for k in (-1, 0, 1): flame(g, (s * 0.15 + k * 0.05, y - 0.02 + abs(k) * 0.02, 0.32), (k * 0.2, 0.1, 1), 0.19, 0.045, legs if top else GLASS, legb(s, n), (0, 0.1, 0.1), 0.45)
                wing(g, s, (s * 0.15, 0.02, 0.95), 1.12 if top else 0.94, 0.68 if top else 0.54, (WHITE, ACCENT, GLASS if not top else ACCENT), ((9, 1.0), (8, 0.7), (6, 0.44)) if top else ((8, 1.0), (7, 0.68), (5, 0.42)), GOLD if top else WHITE, 0.125 if top else 0.115, 0.2)
                if top:
                    for t in (0.6, 0.8, 1.0): o = V(s * (0.15 + 0.7 * t), 0.02 + 0.2 * t, 0.95 + 0.62 * t); blade(g, [o, o + V(s * 0.2, 0.06, 0.24), o + V(s * 0.46, 0.14, 0.5)], 0.075, 0.018, (0, -1, 0), ACCENT, wingb(s), 6, 6, (0.4, 0.9, 1.0, 0.7, 0.04), 0.3)
                    for P in ([(0.03, -0.4, 1.02), (0.17, -0.33, 0.95), (0.21, -0.22, 1.08)], [(0.02, -0.42, 0.94), (0.14, -0.37, 0.82), (0.19, -0.27, 0.9)], [(0.0, -0.41, 0.84), (0.09, -0.36, 0.68), (0.13, -0.28, 0.72)]): blade(g, [(s * x, y, z) for x, y, z in P], 0.085, 0.032, (s * 0.35, -1, 0), GOLD, B, 7, 6, (0.8, 1.0, 0.7, 0.04))
            crest_c = ((0, 0.36, hood, -0.5), (0.055, 0.29, GLASS, -0.44), (-0.055, 0.29, GLASS, -0.44))
            for x, L, q, y in crest_c: flame(g, (x, y, 1.47), (x * 1.6, 0.6, 1), L * (1.2 if top else 1), 0.065, q, H, (0, 0.5, 0.1))
            if top: blade(g, [(0, -0.44, 1.0), (0, -0.43, 0.8), (0, -0.33, 0.56)], 0.075, 0.035, (0, -1, 0), GOLD, B, 7, 6, (0.7, 1.0, 0.7, 0.03)); crystal(g, (0, -0.655, 1.45), (0, -0.62, 1.62), 0.03, GOLD, H)
            T = tail(0.8); tube(g, [(0, 0.52, 0.78), (0, 0.76, 0.66), (0, 1.06, 0.44), (0, 1.34, 0.32)], [0.08, 0.13, 0.16, 0.12], SHIRT if top else GLASS, T, 13, 9)
            for x, y, z, d, L, q in ((0, 1.3, 0.34, (0, 1, 0.1), 0.42, WHITE), (0.1, 1.16, 0.42, (0.45, 1, 0.05), 0.4, WHITE), (-0.1, 1.16, 0.42, (-0.45, 1, 0.05), 0.4, WHITE), (0, 1.1, 0.52, (0, 1, 0.5), 0.36, WHITE), (0.08, 0.94, 0.58, (0.35, 1, 0.3), 0.34, GLASS), (-0.08, 0.94, 0.58, (-0.35, 1, 0.3), 0.34, GLASS), (0, 1.2, 0.28, (0, 1, -0.2), 0.36, WHITE if not top else ACCENT)): flame(g, (x, y, z), d, L, 0.11, q, {"tail2": 1}, (0, 0, 0.3))
            if top:  # pita berpusar
                P = [V(0, 0.56, 0.84), V(0.04, 0.8, 0.92), V(0.08, 1.1, 0.88), V(0.08, 1.36, 1.02), V(0.05, 1.4, 1.3), V(0.02, 1.2, 1.4), V(0.0, 1.08, 1.26), V(0.0, 1.18, 1.16)]; blade(g, P, 0.1, 0.05, (0.9, -0.2, 0.4), GLASS, T, 9, 17, (0.3, 0.6, 0.9, 1.0, 0.9, 0.6, 0.04), 0.3); blade(g, [p + V(0, -0.01, 0.04) for p in P[:5]], 0.03, 0.04, (0.9, -0.2, 0.4), GOLD, T, 6, 11, (0.4, 1.0, 1.0, 0.6, 0.05), 0.3)
            finish(g, attach, K, ((0.17, -0.55, 1.49), (0.5, -0.8, 0.5)), (0, -0.27, 1.12), 0.165, 28)
        make(f"zephyr_wolf_{3 if top else 2}", K, joints((0, 0.14, 0.72), (0, -0.33, 1.16), (0, -0.65, 1.3), (0.16, -0.31, 1.42), (0.13, -0.13, 0.7), (0.135, 0.43, 0.7), (0, 0.52, 0.76), (0, 0.8, 0.64), (0.15, 0.02, 0.95)), build)
    gale(0.92, False); gale(1.02, True)
