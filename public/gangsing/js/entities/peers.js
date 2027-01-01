// Pemain lain di kampung: karakter, gangsing andalannya yang melayang di sampingnya, nama, dan sapaan.
import { $, el } from "../../../js/ui/dom.js";
import { frameOn } from "../ui/frame.js";
import { unpackAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { RemoteTrack3D } from "../../../js/net/track3d.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { readPos } from "../../../monster/js/systems/social.js";
import { DOING, EMOTES } from "../data/village.js";
import { readCard } from "../systems/save.js";
import { TopView } from "./top-view.js";

const LAST = 4500, TOPS = { low: 3, medium: 5, high: 7 }, SAY = { [DOING.tanding]: "⚔️ Bertanding", [DOING.bengkel]: "🔧 Merakit" };
export class Peers {
  constructor(scene, { me, now }) { this.s = scene; this.me = me; this.now = now; this.list = new Map(); this.time = 0; }
  sync(r) {
    const live = r.live ?? {}, t = this.now(); for (const id of this.list.keys()) if (!r.players[id]) this.drop(id);
    for (const [id, p] of Object.entries(r.players)) {
      if (id === this.me) continue; let q = this.list.get(id); if (!q) { q = { id, track: new RemoteTrack3D(), tag: $("world3d").insertBefore(el("div", { class: "tag" }, el("b"), el("span")), $("area")), at: null }; q.place = { id: `teman-${id}`, peer: id }; q.tag.hidden = true; this.list.set(id, q); }
      q.name = cleanName(p.name, 14) || "Teman"; q.look = p.look ?? null; const pos = readPos(live.m?.[id]); if (pos) { q.track.push(pos, t); q.f = pos.f; } if (live.c?.[id] !== q.card) { q.card = live.c?.[id]; q.info = readCard(q.card); if (q.info) { if (q.top) q.top.set(q.info.kit, q.info.evo); else { q.top = new TopView(q.info.kit, { scale: 0.62, evo: q.info.evo }); q.top.root.visible = false; this.s.root.add(q.top.root); } } }
      if (!q.body && !q.loading) this.body(q); const e = String(live.e?.[id] ?? "").split("|"); if (e[0] && e[0] !== q.hello) { const first = q.hello === undefined && t - parseInt(e[0], 36) > LAST; q.hello = e[0]; if (!first && EMOTES[e[1]]) { q.say = EMOTES[e[1]]; q.until = performance.now() + LAST; this.s.e.audio.play("gem"); } } else q.hello ??= "";
    }
  }
  async body(q) { q.loading = true; try { const g = await this.s.e.assets.load(CHARACTER_FILE); if (this.dead || !this.list.has(q.id)) return; q.body = new Character(g, unpackAvatar(q.look)); q.body.shadows(this.s.e.perf.spec.shadows); q.body.root.visible = false; this.s.root.add(q.body.root); } catch { /* dicoba lagi pada kabar berikutnya */ } finally { q.loading = false; } }
  drop(id) { const q = this.list.get(id); if (!q) return; q.body?.destroy(); q.top?.destroy(); q.tag.remove(); this.list.delete(id); }
  /** Pemain terdekat yang bisa diajak. */
  near(b) { let best = null, far = 2.6; for (const q of this.list.values()) { if (!q.at || q.f !== DOING.jalan) continue; const d = Math.hypot(q.at.x - b.x, q.at.z - b.z); if (d < far + (this.last === q.id ? 0.8 : 0)) { far = d; best = q; } } this.last = best?.id; return best?.place ?? null; }
  frame(dt) {
    this.time += dt; const c = this.s.b, now = this.now(), all = [...this.list.values()], hide = this.s.shop; let n = 0; for (const q of all) { q.at = q.track.sample(now, dt); q.d = q.at ? Math.hypot(q.at.x - c.x, q.at.z - c.z) : 1e9; }
    for (const q of all.sort((a, b) => a.d - b.d)) {
      const p = q.at, on = !!p && q.d < 40 && q.f !== DOING.tanding; if (q.body) { q.body.root.visible = on; if (on) { q.body.root.position.set(p.x, p.y, p.z); q.body.root.rotation.y = p.a; if (q.until > performance.now() && Math.abs(p.v) < 0.6) q.body.play("cheer"); else q.body.pose({ v: Math.abs(p.v), onGround: p.y < 0.2, slide: false }); q.body.update(dt); this.s.blobs.add(p.x, 0, p.z, 0.4); } }
      if (q.top) { const show = on && n < (TOPS[this.s.e.perf.quality] ?? 5) && q.d < 26; q.top.root.visible = show; if (show) { n++; q.top.place({ x: p.x + Math.cos(p.a) * 0.75, y: 1.25 + Math.sin(this.time * 2.2 + n) * 0.07, z: p.z - Math.sin(p.a) * 0.75 }, 0.18, dt, 1, true); } }
      const at = on && !hide && q.d < 26 && this.s.screen(p.x, p.y + 2, p.z); q.tag.hidden = !at; if (at) { const say = q.until > performance.now() ? `${q.say[0]} ${q.say[1]}` : SAY[q.f] ?? ""; if (q.tag.lastChild.textContent !== say) q.tag.lastChild.textContent = say; if (q.tag.firstChild.textContent !== q.name) q.tag.firstChild.textContent = q.name; frameOn(q.tag.firstChild, q.info?.evo.bingkai); q.tag.style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-100%)`; }
    }
  }
  destroy() { this.dead = true; for (const id of [...this.list.keys()]) this.drop(id); }
}
