// Server Realtime Database mini untuk pengujian ketika emulator resmi (butuh Java
// dan unduhan) tidak tersedia. Memahami protokol WebSocket SDK Firebase dan
// mengevaluasi database.rules.json lewat targaryen. BUKAN untuk produksi.
import { createHash } from "node:crypto";
import http from "node:http";
import { WebSocketServer } from "ws";
import targaryen from "targaryen";
import { loadRules } from "../rules-loader.mjs";

const split = (p) => String(p).split("/").filter(Boolean).map(decodeURIComponent);
const isObj = (v) => v !== null && typeof v === "object";
const norm = (v) => {
  if (!isObj(v)) return v ?? null;
  const o = {};
  for (const [k, c] of Object.entries(v)) { const n = norm(c); if (n !== null) o[k] = n; }
  return Object.keys(o).length ? o : null;
};
const resolveSV = (v, now) => (!isObj(v) ? v : v[".sv"] === "timestamp" ? now : Object.fromEntries(Object.entries(v).map(([k, c]) => [k, resolveSV(c, now)])));
const getAt = (root, path) => path.reduce((n, k) => (isObj(n) ? n[k] ?? null : null), root);
function setAt(root, path, val) {
  if (!path.length) return norm(val);
  const [k, ...rest] = path, o = isObj(root) ? { ...root } : {}, c = setAt(o[k] ?? null, rest, val);
  if (c === null) delete o[k]; else o[k] = c;
  return Object.keys(o).length ? o : null;
}
const isInt = (k) => /^(0|-?[1-9]\d{0,9})$/.test(k);
const keyCmp = (a, b) => (isInt(a) && isInt(b) ? a - b : isInt(a) ? -1 : isInt(b) ? 1 : a < b ? -1 : a > b ? 1 : 0);
const sha = (s) => createHash("sha1").update(s, "utf8").digest("base64");
export function hashNode(v) {
  if (v === null) return "";
  if (isObj(v)) return sha(Object.keys(v).sort(keyCmp).map((k) => `:${k}:${hashNode(v[k])}`).join(""));
  if (typeof v === "number") { const b = Buffer.alloc(8); b.writeDoubleBE(v); return sha(`number:${b.toString("hex")}`); }
  return sha(`${typeof v}:${v}`);
}

