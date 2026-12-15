// MD-11 World: extra data loaded before the main script.
// Flags (drawn with canvas, no image files) and aircraft from more countries.

// ---- flags: draw(g, w, h) paints the flag into the rectangle 0,0 .. w,h ----
function flagStar(g, cx, cy, R, rot = -Math.PI / 2, inner = 0.382) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? R * inner : R, a = rot + i * Math.PI / 5;
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
}
function flagStripes(g, w, h, cols, vertical = false, weights = null) {
  const ws = weights || cols.map(() => 1), tot = ws.reduce((a, b) => a + b, 0);
  let p = 0;
  cols.forEach((c, i) => {
    g.fillStyle = c;
    const s = ws[i] / tot;
    if (vertical) g.fillRect(p * w, 0, s * w + 1, h); else g.fillRect(0, p * h, w, s * h + 1);
    p += s;
  });
}
function unionJack(g, w, h) {
  g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
  g.save();
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const d = Math.hypot(w, h), t = h / 5;
  g.strokeStyle = '#fff'; g.lineWidth = t;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.strokeStyle = '#c8102e'; g.lineWidth = t / 3;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(w / 2 - h / 6, 0, h / 3, h); g.fillRect(0, h / 3, w, h / 3);
  g.fillStyle = '#c8102e'; g.fillRect(w / 2 - h / 10, 0, h / 5, h); g.fillRect(0, h * 0.4, w, h / 5);
  g.restore();
  void d;
}
const FLAGS = {
  vn: { name: 'Việt Nam', draw(g, w, h) { g.fillStyle = '#da251d'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffff00'; flagStar(g, w / 2, h / 2, h * 0.3); } },
  us: { name: 'Mỹ', draw(g, w, h) {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, i * h / 13, w, h / 13 + 1); }
    const cw = w * 0.4, ch = h * 7 / 13; g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#fff';
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) flagStar(g, cw * ((c + (r % 2 ? 1 : 0.5)) / 6), ch * (r + 0.5) / 9, ch / 22);
  } },
  jp: { name: 'Nhật Bản', draw(g, w, h) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#bc002d'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.3, 0, 7); g.fill(); } },
  kr: { name: 'Hàn Quốc', draw(g, w, h) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = h / 4;
    g.save(); g.translate(cx, cy); g.rotate(Math.atan2(2, 3));
    g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill();
    g.fillStyle = '#0047a0'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill();
    g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(-r / 2, 0, r / 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0047a0'; g.beginPath(); g.arc(r / 2, 0, r / 2, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = '#000';
    for (const [sx, sy] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) {
      g.save(); g.translate(cx + sx * w * 0.3, cy + sy * h * 0.3); g.rotate(Math.atan2(sy, sx) + Math.PI / 2);
      for (let k = 0; k < 3; k++) g.fillRect(-h / 12, -h / 14 + k * h / 22, h / 6, h / 40);
      g.restore();
    }
  } },
  fr: { name: 'Pháp', draw(g, w, h) { flagStripes(g, w, h, ['#002395', '#fff', '#ed2939'], true); } },
  gb: { name: 'Anh', draw: unionJack },
  de: { name: 'Đức', draw(g, w, h) { flagStripes(g, w, h, ['#000', '#dd0000', '#ffce00']); } },
  ru: { name: 'Nga', draw(g, w, h) { flagStripes(g, w, h, ['#fff', '#0039a6', '#d52b1e']); } },
  cn: { name: 'Trung Quốc', draw(g, w, h) {
    g.fillStyle = '#de2910'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffde00';
    flagStar(g, w * 0.17, h * 0.25, h * 0.15);
    for (const [x, y] of [[0.33, 0.1], [0.4, 0.2], [0.4, 0.35], [0.33, 0.45]]) flagStar(g, w * x, h * y, h * 0.05, Math.random());
  } },
  in: { name: 'Ấn Độ', draw(g, w, h) {
    flagStripes(g, w, h, ['#ff9933', '#fff', '#138808']);
    g.strokeStyle = '#000080'; g.lineWidth = h / 60; g.beginPath(); g.arc(w / 2, h / 2, h * 0.14, 0, 7); g.stroke();
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * h * 0.14, h / 2 + Math.sin(a) * h * 0.14); g.stroke(); }
  } },
  th: { name: 'Thái Lan', draw(g, w, h) { flagStripes(g, w, h, ['#a51931', '#f4f5f8', '#2d2a4a', '#f4f5f8', '#a51931'], false, [1, 1, 2, 1, 1]); } },
  la: { name: 'Lào', draw(g, w, h) { flagStripes(g, w, h, ['#ce1126', '#002868', '#ce1126'], false, [1, 2, 1]); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.2, 0, 7); g.fill(); } },
  kh: { name: 'Campuchia', draw(g, w, h) {
    flagStripes(g, w, h, ['#032ea1', '#e00025', '#032ea1'], false, [1, 2, 1]);
    g.fillStyle = '#fff'; const b = h * 0.62, cx = w / 2;
    g.fillRect(cx - h * 0.3, b, h * 0.6, h * 0.04);
    for (const [dx, tw, th] of [[-0.22, 0.08, 0.2], [-0.11, 0.08, 0.25], [0, 0.1, 0.32], [0.11, 0.08, 0.25], [0.22, 0.08, 0.2]]) {
      g.beginPath(); g.moveTo(cx + (dx - tw / 2) * h, b); g.lineTo(cx + dx * h, b - th * h); g.lineTo(cx + (dx + tw / 2) * h, b); g.fill();
    }
  } },
  sg: { name: 'Singapore', draw(g, w, h) {
    flagStripes(g, w, h, ['#ef3340', '#fff']);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.2, h * 0.25, h * 0.15, 0, 7); g.fill();
    g.fillStyle = '#ef3340'; g.beginPath(); g.arc(w * 0.24, h * 0.25, h * 0.15, 0, 7); g.fill();
    g.fillStyle = '#fff';
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; flagStar(g, w * 0.3 + Math.cos(a) * h * 0.08, h * 0.25 + Math.sin(a) * h * 0.08, h * 0.03); }
  } },
  au: { name: 'Úc', draw(g, w, h) {
    g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
    g.save(); unionJack(g, w / 2, h / 2); g.restore();
    g.fillStyle = '#fff'; flagStar(g, w * 0.25, h * 0.75, h * 0.1, -Math.PI / 2, 0.45);
    for (const [x, y, r] of [[0.75, 0.83, 0.05], [0.62, 0.45, 0.05], [0.75, 0.2, 0.05], [0.87, 0.4, 0.05], [0.8, 0.55, 0.03]]) flagStar(g, w * x, h * y, h * r, -Math.PI / 2, 0.45);
  } },
  br: { name: 'Brazil', draw(g, w, h) {
    g.fillStyle = '#009c3b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(w * 0.08, h / 2); g.lineTo(w / 2, h * 0.1); g.lineTo(w * 0.92, h / 2); g.lineTo(w / 2, h * 0.9); g.fill();
    g.fillStyle = '#002776'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.25, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = h / 40; g.beginPath(); g.arc(w * 0.45, h * 0.95, h * 0.5, -1.95, -1.0); g.stroke();
  } },
  it: { name: 'Ý', draw(g, w, h) { flagStripes(g, w, h, ['#009246', '#fff', '#ce2b37'], true); } },
  ca: { name: 'Canada', draw(g, w, h) {
    flagStripes(g, w, h, ['#d80621', '#fff', '#d80621'], true, [1, 2, 1]);
    g.fillStyle = '#d80621'; const cx = w / 2, cy = h / 2, s = h * 0.36;
    const leaf = [[0, -1], [0.12, -0.72], [0.3, -0.8], [0.25, -0.35], [0.6, -0.65], [0.55, -0.45], [0.85, -0.5], [0.75, -0.25], [0.95, -0.12], [0.5, 0.25], [0.55, 0.45], [0.05, 0.38], [0.05, 0.85], [-0.05, 0.85], [-0.05, 0.38], [-0.55, 0.45], [-0.5, 0.25], [-0.95, -0.12], [-0.75, -0.25], [-0.85, -0.5], [-0.55, -0.45], [-0.6, -0.65], [-0.25, -0.35], [-0.3, -0.8], [-0.12, -0.72]];
    g.beginPath(); leaf.forEach(([x, y]) => g.lineTo(cx + x * s, cy + y * s)); g.fill();
  } },
  id: { name: 'Indonesia', draw(g, w, h) { flagStripes(g, w, h, ['#ce1126', '#fff']); } },
  se: { name: 'Thụy Điển', draw(g, w, h) { g.fillStyle = '#006aa7'; g.fillRect(0, 0, w, h); g.fillStyle = '#fecc00'; g.fillRect(w * 5 / 16, 0, w * 2 / 16, h); g.fillRect(0, h * 0.4, w, h * 0.2); } },
  ua: { name: 'Ukraina', draw(g, w, h) { flagStripes(g, w, h, ['#0057b7', '#ffd700']); } },
};
const FIELDS = {
  vn: (g, w, h) => { g.fillStyle = '#da251d'; g.fillRect(0, 0, w, h); },
  jp: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); },
  kr: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); },
  cn: (g, w, h) => { g.fillStyle = '#de2910'; g.fillRect(0, 0, w, h); },
  us: (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, i * h / 13, w, h / 13 + 1); } },
  gb: (g, w, h) => { g.fillStyle = '#012169'; g.fillRect(0, 0, w, h); },
  in: (g, w, h) => flagStripes(g, w, h, ['#ff9933', '#fff', '#138808']),
  la: (g, w, h) => flagStripes(g, w, h, ['#ce1126', '#002868', '#ce1126'], false, [1, 2, 1]),
  kh: (g, w, h) => flagStripes(g, w, h, ['#032ea1', '#e00025', '#032ea1'], false, [1, 2, 1]),
  sg: (g, w, h) => flagStripes(g, w, h, ['#ef3340', '#fff']),
  au: (g, w, h) => { g.fillStyle = '#012169'; g.fillRect(0, 0, w, h); },
  br: (g, w, h) => { g.fillStyle = '#009c3b'; g.fillRect(0, 0, w, h); },
  ca: (g, w, h) => flagStripes(g, w, h, ['#d80621', '#fff', '#d80621'], true, [1, 4, 1]),
};
const liveryKey = () => '|' + flagKey + '|' + livMode;
// draw a flag (or only its background) into a canvas rectangle on the fuselage skin.
// The skin is wrapped around the body: on the right side canvas x runs upwards, on the left downwards;
// canvas y runs from the nose to the tail. side: +1 right, -1 left
function skinFlag(g, key, x0, x1, y0, y1, side, fieldOnly) {
  const w = 300, h = 200, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ku = (x1 - x0) / h, kv = (y1 - y0) / w;
  g.save();
  if (side > 0) g.setTransform(0, -kv, -ku, 0, cx + ku * h / 2, cy + kv * w / 2);
  else g.setTransform(0, kv, ku, 0, cx - ku * h / 2, cy - kv * w / 2);
  (fieldOnly && FIELDS[key] ? FIELDS[key] : FLAGS[key].draw)(g, w, h);
  g.restore();
}
// fuselage livery: X(h) maps a height on the body (-1 bottom .. 1 top) to the canvas x on the right side
function paintFlagSkin(g, W, H, L, R, X, o) {
  const pxV = H / L;                                   // canvas px per metre along the body
  if (livMode === 'full') {
    // the whole body in the flag's colours, with the full flag (true proportions) behind the wing
    const t0 = 0.075, t1 = 0.94;
    for (const side of [1, -1]) {
      const a = X(-0.97), b = X(0.97);
      const [x0, x1] = side > 0 ? [a, b] : [W - b, W - a];
      skinFlag(g, flagKey, x0, x1, t0 * H, t1 * H, side, true);
      const ph = 1.7 * R, pw = 1.5 * ph, pa = X(-0.75), pb = X(0.75);
      const [q0, q1] = side > 0 ? [pa, pb] : [W - pb, W - pa];
      const vc = 0.62 * H, half = pw * pxV / 2;
      skinFlag(g, flagKey, q0, q1, vc - half, vc + half, side, false);
    }
  } else {
    // a small flag on each side, behind the cockpit, under the windows
    const ph = 0.55 * R, pw = 1.5 * ph, a = X(-0.42), b = X(0.12);
    for (const side of [1, -1]) {
      const [x0, x1] = side > 0 ? [a, b] : [W - b, W - a];
      const vc = (o.cockpitT ?? 0.045) * H + 0.05 * H + pw * pxV / 2;
      skinFlag(g, flagKey, x0, x1, vc - pw * pxV / 2, vc + pw * pxV / 2, side, false);
    }
  }
}
// tail fin: the flag across the fin, in true proportions. phys: fin size in metres
function paintFlagFin(g, W, H, ph) {
  if (livMode === 'full' && FIELDS[flagKey]) { g.save(); g.scale(W / 300, H / 200); FIELDS[flagKey](g, 300, 200); g.restore(); }
  const yc = 0.55, chord = ph.root + (ph.tip - ph.root) * yc;
  let fh = 0.5 * ph.h, fw = 1.5 * fh;
  if (fw > chord * 0.85) { fw = chord * 0.85; fh = fw / 1.5; }
  const xc = ph.sweep * yc + chord / 2;
  const x0 = (xc - fw / 2) / ph.w * W, x1 = (xc + fw / 2) / ph.w * W;
  const y0 = (1 - yc - fh / ph.h / 2) * H, y1 = (1 - yc + fh / ph.h / 2) * H;
  g.save(); g.translate(x0, y0); g.scale((x1 - x0) / 300, (y1 - y0) / 200);
  FLAGS[flagKey].draw(g, 300, 200);
  g.restore();
}
const FLAG_ORDER = ['vn', 'us', 'jp', 'kr', 'cn', 'ru', 'fr', 'gb', 'de', 'it', 'in', 'th', 'la', 'kh', 'sg', 'id', 'au', 'br', 'ca', 'se', 'ua'];
// a flag as a canvas (cached), e.g. for decals and the flag pole on other planets
const flagCanvasCache = {};
function flagCanvas(key, w = 192, h = 128) {
  const k = key + ':' + w + 'x' + h;
  if (flagCanvasCache[k]) return flagCanvasCache[k];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  FLAGS[key].draw(cv.getContext('2d'), w, h);
  return (flagCanvasCache[k] = cv);
}
// livery settings (saved): which flag, painted on the tail only or over the whole body
let flagKey = 'vn', livMode = 'full';
try {
  const s = JSON.parse(localStorage.getItem('md11-livery') || 'null');
  if (s && FLAGS[s.flag]) { flagKey = s.flag; livMode = s.mode === 'tail' ? 'tail' : 'full'; }
} catch (e) {}

