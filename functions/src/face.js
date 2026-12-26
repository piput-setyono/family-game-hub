// Tebak Wajah. Jawaban dan foto utuh berada di secret/{code}, yang tidak bisa dibaca klien;
// klien hanya menerima bagian foto yang memang sudah waktunya dibuka.
import { randomInt } from "node:crypto";
import { getDatabase } from "firebase-admin/database";
import { defineSecret, defineString } from "firebase-functions/params";
import { CATEGORIES } from "../shared/games.js";
import { FACE, PUZZLE_COUNT, answerPoints, isCorrect, nextDue } from "../shared/face.js";
import { BOARD, QUESTIONS, makeBoard } from "../shared/cartoon.js";
import { STARTER } from "../shared/faces-starter.js";
import { callable, fail, roomCode } from "./guard.js";
import { cleanImage, cleanQuestion, faceResults } from "./face-logic.js";
import { callGemini } from "./gemini.js";
import { closeMatch } from "./match.js";

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY"), GEMINI_MODELS = defineString("GEMINI_MODELS");
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export async function setupFace(code, hostId, active, options) {
  const db = getDatabase(), startAt = Date.now() + FACE.START_MS, scores = Object.fromEntries(active.map(([id]) => [id, { score: 0, correct: 0, fast: 0 }]));
  const first = { live: { scores }, face: { n: -1, total: options.rounds, step: 0, phase: "reveal", until: startAt } };
  if (options.mode === "kartun") {
    await db.ref(`secret/${code}`).set({ qs: Array.from({ length: options.rounds }, () => ({ seed: randomInt(1, 2 ** 31), pick: randomInt(BOARD) })) });
    return first;
  }
  const bank = Object.entries((await db.ref(`banks/${hostId}/items`).get()).val() ?? {});
  let qs = bank.filter(([, q]) => options.category === "semua" || q.cat === options.category).sort((a, b) => a[1].at - b[1].at);
  if (!qs.length) fail("failed-precondition", "Bank soalmu belum punya foto untuk kategori ini. Buka Bank soal dulu.");
  if (options.order === "acak") qs = shuffle(qs);
  qs = qs.slice(0, options.rounds).map(([id, q]) => ({ ...q, id, order: shuffle([...Array(FACE.TILES).keys()]) }));
  const imgs = await Promise.all(qs.map((q) => db.ref(`banks/${hostId}/img/${q.id}`).get()));
  await db.ref(`secret/${code}`).set({ qs, img: imgs.map((s) => s.val()) });
  first.face.total = qs.length;
  return first;
}

function visible(face, q, img, stage, mode) {
  if (mode === "puzzle") { const n = PUZZLE_COUNT[stage]; return { low: null, tiles: Object.fromEntries(q.order.slice(0, n).map((i) => [`t${i}`, img.tiles[i]])) }; }
  return stage < FACE.STAGES - 1 ? { low: img.low[stage], tiles: null } : { low: null, tiles: all(img) };
}
const all = (img) => Object.fromEntries(img.tiles.map((t, i) => [`t${i}`, t]));

/** Penanya berikutnya: pemain online yang belum selesai, bergiliran sesuai urutan bergabung. */
export function nextAsker(players, live, isOn, after, n) {
  const ids = Object.keys(live.scores).filter((id) => players[id]).sort((a, b) => players[a].joinedAt - players[b].joinedAt || (a < b ? -1 : 1));
  const from = ids.indexOf(after);
  for (let i = 1; i <= ids.length; i++) { const id = ids[(from + i + ids.length) % ids.length]; if (isOn(id) && live.scores[id].a !== n) return id; }
  return null;
}