export function startMiniRtdb(port) {
  let root = null, db = targaryen.database(loadRules(), null, Date.now());
  const conns = new Set(), stats = { writes: 0, denied: [] };
  const overlap = (a, b) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };

  function query(val, q) {
    if (!q || !isObj(val)) return val;
    const by = (v) => (q.i === ".key" ? null : getAt(v, split(q.i ?? "")));
    let e = Object.entries(val);
    if (q.i && q.i !== ".key" && q.ep !== undefined) e = e.filter(([, v]) => { const x = by(v); return x === null || (typeof x === "number" && x <= q.ep); });
    if (q.l) e = e.sort((a, b) => keyCmp(a[0], b[0])).slice(0, q.l);
    return norm(Object.fromEntries(e));
  }
  function commit(paths) {
    for (const c of conns) for (const l of c.listens.values()) {
      if (!paths.some((p) => overlap(p, l.path))) continue;
      if (!canRead(c, l.path)) { c.listens.delete(l.key); c.send({ a: "c", b: { p: l.p, q: l.q } }); continue; }
      const val = query(getAt(root, l.path), l.q), h = JSON.stringify(val);
      if (h !== l.last) { l.last = h; c.send({ a: "d", b: { p: l.p, d: val, ...(l.t !== undefined && { t: l.t }) } }); }
    }
  }
  const canRead = (c, path) => c.admin || db.as(c.auth).read(`/${path.join("/")}`, { now: Date.now() }).allowed;
  function write(c, path, raw, merge) {
    const now = Date.now(); stats.writes++;
    const patch = merge ? Object.entries(raw).map(([k, v]) => [[...path, ...split(k)], norm(resolveSV(v, now))]) : [[path, norm(resolveSV(raw, now))]];
    if (!c.admin) for (const [p, v] of patch) {
      const r = db.with({ now }).as(c.auth).write(`/${p.join("/")}`, v, undefined, now);
      if (!r.allowed) { stats.denied.push(p.join("/")); return "permission_denied"; }
    }
    for (const [p, v] of patch) root = setAt(root, p, v);
    db = targaryen.database(db.rules, root, now);
    commit(patch.map((x) => x[0]));
    return "ok";
  }

  const server = http.createServer((_, res) => { res.end("mini-rtdb"); });
  const wss = new WebSocketServer({ server });
  wss.on("connection", (ws, req) => {
    const c = { listens: new Map(), auth: null, admin: false, od: [], send: (d) => ws.readyState === 1 && ws.send(JSON.stringify({ t: "d", d })) };
    if (/owner/.test(req.headers.authorization ?? "")) c.admin = true;
    conns.add(c);
    ws.send(JSON.stringify({ t: "c", d: { t: "h", d: { ts: Date.now(), v: "5", h: req.headers.host, s: Math.random().toString(36).slice(2) } } }));
    let parts = [], expect = 0;
    ws.on("message", (buf) => {
      const text = buf.toString();
      if (!expect && /^\d+$/.test(text)) { if (text !== "0") { expect = +text; parts = []; } return; }
      if (expect) { parts.push(text); if (parts.length < expect) return; expect = 0; handle(JSON.parse(parts.join(""))); } else handle(JSON.parse(text));
    });
    const handle = (m) => {
      if (m.t !== "d") return;
      const { r, a, b } = m.d, ok = (s = "ok", d = "") => c.send({ r, b: { s, d } });
      const path = b?.p !== undefined ? split(b.p) : [];
      const key = (q) => `${b.p}|${JSON.stringify(q ?? null)}`;
      switch (a) {
        case "auth": case "gauth": {
          if (b.cred === "owner") { c.admin = true; return ok(); }
          const claims = JSON.parse(Buffer.from(b.cred.split(".")[1], "base64url"));
          c.auth = { uid: claims.user_id ?? claims.sub, token: claims, provider: "anonymous" };
          return ok("ok", { auth: c.auth });
        }
        case "unauth": c.auth = null; return ok();
        case "q": {
          if (!canRead(c, path)) return ok("permission_denied", "Permission denied");
          const val = query(getAt(root, path), b.q), l = { key: key(b.q), p: b.p, q: b.q, t: b.t, path, last: JSON.stringify(val) };
          c.listens.set(l.key, l);
          c.send({ a: "d", b: { p: b.p, d: val, ...(b.t !== undefined && { t: b.t }) } });
          return ok("ok", {});
        }
        case "g": return canRead(c, path) ? ok("ok", query(getAt(root, path), b.q)) : ok("permission_denied", "Permission denied");
        case "n": c.listens.delete(key(b.q)); return ok();
        case "p":
          if (b.h !== undefined && b.h !== hashNode(getAt(root, path))) {
            const cur = getAt(root, path); // kirim data terbaru agar SDK mengulang transaksi
            for (const l of c.listens.values()) if (overlap(l.path, path)) c.send({ a: "d", b: { p: b.p, d: cur } });
            return ok("datastale", "Transaction hash does not match");
          }
          return ok(write(c, path, b.d, false), "");
        case "m": return ok(write(c, path, b.d, true), "");
        case "o": c.od.push([path, b.d, false]); return ok();
        case "om": c.od.push([path, b.d, true]); return ok();
        case "oc": c.od = c.od.filter(([p]) => !overlap(p, path)); return ok();
        default: return ok("ok", {});
      }
    };
    ws.on("close", () => { conns.delete(c); for (const [p, d, mg] of c.od) write(c, p, d, mg); });
  });
  return new Promise((ok) => server.listen(port, "0.0.0.0", () => ok({ stats, get root() { return root; }, admin: (path, val) => write({ admin: true }, split(path), val, false), close: () => { for (const w of wss.clients) w.terminate(); server.close(); } })));
}
if (process.argv[1]?.endsWith("mini-rtdb.mjs")) { await startMiniRtdb(+process.argv[2] || 9000); console.log("mini-rtdb siap"); }