// ---- more aircraft (same spec format as the main lists) ----
const EXTRA_AIRLINERS = [
  { group: 'Máy bay các nước', name: 'Sukhoi Superjet 100', desc: 'Nga. Máy bay phản lực khu vực 2 động cơ, khoảng 100 ghế.', maxKt: 470, L: 29.9, R: 1.73, S: 13.9, wingY: -0.8, eng: { kind: 'jet', x: [5.0], r: 0.95, len: 2.9 }, fin: 0.3, color: 0x1565c0 },
  { group: 'Máy bay các nước', name: 'Ilyushin Il-96', desc: 'Nga. Máy bay thân rộng 4 động cơ tầm xa, được dùng làm chuyên cơ chở nguyên thủ.', maxKt: 490, L: 55.3, R: 3.05, S: 30.1, wingY: -1.2, eng: { kind: 'jet', x: [8.3, 14.8], r: 1.3, len: 4.2 }, fin: 0.3, color: 0x1565c0 },
  { group: 'Máy bay các nước', name: 'Tupolev Tu-154', desc: 'Liên Xô / Nga. Máy bay 3 động cơ gắn ở đuôi, đuôi chữ T; từng bay nhiều ở Việt Nam những năm 1990.', maxKt: 526, L: 48, R: 1.9, S: 18.8, wingY: -0.9, eng: { kind: 'rear', r: 0.85, len: 3.8 }, fin: 0.3, tailT: true, color: 0x0d47a1 },
  { group: 'Máy bay các nước', name: 'Mitsubishi SpaceJet M90', desc: 'Nhật Bản. Máy bay phản lực chở khách khu vực đầu tiên Nhật Bản tự thiết kế, khoảng 90 ghế.', maxKt: 470, L: 35.5, R: 1.47, S: 14.6, wingY: -0.75, eng: { kind: 'jet', x: [5.4], r: 0.95, len: 2.9 }, fin: 0.3, color: 0xc62828 },
  { group: 'Máy bay các nước', name: 'COMAC ARJ21', desc: 'Trung Quốc. Máy bay khu vực 2 động cơ gắn ở đuôi, đuôi chữ T, khoảng 90 ghế.', maxKt: 450, L: 33.5, R: 1.6, S: 13.7, wingY: -0.75, eng: { kind: 'rear', r: 0.8, len: 3.3 }, fin: 0.28, tailT: true, color: 0x2e7d32 },
  { group: 'Máy bay các nước', name: 'Antonov An-225 Mriya', desc: 'Ukraina. Máy bay vận tải lớn nhất từng được chế tạo, 6 động cơ, cánh cao. Chiếc duy nhất bị phá hủy năm 2022.', maxKt: 460, L: 84, R: 3.6, S: 44.2, wingY: 1.6, eng: { kind: 'jet', x: [9.5, 16.5, 23.5], r: 1.3, len: 4.6 }, fin: 0.3, color: 0x1565c0 },
];
const EXTRA_FIGHTERS = [
  { name: 'Mikoyan MiG-21', desc: 'Liên Xô. Tiêm kích cánh tam giác huyền thoại; Không quân Nhân dân Việt Nam đã dùng MiG-21 trong kháng chiến chống Mỹ.', maxKt: 1175,
    L: 14.5, W: 0.75, H: 0.75, S: 3.6, wingY: -0.1, intake: 'none', canopyZ: -2.9, canopyLen: 1.6,
    wing: { x0: 0.6, zLE: -0.8, rootC: 6.0, sweep: 5.0, tipC: 0.6, dih: -0.02 },
    tail: { x: 0, cant: 0, h: 2.4, rootC: 3.2, sweep: 2.0, tipC: 0.8, z0: 3.6 },
    htail: { x0: 0.5, span: 2.0, zLE: 5.2, rootC: 1.5, sweep: 1.0, tipC: 0.5 },
    engines: { x: [0], r: 0.45 }, liv: { base: 0xb7bcc2, canopy: 0x2a3440 } },
  { name: 'Sukhoi Su-30MK2', desc: 'Nga. Tiêm kích đa năng 2 chỗ ngồi, 2 động cơ, tầm bay xa; máy bay chủ lực của Không quân Việt Nam.', maxKt: 1150,
    L: 21.9, W: 1.5, H: 1.0, S: 7.35, wingY: -0.1, intake: 'none', canopyZ: -6.8, canopyLen: 3.0,
    wing: { x0: 1.6, zLE: -1.0, rootC: 8.0, sweep: 4.6, tipC: 1.6, dih: -0.03 },
    lex: { span: 0.8, zLE: -6.0, rootC: 5.0, sweep: 3.0, tipC: 0.5 },
    tail: { x: 2.2, cant: 0.05, h: 3.2, rootC: 3.0, sweep: 2.0, tipC: 1.2, z0: 6.5 },
    htail: { x0: 2.0, span: 4.3, zLE: 7.6, rootC: 2.4, sweep: 1.4, tipC: 0.9 },
    engines: { x: [1.3, -1.3], r: 0.6, nacelle: true }, liv: { base: 0x8fa3b8, camo: [0x6f8aa3, 0xb5c4d2, 0x4e6a85], canopy: 0x2a3440 } },
  { name: 'Dassault Rafale', desc: 'Pháp. Tiêm kích đa năng cánh tam giác có cánh mũi (canard), 2 động cơ, cất cánh được từ tàu sân bay.', maxKt: 1030,
    L: 15.3, W: 1.1, H: 1.0, S: 5.45, wingY: -0.35, intake: 'side', canopyZ: -4.3, canopyLen: 2.0,
    wing: { x0: 0.9, zLE: -0.6, rootC: 7.6, sweep: 5.8, tipC: 1.1, dih: -0.02 },
    canard: { span: 1.9, zLE: -3.6, y: 0.15, rootC: 1.4, sweep: 0.8, tipC: 0.5 },
    tail: { x: 0, cant: 0, h: 2.8, rootC: 3.4, sweep: 2.3, tipC: 1.0, z0: 3.8 },
    engines: { x: [0.5, -0.5], r: 0.45 }, liv: { base: 0x8f989f, canopy: 0xc9a227 } },
  { name: 'Saab JAS 39 Gripen', desc: 'Thụy Điển. Tiêm kích nhẹ cánh tam giác có canard, 1 động cơ, cất hạ cánh được trên đường quốc lộ.', maxKt: 1200,
    L: 14.1, W: 0.95, H: 0.95, S: 4.2, wingY: -0.2, intake: 'side', canopyZ: -3.9, canopyLen: 1.8,
    wing: { x0: 0.8, zLE: -0.2, rootC: 6.4, sweep: 4.6, tipC: 1.0, dih: -0.02 },
    canard: { span: 1.8, zLE: -3.0, y: 0.2, rootC: 1.3, sweep: 0.7, tipC: 0.5 },
    tail: { x: 0, cant: 0, h: 2.6, rootC: 3.0, sweep: 2.0, tipC: 0.9, z0: 3.6 },
    engines: { x: [0], r: 0.5 }, liv: { base: 0x8e979e, canopy: 0x2a3440 } },
  { name: 'Chengdu J-20', desc: 'Trung Quốc. Tiêm kích tàng hình thế hệ 5 cỡ lớn, có cánh mũi canard và 2 đuôi chéo.', maxKt: 1130,
    L: 20.4, W: 1.8, H: 1.0, S: 6.5, wingY: -0.15, intake: 'side', canopyZ: -6.0, canopyLen: 2.4,
    wing: { x0: 1.6, zLE: 0.4, rootC: 8.4, sweep: 5.6, tipC: 1.4, dih: -0.02 },
    canard: { span: 2.6, zLE: -3.8, y: 0.2, rootC: 2.0, sweep: 1.2, tipC: 0.6 },
    tail: { x: 1.6, cant: 0.3, h: 2.4, rootC: 2.8, sweep: 1.6, tipC: 1.0, z0: 7.0 },
    engines: { x: [0.7, -0.7], r: 0.55 }, liv: { base: 0x6d747c, canopy: 0xd4a52c } },
  { name: 'HAL Tejas', desc: 'Ấn Độ. Tiêm kích hạng nhẹ cánh tam giác không đuôi ngang, 1 động cơ, do Ấn Độ tự phát triển.', maxKt: 1060,
    L: 13.2, W: 0.8, H: 0.85, S: 4.1, wingY: -0.15, intake: 'side', canopyZ: -3.5, canopyLen: 1.6,
    wing: { x0: 0.7, zLE: -1.5, rootC: 7.0, sweep: 5.4, tipC: 0.8, dih: -0.02 },
    tail: { x: 0, cant: 0, h: 2.6, rootC: 2.8, sweep: 2.0, tipC: 0.8, z0: 3.3 },
    engines: { x: [0], r: 0.45 }, liv: { base: 0x9aa3ab, canopy: 0x2a3440 } },
  { name: 'KAI KF-21 Boramae', desc: 'Hàn Quốc. Tiêm kích thế hệ 4.5 mới, 2 động cơ, 2 đuôi chéo, thân góc cạnh giảm phản xạ radar.', maxKt: 1030,
    L: 16.9, W: 1.7, H: 1.0, S: 5.6, wingY: -0.15, intake: 'side', canopyZ: -4.8, canopyLen: 2.0,
    wing: { x0: 1.3, zLE: -1.0, rootC: 7.0, sweep: 3.6, tipC: 1.3, dih: -0.02 },
    tail: { x: 1.5, cant: 0.4, h: 2.5, rootC: 2.8, sweep: 1.6, tipC: 1.1, z0: 4.8 },
    htail: { x0: 1.3, span: 3.6, zLE: 5.8, rootC: 2.4, sweep: 1.4, tipC: 0.9 },
    engines: { x: [0.65, -0.65], r: 0.5 }, liv: { base: 0x7d858d, canopy: 0x2a3440 } },
];
// Concorde: a supersonic airliner, built with the delta-wing (fighter) builder at airliner scale
const CONCORDE_SPEC = { name: 'Aérospatiale / BAC Concorde', desc: 'Anh – Pháp. Máy bay chở khách siêu thanh huyền thoại, bay ở Mach 2, mũi cụp xuống khi cất hạ cánh. Ngừng bay năm 2003.', maxKt: 1176, pax: 100, k: 0.39 * 1.5, camK: 1,
  L: 61.7, W: 1.45, H: 1.6, S: 12.8, wingY: -0.6, intake: 'none', canopyZ: -26.5, canopyLen: 2.4,
  wing: { x0: 1.2, zLE: -6.0, rootC: 32, sweep: 26, tipC: 3.0, dih: -0.01 },
  tail: { x: 0, cant: 0, h: 11, rootC: 11, sweep: 8, tipC: 2.5, z0: 19 },
  engines: { x: [2.3, 3.9, -2.3, -3.9], r: 0.62, nacelle: true, len: 12, z: 20, zN: 26.5, y: -1.4 },
  liv: { base: 0xf4f6f8, canopy: 0x2a3440 } };

// ---- state shared by the main script and the add-on scripts ----
let lostCtl = false;        // engines off too long: the plane is out of control
let world = 'earth';        // earth | deep (solar system) | surface (on the Moon / a planet)
let surfBody = null;        // the body we are on, in 'surface'
let engOn = true;           // engines running (E toggles: drift with the engines off)
let viewMode = 'chase';     // chase | cockpit
let gearDown = true, flaps = 0;
let autoOn = false;         // autopilot / autoland engaged
let bhNear = 0;             // 0..1 how close the black hole is (sound, warnings)
let ctlYaw = 0, ctlPitch = 0;   // the pilot's stick input this frame (for the yoke in the cockpit)
let fovKick = 0;                // extra field of view for a moment (Mach breaks, warp)