/** Memajukan permainan satu langkah. Aman dipanggil banyak HP sekaligus. */
export const faceTick = callable({ name: "tick", perMinute: 90 }, async (data, uid) => {
  const code = roomCode(data), db = getDatabase(), ref = db.ref(`rooms/${code}`);
  const [meta, face, live, players, presence, options] = (await Promise.all(["meta", "face", "live", "players", "presence", "options"].map((p) => ref.child(p).get()))).map((s) => s.val());
  if (!players?.[uid]) fail("permission-denied", "Kamu bukan anggota room ini.");
  if (meta.status !== "racing" || !face || data.step !== face.step) return { ok: false };
  const online = Object.keys(live.scores).filter((id) => players[id] && presence?.[id]?.online);
  const done = face.phase === "play" && online.length > 0 && online.every((id) => live.scores[id].a === face.n);
  const now = Date.now();
  if (now + 120 < nextDue(face, options.difficulty, done)) return { ok: false };
  const lock = await ref.child("face/step").transaction((s) => (s === null || s === face.step ? face.step + 1 : undefined));
  if (!lock.committed) return { ok: false };

  const kartun = options.mode === "kartun", isOn = (id) => presence?.[id]?.online === true;
  const secret = async (n) => (await db.ref(`secret/${code}/qs/${n}`).get()).val();
  if (kartun && face.phase === "play") {
    if (done || now + 120 >= face.endAt) { const q = await secret(face.n); await ref.child("face").update({ phase: "reveal", until: now + FACE.REVEAL_MS, pick: q.pick, answer: makeBoard(q.seed)[q.pick].name, turn: null }); }
    else await ref.child("face").update({ turn: nextAsker(players, live, isOn, face.turn, face.n), turnEnds: now + FACE.TURN_MS }); // kehabisan waktu bertanya
  } else if (kartun && face.n + 1 < face.total) {
    const n = face.n + 1, q = await secret(n), startAt = now + FACE.GAP_MS, ids = Object.keys(live.scores).filter((id) => players[id]).sort((a, b) => players[a].joinedAt - players[b].joinedAt);
    await ref.update({ face: { n, total: face.total, step: face.step + 1, phase: "play", seed: q.seed, startAt, endAt: startAt + options.seconds * 1000, clues: options.hints, turn: nextAsker(players, live, isOn, ids[(n - 1 + ids.length) % ids.length], n), turnEnds: startAt + FACE.TURN_MS }, "live/first": null });
  } else if (face.phase === "play" && (done || now + 120 >= face.endAt)) { // buka jawaban
    const [q, img] = (await Promise.all([db.ref(`secret/${code}/qs/${face.n}`).get(), db.ref(`secret/${code}/img/${face.n}`).get()])).map((s) => s.val());
    await ref.child("face").update({ phase: "reveal", until: now + FACE.REVEAL_MS, answer: q.answer, explain: q.explain ?? "", credit: q.credit ?? "", low: null, tiles: all(img) });
  } else if (face.phase === "play") { // foto lebih jelas
    const stage = face.stage + 1, [q, img] = (await Promise.all([db.ref(`secret/${code}/qs/${face.n}`).get(), db.ref(`secret/${code}/img/${face.n}`).get()])).map((s) => s.val());
    await ref.child("face").update({ stage, ...visible(face, q, img, stage, options.mode) });
  } else if (face.n + 1 < face.total) { // ronde berikutnya
    const n = face.n + 1, [q, img] = (await Promise.all([db.ref(`secret/${code}/qs/${n}`).get(), db.ref(`secret/${code}/img/${n}`).get()])).map((s) => s.val());
    const startAt = now + FACE.GAP_MS;
    await ref.update({ face: { n, total: face.total, step: face.step + 1, phase: "play", stage: 0, startAt, endAt: startAt + options.seconds * 1000, cat: q.cat, clues: Math.min(options.hints, q.clues?.length ?? 0), ...visible(face, q, img, 0, options.mode) }, "live/first": null });
  } else await finishFace(code, ref);
  return { ok: true };
});

export async function finishFace(code, ref) {
  const room = (await ref.get()).val();
  await closeMatch(ref, room, faceResults(room.players, room.live), { face: null });
  await getDatabase().ref(`secret/${code}`).remove();
}

async function playing(data, uid) {
  const code = roomCode(data), db = getDatabase(), ref = db.ref(`rooms/${code}`);
  const [status, face, options, me] = (await Promise.all(["meta/status", "face", "options", `live/scores/${uid}`].map((p) => ref.child(p).get()))).map((s) => s.val());
  if (!me) fail("permission-denied", "Kamu tidak ikut ronde ini.");
  if (status !== "racing" || face?.phase !== "play" || data.n !== face.n) fail("failed-precondition", "Ronde ini sudah selesai.");
  const q = (await db.ref(`secret/${code}/qs/${face.n}`).get()).val();
  return { ref, face, options, me, q };
}

