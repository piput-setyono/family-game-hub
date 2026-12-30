import { $, el } from "./dom.js";
import { CHARACTERS } from "../shared/config.js";
import { GAMES } from "../shared/games.js";
import { MISSION_NAMES, ROLES, clockText } from "../shared/naga.js";
import { EVENTS, markText } from "../shared/atletik.js";
import { show3d } from "./avatar-view.js";
import { portrait } from "../game/kart-art.js";

const raceText = (r) => `${r.ms ? "Finis" : `Belum finis, ${Math.round((100 * r.gates) / r.total)}%`}${r.lap ? ` · putaran terbaik ${clockText(r.lap, true)}` : ""}`;
const mark = (r) => (r.team !== undefined ? `Tim ${r.team ? "Biru" : "Merah"} · ` : r.alive ? "Bertahan sampai akhir · " : r.lasted !== undefined ? `Bertahan ${clockText(r.lasted)} · ` : "");
const DETAIL = {
  olahraga: (r) => `Tim ${r.team ? "Biru" : "Merah"} · ${r.wins}-${r.lost} · ${r.sport === "bisbol" ? `${r.hits} pukulan, ${r.catches} tangkapan` : `${r.gol} ${r.sport === "basket" ? "masuk" : "gol"}, ${r.oper} operan, ${r.rebut} rebut`}`,
  ekstrem: (r) => `${r.tricks} trik · terbaik ${r.best}`,
  petualang: (r) => `${raceText(r)} · ${r.coins} koin · ${r.foes} makhluk`,
  zuma: (r) => `${mark(r)}${r.popped} bola meledak · beruntun x${r.best}`,
  benteng: (r) => `Tim ${r.team ? "Biru" : "Merah"} · ${r.wins}-${r.lost} ronde · ${r.dealt} serangan`,
  ninja: raceText,
  hamster: (r) => (r.total ? raceText(r) : mark(r).replace(" · ", "")),
  panah: (r) => `${mark(r)}${r.hits} kena dari ${r.shots} tembakan${r.bull ? ` · ${r.bull} tepat di tengah` : ""}`,
  karambol: (r) => (r.bot !== undefined ? `Komputer ${r.bot} poin` : mark(r).replace(" · ", "") || "Buah masuk"),
  trail: raceText,
  atletik: (r) => { const list = Object.keys(EVENTS).filter((e) => r.marks?.[e]); return list.map((e) => `${EVENTS[e].icon} ${list.length > 1 ? r.marks[e].toFixed(1).replace(".", ",") : markText(e, r.marks[e])}`).join(" · ") || "Belum ada hasil"; },
  traffic: (r) => (r.total ? `${raceText(r)} · ${r.coins} koin` : `${r.far} meter · ${r.coins} koin`),
  runner: (r) => (r.total ? raceText(r) : mark(r).replace(" · ", "")),
  arena: (r) => `${mark(r)}${r.stars} bintang · ${r.zone * 2} poin zona`,
  sky: (r) => `${mark(r)}${r.stars} bintang · ${r.rings} cincin · ${r.drones} drone`,
  kart: (r) => `${r.coins} koin · ${r.gems} kristal · ${r.laps} putaran${r.mission ? " · misi ✓" : ""}`,
  face: (r) => `${r.correct} jawaban benar · ${r.fast} kali tercepat`,
  maze: (r) => `${r.team !== undefined ? `Tim ${r.team ? "Biru" : "Merah"} · ` : ""}${r.crystals} kristal · ${r.goals} misi · ${r.out ? `keluar ke-${r.out}` : "belum keluar"}`,
  moto: raceText,
  superkart: raceText,
  rakit: (r) => `${{ komputer: "🤖 Komputer", orang: "Pemain", bayangan: "Bayangan" }[r.jenis] ?? ""} · ${r.mobil}${r.lap && r.laps > 1 ? ` · putaran terbaik ${clockText(r.lap, true)}` : ""}${r.format === "sprint" ? " · sprint" : ` · ${r.laps} putaran`}${r.ms ? "" : ` · ${Math.round((100 * r.gates) / r.total)}%`}`,
  naga: (r) => `${ROLES[r.role]?.icon ?? ""} ${ROLES[r.role]?.name ?? ""}`,
};
export function renderResults(room, uid, again) {
  const list = room.data.results ?? [], top = list[0], solo = list.length === 1, game = room.game;
  $("winner").textContent = !top ? "Permainan selesai!" : top.co ? (top.co === "menang" ? "Kerja sama hebat!" : "Hampir! Coba lagi, yuk!") : top.seri ? "Seri!" : top.bot && top.rank ? (top.wins > top.lost ? (top.sport ? "Kalian menang!" : "Benteng komputer runtuh!") : top.wins === top.lost ? "Seri!" : "Komputer menang. Coba lagi!") : solo ? "Permainan selesai!" : top.team !== undefined ? `Tim ${top.team ? "Biru" : "Merah"} menang!` : top.uid === uid ? "Kamu juaranya!" : `${top.name} juaranya!`;
  $("podium").replaceChildren(...[1, 0, 2].filter((i) => list[i]).map((i) => el("div", { class: `step s${i + 1}` },
    show3d(el("img", { src: portrait(list[i].char), alt: CHARACTERS[list[i].char].animal }), GAMES[game].d3 ? list[i].look : null), el("b", { textContent: list[i].name }), el("span", { textContent: i + 1 }))));
  const run = game === "naga" ? room.data.runs?.[`r${room.data.meta.round}`] : null, runs = Object.entries(room.data.runs ?? {}).sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1))).map(([, r]) => r);
  $("podium").classList.toggle("team", !!run); $("stars").textContent = run?.done ? "★".repeat(run.stars) + "☆".repeat(3 - run.stars) : "";
  if (run) { $("winner").textContent = run.done ? (run.record ? "Rekor baru!" : "Naga selamat!") : "Coba lagi, yuk!"; $("podium").replaceChildren(...list.map((r) => el("div", { class: "step" }, el("img", { src: portrait(r.char), alt: "" }), el("b", { textContent: r.name })))); }
  document.querySelector('#resultTabs [data-view="runs"]').hidden = !run;
  const race = GAMES[game].d3 ? room.data.runs?.[`r${room.data.meta.round}`] : null; if (race?.record) $("winner").textContent = "Rekor baru!";
  if (room.local) $("winner").textContent = room.title ?? $("winner").textContent; document.querySelector('#resultTabs [data-view="session"]').hidden = !!room.local; $("backHome").textContent = room.local ? "Bengkel" : "Beranda";
  const session = Object.entries(room.data.session ?? {}).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.points - a.points || b.wins - a.wins);
  const views = {
    round: list.map((r) => el("li", { class: r.uid === uid ? "me" : "" }, el("em", { textContent: r.rank }), el("b", { textContent: r.name }), el("small", { textContent: `${DETAIL[game](r)}${r.pts ? ` · +${r.pts} poin` : ""}` }), el("strong", { textContent: r.total ? (r.ms ? clockText(r.ms, true) : "–") : r.lasted !== undefined || r.alive ? (r.alive ? "🏆" : clockText(r.lasted)) : r.score }))),
    session: session.map((s, i) => el("li", { class: s.id === uid ? "me" : "" }, el("em", { textContent: i + 1 }), el("b", { textContent: s.name }), el("small", { textContent: `${s.wins} menang dari ${s.games} main · ${Object.keys(s.by ?? {}).map((g) => GAMES[g].name).join(", ")}` }), el("strong", { textContent: s.points }))),
  };
  if (run) {
    const time = (r) => (r.timed ? clockText(r.ms, true) : r.done ? "Selesai" : "Berhenti"), line = (n, b, small, v, cls = "") => el("li", { class: cls }, el("em", { textContent: n }), el("b", { textContent: b }), el("small", { textContent: small }), el("strong", { textContent: v }));
    views.round = [...MISSION_NAMES.map((t, i) => line(i + 1, t, run.splits?.[`m${i + 1}`] ? "Misi selesai" : "Belum selesai", run.splits?.[`m${i + 1}`] && (run.timed || !run.done) ? clockText(run.splits[`m${i + 1}`], true) : "–")),
      line("★", "Waktu tim", !run.timed ? "Tanpa jam" : run.record ? (run.best ? `Rekor lama ${clockText(run.best, true)}` : "Rekor pertama!") : run.best ? `Rekor ${clockText(run.best, true)}` : `${run.n} pemain, ${run.level}`, time(run), "me")];
    const best = Math.min(...runs.filter((r) => r.timed).map((r) => r.ms));
    views.runs = runs.map((r, i) => line(i + 1, `${r.n} pemain, ${r.level}`, r.timed && r.ms === best ? "Tercepat di room ini" : r.done ? "★".repeat(r.stars) : "Belum selesai", time(r), r === runs.at(-1) ? "me" : ""));
  }
  const tab = (name) => { $("finalBoard").replaceChildren(...views[name]); for (const b of document.querySelectorAll("#resultTabs button")) b.setAttribute("aria-pressed", String(b.dataset.view === name)); };
  for (const b of document.querySelectorAll("#resultTabs button")) b.onclick = () => tab(b.dataset.view);
  const open = again && document.querySelector('#resultTabs [aria-pressed="true"]')?.dataset.view; tab(open || "round");
  renderHostTools(room);
}
export function renderHostTools(room) {
  $("rematch").hidden = !room.isHost;
  $("resultHint").textContent = room.local ? room.note ?? "" : room.isHost ? "Kembali ke lobby untuk main lagi atau ganti game." : "Menunggu host mengajak main lagi…";
}
export function confetti(root) {
  const colors = ["#ffd23f", "#ff6f5e", "#2fd3e6", "#3ecf7a", "#ffffff"];
  root.replaceChildren(...Array.from({ length: 46 }, (_, i) => {
    const e = el("i"); e.style.cssText = `left:${(i * 37) % 100}%;background:${colors[i % 5]};animation-delay:${(i % 12) * -0.35}s;animation-duration:${3 + (i % 5) * 0.5}s`;
    return e;
  }));
}
