// Server Realtime Database tiruan KHUSUS UJI, untuk lingkungan yang tidak bisa
// mengunduh emulator resmi. Mendukung subset protokol yang dipakai game ini dan
// mengevaluasi database.rules.json lewat targaryen. Jangan dipakai untuk produksi.
import http from "node:http";
import { createHash } from "node:crypto";
import { WebSocketServer } from "ws";
import targaryen from "targaryen";
import { loadRules } from "../rules-loader.mjs";

// Kueri yang dipakai game: urut menurut anak, batas bawah/atas, dan jumlah.
function filter(v, q) {
  if (!q || !v || typeof v !== "object") return v;
  const at = (x) => q.i.split("/").reduce((a, k) => a?.[k] ?? null, x), rows = Object.entries(v).map(([k, x]) => [k, x, at(x)]).filter(([, , n]) => (q.sp === undefined || (n !== null && n >= q.sp)) && (q.ep === undefined || (n ?? -Infinity) <= q.ep)).sort((a, b) => (a[2] ?? -Infinity) - (b[2] ?? -Infinity));
  const cut = q.l === undefined ? rows : q.vf === "r" ? rows.slice(-q.l) : rows.slice(0, q.l);
  return cut.length ? Object.fromEntries(cut) : null;
}
// targaryen tidak menilai variabel `query`; dua aturan daftar itu diperiksa di sini dan oleh emulator resmi.
const mayList = (c, p, q) => !!c.uid && !!q && p.length === 1 && ((p[0] === "profiles" && q.l <= 50 && q.vf === "r") || (p[0] === "open" && q.i === "at" && q.vf === "r" && q.l <= 30) || (p[0] === "rooms" && q.i === "meta/expiresAt" && q.ep < Date.now() && q.l <= 5));
const parts = (p) => p.split("/").filter(Boolean).map(decodeURIComponent);
const get = (n, p) => p.reduce((a, k) => (a && typeof a === "object" ? a[k] ?? null : null), n) ?? null;
const prune = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object") return v;
  const o = {}; for (const [k, x] of Object.entries(v)) { const c = prune(x); if (c !== null) o[k] = c; }
  return Object.keys(o).length ? o : null;
};
function put(root, p, val) {
  if (!p.length) return prune(val);
  const base = root && typeof root === "object" ? { ...root } : {}, c = put(base[p[0]] ?? null, p.slice(1), val);
  if (c === null) delete base[p[0]]; else base[p[0]] = c;
  return Object.keys(base).length ? base : null;
}
const stamp = (v, now) => (v && typeof v === "object" ? (v[".sv"] === "timestamp" ? now : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stamp(x, now)]))) : v);
const sha = (s) => createHash("sha1").update(s, "utf8").digest("base64");
const isInt = (k) => /^(0|-?[1-9]\d*)$/.test(k);
const order = (a, b) => (isInt(a) ? (isInt(b) ? a - b : -1) : isInt(b) ? 1 : a < b ? -1 : 1);
function hash(v) {
  if (v === null) return "";
  if (typeof v === "object") return sha(Object.keys(v).sort(order).map((k) => `:${k}:${hash(v[k])}`).join(""));
  if (typeof v === "number") { const b = Buffer.alloc(8); b.writeDoubleBE(v); return sha(`number:${b.toString("hex")}`); }
  return sha(`${typeof v}:${v}`);
}