export const faceAnswer = callable({ name: "answer", perMinute: 40 }, async (data, uid) => {
  const now = Date.now(), { ref, face, options, me, q } = await playing(data, uid);
  if (now < face.startAt - FACE.GAP_MS - 200 || now > face.endAt + 400) fail("failed-precondition", "Waktu ronde ini sudah habis.");
  if (me.a === face.n) return { correct: true, points: 0 };
  if (face.seed && data.pick !== q.pick) {
    if (!Number.isInteger(data.pick) || data.pick < 0 || data.pick >= BOARD) fail("invalid-argument", "Pilih salah satu wajah.");
    let left = 0; // tebakan salah: poin berkurang dan kesempatan terbatas
    await ref.child(`live/scores/${uid}`).transaction((s) => {
      if (s === null) return null;
      const w = (s.wn === face.n ? s.w ?? 0 : 0) + 1; left = Math.max(0, FACE.TRIES - w);
      return { ...s, wn: face.n, w, score: Math.max(0, (s.score ?? 0) - FACE.WRONG), ...(left ? {} : { a: face.n, gain: 0 }) };
    });
    return { correct: false, left };
  }
  if (!face.seed && (typeof data.text !== "string" || !isCorrect(data.text.slice(0, 60), q))) return { correct: false };
  let points = 0, first = false;
  await ref.child("live").transaction((live) => {
    if (live === null) return null;
    const s = live.scores?.[uid]; if (!s || s.a === face.n) return live;
    first = live.first === undefined || live.first === null;
    points = answerPoints({ points: options.points, startAt: face.startAt, endAt: face.endAt, now, hints: s.hn === face.n ? s.h ?? 0 : 0, first });
    if (first) live.first = uid;
    Object.assign(s, { score: (s.score ?? 0) + points, correct: (s.correct ?? 0) + 1, fast: (s.fast ?? 0) + (first ? 1 : 0), a: face.n, gain: points, lt: now });
    return live;
  });
  return { correct: true, points, first };
});

export const faceHint = callable({ name: "hint", perMinute: 20 }, async (data, uid) => {
  const { ref, face, me, q } = await playing(data, uid);
  if (me.a === face.n) fail("failed-precondition", "Kamu sudah menjawab benar.");
  let h = 0;
  const res = await ref.child(`live/scores/${uid}`).transaction((s) => {
    if (s === null) return null;
    h = s.hn === face.n ? s.h ?? 0 : 0;
    if (h >= face.clues) return undefined;
    return { ...s, hn: face.n, h: h + 1 };
  });
  if (!res.committed) fail("failed-precondition", "Petunjuk sudah habis.");
  if (face.seed) { // ciri yang belum pernah ditanyakan
    const me = makeBoard(face.seed)[q.pick], yes = Object.keys(QUESTIONS).filter((k) => !face.asked?.[k] && QUESTIONS[k].test(me));
    return { clue: yes.length ? `Tokohnya ${QUESTIONS[yes[(q.pick + h * 7) % yes.length]].ask}.` : "Semua cirinya sudah terjawab.", left: face.clues - h - 1 };
  }
  return { clue: q.clues[h], left: face.clues - h - 1 };
});

/** Mode kartun: pemain yang mendapat giliran bertanya; server yang menjawab ya/tidak. */
export const faceAsk = callable({ name: "ask", perMinute: 40 }, async (data, uid) => {
  const { ref, face, q } = await playing(data, uid), now = Date.now();
  if (!face.seed || typeof data.q !== "string" || !Object.hasOwn(QUESTIONS, data.q)) fail("invalid-argument", "Pertanyaan tidak dikenal.");
  if (face.turn !== uid) fail("failed-precondition", "Bukan giliranmu bertanya.");
  if (face.asked?.[data.q]) fail("failed-precondition", "Itu sudah ditanyakan.");
  if (now < face.startAt - FACE.GAP_MS - 200 || now > face.endAt) fail("failed-precondition", "Waktu ronde ini sudah habis.");
  const lock = await ref.child("face/step").transaction((s) => (s === null || s === face.step ? face.step + 1 : undefined));
  if (!lock.committed) fail("failed-precondition", "Giliranmu baru saja lewat.");
  const [players, live, presence] = (await Promise.all(["players", "live", "presence"].map((p) => ref.child(p).get()))).map((s) => s.val());
  const yes = !!QUESTIONS[data.q].test(makeBoard(face.seed)[q.pick]);
  await ref.child("face").update({ [`asked/${data.q}`]: { q: data.q, by: uid, yes, t: now }, last: data.q, turn: nextAsker(players, live, (id) => presence?.[id]?.online === true, uid, face.n), turnEnds: now + FACE.TURN_MS });
  return { yes };
});

