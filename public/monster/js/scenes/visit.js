// Pulau teman: bentuknya sama dengan pulau sendiri, tetapi isinya milik teman. Tamu boleh menyapa dan mengelus, tidak mengubah apa pun.
import { AREAS, DOCK_AREA } from "../data/island.js";
import { IslandScene } from "./island.js";

const NOTES = Object.fromEntries(AREAS.map((a) => [a.id, { ...a, id: `lihat-${a.id}`, note: "Milik temanmu. Lihat-lihat saja, ya." }])), DOCK = { ...DOCK_AREA, id: "lihat-dermaga", note: "Berlayar pulang ke pulaumu.", home: true };
export class VisitScene extends IslandScene {
  /** isle = hasil readIsland(); here = pemiliknya sedang ada di pulau, jadi hewan utamanya digambar bersama pemiliknya. */
  constructor(engine, { isle, owner, here = false, ...o }) { super(engine, o); this.isleOf = owner; this.visit = this.wild = true; this.setIsle(isle, here); }
  setIsle(isle, here) { this.host = Object.fromEntries([...(here ? [] : [{ ...isle.main, id: "m_444444", st: "owned" }]), ...isle.forest].slice(0, 5).map((m, i) => [`s${i}`, m])); }
  setMonsters(save) { this.mine = save; const { po, ...fe } = save.main.fe ?? {}; return super.setMonsters({ ...save, main: { ...save.main, fe }, forest: this.host }); }
  nearby(b) { const a = super.nearby(b); return !a || a.id === "teman" || a.id === "peer" ? a : a.id === "dermaga" ? DOCK : NOTES[a.id] ?? null; }
}
