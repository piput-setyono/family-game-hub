// Validasi soal Tebak Wajah, baik dari host maupun dari AI.
import { CATEGORIES } from "../shared/games.js";
import { FACE, normalize } from "../shared/face.js";
import { hasBadWord } from "./sanitize.js";

const text = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const fine = (s) => !hasBadWord(s) && !/https?:|www\./i.test(s);

export function cleanQuestion(raw) {
  if (!raw || typeof raw !== "object") return null;
  const answer = text(raw.answer, 40);
  if (normalize(answer).length < 2 || !fine(answer)) return null;
  const list = (v, n, max) => (Array.isArray(v) ? v.map((s) => text(s, max)).filter((s) => s && fine(s)).slice(0, n) : []);
  const words = normalize(answer).split(" ").filter((w) => w.length > 3);
  // Petunjuk yang membocorkan jawaban dibuang.
  const clues = list(raw.clues, 6, 120).filter((c) => !words.some((w) => normalize(c).split(" ").includes(w))).slice(0, 3);
  const explain = text(raw.explain, 240);
  return { answer, aliases: list(raw.aliases, 6, 40), clues, explain: fine(explain) ? explain : "", credit: text(raw.credit, 160), cat: Object.hasOwn(CATEGORIES, raw.cat) ? raw.cat : "custom" };
}

const IMG = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const okImg = (s, max) => typeof s === "string" && s.length <= max && IMG.test(s);
export function cleanImage(img) {
  if (!img || !Array.isArray(img.low) || !Array.isArray(img.tiles) || img.low.length !== FACE.STAGES - 1 || img.tiles.length !== FACE.TILES) return null;
  return img.low.every((s) => okImg(s, 9000)) && img.tiles.every((s) => okImg(s, 16000)) ? { low: img.low, tiles: img.tiles } : null;
}

export function faceResults(players, live) {
  return Object.entries(players ?? {}).filter(([id]) => live?.scores?.[id])
    .map(([uid, p]) => ({ uid, name: p.name, char: p.char, score: live.scores[uid].score ?? 0, correct: live.scores[uid].correct ?? 0, fast: live.scores[uid].fast ?? 0, lt: live.scores[uid].lt ?? 0 }))
    .sort((a, b) => b.score - a.score || b.correct - a.correct || b.fast - a.fast || a.lt - b.lt).map(({ lt, ...r }, i) => ({ ...r, rank: i + 1 }));
}
