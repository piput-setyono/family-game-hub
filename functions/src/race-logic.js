// Logika murni (tanpa Firebase) supaya mudah diuji: memeriksa klaim pemain dan
// menghitung skor. Semua angka skor hanya berasal dari berkas ini.
import { ITEM, PHYSICS, RACE, SCORE, MISSION_TYPES } from "../shared/config.js";
import { CHECKPOINTS, CHECKPOINT_RADIUS } from "../shared/track.js";

export const MAX_EVENTS = 24;
const TRAVEL_SLACK = 110; // toleransi jarak (px): radius ambil + lag jaringan
const MAX_AGE_MS = 8000; // klaim paling lama yang masih diterima setelah sinyal putus
const finite = (n) => typeof n === "number" && Number.isFinite(n);

export function initialScore(spawn, startAt) {
  return { score: 0, coins: 0, gems: 0, laps: 0, cp: 0, mission: false, lx: Math.round(spawn.x), ly: Math.round(spawn.y), lt: startAt };
}

export function sanitizeEvents(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_EVENTS)
    .filter((e) => e && typeof e === "object" && finite(e.t))
    .map((e) => (e.k === "i" && typeof e.id === "string" && /^[cg]\d{1,2}$/.test(e.id))
      ? { k: "i", id: e.id, t: Math.round(e.t) }
      : (e.k === "c" && Number.isInteger(e.n) && e.n >= 0 && e.n < CHECKPOINTS.length)
        ? { k: "c", n: e.n, t: Math.round(e.t) } : null)
    .filter(Boolean)
    .sort((a, b) => a.t - b.t);
}

export const isMissionDone = (mission, me) =>
  !!mission && !!MISSION_TYPES[mission.type] && (me[mission.type] ?? 0) >= mission.target;

/**
 * Terapkan klaim seorang pemain ke `live` (papan skor + status item).
 * `pos` = posisi terakhir pemain di RTDB, yang sudah dibatasi kecepatannya oleh security rules.
 */
export function applyEvents(live, uid, events, { race, items, mission, pos, now }) {
  const accepted = [], rejected = [];
  const me = live?.scores?.[uid];
  if (!me) return { live, accepted, rejected };
  live.items ??= {};
  for (const [id, it] of Object.entries(live.items)) if (it.until <= now - MAX_AGE_MS) delete live.items[id];

  for (const e of events) {
    const target = e.k === "i" ? items[e.id] : CHECKPOINTS[e.n];
    const radius = e.k === "i" ? ITEM.PICKUP_RADIUS : CHECKPOINT_RADIUS;
    const tag = e.k === "i" ? e.id : `cp${e.n}`;
    const fail = (why) => rejected.push({ id: tag, why });
    if (!target) { fail("unknown"); continue; }
    if (e.t < race.startAt || e.t > race.endAt || e.t > now + 400 || e.t < now - MAX_AGE_MS) { fail("time"); continue; }
    if (e.t < me.lt) { fail("order"); continue; }
    // 1) Mustahil berpindah lebih cepat dari kart tercepat sejak klaim sah terakhir.
    const reach = (PHYSICS.MAX_SPEED * (e.t - me.lt)) / 1000 + radius + TRAVEL_SLACK;
    if (Math.hypot(target.x - me.lx, target.y - me.ly) > reach) { fail("speed"); continue; }
    // 2) Harus cocok dengan posisi yang dilaporkan pemain ke RTDB.
    if (!pos || !finite(pos.x) || !finite(pos.y) || !finite(pos.t)) { fail("position"); continue; }
    const near = (PHYSICS.MAX_SPEED * Math.abs(pos.t - e.t)) / 1000 + radius + TRAVEL_SLACK;
    if (Math.hypot(target.x - pos.x, target.y - pos.y) > near) { fail("position"); continue; }

    if (e.k === "i") {
      const cur = live.items[e.id];
      if (cur && e.t < cur.until) { fail("taken"); continue; }
      live.items[e.id] = { by: uid, until: e.t + ITEM.RESPAWN_MS };
      if (target.kind === "gem") { me.gems++; me.score += SCORE.GEM; } else { me.coins++; me.score += SCORE.COIN; }
    } else {
      if (e.n !== (me.cp + 1) % CHECKPOINTS.length) { fail("sequence"); continue; }
      me.cp = e.n;
      if (e.n === 0) { me.laps++; me.score += SCORE.LAP; }
    }
    me.lx = target.x; me.ly = target.y; me.lt = e.t;
    if (!me.mission && isMissionDone(mission, me)) { me.mission = true; me.score += SCORE.MISSION; }
    accepted.push(tag);
  }
  return { live, accepted, rejected };
}

// Urutan: skor, lalu putaran, checkpoint, kristal; terakhir siapa yang lebih dulu mencapainya.
export function computeResults(players, live) {
  return Object.entries(players ?? {})
    .filter(([uid]) => live?.scores?.[uid])
    .map(([uid, p]) => ({ uid, name: p.name, char: p.char, ...pick(live.scores[uid]), lt: live.scores[uid].lt ?? 0 }))
    .sort((a, b) => b.score - a.score || b.laps - a.laps || b.cp - a.cp || b.gems - a.gems || a.lt - b.lt)
    .map(({ lt, cp, ...r }, i) => ({ ...r, rank: i + 1 }));
}
const pick = (s) => ({ score: s.score | 0, coins: s.coins | 0, gems: s.gems | 0, laps: s.laps | 0, cp: s.cp | 0, mission: !!s.mission });

export const canFinish = (race, now) => now >= race.endAt + RACE.GRACE_MS;
