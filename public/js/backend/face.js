// Tebak Wajah. Jawaban dan foto utuh disimpan terpisah di secret/{code}, supaya tidak ikut
// terkirim ke layar pemain sebelum waktunya.
import { FACE, PUZZLE_COUNT, answerPoints, isCorrect, nextDue } from "../shared/face.js";
import { BOARD, QUESTIONS, makeBoard } from "../shared/cartoon.js";
import { STARTER } from "../shared/faces-starter.js";
import { fail, randomInt, ref, roomCode, serverNow } from "./db.js";
import { cleanImage, cleanQuestion, faceResults } from "./face-logic.js";
import { nextAsker } from "./helpers.js";
import { closeMatch } from "./match.js";

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export async function setupFace(code, hostId, active, options) {
  const startAt = serverNow() + FACE.START_MS, scores = Object.fromEntries(active.map(([id]) => [id, { score: 0, correct: 0, fast: 0 }]));
  const first = { live: { scores }, face: { n: -1, total: options.rounds, step: 0, phase: "reveal", until: startAt } };
  if (options.mode === "kartun") {
    await ref(`secret/${code}`).set({ qs: Array.from({ length: options.rounds }, () => ({ seed: randomInt(1, 2 ** 31), pick: randomInt(BOARD) })) });
    return first;
  }
  const bank = Object.entries((await ref(`banks/${hostId}/items`).get()).val() ?? {});
  let qs = bank.filter(([, q]) => options.category === "semua" || q.cat === options.category).sort((a, b) => a[1].at - b[1].at);
  if (!qs.length) fail("failed-precondition", "Bank soalmu belum punya foto untuk kategori ini. Buka Bank soal dulu.");
  if (options.order === "acak") qs = shuffle(qs);
  qs = qs.slice(0, options.rounds).map(([id, q]) => ({ ...q, id, order: shuffle([...Array(FACE.TILES).keys()]) }));
  const imgs = await Promise.all(qs.map((q) => ref(`banks/${hostId}/img/${q.id}`).get()));
  await ref(`secret/${code}`).set({ qs, img: imgs.map((s) => s.val()) });
  first.face.total = qs.length;
  return first;
}

function visible(face, q, img, stage, mode) {
  if (mode === "puzzle") { const n = PUZZLE_COUNT[stage]; return { low: null, tiles: Object.fromEntries(q.order.slice(0, n).map((i) => [`t${i}`, img.tiles[i]])) }; }
  return stage < FACE.STAGES - 1 ? { low: img.low[stage], tiles: null } : { low: null, tiles: all(img) };
}
const all = (img) => Object.fromEntries(img.tiles.map((t, i) => [`t${i}`, t]));

