// Halaman Peringkat dan statistik profil.
import { $, el } from "./dom.js";
import { GAMES, GAME_IDS, OPTIONS } from "../shared/games.js";
import { NAGA_LEVEL, clockText } from "../shared/naga.js";
import { portrait } from "../game/kart-art.js";
import { CARDS, CARD_IDS } from "../shared/catalog.js";
import { recordAs } from "./account.js";
import { call } from "../backend/index.js";

let tab = "all", shown = null;
const ids = (card) => [...new Set(CARDS[card].play.map((p) => p.game))];
export async function openBoard(game = tab) {
  tab = game;
  const card = game === "all" ? null : CARD_IDS.find((c) => ids(c).includes(game) && c === shown) ?? CARD_IDS.find((c) => ids(c).includes(game)), sub = card ? ids(card) : [], tabBtn = (t, on, onclick) => el("button", { type: "button", "aria-pressed": String(on), textContent: t, onclick });
  $("boardTabs").replaceChildren(tabBtn("Semua", !card, () => openBoard("all")), ...CARD_IDS.map((c) => tabBtn(CARDS[c].name, c === card, () => { shown = c; openBoard(ids(c)[0]); })));
  $("boardPlays").hidden = sub.length < 2; $("boardPlays").replaceChildren(...sub.map((g) => tabBtn(GAMES[g].name, g === game, () => openBoard(g))));
  $("boardList").replaceChildren(); $("recordList").replaceChildren(); $("boardNote").textContent = "Memuat…";
  try {
    const { rows } = await call("getLeaderboard", { game, pid: recordAs().pid });
    if (tab !== game) return;
    $("boardList").replaceChildren(...rows.map((r, i) => el("li", { class: r.me ? "me" : "" }, el("em", { textContent: i + 1 }), el("img", { src: portrait(r.char, { head: true, px: 64 }), alt: "" }), el("b", { textContent: r.saved ? `${r.name} ★` : r.name }),
      el("small", { textContent: `${r.wins} menang · ${r.games} main${r.best !== null ? ` · skor terbaik ${r.best}` : ""}` }), el("strong", { textContent: r.points }))));
    if (OPTIONS[game]?.track || game === "runner" || ["traffic", "ninja", "hamster", "petualang"].includes(game)) {
      const { records } = await call("getRecords", { game }); if (tab !== game) return; const opt = OPTIONS[game];
      $("recordList").replaceChildren(...Object.entries(records).filter(([k]) => (opt.track ?? opt.level).choices[k.split("-")[0]]).map(([k, r]) => { const [t, n, lv] = k.split("-"); return el("li", {}, el("b", { textContent: `Rekor ${(opt.track ?? opt.level).choices[t]}${n ? `, ${game === "traffic" ? `${n / 1000} km` : `${n} putaran`}` : ""}${lv ? `, ${lv}` : ""}` }), el("small", { textContent: r.names }), el("strong", { textContent: clockText(r.ms, true) })); }));
    }
    if (game === "naga") {
      const { records } = await call("getRecords", {}); if (tab !== game) return;
      $("recordList").replaceChildren(...Object.keys(NAGA_LEVEL).flatMap((lv) => [2, 3, 4, 5, 6, 7, 8].filter((n) => records[`${lv}-${n}`]).map((n) => { const r = records[`${lv}-${n}`]; return el("li", {}, el("b", { textContent: `Rekor ${lv}, ${n} pemain` }), el("small", { textContent: r.names }), el("strong", { textContent: clockText(r.ms, true) })); })));
    }
    $("boardNote").textContent = rows.length ? "Setiap permainan bernilai 0-100 poin, jadi semua game dihitung adil." : "Belum ada yang tercatat. Main bersama teman untuk mengisi peringkat!";
  } catch { $("boardNote").textContent = "Peringkat belum bisa dimuat."; }
}
export async function openProfile() {
  $("stats").replaceChildren(el("p", { class: "hint", textContent: "Memuat statistik…" }));
  try {
    const to = recordAs(); if (to.pid === null) return $("stats").replaceChildren(el("p", { class: "hint", textContent: "Main sebagai tamu di perangkat ini tidak menambah poin, karena poinnya milik akun yang tersimpan." }));
    const p = await call("accountStats", { pid: to.pid });
    const cell = (n, t) => el("div", { class: "num" }, el("b", { textContent: n }), el("small", { textContent: t }));
    if (!p) return $("stats").replaceChildren(el("p", { class: "hint", textContent: "Statistikmu muncul setelah permainan pertama." }));
    $("stats").replaceChildren(el("div", { class: "nums" }, cell(p.points, "Total poin"), cell(p.wins, "Menang"), cell(p.games, "Main")),
      el("ul", { class: "table" }, ...GAME_IDS.filter((id) => p.by?.[id]?.games).sort((a, b) => p.by[b].points - p.by[a].points).map((id) => { const g = p.by?.[id]; return el("li", {}, el("b", { textContent: GAMES[id].name }), el("small", { textContent: `${g.wins} menang · ${g.games} main · skor terbaik ${g.best}` }), el("strong", { textContent: g.points })); })));
  } catch { $("stats").replaceChildren(el("p", { class: "hint", textContent: "Statistik belum bisa dimuat." })); }
}
