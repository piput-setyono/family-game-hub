// Penutupan permainan: hasil, klasemen room, dan profil pemain. Berlaku untuk ketiga game.
import { getDatabase } from "firebase-admin/database";
import { GAME_IDS, matchPoints } from "../shared/games.js";
import { callable, fail } from "./guard.js";

const add = (o, k, v) => { o[k] = (o[k] ?? 0) + v; };

/** Tambahkan satu hasil ke ringkasan (dipakai untuk profil maupun klasemen room). */
export function mergeStats(cur, game, r) {
  const s = { games: 0, wins: 0, points: 0, ...(cur ?? {}) }, g = { games: 0, wins: 0, points: 0, best: 0, ...(s.by?.[game] ?? {}) };
  for (const o of [s, g]) { add(o, "games", 1); add(o, "wins", r.win ? 1 : 0); add(o, "points", r.pts); }
  g.best = Math.max(g.best, r.score);
  return { ...s, name: r.name, char: r.char, by: { ...(s.by ?? {}), [game]: g } };
}

export async function closeMatch(ref, room, rows, extra = {}) {
  const game = room.meta.game ?? "kart", round = room.meta.round;
  const pts = matchPoints(rows), results = rows.map((r, i) => ({ ...r, pts: pts[i], win: rows.length > 1 && r.rank === 1 && r.score > 0 }));
  // Kunci per ronde: walau beberapa HP memanggil bersamaan, poin hanya diberikan sekali.
  const lock = await ref.child("meta/awarded").transaction((v) => (v === round ? undefined : round));
  if (!lock.committed) return;
  const session = { ...(room.session ?? {}) };
  for (const r of results) session[r.uid] = mergeStats(session[r.uid], game, r);
  await ref.update({ results, session, ...extra, "meta/status": "finished" });
  const db = getDatabase(), at = Date.now();
  await Promise.all(results.map((r) => db.ref(`profiles/${r.uid}`).transaction((cur) => ({ ...mergeStats(cur, game, r), at }))));
}

export const getLeaderboard = callable({ name: "board", perMinute: 20 }, async (data, uid) => {
  const game = data.game === "all" || GAME_IDS.includes(data.game) ? data.game : fail("invalid-argument", "Game tidak dikenal.");
  const path = game === "all" ? "points" : `by/${game}/points`, rows = [];
  (await getDatabase().ref("profiles").orderByChild(path).startAt(1).limitToLast(50).get()).forEach((s) => {
    const p = s.val(), v = game === "all" ? p : p.by[game];
    rows.push({ name: p.name, char: p.char, points: v.points, wins: v.wins, games: v.games, best: v.best ?? null, me: s.key === uid }); // UID tidak dikirim ke klien
  });
  return { rows: rows.reverse() };
});
