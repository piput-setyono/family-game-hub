// Fungsi murni untuk room, giliran, dan statistik (diuji di Node).
export const isOnline = (room, uid) => room.presence?.[uid]?.online === true;
export const offlineFor = (room, uid, now) => (isOnline(room, uid) ? 0 : now - (room.presence?.[uid]?.at ?? 0));

/** Host pengganti: pemain online yang paling awal bergabung. */
export function pickNextHost(room, excludeUid) {
  return Object.entries(room.players ?? {})
    .filter(([id]) => id !== excludeUid && isOnline(room, id))
    .sort((a, b) => a[1].joinedAt - b[1].joinedAt)[0]?.[0] ?? null;
}

/** Penanya berikutnya: pemain online yang belum selesai, bergiliran sesuai urutan bergabung. */
export function nextAsker(players, live, isOn, after, n) {
  const ids = Object.keys(live.scores).filter((id) => players[id]).sort((a, b) => players[a].joinedAt - players[b].joinedAt || (a < b ? -1 : 1));
  const from = ids.indexOf(after);
  for (let i = 1; i <= ids.length; i++) { const id = ids[(from + i + ids.length) % ids.length]; if (isOn(id) && live.scores[id].a !== n) return id; }
  return null;
}

const add = (o, k, v) => { o[k] = (o[k] ?? 0) + v; };
/** Tambahkan satu hasil ke ringkasan (dipakai untuk profil maupun klasemen room). */
export function mergeStats(cur, game, r) {
  const s = { games: 0, wins: 0, points: 0, ...(cur ?? {}) }, g = { games: 0, wins: 0, points: 0, best: 0, ...(s.by?.[game] ?? {}) };
  for (const o of [s, g]) { add(o, "games", 1); add(o, "wins", r.win ? 1 : 0); add(o, "points", r.pts); }
  g.best = Math.max(g.best, r.score);
  return { ...s, name: r.name, char: r.char, by: { ...(s.by ?? {}), [game]: g } };
}
