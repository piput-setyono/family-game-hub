// Menggambar wajah kartun orisinal di canvas (koordinat 200x200) dari ciri-cirinya.
const INK = "#2b1a24";
const SKIN = [["#ffd9b8", "#f3b58c"], ["#f9c79c", "#e8a274"], ["#eab07e", "#d08d5b"], ["#cf8f60", "#ad6d42"], ["#a86c46", "#85502f"]];
const HAIR = { black: ["#2c2433", "#4d4259"], brown: ["#5d3522", "#8a5638"], blond: ["#e0a63a", "#f8d477"], red: ["#a8432a", "#d4704b"] };
const SHIRT = { blue: ["#2f7de0", "#1b57ab"], yellow: ["#ffc93c", "#e09d16"], green: ["#3ecf7a", "#229b56"], purple: ["#9a6bf0", "#6f43c4"], red: ["#ff6f5e", "#d2453a"] };
const TINT = [["#b79cf5", "#8f6fdb"], ["#ff9fbf", "#e06f97"], ["#6fd8cf", "#3faea5"], ["#ffd06b", "#e3a93a"], ["#8fc1ff", "#5b93dd"]];

export function drawFace(ctx, f, size, { bg = true } = {}) {
  const c = ctx, k = size / 200, [skin, skinD] = SKIN[f.skin], [hair, hairL] = HAIR[f.color], [shirt, shirtD] = SHIRT[f.shirt], [tint, tintD] = TINT[f.tint];
  c.save(); c.scale(k, k); c.lineJoin = c.lineCap = "round";
  const P = (d) => new Path2D(d);
  const shape = (d, fill, line = 4.5) => { const p = typeof d === "string" ? P(d) : d; c.fillStyle = fill; c.fill(p); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(p); } return p; };
  const oval = (x, y, rx, ry, fill, line = 0, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } };
  const stroke = (d, w, col = INK) => { c.lineWidth = w; c.strokeStyle = col; c.stroke(P(d)); };
  const inside = (p, fn) => { c.save(); c.clip(p); fn(); c.restore(); };
  if (bg) { const g = c.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, "#d3ecff"); g.addColorStop(1, "#a9d5fb"); c.fillStyle = g; c.fillRect(0, 0, 200, 200); }

  // --- rambut belakang
  const curls = (list, r) => { for (const [x, y, q] of list) oval(x, y, (q ?? r) + 2.4, (q ?? r) + 2.4, INK); for (const [x, y, q] of list) oval(x, y, q ?? r, q ?? r, hair); };
  if (f.hair === "long") shape("M100 20 C40 18 26 62 28 104 C29 140 18 168 26 190 C52 200 148 200 174 190 C182 168 171 140 172 104 C174 62 160 18 100 20Z", hair);
  if (f.hair === "bob") shape("M100 20 C42 18 26 60 27 100 C27 130 22 144 34 154 C60 164 140 164 166 154 C178 144 173 130 173 100 C174 60 158 18 100 20Z", hair);
  if (f.hair === "pigtails") for (const s of [-1, 1]) { const x = (v) => 100 + s * v; shape(`M${x(66)} 62 C${x(104)} 52 ${x(106)} 100 ${x(88)} 132 C${x(80)} 126 ${x(76)} 126 ${x(70)} 134 C${x(68)} 112 ${x(64)} 92 ${x(66)} 62Z`, hair); stroke(`M${x(78)} 80 Q${x(88)} 98 ${x(82)} 116`, 3, hairL); }
  if (f.hair === "braids") for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { oval(100 + s * (66 + i * 2), 122 + i * 16, 12 - i, 11, hair, 4); stroke(`M${100 + s * (60 + i * 2)} ${118 + i * 16} L${100 + s * (72 + i * 2)} ${126 + i * 16}`, 2.4, hairL); if (i === 3) oval(100 + s * 72, 180, 8, 5, tint, 3.4); }
  if (f.hair === "curly" && f.girl) curls([[34, 84, 20], [28, 108, 19], [34, 132, 18], [166, 84, 20], [172, 108, 19], [166, 132, 18]], 19);

  // --- badan
  const body = shape("M38 206 C40 172 66 160 100 160 C134 160 160 172 162 206Z", shirt);
  inside(body, () => { c.fillStyle = shirtD; c.fill(P("M130 160 C150 168 160 184 162 206 L140 206Z")); });
  if (f.head !== "hijab") { shape("M84 142 L84 164 Q100 178 116 164 L116 142Z", skinD, 4); shape("M76 162 Q100 186 124 162 L130 168 Q100 198 70 168Z", "#fffdf7", 3.4); }

  // --- telinga dan kepala
  if (f.head !== "hijab") for (const s of [-1, 1]) { oval(100 + s * 60, 104, 13, 16, skin, 4.5); oval(100 + s * 61, 105, 6, 9, skinD); }
  const face = shape("M100 34 C54 34 40 68 42 102 C44 138 70 158 100 158 C130 158 156 138 158 102 C160 68 146 34 100 34Z", skin);
  inside(face, () => { const g = c.createRadialGradient(86, 84, 20, 100, 100, 74); g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(0.7, "rgba(255,255,255,0)"); g.addColorStop(1, `${skinD}aa`); c.fillStyle = g; c.fillRect(30, 20, 140, 150); });

  // --- wajah
  for (const s of [-1, 1]) { const g = c.createRadialGradient(100 + s * 38, 124, 1, 100 + s * 38, 124, 15); g.addColorStop(0, "rgba(255,105,105,.55)"); g.addColorStop(1, "rgba(255,105,105,0)"); c.fillStyle = g; c.fillRect(100 + s * 38 - 16, 108, 32, 32); }
  if (f.freckles) for (const s of [-1, 1]) for (const [x, y] of [[32, 119], [40, 116], [47, 121], [37, 126], [44, 128]]) oval(100 + s * x, y, 1.9, 1.9, "#a5613c");
  const eye = (x) => {
    oval(x, 101, 14, 16.5, "#fff", 3.6); oval(x, 103, 9.6, 12, "#4a2a1c"); oval(x, 104, 6, 8, "#170d12"); oval(x - 3.4, 98, 3.9, 4.6, "#fff"); oval(x + 3.6, 108, 2, 2.2, "rgba(255,255,255,.8)");
    if (f.girl) { const s = x < 100 ? -1 : 1; stroke(`M${x + s * 11} 91 l${s * 6} -4 M${x + s * 13.5} 96 l${s * 6.5} -1`, 3); }
  };
  const shut = (x) => stroke(`M${x - 13} 105 Q${x} 90 ${x + 13} 105`, 4.8);
  if (f.eyes === "closed") { shut(74); shut(126); } else { eye(74); if (f.eyes === "wink") shut(126); else eye(126); }
  for (const s of [-1, 1]) stroke(`M${100 + s * 13} 78 Q${100 + s * 27} ${f.girl ? 69 : 68} ${100 + s * 40} 79`, f.girl ? 4 : 5.6, HAIR[f.color][0]);
  stroke("M95 118 Q100 122 105 118", 3.6, skinD === "#85502f" ? "#5e341c" : "#b8693f");
  if (f.mouth === "open") {
    const m = shape("M78 128 Q100 134 122 128 Q120 151 100 151 Q80 151 78 128Z", "#7a2230", 4);
    inside(m, () => { oval(100, 151, 15, 8.5, "#ff7d7d"); c.fillStyle = "#fff"; c.fill(P("M80 126 Q100 134 120 126 L118 134.5 Q100 140 82 134.5Z")); });
  } else stroke("M82 131 Q100 146 118 131", 4.4);
  if (f.beard) shape("M100 121 C92 117 80 120 74 129 C84 132 94 130 100 126 C106 130 116 132 126 129 C120 120 108 117 100 121Z", HAIR[f.color][0], 2.4);
  if (f.glasses) {
    for (const x of [73, 127]) { oval(x, 102, 22, 21, "rgba(235,248,255,.1)", 5); stroke(`M${x - 12} 92 q5 -6 11 -6`, 3, "rgba(255,255,255,.9)"); }
    stroke("M95 100 Q100 95 105 100 M51 98 L42 94 M149 98 L158 94", 5);
  }

  // --- rambut depan
  const hat = f.head === "cap" || f.head === "peci"; c.save();
  if (hat) c.clip(P("M0 60 L200 60 L200 200 L0 200Z")); // rambut tidak menembus topi
  const front = (d, shine) => { const p = shape(d, hair); if (shine) inside(p, () => stroke(shine, 6, hairL)); };
  if (f.hair === "short") front("M41 96 C28 40 62 12 104 14 C150 14 172 48 158 96 C154 84 152 76 146 68 C134 74 122 66 116 58 C106 72 76 76 60 66 C50 76 46 84 41 96Z", "M58 48 Q76 28 104 30");
  if (f.hair === "spiky") front("M41 96 C34 78 34 62 40 52 L28 46 L48 36 L44 20 L66 24 L76 6 L94 18 L116 4 L124 20 L148 14 L146 34 L168 42 L158 54 C166 66 164 82 159 96 C154 82 150 74 142 68 L128 60 L116 72 L102 58 L84 74 L70 62 C52 70 46 82 41 96Z", "M56 44 Q80 26 116 28");
  if (f.hair === "curly") { curls([[48, 74, 14], [44, 54, 17], [62, 36, 19], [86, 25, 19], [112, 24, 19], [136, 34, 19], [155, 52, 17], [152, 74, 14], [70, 54, 16], [94, 48, 16], [118, 48, 16], [136, 56, 15]], 16); c.globalAlpha = 0.8; for (const [x, y] of [[58, 31], [82, 19], [108, 18], [132, 28]]) stroke(`M${x - 6} ${y + 2} q5 -7 12 -3`, 3.4, hairL); c.globalAlpha = 1; }
  if (f.hair === "long" || f.hair === "bob") front("M39 108 C24 52 56 16 100 16 C144 16 176 52 161 108 C156 90 150 76 138 64 C124 76 74 78 62 62 C50 76 44 90 39 108Z", "M54 54 Q74 30 108 30");
  if (f.hair === "pigtails" || f.hair === "braids") front("M40 100 C26 48 58 16 100 16 C142 16 174 48 160 100 C156 82 146 68 128 58 C114 54 106 46 100 32 C94 46 86 54 72 58 C54 68 44 82 40 100Z", "M56 50 Q72 30 92 28");
  if (f.hair === "pigtails") for (const s of [-1, 1]) { oval(100 + s * 64, 62, 9, 9, tint, 3.8); oval(100 + s * 64 - 2.6, 59, 2.6, 2.6, "rgba(255,255,255,.8)"); }

  c.restore();

  // --- penutup kepala dan hiasan
  if (f.head === "hijab") {
    const p = P("M100 10 C40 10 18 56 24 108 C28 146 30 172 24 206 L176 206 C170 172 172 146 176 108 C182 56 160 10 100 10Z M100 40 C62 42 50 70 52 102 C54 134 76 152 100 152 C124 152 146 134 148 102 C150 70 138 42 100 40Z");
    c.fillStyle = tint; c.fill(p, "evenodd"); c.save(); c.clip(p, "evenodd"); stroke("M30 60 Q36 120 62 156 Q92 186 140 184", 12, tintD); stroke("M58 34 Q38 60 38 92", 7, "rgba(255,255,255,.45)"); stroke("M70 166 Q104 190 160 166", 4, tintD); c.restore(); c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke(p);
  }
  if (f.head === "cap") {
    const p = shape("M36 68 C34 24 70 6 104 8 C142 8 166 32 164 68 C124 54 76 54 36 68Z", tint); inside(p, () => { c.fillStyle = "#fffdf7"; c.fill(P("M84 0 Q72 34 78 70 L128 70 Q130 34 118 0Z")); }); shape("M36 68 C34 24 70 6 104 8 C142 8 166 32 164 68 C124 54 76 54 36 68Z", "rgba(0,0,0,0)");
    oval(102, 36, 10, 10, tintD, 3); shape("M30 72 C60 48 140 46 176 66 C184 74 180 82 170 80 C132 66 76 68 40 84 C28 86 24 80 30 72Z", tintD); oval(101, 9, 6, 4, tintD, 3);
  }
  if (f.head === "peci") { const p = shape("M44 62 L52 18 Q100 2 148 18 L156 62 Q100 44 44 62Z", "#26304f"); inside(p, () => { stroke("M60 26 Q100 12 128 20", 5, "rgba(255,255,255,.28)"); stroke("M46 56 Q100 38 154 56", 4, "#ffd23f"); }); }
  if (f.head === "band" || f.head === "bow") {
    stroke("M37 82 C38 40 64 22 100 22 C136 22 162 40 163 82", 17); stroke("M37 82 C38 40 64 22 100 22 C136 22 162 40 163 82", 9.5, tint); stroke("M52 46 Q70 28 94 26", 2.6, "rgba(255,255,255,.75)");
    if (f.head === "bow") { shape("M100 22 C82 0 66 4 68 20 C68 36 84 38 100 22Z", tint, 4); shape("M100 22 C118 0 134 4 132 20 C132 36 116 38 100 22Z", tint, 4); oval(100, 22, 8, 8.5, tintD, 3.8); }
  }
  if (f.head === "flower") { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; oval(146 + Math.cos(a) * 10.5, 50 + Math.sin(a) * 10.5, 9, 9, "#ffd23f", 3.4); } for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; oval(146 + Math.cos(a) * 8.5, 50 + Math.sin(a) * 8.5, 8, 8, "#ffd23f"); } oval(146, 50, 6, 6, "#ff8a3d", 2.6); }
  c.restore();
}

/** Siluet abu-abu untuk wajah yang sudah tersisih atau masih rahasia. */
export function drawUnknown(ctx, size) {
  const c = ctx, k = size / 200; c.save(); c.scale(k, k); c.fillStyle = "#a9adbb"; c.fillRect(0, 0, 200, 200); c.fillStyle = "#5a5f70";
  for (const [x, y, rx, ry] of [[100, 92, 54, 60], [44, 98, 13, 16], [156, 98, 13, 16]]) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  c.fill(new Path2D("M30 206 C34 168 64 156 100 156 C136 156 166 168 170 206Z")); c.fillStyle = "#d9dce6"; c.font = "800 78px 'Baloo 2', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", 100, 100); c.restore();
}
const cache = new Map();
export function faceUrl(f, px = 200) {
  const key = `${JSON.stringify(f)}|${px}`;
  if (!cache.has(key)) { if (cache.size > 80) cache.clear(); const cv = Object.assign(document.createElement("canvas"), { width: px, height: px }); drawFace(cv.getContext("2d"), f, px); cache.set(key, cv.toDataURL("image/webp", 0.92)); }
  return cache.get(key);
}
