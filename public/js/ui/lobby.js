import { $, el } from "./dom.js";
import { CHARACTERS, CHARACTER_IDS, missionGoal } from "../shared/config.js";
import { GAMES, OPTIONS, CATEGORIES, lapMax, optionUsed } from "../shared/games.js";
import { ROLES, ROLE_IDS } from "../shared/naga.js";
import { CARDS, CARD_IDS, isFixed, placeOf } from "../shared/catalog.js";
import { RIDES } from "../shared/rides.js";
import { BOT_GAMES, botCount, botEntries } from "../shared/bots.js";
import { kitName } from "../shared/rakit.js";
import { myKit } from "../games/rakit/store.js";
import { ride3d, show3d } from "./avatar-view.js";
import { portrait } from "../game/kart-art.js";
import QR from "../../vendor/qrcode.js";

/** Pilihan karakter dipakai di profil dan lobby. */
export function characterPicker(root, onPick) {
  root.replaceChildren(...CHARACTER_IDS.map((id) => {
    const c = CHARACTERS[id];
    return el("button", { class: "char", type: "button", "data-char": id, "aria-label": `${c.name} si ${c.animal}`, onclick: () => onPick(id) },
      el("img", { src: portrait(id), alt: "" }), el("span", { textContent: c.name }));
  }));
}
export const markPicked = (root, id) => root.querySelectorAll(".char").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.char === id)));

export function drawQr(canvas, text) {
  const q = QR(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), k = 8, m = 4; canvas.width = canvas.height = (n + m * 2) * k;
  const c = canvas.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = "#0d1b4c";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) c.fillRect((x + m) * k, (y + m) * k, k, k);
}

