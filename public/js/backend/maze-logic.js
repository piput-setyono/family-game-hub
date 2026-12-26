// Penilaian Maze Room (murni). Server menghitung jarak LEWAT LORONG, jadi
// menembus tembok atau berpindah seketika tidak pernah menghasilkan poin.
import { CELL, ITEMS, MAZE, MAZE_SCORE, doorOpen } from "../shared/maze.js";

const EVENTS = 24, MAX_AGE = 8000, SLACK = 2.4; // SLACK dalam sel: pembulatan sel + lag
const num = (v) => typeof v === "number" && Number.isFinite(v);

export function initialMaze(slot, mode, startAt) {
  return { score: 0, crystals: 0, lc: 0, lt: startAt, team: mode === "team" ? slot % 2 : null, slot };
}
export function sanitizeMazeEvents(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, EVENTS).filter((e) => e && num(e.t)).map((e) => {
    const t = Math.round(e.t);
    if (["i", "d", "t"].includes(e.k) && typeof e.id === "string" && /^[mdtp]\d{1,4}$/.test(e.id)) return { k: e.k, id: e.id, t };
    if (e.k === "x") return { k: "x", t };
    if (e.k === "u" && typeof e.item === "string" && Object.hasOwn(ITEMS, e.item) && ITEMS[e.item].use) return { k: "u", item: e.item, t };
    return null;
  }).filter(Boolean).sort((a, b) => a.t - b.t);
}
const tagOf = (e) => (e.k === "x" ? "exit" : e.k === "u" ? `use:${e.item}` : e.id);

function goal(me, name) {
  me.goals ??= {};
  if (me.goals[name]) return;
  me.goals[name] = true; me.score += MAZE_SCORE.goal;
}
function dropFrom(me, item) { const i = me.bag.indexOf(item); if (i < 0) return false; me.bag.splice(i, 1); return true; }

