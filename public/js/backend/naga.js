// Selamatkan Naga Kecil: aksi tim, hasil, dan rekor waktu.
import { NAGA, applyNaga, assignRoles, nagaPlan, stars, startNaga, totalMs } from "../shared/naga.js";
import { TIMESTAMP, fail, randomInt, ref, roomCode, serverNow } from "./db.js";
import { closeMatch } from "./match.js";

export function setupNaga(active, options) {
  const roles = assignRoles(active.map(([id, p]) => ({ id, role: p.role })));
  return { live: { scores: Object.fromEntries(active.map(([id]) => [id, { score: 0 }])), naga: startNaga(roles, randomInt(1, 2 ** 31), options, serverNow()) } };
}
export async function nagaAct(data, uid) {
  const room$ = ref(`rooms/${roomCode(data)}`), presence = (await room$.child("presence").val()) ?? {}, online = Object.keys(presence).filter((id) => presence[id].online);
  let ok = false;
  await room$.child("live/naga").transaction((g) => {
    if (g === null) return null;
    ok = applyNaga(g, uid, data.a, { now: serverNow(), online, plan: nagaPlan(g.seed, g.level) });
    return ok ? g : undefined;
  });
  return { ok };
}
export async function finishNaga(room$, room, uid, isHost) {
  const g = room.live.naga, done = !!g.doneAt;
  if (!(done && serverNow() >= g.doneAt + NAGA.END_MS - 1500) && !isHost) fail("permission-denied", "Hanya pengatur yang boleh mengakhiri permainan.");
  const team = Object.keys(g.roles).filter((id) => room.players[id]), ms = totalMs(g), n = team.length, star = done ? stars(ms, g.level) : 0, timed = done && g.clock === "jam";
  const run = { ms, splits: g.splits ?? null, n, level: g.level, done, timed, stars: star };
  if (timed && n >= 2) {
    try {
      const rec$ = ref(`records/naga/${g.level}-${n}`), prev = await rec$.val(); run.best = prev?.ms ?? null;
      if (prev?.ms === ms) run.record = true; // HP lain di tim ini sudah mencatatnya
      else if (!prev || ms < prev.ms) { await rec$.set({ ms, names: team.map((id) => room.players[id].name).join(", "), at: TIMESTAMP }); run.record = true; }
    } catch { /* rekor baru saja dipecahkan tim lain */ }
  }
  const score = [0, 60, 80, 100][star], rows = team.map((id) => ({ uid: id, name: room.players[id].name, char: room.players[id].char, role: g.roles[id], score, rank: 1 }));
  await closeMatch(room$, room, rows, { [`runs/r${room.meta.round}`]: run }, rows.map(() => (n > 1 ? score : 0)));
}
export async function getRecords({ game = "naga" } = {}) {
  return { records: (await ref(`records/${game}`).val()) ?? {} };
}
