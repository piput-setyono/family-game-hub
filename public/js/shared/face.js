// Aturan waktu dan penilaian Tebak Wajah, dipakai layar dan logika permainan.
export const FACE = { TILES: 16, STAGES: 5, REVEAL_MS: 7000, START_MS: 4000, GAP_MS: 600, HINT_COST: 0.15, FIRST_BONUS: 0.25, MAX_BANK: 60, TURN_MS: 15000, TRIES: 3, WRONG: 10 };
// Kapan (bagian dari durasi) tiap tahap foto dibuka.
const REVEAL = { easy: [0, 0.1, 0.25, 0.4, 0.55], medium: [0, 0.18, 0.36, 0.55, 0.75], hard: [0, 0.25, 0.5, 0.7, 0.88] };
export const PUZZLE_COUNT = [2, 5, 8, 12, 16];

/** Waktu server saat langkah berikutnya boleh dijalankan. */
export function nextDue(face, difficulty, everyoneAnswered) {
  if (face.phase === "reveal") return face.until;
  if (everyoneAnswered) return 0;
  if (face.seed) return Math.min(face.endAt, face.turnEnds); // mode kartun: giliran bertanya
  const next = (face.stage ?? 0) + 1;
  return next < FACE.STAGES ? Math.min(face.endAt, face.startAt + REVEAL[difficulty][next] * (face.endAt - face.startAt)) : face.endAt;
}

export const normalize = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ")
  .replace(/\b(ir|dr|prof|kh|ki|raden|rd|r|ra|h|hj|sir|bung|jenderal|sultan|pangeran|tuan)\b/g, " ").replace(/\s+/g, " ").trim();

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
/** Benar bila cocok dengan nama atau alias; salah ketik kecil dimaafkan. */
export function isCorrect(guess, q) {
  const g = normalize(guess).replace(/ /g, "");
  if (g.length < 2) return false;
  return [q.answer, ...(q.aliases ?? [])].some((a) => {
    const n = normalize(a).replace(/ /g, "") || String(a).toLowerCase();
    const slack = n.length >= 10 ? 2 : n.length >= 5 ? 1 : 0;
    return g === n || (Math.abs(g.length - n.length) <= slack && distance(g, n) <= slack);
  });
}
export function answerPoints({ points, startAt, endAt, now, hints, first }) {
  const left = Math.max(0, Math.min(1, (endAt - now) / (endAt - startAt)));
  const base = Math.max(10, Math.round(points * (0.5 + 0.5 * left)) - hints * Math.round(points * FACE.HINT_COST));
  return base + (first ? Math.round(points * FACE.FIRST_BONUS) : 0);
}