/** ctx: { race, maze, mode, positions: {uid:{x,z,t}}, online: Set, now } */
export function applyMazeEvents(live, uid, events, ctx) {
  const { race, maze, mode, positions, now } = ctx, accepted = [], rejected = [], me = live?.scores?.[uid];
  if (!me) return { live, accepted, rejected };
  live.taken ??= {}; live.doors ??= {}; live.fx ??= {}; live.traps ??= {}; me.bag ??= []; me.score ??= 0; me.crystals ??= 0;
  const active = (id, type, t) => (live.fx[id]?.[type] ?? 0) > t;

  for (const e of events) {
    const fail = (why) => rejected.push({ id: tagOf(e), why });
    if (e.t < race.startAt || e.t > race.endAt || e.t > now + 400 || e.t < now - MAX_AGE) { fail("time"); continue; }
    if (e.t < me.lt) { fail("order"); continue; }
    if (me.out) { fail("out"); continue; }
    const pos = positions[uid];
    if (!pos || !num(pos.x) || !num(pos.z)) { fail("position"); continue; }

    let spot = null, reach = MAZE.PICK;
    if (e.k === "i") spot = maze.items[e.id]; else if (e.k === "d") { spot = maze.doors[e.id]; reach = MAZE.REACH; }
    else if (e.k === "t") spot = maze.traps[e.id] ?? live.traps[e.id]; else if (e.k === "x") spot = { ...maze.exitPoint, cell: maze.exit };
    if (e.k !== "u") {
      if (!spot) { fail("unknown"); continue; }
      const near = (MAZE.MAX_SPEED * Math.abs(pos.t - e.t)) / 1000 + reach + 2.5;
      if (Math.hypot(spot.x - pos.x, spot.z - pos.z) > near) { fail("position"); continue; }
      const cell = spot.cell ?? maze.cellAt(spot.x, spot.z);
      const walk = maze.distances(me.lc, (d) => d.type === "door" || live.doors[d.id]?.open || d.id === e.id);
      const cells = Math.min(walk[cell], e.k === "d" ? walk[maze.next(cell, spot.dir)] : Infinity);
      if ((cells - SLACK) * CELL > (MAZE.MAX_SPEED * (e.t - me.lt)) / 1000) { fail("path"); continue; }
      me.lc = cell;
    }

    if (e.k === "i") {
      const kind = spot.kind;
      if (live.taken[e.id]) { fail("taken"); continue; }
      if (kind !== "crystal" && kind !== "chest" && me.bag.length >= MAZE.BAG) { fail("full"); continue; }
      live.taken[e.id] = uid;
      if (kind === "crystal") { me.crystals++; me.score += mode === "race" ? 2 : MAZE_SCORE.crystal; if (me.crystals === 5) goal(me, "crystals"); }
      else if (kind === "chest") { me.score += MAZE_SCORE.chest; goal(me, "chest"); }
      else { me.bag.push(kind); if (kind === "key") goal(me, "key"); }
    } else if (e.k === "d") {
      const st = (live.doors[e.id] ??= {});
      if (doorOpen(spot, st, e.t)) { fail("open"); continue; }
      if (st.lock > e.t || spot.type === "locked") {
        if (!dropFrom(me, "key")) { fail("key"); continue; }
        st.lock = null;
      }
      if (spot.type === "door") st.until = e.t + MAZE.DOOR_MS; else { st.open = true; if (spot.type === "secret") goal(me, "secret"); }
    } else if (e.k === "t") {
      const placed = live.traps[e.id];
      if (placed && (placed.by === uid || (me.team != null && live.scores[placed.by]?.team === me.team))) { fail("own"); continue; }
      if (active(uid, "stuck", e.t) || (live.fx[uid]?.trapImmune ?? 0) > e.t) { fail("immune"); continue; }
      const fx = (live.fx[uid] ??= {});
      if (active(uid, "shield", e.t)) fx.shield = null;
      else { fx.stuck = e.t + ITEMS.trap.ms; me.score = Math.max(0, me.score + MAZE_SCORE.trap); if (placed && live.scores[placed.by]) live.scores[placed.by].score += 10; }
      fx.trapImmune = e.t + ITEMS.trap.ms + 2500;
      if (placed) live.traps[e.id] = null;
    } else if (e.k === "x") {
      const rank = Object.values(live.scores).filter((s) => s.out).length, table = mode === "race" ? MAZE_SCORE.race : MAZE_SCORE.exit;
      me.out = rank + 1; me.outAt = e.t; me.score += mode === "treasure" ? 30 : table[Math.min(rank, table.length - 1)]; goal(me, "exit");
    } else {
      const spec = ITEMS[e.item];
      if (!me.bag.includes(e.item)) { fail("bag"); continue; }
      if (spec.use === "door") { fail("door"); continue; }
      if (spec.use === "self") { (live.fx[uid] ??= {})[e.item] = e.t + spec.ms; }
      else if (spec.use === "place") {
        const used = Object.keys(live.traps).length; let n = used; while (live.traps[`p${n}`]) n++;
        live.traps[`p${n}`] = { x: Math.round(pos.x * 100) / 100, z: Math.round(pos.z * 100) / 100, by: uid };
      } else if (spec.use === "lock") {
        const door = Object.values(maze.doors).filter((d) => d.type === "door").map((d) => [Math.hypot(d.x - pos.x, d.z - pos.z), d]).sort((a, b) => a[0] - b[0])[0];
        if (!door) { fail("target"); continue; }
        live.doors[door[1].id] = { until: 0, lock: e.t + spec.ms };
      } else {
        const foes = Object.entries(live.scores).filter(([id, s]) => id !== uid && !s.out && positions[id] && ctx.online.has(id) && (me.team == null || s.team !== me.team) && (live.fx[id]?.immune ?? 0) <= e.t);
        if (!foes.length) { fail("target"); continue; }
        const [id] = foes.sort((a, b) => Math.hypot(positions[a[0]].x - pos.x, positions[a[0]].z - pos.z) - Math.hypot(positions[b[0]].x - pos.x, positions[b[0]].z - pos.z))[0];
        const fx = (live.fx[id] ??= {});
        if (active(id, "shield", e.t)) { fx.shield = null; live.last = { type: "blocked", from: uid, to: id, t: e.t }; }
        else { fx[e.item] = e.t + spec.ms; fx.immune = e.t + spec.ms + MAZE.IMMUNE_MS; live.last = { type: e.item, from: uid, to: id, t: e.t }; }
      }
      dropFrom(me, e.item);
    }
    me.lt = e.t;
    accepted.push(tagOf(e));
  }
  return { live, accepted, rejected };
}

export const everyoneOut = (live, online) => Object.entries(live?.scores ?? {}).filter(([id]) => online(id)).every(([, s]) => s.out);

export function mazeResults(players, live, mode) {
  const rows = Object.entries(players ?? {}).filter(([id]) => live?.scores?.[id]).map(([uid, p]) => ({ uid, name: p.name, char: p.char, ...live.scores[uid] }));
  const team = [0, 0]; if (mode === "team") rows.forEach((r) => { team[r.team ?? 0] += r.score; });
  return rows.sort((a, b) => (mode === "team" ? team[b.team] - team[a.team] || (a.team ?? 0) - (b.team ?? 0) : 0) || (mode === "race" ? (a.out ?? 99) - (b.out ?? 99) : 0) || b.score - a.score || (a.out ?? 99) - (b.out ?? 99) || b.crystals - a.crystals)
    .map((r, i) => ({ uid: r.uid, name: r.name, char: r.char, score: r.score, rank: mode === "team" ? (team[r.team] === Math.max(...team) ? 1 : 2) : i + 1, crystals: r.crystals ?? 0, out: r.out ?? 0, goals: Object.keys(r.goals ?? {}).length, ...(mode === "team" ? { team: r.team, teamScore: team[r.team] } : {}) }));
}