// ---- Bank soal ---------------------------------------------------------------
export const saveQuestion = callable({ name: "saveQ", perMinute: 40 }, async (data, uid) => {
  const q = cleanQuestion(data.question), db = getDatabase(), items = db.ref(`banks/${uid}/items`);
  if (!q) fail("invalid-argument", "Isi nama tokoh dengan benar.");
  const old = typeof data.id === "string" && /^[A-Za-z0-9_-]{5,30}$/.test(data.id) ? (await items.child(data.id).get()).val() : null;
  const img = data.image ? cleanImage(data.image) : null;
  if (!img && (!old || data.image)) fail("invalid-argument", "Foto belum ada atau formatnya tidak didukung.");
  if (!old && (await items.get()).numChildren() >= FACE.MAX_BANK) fail("resource-exhausted", `Bank soal maksimal ${FACE.MAX_BANK} foto.`);
  const id = old ? data.id : items.push().key;
  await db.ref(`banks/${uid}`).update({ [`items/${id}`]: { ...q, thumb: img ? img.low[FACE.STAGES - 2] : old.thumb, at: old?.at ?? Date.now() }, ...(img ? { [`img/${id}`]: img } : {}) });
  return { id };
});
export const deleteQuestion = callable({ name: "delQ", perMinute: 60 }, async (data, uid) => {
  if (typeof data.id !== "string" || !/^[A-Za-z0-9_-]{5,30}$/.test(data.id)) fail("invalid-argument", "Soal tidak dikenal.");
  await getDatabase().ref(`banks/${uid}`).update({ [`items/${data.id}`]: null, [`img/${data.id}`]: null });
  return { ok: true };
});

/** Usulan soal (tanpa foto): dari Gemini, atau daftar bawaan bila AI tidak tersedia. */
export const draftQuestions = callable({ name: "draft", perMinute: 6, secrets: [GEMINI_API_KEY], timeoutSeconds: 60 }, async (data) => {
  const cat = Object.hasOwn(STARTER, data.cat) ? data.cat : null, name = typeof data.name === "string" ? data.name.replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40) : "";
  if (!cat && name.length < 2) fail("invalid-argument", "Pilih kategori atau tulis nama tokoh.");
  const item = { type: "OBJECT", required: ["answer", "aliases", "clues", "explain"], properties: { answer: { type: "STRING" }, aliases: { type: "ARRAY", items: { type: "STRING" } }, clues: { type: "ARRAY", items: { type: "STRING" } }, explain: { type: "STRING" } } };
  const ask = name ? `Buat satu soal untuk tokoh bernama "${name}".` : `Buat 8 soal berbeda untuk kategori "${CATEGORIES[cat]}". Variasi: ${Math.random().toString(36).slice(2, 7)}.`;
  const got = await callGemini({
    apiKey: GEMINI_API_KEY.value(), models: GEMINI_MODELS.value().split(",").map((m) => m.trim()).filter(Boolean), timeoutMs: 15000,
    system: "Kamu menyusun kuis tebak tokoh untuk keluarga dan sekolah. Bahasa Indonesia. Hanya tokoh nyata yang terkenal dan fakta yang kamu yakini benar; hindari hal sensitif. Jika tidak mengenal tokohnya, kembalikan daftar kosong.",
    prompt: `${ask} answer: nama umum. aliases: nama lain yang lazim. clues: tepat tiga petunjuk dari sulit ke mudah, tanpa menyebut nama. explain: satu atau dua kalimat penjelasan.`,
    schema: { type: "ARRAY", items: item },
    parse: (v) => { const l = Array.isArray(v) ? v.map((x) => cleanQuestion({ ...x, cat: cat ?? "custom" })).filter((x) => x && x.clues.length) : []; return l.length ? l.slice(0, 8) : null; },
  });
  if (got) return { source: "ai", questions: got };
  if (name) fail("unavailable", "AI belum bisa membantu untuk nama ini. Isi petunjuknya sendiri ya.");
  return { source: "bawaan", questions: STARTER[cat].map((x) => ({ ...x, cat })) };
});