export function startMiniRtdb(port) {
  let root = null, sid = 0;
  const rules = targaryen.database(JSON.parse(JSON.stringify(loadRules()).replaceAll("EMAIL_ADMIN", "admin@contoh.test")), null), stats = { writes: 0, denied: 0, deniedPaths: {}, namespaces: new Set() }, clients = new Set();
  const authOf = (c) => (c.uid ? { uid: c.uid, provider: c.token?.email ? "google.com" : "anonymous", token: c.token ?? {} } : null);
  const canRead = (c, p) => c.admin || rules.with({ data: root ?? {}, now: Date.now() }).as(authOf(c)).read(`/${p.join("/")}`).allowed;
  function write(c, p, raw, merge) {
    const now = Date.now(), val = stamp(raw, now);
    if (!c.admin) {
      const db = rules.with({ data: root ?? {}, now }).as(authOf(c)), path = `/${p.join("/")}`;
      const r = merge ? db.update(path, val, now) : db.write(path, val, undefined, now);
      if (!r.allowed) { if (process.env.FK_DEBUG) console.log("DITOLAK", c.uid, path, JSON.stringify(raw)?.slice(0, 600));  stats.denied++; const k = path.replace(/^\/rooms\/\w+/, "").replace(/\/\w{20,}/, "/*"); stats.deniedPaths[k] = (stats.deniedPaths[k] ?? 0) + 1; return false; }
    }
    stats.writes++;
    const before = root;
    if (merge) for (const [k, v] of Object.entries(val)) root = put(root, [...p, ...parts(k)], v); else root = put(root, p, val);
    for (const o of clients) for (const [key, { l, q, tag }] of o.listens) {
      const a = filter(get(before, l), q), b = filter(get(root, l), q);
      if (!(q ? mayList(o, l, q) : canRead(o, l))) { o.listens.delete(key); o.send({ t: "d", d: { a: "c", b: { p: l.join("/") } } }); } else if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) o.send({ t: "d", d: { a: "d", b: { p: l.join("/"), d: b, ...(tag ? { t: tag } : {}) } } });
    }
    return true;
  }
  const server = http.createServer((q, r) => { r.end(JSON.stringify(q.url.startsWith("/stats") ? stats : { ok: true })); });
  const wss = new WebSocketServer({ server });
  wss.on("connection", (ws, req) => {
    const c = { uid: null, admin: false, listens: new Map(), od: [], send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)) };
    clients.add(c); stats.namespaces.add(new URL(req.url, "http://x").searchParams.get("ns"));
    c.send({ t: "c", d: { t: "h", d: { ts: Date.now(), v: "5", h: req.headers.host, s: `s${++sid}` } } });
    let frames = 0, buf = "";
    ws.on("message", (raw) => {
      let m = raw.toString();
      if (m === "0") return;
      if (!frames && /^\d+$/.test(m)) { frames = +m; buf = ""; return; }
      if (frames) { buf += m; if (--frames) return; m = buf; }
      const { t, d } = JSON.parse(m); if (t !== "d") return;
      const { a, r, b } = d, ok = (x = "") => c.send({ t: "d", d: { r, b: { s: "ok", d: x } } }), no = (s, x) => c.send({ t: "d", d: { r, b: { s, d: x } } });
      const p = b?.p !== undefined ? parts(String(b.p)) : [];
      if (a === "auth" || a === "gauth") {
        if (b.cred === "owner" || a === "gauth") c.admin = true;
        else { const j = JSON.parse(Buffer.from(b.cred.split(".")[1], "base64url")); c.uid = j.user_id ?? j.sub ?? j.uid; c.token = { email: j.email ?? null, email_verified: j.email_verified ?? false }; }
        return ok({ auth: {} });
      }
      if (b?.q && !Object.keys(b.q).length) delete b.q;
      if (a === "q" || a === "g") {
        if (!(b.q ? mayList(c, p, b.q) : canRead(c, p))) return no("permission_denied", "Permission denied");
        const v = filter(get(root, p), b.q);
        if (a === "g") return ok(v);
        c.listens.set(p.join("/") + (b.t ? `#${b.t}` : ""), { l: p, q: b.q, tag: b.t }); c.send({ t: "d", d: { a: "d", b: { p: p.join("/"), d: v, ...(b.t ? { t: b.t } : {}) } } }); return ok({});
      }
      if (a === "n") { c.listens.delete(p.join("/") + (b.t ? `#${b.t}` : "")); return ok(); }
      if (a === "p" || a === "m") {
        if (b.h !== undefined && b.h !== hash(get(root, p))) return no("datastale", "datastale");
        return write(c, p, b.d, a === "m") ? ok() : no("permission_denied", "Permission denied");
      }
      if (a === "o") { c.od.push([p, b.d]); return ok(); }
      if (a === "oc") { c.od = c.od.filter(([q]) => q.join("/") !== p.join("/")); return ok(); }
      ok();
    });
    ws.on("close", () => { clients.delete(c); const bye = () => { for (const [p, v] of c.od) write(c, p, v, false); }; if (stats.late) setTimeout(bye, stats.late); else bye(); }); // stats.late: server baru sadar belakangan, seperti di jaringan seluler
  });
  return new Promise((done) => server.listen(port, "0.0.0.0", () => done({ stats, dump: () => root, close: () => { wss.clients.forEach((w) => w.terminate()); server.close(); } })));
}
