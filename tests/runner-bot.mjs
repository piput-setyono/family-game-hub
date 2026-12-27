// Pelari uji: menuju pijakan berikutnya, melompat di tepi, meluncur di palang. Berdiri sendiri supaya bisa dikirim ke browser.
export function decide({ b, w, hazards, t, mem }) {
  const path = w.boxes.filter((q) => !q.wall), g = w.ground(b.x, b.z, b.y); if ((b.onGround || g.box?.bounce) && g.box && !g.box.wall) mem.on = g.box; let on = (mem.on ??= path.reduce((m, q) => (Math.abs(q.z - b.z) < Math.abs(m.z - b.z) ? q : m), path[0])); const next = path[path.indexOf(on) + 1]; if (next?.bounce && !b.onGround && b.vy > 5 && Math.abs(b.x - next.x) < next.hx && Math.abs(b.z - next.z) < next.hz) on = mem.on = next; const n = path[path.indexOf(on) + 1], goal = { x: on.x, z: on.z + on.hz + 3 }; let jump = false;
  if (n) {
    const same = Math.abs(n.y + n.hy - (on.y + on.hy)) < 0.05 && n.z - n.hz <= on.z + on.hz + 0.05 && Math.abs(n.x - on.x) <= n.hx + on.hx + 0.05, nx = n.move ? n.home.x + (n.move(t + 0.55).x ?? 0) : n.x, edge = on.z + on.hz - b.z;
    if (same) { goal.x = n.x; goal.z = n.z; if (Math.abs(n.x - on.x) > on.hx && b.z < n.z - 0.1) goal.x = b.z > n.z - n.hz - 0.4 ? n.x : on.x; }
    else { goal.x = nx; goal.z = n.z; const ready = Math.abs(nx - b.x) < n.hx * 0.8 + 1.2; if (edge < 0.45) { if (ready && b.onGround) jump = true; else if (!ready) goal.z = b.z; } goal.x = Math.max(on.x - on.hx + 0.25, Math.min(on.x + on.hx - 0.25, goal.x)); if (!b.onGround) goal.x = n.move ? n.x : nx; }
  }
  const slide = w.boxes.some((q) => q.gate && q.z - b.z > 0.3 && q.z - b.z < 1.5 && Math.abs(q.x - b.x) < 3);
  for (const h of hazards) if (h.type === "batang" && !h.high && Math.hypot(b.x - h.x, b.z - h.z) < 6) { const a = h.ph + (t + 0.14) * h.w, off = (b.x - h.x) * Math.sin(a) + (b.z - h.z) * Math.cos(a); if (Math.abs(off) < 0.9 && b.onGround) jump = true; }
  // Palu: tunggu di depannya sampai ayunan menjauh dari tengah
  for (const h of hazards) if (h.type === "palu" && h.z - b.z > 1 && h.z - b.z < 1.9 && b.onGround) { const at = (s) => h.x + Math.sin(h.amp * Math.sin((t + s) * h.w + h.ph)) * h.len; if ([0.15, 0.25, 0.35, 0.45].some((s) => Math.abs(at(s) - b.x) < 1.25)) { goal.x = b.x; goal.z = b.z; } }
  const dx = goal.x - b.x, dz = goal.z - b.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l, jump, slide };
}
