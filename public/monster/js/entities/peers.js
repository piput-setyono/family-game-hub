// Pemain lain di hutan atau pulau: karakter, hewan utamanya, nama di atas kepala, dan sapaan.
import { $, el } from "../../../js/ui/dom.js";
import { unpackAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { wrapAngle } from "../../../js/core/arcade-physics.js";
import { RemoteTrack3D } from "../../../js/net/track3d.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { DOING, EMOTES, EMOTE_LAST } from "../data/social.js";
import { readMain, readPos } from "../systems/social.js";
import { Follower } from "./follower.js";
import { MonsterView, modelOf } from "./monster-view.js";

const NEAR = 2.7, KEEP = 3.6, PETS = { low: 2, medium: 3, high: 5 };
export class Peers {
  constructor(scene, { me, now }) { this.s = scene; this.me = me; this.now = now; this.list = new Map(); }
  /** r = isi room terbaru. */
  sync(r) {
    const live = r.live ?? {}, t = this.now(); for (const id of this.list.keys()) if (!r.players[id]) this.drop(id);
    for (const [id, p] of Object.entries(r.players)) {
      if (id === this.me) continue; let q = this.list.get(id); if (!q) { q = { id, track: new RemoteTrack3D(), tag: $("world3d").insertBefore(el("div", { class: "tag" }, el("b"), el("span")), $("area")), at: null, area: { id: "peer", peer: null } }; q.area.peer = q; q.tag.hidden = true; this.list.set(id, q); }
      q.name = cleanName(p.name, 14) || "Teman"; q.pid = p.pid ?? null; q.look = p.look ?? null; const pos = readPos(live.m?.[id]); if (pos) { q.track.push(pos, t); q.f = pos.f; }
      if (live.c?.[id] !== q.card) { q.card = live.c?.[id]; q.main = readMain(q.card); this.pet(q); } if (!q.body && !q.loading) this.body(q);
      const e = String(live.e?.[id] ?? "").split("|"); if (e[0] && e[0] !== q.hello) { const first = q.hello === undefined && t - parseInt(e[0], 36) > EMOTE_LAST; q.hello = e[0]; if (!first && EMOTES[e[1]]) { q.say = EMOTES[e[1]]; q.until = performance.now() + EMOTE_LAST; if (q.view) q.view.once("happy"); this.s.e.audio.play("gem"); } } else q.hello ??= "";
    }
  }
  async body(q) { q.loading = true; try { const g = await this.s.e.assets.load(CHARACTER_FILE); if (this.dead || !this.list.has(q.id)) return; q.body = new Character(g, unpackAvatar(q.look)); q.body.shadows(this.s.e.perf.spec.shadows); q.body.root.visible = false; this.s.root.add(q.body.root); } catch { /* dicoba lagi pada kabar berikutnya */ } finally { q.loading = false; } }
  async pet(q) { const m = q.main, card = q.card; if (!m) return; try { const g = await this.s.e.assets.load(modelOf(m)); if (this.dead || !this.list.has(q.id) || q.card !== card) return; q.view?.destroy(); q.view = new MonsterView(g, m); q.view.setHat(m.hat); q.view.shadows(this.s.e.perf.spec.shadows); q.view.root.visible = false; this.s.root.add(q.view.root); } catch { /* sinyal */ } }
  drop(id) { const q = this.list.get(id); if (!q) return; q.body?.destroy(); q.view?.destroy(); q.tag.remove(); this.list.delete(id); }
  /** Pemain terdekat yang bisa diajak, atau null. */
  near(b, cur) { let best = null, far = Infinity; for (const q of this.list.values()) { if (!q.at || q.f !== DOING.jalan) continue; const d = Math.hypot(q.at.x - b.x, q.at.z - b.z); if (d < (cur === q.area ? KEEP : NEAR) && d < far) { far = d; best = q; } } return best?.area ?? null; }
  step(dt) { for (const q of this.list.values()) { if (!q.at) continue; if (!q.walk) q.walk = new Follower(q.at.x, q.at.z, q.at.a, this.s.world); const side = q.at.a + 2.5; q.walk.toward(q.at.x + Math.sin(side) * 1.5, q.at.z + Math.cos(side) * 1.5, dt, { gap: 0.55 }); } }
  frame(alpha, dt) {
    const c = this.s.b, now = this.now(), pets = PETS[this.s.e.perf.quality] ?? 3; let n = 0; const all = [...this.list.values()]; for (const q of all) { q.at = q.track.sample(now, dt); q.d = q.at ? Math.hypot(q.at.x - c.x, q.at.z - c.z) : 1e9; }
    for (const q of all.sort((a, b) => a.d - b.d)) {
      const p = q.at, here = p && q.f !== DOING.pergi, far = q.d; if (q.body) { q.body.root.visible = !!here && far < 40; if (here && far < 40) { const g = this.s.world.ground(p.x, p.z, p.y + 0.1).y; q.body.root.position.set(p.x, p.y, p.z); q.body.root.rotation.y = p.a; q.body.pose({ v: Math.abs(p.v), onGround: p.y - g < 0.2, slide: false }); q.body.update(dt); this.s.blobs?.add(p.x, g, p.z, 0.36); } }
      if (q.view && q.walk) { const f = q.walk, o = f.prev, b = f.b, on = !!here && far < 26 && n < pets; q.view.root.visible = on; if (on) { n++; const L = (k) => o[k] + (b[k] - o[k]) * alpha; q.view.root.position.set(L("x"), L("y"), L("z")); q.view.root.rotation.y = o.a + wrapAngle(b.a - o.a) * alpha; q.view.pose(b.v, b.onGround); q.view.update(dt); } }
      const at = here && far < 24 && this.s.screen(p.x, p.y + 1.95, p.z); q.tag.hidden = !at; if (at) { const say = q.until > performance.now() ? `${q.say[0]} ${q.say[1]}` : q.f === DOING.tarung ? "⚔️ Bertarung" : ""; if (q.tag.lastChild.textContent !== say) q.tag.lastChild.textContent = say; if (q.tag.firstChild.textContent !== q.name) q.tag.firstChild.textContent = q.name; q.tag.style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-100%)`; }
    }
  }
  destroy() { this.dead = true; for (const id of [...this.list.keys()]) this.drop(id); }
}