/** Memajukan permainan satu langkah. Aman dipanggil banyak HP sekaligus. */
export async function faceTick(data, uid) {
  const code = roomCode(data), room$ = ref(`rooms/${code}`);
  const [meta, face, live, players, presence, options] = (await Promise.all(["meta", "face", "live", "players", "presence", "options"].map((p) => room$.child(p).get()))).map((s) => s.val());
  if (!players?.[uid]) fail("permission-denied", "Kamu bukan anggota room ini.");
  if (meta.status !== "racing" || !face || data.step !== face.step) return { ok: false };
  const online = Object.keys(live.scores).filter((id) => players[id] && presence?.[id]?.online);
  const done = face.phase === "play" && online.length > 0 && online.every((id) => live.scores[id].a === face.n);
  const now = serverNow();
  if (now + 120 < nextDue(face, options.difficulty, done)) return { ok: false };
  const lock = await room$.child("face/step").transaction((s) => (s === null || s === face.step ? face.step + 1 : undefined));
  if (!lock.committed) return { ok: false };

  const kartun = options.mode === "kartun", isOn = (id) => presence?.[id]?.online === true;
  const secret = async (n) => (await ref(`secret/${code}/qs/${n}`).get()).val();
  if (kartun && face.phase === "play") {
    if (done || now + 120 >= face.endAt) { const q = await secret(face.n); await room$.child("face").update({ phase: "reveal", until: now + FACE.REVEAL_MS, pick: q.pick, answer: makeBoard(q.seed)[q.pick].name, turn: null }); }
    else await room$.child("face").update({ turn: nextAsker(players, live, isOn, face.turn, face.n), turnEnds: now + FACE.TURN_MS }); // kehabisan waktu bertanya
  } else if (kartun && face.n + 1 < face.total) {
    const n = face.n + 1, q = await secret(n), startAt = now + FACE.GAP_MS, ids = Object.keys(live.scores).filter((id) => players[id]).sort((a, b) => players[a].joinedAt - players[b].joinedAt);
    await room$.update({ face: { n, total: face.total, step: face.step + 1, phase: "play", seed: q.seed, startAt, endAt: startAt + options.seconds * 1000, clues: options.hints, turn: nextAsker(players, live, isOn, ids[(n - 1 + ids.length) % ids.length], n), turnEnds: startAt + FACE.TURN_MS }, "live/first": null });
  } else if (face.phase === "play" && (done || now + 120 >= face.endAt)) { // buka jawaban
    const [q, img] = (await Promise.all([ref(`secret/${code}/qs/${face.n}`).get(), ref(`secret/${code}/img/${face.n}`).get()])).map((s) => s.val());
    await room$.child("face").update({ phase: "reveal", until: now + FACE.REVEAL_MS, answer: q.answer, explain: q.explain ?? "", credit: q.credit ?? "", low: null, tiles: all(img) });
  } else if (face.phase === "play") { // foto lebih jelas
    const stage = face.stage + 1, [q, img] = (await Promise.all([ref(`secret/${code}/qs/${face.n}`).get(), ref(`secret/${code}/img/${face.n}`).get()])).map((s) => s.val());
    await room$.child("face").update({ stage, ...visible(face, q, img, stage, options.mode) });
  } else if (face.n + 1 < face.total) { // ronde berikutnya
    const n = face.n + 1, [q, img] = (await Promise.all([ref(`secret/${code}/qs/${n}`).get(), ref(`secret/${code}/img/${n}`).get()])).map((s) => s.val());
    const startAt = now + FACE.GAP_MS;
    await room$.update({ face: { n, total: face.total, step: face.step + 1, phase: "play", stage: 0, startAt, endAt: startAt + options.seconds * 1000, cat: q.cat, clues: Math.min(options.hints, q.clues?.length ?? 0), ...visible(face, q, img, 0, options.mode) }, "live/first": null });
  } else await finishFace(code, room$);
  return { ok: true };
}

export async function finishFace(code, room$) {
  const room = (await room$.get()).val();
  await closeMatch(room$, room, faceResults(room.players, room.live), { face: null });
  await ref(`secret/${code}`).remove();
}

async function playing(data, uid) {
  const code = roomCode(data), room$ = ref(`rooms/${code}`);
  const [status, face, options, me] = (await Promise.all(["meta/status", "face", "options", `live/scores/${uid}`].map((p) => room$.child(p).get()))).map((s) => s.val());
  if (!me) fail("permission-denied", "Kamu tidak ikut ronde ini.");
  if (status !== "racing" || face?.phase !== "play" || data.n !== face.n) fail("failed-precondition", "Ronde ini sudah selesai.");
  const q = (await ref(`secret/${code}/qs/${face.n}`).get()).val();
  return { room$, face, options, me, q };
}

export async function faceAnswer(data, uid) {
  const now = serverNow(), { room$, face, options, me, q } = await playing(data, uid);
  if (now < face.startAt - FACE.GAP_MS - 200 || now > face.endAt + 400) fail("failed-precondition", "Waktu ronde ini sudah habis.");
  if (me.a === face.n) return { correct: true, points: 0 };
  if (face.seed && data.pick !== q.pick) {
    if (!Number.isInteger(data.pick) || data.pick < 0 || data.pick >= BOARD) fail("invalid-argument", "Pilih salah satu wajah.");
    let left = 0; // tebakan salah: poin berkurang dan kesempatan terbatas
    await room$.child(`live/scores/${uid}`).transaction((s) => {
      if (s === null) return null;
      const w = (s.wn === face.n ? s.w ?? 0 : 0) + 1; left = Math.max(0, FACE.TRIES - w);
      return { ...s, wn: face.n, w, score: Math.max(0, (s.score ?? 0) - FACE.WRONG), ...(left ? {} : { a: face.n, gain: 0 }) };
    });
    return { correct: false, left };
  }
  if (!face.seed && (typeof data.text !== "string" || !isCorrect(data.text.slice(0, 60), q))) return { correct: false };
  let points = 0, first = false;
  await room$.child("live").transaction((live) => {
    if (live === null) return null;
    const s = live.scores?.[uid]; if (!s || s.a === face.n) return live;
    first = live.first === undefined || live.first === null;
    points = answerPoints({ points: options.points, startAt: face.startAt, endAt: face.endAt, now, hints: s.hn === face.n ? s.h ?? 0 : 0, first });
    if (first) live.first = uid;
    Object.assign(s, { score: (s.score ?? 0) + points, correct: (s.correct ?? 0) + 1, fast: (s.fast ?? 0) + (first ? 1 : 0), a: face.n, gain: points, lt: now });
    return live;
  });
  return { correct: true, points, first };
}

