// Sesi untuk game berbasis skor atau bertahan (Sky Fighter, Hero Arena, Crazy Runner eliminasi).
import { $, mmss } from "../../ui/dom.js";
import { Session3D, TEAM_NAMES, colorOf } from "./session3d.js";

export class ArcadeSession extends Session3D {
  /** Skor lokal; dikirim paling sering tiap 0,7 detik. */
  score(add) { const s = (this.sum ??= { score: 0, ...Object.fromEntries(Object.entries(this.mine ?? {}).filter(([k, v]) => typeof v === "number" && !["slot", "team", "out"].includes(k))) }); for (const [k, v] of Object.entries(add)) s[k] = Math.max(0, (s[k] ?? 0) + v); this.dirty = true; }
  tick() { if (this.dirty && performance.now() - (this.sentAt ?? 0) > 700) { this.sentAt = performance.now(); this.dirty = false; this.report({ ...this.sum }); } super.tick(); }
  eliminate(text) { if (this.outAt) return; this.outAt = Math.round(this.now()); this.scene.finished = true; this.dirty = false; this.report({ ...(this.sum ?? {}), out: this.outAt }); this.engine.audio.play("finish"); this.msg(text, 3000, true); }
  ready(s, live) { if (live.out) { this.outAt = live.out; s.finished = true; } }
  rows() {
    const { players } = this.room.data; return Object.entries(this.live.scores ?? {}).filter(([id]) => players[id]).map(([id, v]) => { const me = id === this.uid, x = me && this.sum ? { ...v, ...this.sum } : v; return { ...x, id, me, name: players[id].name, color: colorOf(v), out: me ? this.outAt ?? v.out : v.out, score: x.score ?? 0 }; });
  }
  hud(now) {
    const rows = this.rows(), team = rows.some((r) => r.team !== undefined), left = Math.ceil((this.race.endAt - Math.max(now, this.race.startAt)) / 1000), T = [0, 1].map((t) => rows.filter((r) => r.team === t).reduce((a, r) => a + r.score, 0)); this.time(mmss(Math.max(0, left) * 1000), left <= 15);
    if (left !== this.leftWas) { if (left <= 5 && left > 0 && this.leftWas) this.engine?.audio.play("count"); if (left === 0 && this.leftWas === 1) { this.msg("Waktu habis!", 2500, true); this.engine?.audio.play("finish"); } this.leftWas = left; }
    rows.sort((a, b) => (team ? T[b.team] - T[a.team] || a.team - b.team : 0) || (this.survive ? (b.out ?? Infinity) - (a.out ?? Infinity) || 0 : 0) || b.score - a.score); const me = rows.find((r) => r.me); this.board(rows.map((r) => ({ ...r, note: r.out ? "💤" : this.survive && r.hp !== undefined ? `❤️${r.hp}` : this.survive ? "🏃" : String(r.score) })));
    $("r3Place").textContent = me?.score ?? 0; $("r3Info").textContent = team ? T.map((v, i) => `${TEAM_NAMES[i]} ${v}`).join("  ·  ") : this.info?.(rows) ?? ""; this.stat?.(me, rows);
  }
}
