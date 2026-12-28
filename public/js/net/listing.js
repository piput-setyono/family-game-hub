// Daftar room di beranda. Pengatur room menulis satu baris kecil; baris itu dihapus server bila pengaturnya terputus.
import { fb, db, connect, uid, serverNow } from "../firebase/client.js";
import { placeOf } from "../shared/catalog.js";
import { ROOM } from "../shared/config.js";

export class Listing {
  constructor(room) { this.room = room; this.ref = fb.ref(db, `open/${room.code}`); this.sig = ""; this.armed = false; }
  update() {
    const { room } = this, { meta, players, options } = room.data; if (this.dead || !room.connected) { this.sig = ""; this.armed = false; return; }
    const me = players?.[uid]; if (!meta || !me) return; if (meta.hostId !== uid) { this.sig = ""; return; }
    if (meta.tutup) { if (this.sig !== "tutup") { this.sig = "tutup"; fb.remove(this.ref).catch(() => {}); } return; }
    const at = placeOf(room.game, options), row = { host: uid, name: me.name, char: me.char, play: `${at.card}${at.i}`, n: Math.min(20, Object.keys(players).length), main: meta.status === "racing", ...(me.pid ? { saved: true } : {}) }, sig = JSON.stringify(row); if (sig === this.sig) return; this.sig = sig;
    fb.set(this.ref, { ...row, at: fb.serverTimestamp() }).then(() => {
      // Server memeriksa izin saat pesan "hapus bila terputus" dipasang, jadi dipasang setelah barisnya diterima.
      this.tries = 0; if (!this.armed && !this.dead) { this.armed = true; fb.onDisconnect(this.ref).remove().catch(() => { this.armed = false; }); }
    }, () => {
      // Saat baru menjadi pengatur, catatan pengatur bisa belum sampai di server: coba lagi beberapa kali. Aturan lama: berhenti diam-diam.
      if (!this.dead && this.sig === sig && (this.tries = (this.tries ?? 0) + 1) < 5) setTimeout(() => { if (this.sig === sig) { this.sig = ""; this.update(); } }, 900 * this.tries);
    });
  }
  destroy() { this.dead = true; if (this.sig) { fb.onDisconnect(this.ref).cancel().catch(() => {}); fb.remove(this.ref).catch(() => {}); } }
}
/** onList([{ code, name, ... }]) dipanggil setiap ada perubahan. Mengembalikan fungsi untuk berhenti. */
export function watchRooms(onList) {
  let off = null, dead = false;
  connect().then(() => { if (dead) return; off = fb.onValue(fb.query(fb.ref(db, "open"), fb.orderByChild("at"), fb.limitToLast(30)), (s) => { const old = serverNow() - ROOM.TTL_MS; onList(Object.entries(s.val() ?? {}).map(([code, r]) => ({ code, ...r })).filter((r) => r.at > old && r.host !== uid).sort((a, b) => a.main - b.main || b.at - a.at)); }, () => onList([])); }, () => {});
  return () => { dead = true; off?.(); };
}