export async function faceHint(data, uid) {
  const { room$, face, me, q } = await playing(data, uid);
  if (me.a === face.n) fail("failed-precondition", "Kamu sudah menjawab benar.");
  let h = 0;
  const res = await room$.child(`live/scores/${uid}`).transaction((s) => {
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
}

/** Mode kartun: pemain yang mendapat giliran bertanya; jawabannya diambil dari data rahasia. */
export async function faceAsk(data, uid) {
  const { room$, face, q } = await playing(data, uid), now = serverNow();
  if (!face.seed || typeof data.q !== "string" || !Object.hasOwn(QUESTIONS, data.q)) fail("invalid-argument", "Pertanyaan tidak dikenal.");
  if (face.turn !== uid) fail("failed-precondition", "Bukan giliranmu bertanya.");
  if (face.asked?.[data.q]) fail("failed-precondition", "Itu sudah ditanyakan.");
  if (now < face.startAt - FACE.GAP_MS - 200 || now > face.endAt) fail("failed-precondition", "Waktu ronde ini sudah habis.");
  const lock = await room$.child("face/step").transaction((s) => (s === null || s === face.step ? face.step + 1 : undefined));
  if (!lock.committed) fail("failed-precondition", "Giliranmu baru saja lewat.");
  const [players, live, presence] = (await Promise.all(["players", "live", "presence"].map((p) => room$.child(p).get()))).map((s) => s.val());
  const yes = !!QUESTIONS[data.q].test(makeBoard(face.seed)[q.pick]);
  await room$.child("face").update({ [`asked/${data.q}`]: { q: data.q, by: uid, yes, t: now }, last: data.q, turn: nextAsker(players, live, (id) => presence?.[id]?.online === true, uid, face.n), turnEnds: now + FACE.TURN_MS });
  return { yes };
}

// ---- Bank soal ---------------------------------------------------------------
export async function saveQuestion(data, uid) {
  const q = cleanQuestion(data.question), items = ref(`banks/${uid}/items`);
  if (!q) fail("invalid-argument", "Isi nama tokoh dengan benar.");
  const old = typeof data.id === "string" && /^[A-Za-z0-9_-]{5,30}$/.test(data.id) ? (await items.child(data.id).get()).val() : null;
  const img = data.image ? cleanImage(data.image) : null;
  if (!img && (!old || data.image)) fail("invalid-argument", "Foto belum ada atau formatnya tidak didukung.");
  if (!old && Object.keys((await items.val()) ?? {}).length >= FACE.MAX_BANK) fail("resource-exhausted", `Bank soal maksimal ${FACE.MAX_BANK} foto.`);
  const id = old ? data.id : items.newKey();
  await ref(`banks/${uid}`).update({ [`items/${id}`]: { ...q, thumb: img ? img.low[FACE.STAGES - 2] : old.thumb, at: old?.at ?? serverNow() }, ...(img ? { [`img/${id}`]: img } : {}) });
  return { id };
}
export async function deleteQuestion(data, uid) {
  if (typeof data.id !== "string" || !/^[A-Za-z0-9_-]{5,30}$/.test(data.id)) fail("invalid-argument", "Soal tidak dikenal.");
  await ref(`banks/${uid}`).update({ [`items/${data.id}`]: null, [`img/${data.id}`]: null });
  return { ok: true };
}

/** Usulan soal bawaan per kategori (tanpa foto). */
export async function draftQuestions(data) {
  if (!Object.hasOwn(STARTER, data.cat)) fail("invalid-argument", "Pilih kategori.");
  return { questions: STARTER[data.cat].map((x) => ({ ...x, cat: data.cat })) };
}
