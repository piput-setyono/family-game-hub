import { randomInt } from "node:crypto";
import { ServerValue } from "firebase-admin/database";
import { MAZE, Maze } from "../shared/maze.js";
import { applyMazeEvents, initialMaze, sanitizeMazeEvents } from "./maze-logic.js";

export function setupMaze(active, options) {
  const seed = randomInt(1, 2 ** 31), startAt = Date.now() + MAZE.COUNTDOWN_MS, maze = new Maze(seed, options.size, options.difficulty);
  const scores = {}, mpos = {};
  active.forEach(([id], slot) => { const p = maze.spawn(slot); scores[id] = initialMaze(slot, options.mode, startAt); mpos[id] = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), a: +p.a.toFixed(2), f: 0, t: ServerValue.TIMESTAMP }; });
  return { race: { seed, startAt, endAt: startAt + options.minutes * 60000 }, live: { scores }, mpos };
}
export async function submitMaze(base, uid, raw, race) {
  const events = sanitizeMazeEvents(raw);
  if (!events.length) return { accepted: [], rejected: [] };
  const [options, positions, presence] = (await Promise.all(["options", "mpos", "presence"].map((p) => base.child(p).get()))).map((s) => s.val() ?? {});
  const maze = new Maze(race.seed, options.size, options.difficulty), online = new Set(Object.keys(presence).filter((id) => presence[id].online)), now = Date.now();
  let out = { accepted: [], rejected: [] };
  await base.child("live").transaction((live) => { if (live === null) return null; out = applyMazeEvents(live, uid, events, { race, maze, mode: options.mode, positions, online, now }); return out.live; });
  return { accepted: out.accepted, rejected: out.rejected };
}