const seatImage = (p, d3) => show3d(el("img", { src: portrait(p.char), alt: CHARACTERS[p.char].animal }), d3 ? p.look : null);
/** Isi menu pilihan; sirkuit dikelompokkan pendek dan panjang, dan putaran mengikuti panjang sirkuitnya. */
function optionList(o, key, opt) {
  const one = ([v, t]) => el("option", { value: v, textContent: t, selected: String(opt[key]) === v }), all = Object.entries(o.choices).filter(([v]) => key !== "laps" || Number(v) <= lapMax(opt));
  return o.groups ? Object.entries(o.groups).map(([name, ids]) => el("optgroup", { label: name }, ...all.filter(([v]) => ids.includes(v)).map(one))) : all.map(one);
}
const label = (game, key, v) => OPTIONS[game][key].choices[v] ?? v;
/** act: { kick(id, nama), setGame(id), setOption(key, value) }; bank = jumlah soal per kategori (host). */
export function renderLobby(room, act, bank) {
  const list = room.roster(), online = list.filter((p) => p.online), game = room.game, spec = GAMES[game], opt = room.data.options ?? {}, host = room.isHost;
  $("lobbyCode").textContent = room.code;
  $("playerCount").textContent = `${list.length}/${spec.max}`;
  const mode = (p) => (p.host ? "Pengatur" : !p.online ? "Terputus" : p.ready ? "Siap ✓" : "Belum siap");
  const slots = list.map((p) => el("li", { class: `seat${p.online ? "" : " off"}${p.me ? " me" : ""}${p.ready || p.host ? " ready" : ""}` },
    seatImage(p, spec.d3), el("b", { textContent: p.pid ? `${p.name} ★` : p.name }), el("small", { textContent: mode(p) }),
    game === "naga" && p.role && el("i", { class: "srole", textContent: ROLES[p.role]?.icon ?? "" }),
    act.voice?.(p.id) && el("i", { class: "mic", textContent: act.voice(p.id) }),
    p.host && el("i", { class: "crown", textContent: "👑" }),
    host && !p.me && el("button", { class: "kick", type: "button", textContent: "✕", "aria-label": `Keluarkan ${p.name}`, onclick: () => act.kick(p.id, p.name) })));
  const bots = BOT_GAMES.includes(game) ? botCount(game, opt, online.length, spec.max) : 0; for (const [, b] of botEntries(bots)) slots.push(el("li", { class: "seat ready bot" }, seatImage(b, spec.d3), el("b", { textContent: b.name }), el("small", { textContent: "Komputer" })));
  if (bots) $("playerCount").textContent = `${list.length} + ${bots} 🤖 / ${spec.max}`; const seats = Math.max(slots.length, Math.min(6, spec.max));
  while (slots.length < seats) slots.push(el("li", { class: "seat empty" }, el("span", { textContent: "+" }), el("small", { textContent: slots.length < spec.min ? "Ajak teman" : "Kosong" })));
  $("seats").replaceChildren(...slots); $("seats").classList.toggle("many", seats > 6);
  const me = list.find((p) => p.me);

  const at = placeOf(game, opt), plays = CARDS[at.card].play;
  $("gameTabs").replaceChildren(...CARD_IDS.filter((id) => host || id === at.card).map((id) => el("button", { type: "button", "data-card": id, "aria-pressed": String(id === at.card), disabled: !host, textContent: CARDS[id].name, onclick: () => id !== at.card && act.setCard(id) })));
  $("playTabs").hidden = plays.length < 2; $("playTabs").replaceChildren(...plays.map((p, i) => el("button", { type: "button", "data-game": p.game, "data-play": String(i), "aria-pressed": String(i === at.i), disabled: !host, textContent: p.name, onclick: () => i !== at.i && act.setPlay(at.card, i) })));
  $("missionBox").hidden = game !== "kart"; $("optionBox").hidden = game === "kart";
  const m = room.data.mission;
  $("missionTitle").textContent = m?.title ?? "—"; $("missionStory").textContent = m?.story ?? ""; $("missionGoal").textContent = m ? `${missionGoal(m)} · +50 poin` : "";
  $("missionTools").hidden = !host;

  const rides = RIDES[game]; $("rideBox").hidden = !rides;
  if (rides) { const now = act.myRide(), sig = `${game}${now}`; if ($("rides").dataset.sig !== sig) { $("rides").dataset.sig = sig; $("rideTitle").textContent = rides.title; $("rides").replaceChildren(...rides.items.map((r, i) => el("button", { class: "ride", type: "button", "data-ride": String(i), "aria-pressed": String(now === String(i)), onclick: () => act.setRide(i) }, r.icon ? el("i", { class: "rideicon", textContent: r.icon }) : ride3d(el("img", { alt: "" }), rides.file, r.part), el("b", { textContent: r.name }), el("small", { textContent: r.tag })))); } }
  $("kitBox").hidden = game !== "rakit"; if (game === "rakit") $("kitMine").textContent = kitName(myKit());
  $("roleBox").hidden = game !== "naga";
  if (game === "naga") $("roleBox").replaceChildren(...ROLE_IDS.map((id) => { const r = ROLES[id], who = list.filter((p) => p.role === id).map((p) => p.name); return el("button", { class: "role", type: "button", "data-role": id, "aria-pressed": String(me?.role === id), onclick: () => act.setRole(id) }, el("i", { textContent: r.icon }), el("b", { textContent: r.name }), el("small", { textContent: r.age }), el("em", { textContent: who.join(", ") || "kosong" })); }));
  if (game !== "kart") {
    const sig = `${game}|${host}|${JSON.stringify(opt)}`;
    if ($("options").dataset.sig !== sig) { // jangan menutup menu pilihan yang sedang dibuka
      $("options").dataset.sig = sig;
      $("options").replaceChildren(...Object.entries(OPTIONS[game]).filter(([key]) => optionUsed(game, key, opt) && !isFixed(game, key, opt)).map(([key, o]) => el("label", { class: "opt" }, el("span", { textContent: o.label }),
        host ? el("select", { "data-opt": key, onchange: (e) => act.setOption(key, e.target.value) }, ...optionList(o, key, opt))
          : el("b", { textContent: label(game, key, opt[key]) }))));
    }
    $("openBank").hidden = !(host && game === "face" && opt.mode !== "kartun");
    const n = bank ? (opt.category === "semua" ? bank.total : bank[opt.category] ?? 0) : null;
    $("optionNote").textContent = OPTIONS[game].track ? "Baru belajar? Nyalakan Bantuan di layar balap. Sudah mahir? Coba komputer Ahli dan sirkuit panjang." : game === "naga" ? "Pilih peranmu: Pengetuk mengetuk, Penjelajah memilih, Pemandu membaca petunjuk rahasia. Peran kosong dirangkap otomatis." : game === "face" ? (opt.mode === "kartun" ? "Bergiliran bertanya ya/tidak. Siapa pun boleh menebak kapan saja, tetapi hanya 3 kali!" : host ? (n === null ? "" : n ? `${n} foto siap dipakai${opt.category === "semua" ? "" : ` di ${CATEGORIES[opt.category]}`}.` : "Belum ada foto. Isi bank soal dulu.") : "Host menyiapkan foto dan soalnya.")
      : { survival: "Kumpulkan kristal dan harta, lalu keluar sebelum waktu habis. Ganggu lawan dengan item!", race: "Yang keluar lebih dulu menang.", treasure: "Kristal dan peti hadiah paling berharga.", team: "Dua tim; skor anggota dijumlahkan." }[opt.mode] ?? "";
  }
  const closed = !!room.data.meta.tutup; $("closeRoom").hidden = !host; $("closeRoom").textContent = closed ? "🔒 Room tertutup, masuk pakai kode" : "👀 Room terlihat di beranda"; $("closeRoom").setAttribute("aria-pressed", String(closed));
  const waiting = online.filter((p) => !p.host && !p.ready).length;
  $("startRace").hidden = !host; $("readyBtn").hidden = host;
  $("readyBtn").textContent = me?.ready ? "Batal siap" : "Aku siap!"; $("readyBtn").classList.toggle("go", !me?.ready); $("readyBtn").classList.toggle("plain", !!me?.ready);
  $("startRace").disabled = online.length < spec.min || $("startRace").classList.contains("busy");
  $("lobbyHint").textContent = online.length < spec.min ? `Butuh minimal ${spec.min} pemain untuk mulai.` : host ? (waiting ? `${waiting} pemain belum siap.` : online.length === 1 ? bots ? "Melawan komputer tidak menambah poin peringkat." : "Main sendiri bisa, tetapi tidak menambah poin peringkat." : "Semua siap? Tekan mulai!") : `Menunggu ${list.find((p) => p.host)?.name ?? "host"} memulai permainan…`;
  return waiting;
}
