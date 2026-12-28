// Mandi (murni): tiap bagian badan harus digosok sampai berbusa, lalu digosok lagi untuk membilasnya.
export const SOAP = 150, RINSE = 80; // jarak gosokan dalam piksel untuk satu bagian badan
export class Bath {
  constructor(parts) { this.foam = new Array(parts).fill(0); this.phase = "sabun"; }
  /** at = posisi jari, dist = jarak gerakan, spots = letak tiap bagian di layar (null bila tak terlihat). Hanya bagian di bawah jari yang terkena. */
  rub(at, dist, spots, radius) {
    const d = Math.min(dist, radius), hit = []; if (this.phase === "selesai") return { hit, changed: null };
    this.foam.forEach((v, i) => { const s = spots[i], full = this.phase === "sabun" ? v >= 1 : v <= 0; if (full || !s || Math.hypot(s.x - at.x, s.y - at.y) > radius) return; this.foam[i] = this.phase === "sabun" ? Math.min(1, v + d / SOAP) : Math.max(0, v - d / RINSE); hit.push(i); });
    if (this.phase === "sabun" && this.foam.every((v) => v >= 1)) { this.phase = "bilas"; return { hit, changed: "bilas" }; } if (this.phase === "bilas" && this.foam.every((v) => v <= 0)) { this.phase = "selesai"; return { hit, changed: "selesai" }; } return { hit, changed: null };
  }
  /** Kemajuan tahap ini, 0-1. */
  get part() { const n = this.foam.reduce((a, b) => a + b, 0) / this.foam.length; return this.phase === "sabun" ? n : this.phase === "bilas" ? 1 - n : 1; }
  /** Kemajuan seluruh mandi, 0-1: menyabuni 70%, membilas 30%. */
  get total() { return this.phase === "sabun" ? this.part * 0.7 : this.phase === "bilas" ? 0.7 + this.part * 0.3 : 1; }
}
