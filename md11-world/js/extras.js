// MD-11 World: flying systems and effects (loaded after the main script and cosmos.js).
// Landing gear and flaps, autopilot / autoland, engines off + countdown + the 20-point recovery,
// the 3D cockpit view with live instruments, Mach breaks with vapor cones and shock diamonds,
// a speed / lensing post-process pass, sprite fire, smoke and spray, and ditching (sinking) at sea.

// ================= UI =================
const css = document.createElement('style');
css.textContent = `
  #ctlBar { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); display: none; gap: 6px; z-index: 4; }
  #ctlBar button { min-width: 64px; height: 40px; padding: 0 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.5); background: rgba(8,20,38,0.62); color: #fff; font-size: 12px; font-weight: bold; touch-action: manipulation; line-height: 1.1; }
  #ctlBar button.on { background: rgba(46,125,50,0.85); }
  #ctlBar button.warn { background: rgba(198,40,40,0.85); }
  #ctlBar button.auto { background: rgba(0,131,143,0.9); }
  body.touch #ctlBar { left: calc(170px + env(safe-area-inset-left)); transform: none; bottom: calc(26px + env(safe-area-inset-bottom)); flex-wrap: wrap; max-width: calc(100vw - 460px); }
  body.touch #ctlBar button { min-width: 56px; height: 36px; font-size: 11px; }
  @media (orientation: portrait) { body.touch #ctlBar { left: calc(10px + env(safe-area-inset-left)); bottom: calc(170px + env(safe-area-inset-bottom)); max-width: calc(100vw - 100px); } body.touch #rotateHint { bottom: calc(256px + env(safe-area-inset-bottom)); } }
  #engRing { position: fixed; left: 50%; top: calc(70px + env(safe-area-inset-top)); transform: translateX(-50%); display: none; z-index: 5; text-align: center; pointer-events: none; text-shadow: 0 1px 4px #000; }
  #engRing svg { display: block; margin: 0 auto; }
  #engRing div { font-weight: bold; font-size: 13px; color: #ffcc80; margin-top: 2px; }
  #tapLayer { position: fixed; inset: 0; z-index: 8; display: none; touch-action: none; }
  #tapInfo { position: absolute; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); white-space: normal; max-width: 92vw; transform: translateX(-50%); padding: 8px 14px; border-radius: 12px; background: rgba(120,0,0,0.75); font-weight: bold; font-size: 16px; text-align: center; text-shadow: 0 1px 3px #000; }
  #tapDot { position: absolute; width: 76px; height: 76px; margin: -38px 0 0 -38px; border-radius: 50%; background: radial-gradient(circle, #fff59d 0%, #ffb300 55%, #e65100 100%); border: 3px solid #fff; box-shadow: 0 0 22px #ffab00; color: #3e2723; font-weight: 900; font-size: 26px; display: flex; align-items: center; justify-content: center; pointer-events: none; animation: tapPulse 0.6s ease-in-out infinite alternate; }
  @keyframes tapPulse { from { transform: scale(0.92); } to { transform: scale(1.08); } }
  #chk { position: fixed; right: calc(118px + env(safe-area-inset-right)); top: calc(64px + env(safe-area-inset-top)); display: none; padding: 8px 12px; border-radius: 10px; background: rgba(8,20,38,0.66); border: 1px solid rgba(255,255,255,0.3); font-size: 13px; line-height: 1.55; z-index: 3; text-shadow: 0 1px 3px #000; }
  #chk b { color: #ffe082; }
  body.touch #chk { font-size: 11px; right: calc(100px + env(safe-area-inset-right)); padding: 5px 8px; }
  #flagMenu { position: fixed; inset: 0; z-index: 12; display: none; align-items: center; justify-content: center; background: rgba(4,10,22,0.6); }
  #flagMenu .box { background: rgba(10,24,46,0.95); border: 1px solid rgba(255,255,255,0.35); border-radius: 14px; padding: 10px 14px 14px; width: min(560px, 94vw); max-height: 90vh; display: flex; flex-direction: column; text-align: center; box-sizing: border-box; }
  #flagMenu .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px; }
  #flagMenu h2 { margin: 2px 8px; font-size: 18px; }
  #flagMenu .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; margin: 8px 0 0; overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-y; min-height: 0; }
  #flagMenu .grid button { background: none; border: 2px solid transparent; border-radius: 8px; color: #fff; font-size: 11px; padding: 4px; }
  #flagMenu .grid button.sel { border-color: #ffd54f; background: rgba(255,213,79,0.15); }
  #flagMenu img { width: 66px; height: 44px; display: block; margin: 0 auto 3px; box-shadow: 0 1px 4px #000; }
  #flagMenu .mode button, #flagMenu .close { margin: 3px; padding: 7px 12px; border-radius: 10px; border: 1px solid #fff; background: rgba(255,255,255,0.1); color: #fff; font-weight: bold; }
  #flagMenu .close { background: #2e7d32; border-color: #a5d6a7; }
  #flagMenu .mode button.sel { background: #2e7d32; }
`;
document.head.appendChild(css);
const el = (tag, id, parent = document.body) => { const e = document.createElement(tag); if (id) e.id = id; parent.appendChild(e); return e; };
const ctlBar = el('div', 'ctlBar');
const CTL = {};
for (const [k, label, fn] of [['gear', 'CÀNG ▼', () => toggleGear()], ['flaps', 'CÁNH TÀ', () => cycleFlaps()], ['eng', 'MÁY', () => toggleEngine()], ['auto', 'TỰ ĐỘNG', () => toggleAuto()], ['tgt', 'ĐÍCH ▸', () => cycleTarget()]]) {
  const b = el('button', null, ctlBar); b.textContent = label;
  b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); sfx.init(); fn(); });
  CTL[k] = b;
}
const engRing = el('div', 'engRing');
engRing.innerHTML = '<svg width="74" height="74" viewBox="0 0 74 74"><circle cx="37" cy="37" r="31" fill="rgba(8,20,38,0.6)" stroke="rgba(255,255,255,0.2)" stroke-width="6"/><circle id="engArc" cx="37" cy="37" r="31" fill="none" stroke="#ffb300" stroke-width="6" stroke-linecap="round" transform="rotate(-90 37 37)" stroke-dasharray="194.8" stroke-dashoffset="0"/><text id="engNum" x="37" y="45" text-anchor="middle" font-size="24" font-weight="900" fill="#fff">12</text></svg><div>MÁY TẮT · THẢ TRÔI</div>';
const tapLayer = el('div', 'tapLayer');
const tapInfo = el('div', 'tapInfo', tapLayer), tapDot = el('div', 'tapDot', tapLayer);
const chkEl = el('div', 'chk');
const flagMenu = el('div', 'flagMenu');

// ================= Landing gear and flaps =================
let gearK = 1, takeoffWatch = false;
function addGear(g) {
  const sc = g.scale.x, d = g.dims || { L: 40, R: 3, S: 15 }, gY = -1.5 / sc;
  const fighter = !!(g.camK && g.camK < 1) || g.eye;
  const L = d.L, R = d.R;
  const wr = Math.max(0.35, (fighter ? 0.28 : 0.2) * R + 0.15);
  const strutMat = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.8, roughness: 0.3 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const legs = [];
  const mk = (x, z, top, wheels) => {
    top += g.lift || 0;
    const leg = new THREE.Group(); leg.position.set(x, top, z); g.add(leg);
    const len = top - (gY + wr);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.22, wr * 0.22, len, 8), strutMat); st.position.y = -len / 2; st.castShadow = true; leg.add(st);
    const wg = new THREE.CylinderGeometry(wr, wr, wr * 0.7, 18); wg.rotateZ(Math.PI / 2);
    for (const wx of wheels) { const w = new THREE.Mesh(wg, tyre); w.position.set(wx, -len, 0); w.castShadow = true; leg.add(w); }
    leg.userData.fold = x === 0 ? -1.4 : (x > 0 ? 1 : -1) * 1.45;
    legs.push(leg);
  };
  if (fighter) {
    const zN = g.eye ? g.eye[2] + 1.5 : -L * 0.3;
    mk(0, zN, -R * 0.5, [0]);
    for (const s of [1, -1]) mk(s * Math.max(1.0, (d.S || 5) * 0.28), L * 0.08, -R * 0.4, [0]);
  } else {
    mk(0, -L * 0.37, -R * 0.7, [-wr * 0.45, wr * 0.45]);
    const many = L > 60;
    for (const s of [1, -1]) mk(s * R * 0.85, L * 0.03, -R * 0.6, [-wr * 0.45, wr * 0.45]);
    if (many) for (const s of [1, -1]) mk(s * R * 0.4, L * 0.1, -R * 0.75, [-wr * 0.45, wr * 0.45]);
  }
  g.gear = legs;
}
function poseGear() {
  if (!player || !player.gear) return;
  for (const l of player.gear) {
    l.visible = gearK > 0.04;
    if (l.position.x === 0) l.rotation.x = (1 - gearK) * l.userData.fold; else l.rotation.z = (1 - gearK) * l.userData.fold;
  }
}
function toggleGear() {
  if (state !== 'play' && state !== 'falling') return;
  if (landed && gearDown) { toast('Đang ở trên mặt đất: không thể thu càng', 1500, '#ffab40'); return; }
  gearDown = !gearDown;
  snd.thump(0.7, 140);
  toast(gearDown ? 'HẠ CÀNG ▼' : 'THU CÀNG ▲', 1200, '#c5e1a5');
}
function cycleFlaps() {
  if (state !== 'play' && state !== 'falling') return;
  flaps = (flaps + 1) % 3;
  snd.thump(0.3, 400);
  toast(flaps ? 'CÁNH TÀ ' + (flaps * 15) + '° (bay chậm được hơn, dễ hạ cánh)' : 'THU CÁNH TÀ', 1500, '#c5e1a5');
}
function stallKt() { return 100 - flaps * 16; }

// ================= Engines off: drifting, countdown, losing control =================
const ENG_OFF_T = 12;
let engT = 0;
function toggleEngine() {
  if (state !== 'play') return;
  if (lostCtl) return;
  engOn = !engOn;
  snd.thump(0.8, 90);
  if (engOn) { engT = 0; toast('KHỞI ĐỘNG LẠI ĐỘNG CƠ', 1600, '#aef4a0'); }
  else { engT = landed ? 0 : ENG_OFF_T; toast(landed ? 'Tắt máy' : 'TẮT MÁY! Thả trôi... bật lại trước khi hết giờ (E)', 2400, '#ffcc80'); }
}
function engineCountdown(dt) {
  const show = !engOn && !landed && engT > 0 && state === 'play' && !lostCtl;
  engRing.style.display = show ? 'block' : 'none';
  if (!show) return;
  const prev = Math.ceil(engT);
  engT -= dt;
  document.getElementById('engArc').setAttribute('stroke-dashoffset', (194.8 * (1 - engT / ENG_OFF_T)).toFixed(1));
  document.getElementById('engArc').setAttribute('stroke', engT < 4 ? '#ff5252' : '#ffb300');
  document.getElementById('engNum').textContent = Math.max(0, Math.ceil(engT));
  if (Math.ceil(engT) !== prev && engT > 0) snd.beep(engT < 4 ? 1046 : 784, 0.07, 0.06);
  if (engT <= 0) loseCtlEngine();
}
function loseCtlEngine() {
  lostCtl = true; engRing.style.display = 'none';
  snd.say('Warning. Loss of control', 4);
  toast('MẤT LÁI!', 2500, '#ff5252');
  if (world === 'deep') tapGame.start();
  else { stall(); crashReason = 'Tắt máy thả trôi quá lâu: máy bay mất lái và rơi xuống!'; }
}
// stalls (and engine-off falls) can be saved by tapping the 20 points
const _stall = stall;
stall = function () { _stall(); snd.say('Stall. Stall', 3); tapGame.start(); };

// ================= Tap 20 points to recover =================
const tapGame = {
  on: false, n: 0, total: 20, x: 0, y: 0,
  start() {
    if (this.on) return;
    this.on = true; this.n = 0;
    tapLayer.style.display = 'block';
    this.place();
  },
  stop() { this.on = false; tapLayer.style.display = 'none'; },
  place() {
    const W = innerWidth, H = innerHeight;
    let x, y, k = 0;
    do { x = W * (0.1 + Math.random() * 0.8); y = H * (0.2 + Math.random() * 0.68); k++; } while (k < 20 && Math.hypot(x - this.x, y - this.y) < Math.min(W, H) * 0.25);
    this.x = x; this.y = y;
    tapDot.style.left = x + 'px'; tapDot.style.top = y + 'px';
    tapDot.textContent = this.n + 1;
    tapInfo.innerHTML = 'MẤT LÁI! Chạm đúng điểm để lấy lại điều khiển: <span style="color:#ffd54f">' + this.n + ' / ' + this.total + '</span>' + (TOUCH ? '' : '<br><small>(bấm chuột vào điểm sáng)</small>');
  },
  hit(e) {
    const r = TOUCH ? 52 : 44;
    if (Math.hypot(e.clientX - this.x, e.clientY - this.y) <= r) {
      this.n++;
      snd.beep(700 + this.n * 25, 0.05, 0.05);
      if (this.n >= this.total) { this.stop(); recover(); return; }
      this.place();
    } else {
      this.n = 0;
      snd.beep(160, 0.3, 0.1);
      toast('CHẠM SAI! Làm lại từ đầu', 1200, '#ff5252');
      flash(0.25);
      this.place();
    }
  },
};
tapLayer.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (tapGame.on) tapGame.hit(e); });
function recover() {
  lostCtl = false; engOn = true; engT = 0;
  if (world !== 'deep' && state === 'falling' && fall) {
    for (const b of burners) if (b.obj === player) b.life = 0;
    fall = null; state = 'play';
    P.theta = 0.15; P.phi = 0; kt = Math.max(kt, stallKt() + 90); stallT = 0; liftT = 0;
    showMsg();
  }
  snd.thump(0.9, 90);
  toast('LẤY LẠI ĐIỀU KHIỂN! Động cơ đã khởi động lại', 2600, '#aef4a0');
}

// ================= Autopilot and autoland =================
let apState = null;
function toggleAuto() {
  if (state !== 'play') return;
  autoOn = !autoOn;
  apState = null;
  if (autoOn) {
    engOn = true; engT = 0;
    if (world === 'deep') toast('LÁI TỰ ĐỘNG: bay tới ' + NAV_BY[target].name + (NAV_BY[target].land ? ' rồi hạ cánh' : ''), 2600, '#80deea');
    else if (landed) { autoOn = false; toast('Cất cánh trước đã, rồi bật lái tự động để hạ cánh', 2200, '#ffab40'); return; }
    else toast('LÁI TỰ ĐỘNG HẠ CÁNH: bay vào ' + (world === 'surface' ? 'bãi đáp' : 'sân bay ' + nearestAirport().name), 2600, '#80deea');
    snd.say('Autopilot engaged', 2);
  } else { toast('Tắt lái tự động: bạn tự lái (hạ cánh thủ công)', 1800, '#ffe082'); snd.beep(523, 0.12); snd.beep(392, 0.2); }
}
function autoAirport() {
  if (world === 'surface') return { x: 0, z: 0, psi: 0, s: 0, c: 1, E: surfH(0, 0), name: 'Bãi đáp', pad: true };
  return nearestAirport();
}
function autoSteer(dt) {
  if (world === 'deep') return false;
  if (landed && !apState) return false;
  if (!apState) {
    const a = autoAirport(), q = apLocal(a, P.x, P.z);
    apState = { a, dir: q.u <= 0 ? 1 : -1, phase: 'fix', touched: false };
  }
  const st = apState, a = st.a, dir = st.dir, half = a.pad ? 0 : RW_L / 2;
  const hdg = a.psi + (dir > 0 ? 0 : Math.PI);
  const q = apLocal(a, P.x, P.z), s = -half - dir * q.u;           // distance before the threshold
  const toW = (u, w) => [a.x + u * a.s + w * a.c, a.z - u * a.c + w * a.s];
  const maxKt = PLANES[planeIdx].maxKt;
  const gh = terrainH(P.x, P.z), alt = P.y - gh;
  if (landed) {
    st.touched = true;
    // roll out on the centreline and brake to a stop
    const dp = Math.atan2(Math.sin(hdg - P.psi), Math.cos(hdg - P.psi)) - clamp(q.w * dir * 0.01, -0.2, 0.2);
    P.psi += clamp(dp * 2, -0.5, 0.5) * dt; P.phi *= 0.9; P.theta = 0;
    throttle = 0; kt = Math.max(0, kt - 55 * dt);
    if (kt < 2) { autoOn = false; apState = null; toast('Đã dừng hẳn. Tắt lái tự động.', 2400, '#aef4a0'); }
    return true;
  }
  const sTd = a.pad ? 0 : -45;
  let tu, tw, yDes, ktDes;
  const aligned = s > 250 && Math.abs(q.w) < Math.max(60, s * 0.3) && Math.cos(P.psi - hdg) > 0.55;
  if (st.phase === 'fix' && aligned) st.phase = 'final';
  // far too high for the distance left: spiral down first, then come back to the approach
  const slopeY = (a.E || 0) + Math.max(s, 300) * 0.062;
  if (st.phase !== 'spiral' && alt > 120 && P.y - slopeY > Math.max(s, 0) * 0.22 + 160) st.phase = 'spiral';
  if (st.phase === 'spiral') {
    if (P.y - ((a.E || 0) + 260) < 40) st.phase = 'fix';
    P.psi += 0.32 * dt;
    P.phi += (0.42 - P.phi) * Math.min(1, dt * 2);
    P.theta += (-0.42 - P.theta) * Math.min(1, dt * 2);
    throttle = clamp(300 / maxKt, 0.03, 1);
    if (kt > 340) kt -= 60 * dt;
    return true;
  }
  if (st.phase === 'fix') {
    const sF = 1500;
    tu = -dir * (half + sF); tw = 0;
    const [fx, fz] = toW(tu, tw), dF = Math.hypot(fx - P.x, fz - P.z);
    if (dF < 260) st.phase = 'final';
    yDes = (a.E || 0) + 150 + clamp(dF * 0.1, 0, 500);
    ktDes = clamp(dF / 6, 220, Math.max(320, Math.min(maxKt, 650)));
  }
  if (st.phase === 'final') {
    const sp = Math.max(s - 380, sTd);
    tu = -dir * (half + sp); tw = 0;
    yDes = (a.E || 0) + 1.5 + Math.max(0, s - sTd) * 0.062;
    ktDes = clamp(110 + (s - 400) * 0.12, 172, Math.max(260, Math.min(maxKt, 650)));
    if (s < 1800) { if (!gearDown) { gearDown = true; snd.thump(0.7, 140); toast('Lái tự động: HẠ CÀNG', 1200, '#c5e1a5'); } if (flaps < 2) flaps = 2; }
    if (alt < 9) yDes = gh + 1.2;                                     // flare
  }
  if (kt > ktDes + 200) yDes = Math.max(yDes, P.y - 2, (a.E || 0) + 300);   // far too fast: slow down before descending
  const [px, pz] = toW(tu, tw);
  const psiD = Math.atan2(px - P.x, -(pz - P.z));
  const dp = Math.atan2(Math.sin(psiD - P.psi), Math.cos(psiD - P.psi));
  const rate = clamp(dp * 1.3, -0.6, 0.6);
  P.psi += rate * dt;
  const bankMax = st.phase === 'final' && s < 500 ? 0.12 : 0.5;
  P.phi += (clamp(rate / 0.6 * 0.5, -bankMax, bankMax) - P.phi) * Math.min(1, dt * 3);
  const thD = clamp(Math.atan2(yDes - P.y, Math.max(40, speedOf(kt) * 2.2)), alt < 9 ? -0.05 : -0.32, 0.3);
  P.theta += (thD - P.theta) * Math.min(1, dt * 2.5);
  throttle = clamp(ktDes / maxKt, 0.03, 1);
  if (kt > ktDes + 40) kt -= Math.max(40, (kt - ktDes) * 0.7) * dt;
  return true;
}

// ================= Mach: booms, vapor cone, shock diamonds =================
const MACH_MARKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 40, 50, 75, 100, 200, 500, 1000, 1e4, 1e5, 1e6];
let vaporPulse = 0;
function machCheck(prevKt, nowKt) {
  const a = prevKt / MACH_KT, b = nowKt / MACH_KT;
  let hit = 0;
  for (const m of MACH_MARKS) if (a < m && b >= m) hit = m;
  if (!hit) return;
  if (hit === 1) sonicBoom();
  else {
    const pos = V3(P.x, P.y, P.z);
    addRing(pos, 4 + hit * 0.1, 1.2, 0xffffff, fwd.clone());
    addRing(pos.clone().addScaledVector(fwd, -6), 3, 1.5, 0xb3e5fc, fwd.clone());
    flash(0.25);
    toast(hit >= 5 && hit < 25 ? 'MACH ' + hit + ' · SIÊU VƯỢT ÂM!' : 'MACH ' + fmtNum(hit) + '!', 1800, '#ffd54f');
  }
  snd.sonic(hit);
  fovKick = Math.min(16, 8 + Math.log2(hit) * 2);
  shakeExtra = Math.max(shakeExtra, 1.3);
  vaporPulse = 1;
}
const vaporMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const vaporTex = (() => {   // streaky, cloudy cone surface
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.25) + ')'; g.fillRect(Math.random() * 256, 0, 1 + Math.random() * 4, 64); }
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
  return new THREE.CanvasTexture(cv);
})();
vaporMat.map = vaporTex;
function addVapor(g) {
  const d = g.dims || { L: 30, R: 2, S: 10 };
  const geo = new THREE.ConeGeometry(1, 1, 40, 1, true); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 0.5);
  const m = new THREE.Mesh(geo, vaporMat);
  m.position.set(0, 0, -d.L * 0.3);
  m.scale.set((d.S || 10) * 0.95, (d.S || 10) * 0.75, d.L * 0.45);
  m.visible = false; m.castShadow = false;
  g.add(m); g.vapor = m;
}
const diamondTex = glowTex2;
function addDiamonds(g) {
  g.diamonds = [];
  for (const f of g.flames || []) for (let k = 0; k < 4; k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: diamondTex, color: 0xfff3e0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.copy(f.o.position).add(V3(0, 0, f.r * (1.6 + k * 1.7)));
    sp.userData.s = f.r * (1.6 - k * 0.25);
    sp.visible = false; g.add(sp); g.diamonds.push(sp);
  }
}
// flags on the fins of fighters (airliners have them painted on the fin)
function addFinFlags(g) {
  if (!g.finTops) return;
  const tx = new THREE.CanvasTexture(flagCanvas(flagKey, 192, 128));
  const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5, metalness: 0.1 });
  for (const f of g.finTops) {
    const t = f.t, yc = 0.45, chord = t.rootC + (t.tipC - t.rootC) * yc;
    const w = chord * 0.6, h = w / 1.5;
    const grp = new THREE.Group(); grp.position.set(f.x, f.y, f.z); grp.rotation.z = f.cant; g.add(grp);
    for (const sd of [1, -1]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      pl.rotation.y = sd * Math.PI / 2;
      pl.position.set(sd * 0.125, t.h * yc, t.sweep * yc + chord * 0.5);
      grp.add(pl);
    }
  }
}
function liftAirframe(g) {
  const y0 = g.position.y;
  g.updateMatrixWorld(true);
  const minY = new THREE.Box3().setFromObject(g).min.y - y0;
  const lift = Math.max(0, -1.2 - minY);            // world units
  g.lift = lift / g.scale.x;                        // in the model's own units
  if (lift > 0) for (const c of g.children) c.position.y += g.lift;
  if (g.eye) g.eye = [g.eye[0], g.eye[1] + g.lift, g.eye[2]];
}
const _setPlane = setPlane;
setPlane = function (i) {
  _setPlane(i);
  liftAirframe(player);
  addGear(player); addVapor(player); addDiamonds(player); addFinFlags(player);
  poseGear();
};

// ================= Cockpit view =================
scene.add(camera);
const rig = new THREE.Group(); rig.visible = false; camera.add(rig);
const ckDark = new THREE.MeshLambertMaterial({ color: 0x2a2f36, emissive: 0x0b0d10 });
const ckFrame = new THREE.MeshLambertMaterial({ color: 0x1b1e23, emissive: 0x060708 });
const dash = new THREE.Mesh(new THREE.BoxGeometry(1, 0.55, 0.7), ckDark); rig.add(dash);
const glare = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.42), ckFrame); rig.add(glare);
const instCv = document.createElement('canvas'); instCv.width = 1024; instCv.height = 256;
const instCtx = instCv.getContext('2d');
const instTex = new THREE.CanvasTexture(instCv); instTex.anisotropy = MAX_ANISO;
const screens = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), new THREE.MeshBasicMaterial({ map: instTex, toneMapped: false })); rig.add(screens);
const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), ckFrame), pillarR = pillarL.clone(), post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), ckFrame);
const roof = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 0.5), ckDark);
rig.add(pillarL, pillarR, post, roof);
const yoke = new THREE.Group(); rig.add(yoke);
{
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 8), ckFrame); col.position.y = -0.25; yoke.add(col);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.04), ckFrame); yoke.add(bar);
  for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.05), ckFrame); h.position.set(s * 0.17, 0.05, 0); yoke.add(h); }
}
// fighter HUD: green symbols on a glass plate
const hudCv = document.createElement('canvas'); hudCv.width = 512; hudCv.height = 384;
const hudCtx = hudCv.getContext('2d'), hudTex = new THREE.CanvasTexture(hudCv);
const hudGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.465), new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
rig.add(hudGlass);
let instT = 0, nearSave = camera.near;
function layoutRig() {
  const isF = !!(player && player.eye && player.camK < 1);
  const hh = Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect;
  // sizes at a distance d: the visible half-height is hh * d
  const dS = 0.8, sw = Math.min(2 * hw * dS * 0.9, 4 * hh * dS * 0.5 * 1.6), sh = sw * 0.25;
  screens.scale.set(sw, sw, 1); screens.rotation.x = -0.25;
  screens.position.set(0, -hh * dS + sh * 0.55, -dS);
  const dD = 0.9, W = 2 * hw * dD * 1.2;
  dash.scale.set(W, 1, 1); dash.position.set(0, -hh * dD + (sh / dS * dD) * 1.05 - 0.275 + 0.02, -dD - 0.35);
  glare.scale.x = W; glare.position.set(0, dash.position.y + 0.3, -dD - 0.2);
  for (const [p, s] of [[pillarL, -1], [pillarR, 1]]) { p.position.set(s * hw * 1.0 * 1.02, 0.1, -1.02); p.rotation.z = s * 0.28; }
  post.position.set(0, hh * 0.5, -1.04); post.scale.set(0.6, 1, 0.6); post.visible = !isF;
  roof.scale.x = W * 1.2; roof.position.set(0, hh * 1.02 + 0.16, -0.95); roof.visible = !isF;
  yoke.position.set(-Math.min(0.42, hw * 0.45), screens.position.y + sh * 0.2, -0.6); yoke.visible = !isF && camera.aspect > 1.1;
  hudGlass.visible = isF; hudGlass.position.set(0, -0.02, -1.15);
}
function cockpitCam(dt) {
  const on = viewMode === 'cockpit' && !board && player && (state === 'play' || state === 'falling' || state === 'paused');
  rig.visible = on;
  const near = on ? 0.05 : 0.5;
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  if (!on) return;
  const d = player.dims || { L: 40, R: 3 };
  const eye = player.eye && player.camK < 1 ? V3(...player.eye) : player.eye ? V3(...player.eye) : V3(0, d.R * 0.4 + (player.lift || 0), -d.L / 2 + Math.max(2.4, d.L * 0.07));
  camera.position.copy(player.localToWorld(eye));
  player.getWorldQuaternion(camera.quaternion);
  const sh = Math.max(shake, shakeExtra * 0.5, speedF * speedF * 0.1 + (boosting ? 0.12 : 0));
  if (sh > 0) camera.rotateX((Math.random() - 0.5) * 0.01 * sh), camera.rotateY((Math.random() - 0.5) * 0.01 * sh);
  layoutRig();
  yoke.rotation.z = -ctlYaw * 0.6; yoke.position.z += ctlPitch * -0.05;
  instT -= dt;
  if (instT <= 0) { instT = 1 / 12; drawInstruments(); if (hudGlass.visible) drawHud(); }
}
function toggleView() {
  viewMode = viewMode === 'cockpit' ? 'chase' : 'cockpit';
  toast(viewMode === 'cockpit' ? 'Góc nhìn: TRONG BUỒNG LÁI' : 'Góc nhìn: phía sau máy bay', 1300, '#c5cae9');
  document.getElementById('bView').style.background = viewMode === 'cockpit' ? 'rgba(46,125,50,0.8)' : '';
}
function drawInstruments() {
  const g = instCtx, W = 1024, H = 256;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);
  const deep = world === 'deep';
  // ---- PFD: attitude, speed and altitude ----
  g.save(); g.beginPath(); g.rect(14, 14, 310, 228); g.clip();
  g.translate(169, 128); g.rotate(-P.phi); g.translate(0, P.theta * 220);
  g.fillStyle = deep ? '#0a0f2a' : '#2f7fd8'; g.fillRect(-400, -500, 800, 500);
  g.fillStyle = deep ? '#1b1206' : '#8a5a2b'; g.fillRect(-400, 0, 800, 500);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-400, 0); g.lineTo(400, 0); g.stroke();
  g.font = '14px Arial'; g.fillStyle = '#fff'; g.textAlign = 'center';
  for (let k = -3; k <= 3; k++) if (k) { const y = -k * 0.1745 * 220; g.beginPath(); g.moveTo(-30, y); g.lineTo(30, y); g.stroke(); g.fillText(Math.abs(k * 10), 46, y + 5); }
  g.restore();
  g.strokeStyle = '#ffd54f'; g.lineWidth = 5; g.beginPath(); g.moveTo(110, 128); g.lineTo(150, 128); g.lineTo(160, 140); g.moveTo(228, 128); g.lineTo(188, 128); g.lineTo(178, 140); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(14, 104, 74, 48); g.fillRect(250, 104, 74, 48);
  g.fillStyle = '#fff'; g.font = 'bold 22px Arial'; g.textAlign = 'center';
  g.fillText(kt < 1e5 ? Math.round(kt) : fmtNum(kt).slice(0, 6), 51, 136); g.font = '11px Arial'; g.fillText('KT', 51, 150);
  const altFt = deep ? 0 : Math.max(0, Math.round((P.y - terrainH(P.x, P.z)) * 3.281));
  g.font = 'bold 20px Arial'; g.fillText(deep ? '---' : altFt, 287, 136); g.font = '11px Arial'; g.fillText('FT', 287, 150);
  g.fillStyle = '#fff'; g.font = 'bold 16px Arial';
  const hdg = Math.round(((P.psi * 180 / Math.PI) % 360 + 360) % 360);
  g.fillText('HDG ' + String(hdg).padStart(3, '0'), 169, 236);
  // ---- ND: where to go ----
  g.strokeStyle = '#2b3440'; g.strokeRect(340, 14, 340, 228);
  g.save(); g.beginPath(); g.rect(342, 16, 336, 224); g.clip();
  const cx = 510, cy = 220, R = 180;
  g.strokeStyle = '#e0e0e0'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  g.fillStyle = '#fff'; g.font = '12px Arial';
  for (let k = -3; k <= 3; k++) { const a = -Math.PI / 2 + k * 0.2; g.fillText(String(((Math.round(hdg / 10) + k * 1) * 10 + 360) % 360).padStart(3, '0'), cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12)); }
  let tgtName = '', tgtDist = '', bearing = null;
  if (deep) {
    const tg = NAV_BY[target];
    if (tg) { const d = V3().subVectors(tg.pos, S); bearing = Math.atan2(d.x, -d.z); tgtName = tg.name; tgtDist = fmtKm(Math.max(0, d.length() - (tg.R || 0))); }
  } else {
    const a = world === 'surface' ? { x: 0, z: 0, name: 'BÃI ĐÁP' } : nearestAirport();
    const dx = a.x - P.x, dz = a.z - P.z; bearing = Math.atan2(dx, -dz);
    tgtName = a.name; tgtDist = (Math.hypot(dx, dz) / SPEED_SCALE / 1000).toFixed(1) + ' km';
  }
  if (bearing != null) {
    const rel = Math.atan2(Math.sin(bearing - P.psi), Math.cos(bearing - P.psi));
    const a = -Math.PI / 2 + clamp(rel, -1.2, 1.2) * 0.65;
    g.fillStyle = '#e040fb'; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); g.lineTo(cx + Math.cos(a - 0.05) * (R - 30), cy + Math.sin(a - 0.05) * (R - 30)); g.lineTo(cx + Math.cos(a + 0.05) * (R - 30), cy + Math.sin(a + 0.05) * (R - 30)); g.fill();
    g.strokeStyle = 'rgba(224,64,251,0.6)'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (R - 30), cy + Math.sin(a) * (R - 30)); g.stroke(); g.setLineDash([]);
  }
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 14); g.lineTo(cx - 9, cy + 6); g.lineTo(cx + 9, cy + 6); g.fill();
  g.restore();
  g.fillStyle = '#e040fb'; g.font = 'bold 15px Arial'; g.textAlign = 'left'; g.fillText(tgtName, 352, 34);
  g.fillStyle = '#fff'; g.font = '13px Arial'; g.fillText(tgtDist, 352, 52);
  // ---- EICAS: engines, gear, flaps, warnings ----
  g.textAlign = 'left';
  const n1 = engOn ? clamp(snd.spool || throttle, 0, 1.15) : 0;
  const engs = Math.max(1, (player && player.flames ? player.flames.length : 2));
  for (let k = 0; k < Math.min(4, engs); k++) {
    const x = 706 + k * 46;
    g.fillStyle = '#1d242d'; g.fillRect(x, 26, 30, 120);
    g.fillStyle = n1 > 1 ? '#ffb300' : '#4caf50'; g.fillRect(x, 26 + 120 * (1 - Math.min(1, n1)), 30, 120 * Math.min(1, n1));
    g.fillStyle = '#fff'; g.font = '11px Arial'; g.fillText('N1', x + 6, 160);
  }
  g.font = 'bold 15px Arial';
  g.fillStyle = gearK > 0.95 ? '#4caf50' : gearK < 0.05 ? '#9e9e9e' : '#ffb300'; g.fillText(gearK > 0.95 ? 'GEAR DOWN' : gearK < 0.05 ? 'GEAR UP' : 'GEAR TRANSIT', 900, 40);
  g.fillStyle = flaps ? '#4fc3f7' : '#9e9e9e'; g.fillText('FLAPS ' + flaps * 15, 900, 64);
  g.fillStyle = engOn ? '#4caf50' : '#ff5252'; g.fillText(engOn ? 'ENG RUN' : 'ENG OFF', 900, 88);
  if (autoOn) { g.fillStyle = '#4dd0e1'; g.fillText('AUTOLAND', 900, 112); }
  const warn = state === 'falling' ? 'PULL UP' : (!landed && kt < stallKt() + 15 && !deep) ? 'STALL' : !engOn ? 'ENGINE' : bhNear > 0.3 ? 'GRAVITY' : '';
  if (warn && Math.floor(performance.now() / 300) % 2) { g.fillStyle = '#d50000'; g.fillRect(890, 180, 120, 40); g.fillStyle = '#fff'; g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText(warn, 950, 207); }
  instTex.needsUpdate = true;
}
function drawHud() {
  const g = hudCtx, W = 512, H = 384;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = g.fillStyle = '#5dff7a'; g.lineWidth = 2; g.font = 'bold 18px Arial'; g.textAlign = 'center';
  g.save(); g.translate(W / 2, H / 2); g.rotate(-P.phi);
  for (let k = -4; k <= 4; k++) {
    const y = (k * 0.0873 - P.theta) * -600;
    if (Math.abs(y) > 170) continue;
    g.setLineDash(k < 0 ? [10, 8] : []);
    g.beginPath(); g.moveTo(-120, y); g.lineTo(-40, y); g.moveTo(40, y); g.lineTo(120, y); g.stroke();
    if (k) g.fillText(k * 5, 145, y + 6);
  }
  g.setLineDash([]); g.restore();
  g.beginPath(); g.arc(W / 2, H / 2, 8, 0, 7); g.moveTo(W / 2 - 26, H / 2); g.lineTo(W / 2 - 8, H / 2); g.moveTo(W / 2 + 8, H / 2); g.lineTo(W / 2 + 26, H / 2); g.moveTo(W / 2, H / 2 - 8); g.lineTo(W / 2, H / 2 - 18); g.stroke();
  g.textAlign = 'left'; g.fillText(Math.round(Math.min(kt, 99999)) + ' KT', 14, 40);
  g.fillText('M ' + (kt / MACH_KT).toFixed(2), 14, 64);
  g.textAlign = 'right'; g.fillText(world === 'deep' ? '---' : Math.round((P.y - terrainH(P.x, P.z)) * 3.281) + ' FT', W - 14, 40);
  g.textAlign = 'center'; g.fillText(String(Math.round(((P.psi * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0'), W / 2, 30);
  hudTex.needsUpdate = true;
}

// ================= Post-processing: speed blur, lensing, wormhole tunnel, heat =================
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  uniforms: {
    tD: { value: null }, uBlur: { value: 0 }, uAspect: { value: 1 }, uTime: { value: 0 }, uTunnel: { value: 0 }, uHeat: { value: 0 },
    uSpag: { value: 0 }, uLensPos: { value: new THREE.Vector2(0.5, 0.5) }, uLensR: { value: 0 }, uLensK: { value: 0 }, uSwirl: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    uniform sampler2D tD; uniform float uBlur, uAspect, uTime, uTunnel, uHeat, uSpag, uLensR, uLensK, uSwirl; uniform vec2 uLensPos;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      // gravitational lens: light bends around the black hole / wormhole
      if (uLensK > 0.0) {
        vec2 d = uv - uLensPos; d.x *= uAspect;
        float r = max(length(d), 1e-4);
        float k = uLensK * uLensR * uLensR / r;
        float ang = uSwirl * uLensR / (r + uLensR * 0.3);
        vec2 dir = d / r;
        vec2 rd = vec2(dir.x * cos(ang) - dir.y * sin(ang), dir.x * sin(ang) + dir.y * cos(ang));
        vec2 nd = rd * (r + k);
        nd.x /= uAspect;
        uv = uLensPos + nd;
      }
      // wormhole tunnel
      if (uTunnel > 0.0) {
        vec2 c = uv - 0.5; c.x *= uAspect;
        float r = length(c), a = atan(c.y, c.x) + uTunnel * (2.5 / (r + 0.15)) + uTime * 2.0 * uTunnel;
        float rr = mix(r, pow(r, 0.6) * 0.7, uTunnel);
        c = vec2(cos(a), sin(a)) * rr; c.x /= uAspect;
        uv = 0.5 + c;
      }
      if (uHeat > 0.0) uv += vec2(sin(uv.y * 60.0 + uTime * 9.0), cos(uv.x * 50.0 + uTime * 7.0)) * 0.0025 * uHeat;
      vec2 dc = uv - 0.5;
      vec3 col = vec3(0.0);
      float bl = uBlur * 0.09 + uTunnel * 0.12 + uSpag * 0.06;
      for (int i = 0; i < 10; i++) {
        float t = float(i) / 9.0;
        col += texture2D(tD, uv - dc * bl * t).rgb;
      }
      col /= 10.0;
      float ab = uBlur * 0.006 + uSpag * 0.02 + uTunnel * 0.012;
      col.r = mix(col.r, texture2D(tD, uv + dc * ab).r, 0.7);
      col.b = mix(col.b, texture2D(tD, uv - dc * ab).b, 0.7);
      if (uTunnel > 0.0) {
        vec2 c = vUv - 0.5; c.x *= uAspect;
        float r = length(c), a = atan(c.y, c.x);
        float rings = sin(1.0 / (r + 0.05) * 6.0 - uTime * 14.0) * 0.5 + 0.5;
        float streak = pow(sin(a * 24.0 + uTime * 3.0) * 0.5 + 0.5, 6.0);
        col += uTunnel * (vec3(0.5, 0.2, 1.0) * rings * 0.35 + vec3(0.3, 0.9, 1.0) * streak * 0.4) * smoothstep(0.0, 0.6, r);
      }
      if (uHeat > 0.0) col = mix(col, col * vec3(1.35, 0.85, 0.55) + vec3(0.18, 0.05, 0.0), uHeat * 0.8);
      float v = length((vUv - 0.5) * vec2(uAspect, 1.0));
      col *= 1.0 - smoothstep(0.35, 1.0, v) * (0.22 + uBlur * 0.45 + uTunnel * 0.5 + uSpag * 0.6);
      gl_FragColor = vec4(col, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
let rt = null;
const rtSize = new THREE.Vector2();
function ensureRT() {
  renderer.getDrawingBufferSize(rtSize);
  if (rt && rt.width === rtSize.x && rt.height === rtSize.y) return;
  if (rt) rt.dispose();
  if (renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget) { rt = new THREE.WebGLMultisampleRenderTarget(rtSize.x, rtSize.y); rt.samples = 4; }
  else rt = new THREE.WebGLRenderTarget(rtSize.x, rtSize.y);
}
let postT = 0;
function renderFrame() {
  const dt = 1 / 60;
  postT += dt;
  const u = postMat.uniforms;
  // speed blur
  let blur;
  if (world === 'deep') blur = clamp(Math.log10(Math.max(vk, 1)) / 7, 0, 1) * 0.55 + (boosting ? 0.35 : 0);
  else blur = clamp((kt - 500) / 3000, 0, 1) * 0.55 + (boosting && state === 'play' ? 0.25 : 0) + Math.max(0, kt - 20000) / 2e6;
  blur = Math.min(1, blur + fovKick / 40) * (viewMode === 'cockpit' ? 0.6 : 1) * (state === 'play' ? 1 : 0.3);
  u.uBlur.value = blur;
  // lensing near the black hole or a wormhole on screen
  u.uLensK.value = 0;
  if (world === 'deep' && deepBuilt) {
    let best = null, bestR = 0;
    for (const o of [BH, ...WORMHOLES]) {
      const m = o.mesh, p = m.position.clone().project(camera);
      if (p.z >= 1 || Math.abs(p.x) > 1.5 || Math.abs(p.y) > 1.5) continue;
      const dist = m.position.distanceTo(camera.position), rr = m.scale.x;
      const ang = Math.asin(clamp(rr / Math.max(dist, rr * 1.001), 0, 1));
      const rUv = Math.tan(ang) / Math.tan(camera.fov * Math.PI / 360) * 0.5;
      if (rUv > bestR) { bestR = rUv; best = { o, p, rUv }; }
    }
    if (best && best.rUv > 0.002) {
      u.uLensPos.value.set(best.p.x * 0.5 + 0.5, best.p.y * 0.5 + 0.5);
      u.uLensR.value = best.rUv * (best.o.hole ? 2.2 : 1.4);
      u.uLensK.value = best.o.hole ? 1.0 : 0.6;
      u.uSwirl.value = best.o.hole ? 0.6 : 2.0;
    }
  }
  u.uTunnel.value = jump ? Math.sin(Math.PI * clamp(jump.t / 2.4, 0, 1)) : hyper ? clamp(hyper.t / 3, 0, 0.85) : 0;
  u.uSpag.value = spag ? Math.min(1, spag.t / 4.5) : 0;
  u.uHeat.value = world === 'deep' ? heatK : reK * 0.6;
  u.uTime.value = postT; u.uAspect.value = camera.aspect;
  const need = u.uBlur.value > 0.03 || u.uLensK.value > 0 || u.uTunnel.value > 0.01 || u.uSpag.value > 0 || u.uHeat.value > 0.02;
  if (!need) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  ensureRT();
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  u.tD.value = rt.texture;
  renderer.render(postScene, postCam);
}

// ================= Fire, smoke, sparks and spray as soft sprites =================
function softTex(kind) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const blobs = kind === 'smoke' ? 14 : kind === 'fire' ? 9 : 6;
  for (let i = 0; i < blobs; i++) {
    const x = 64 + (Math.random() - 0.5) * 44, y = 64 + (Math.random() - 0.5) * 44, r = 22 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const a = kind === 'smoke' ? 0.22 : kind === 'fire' ? 0.35 : 0.4;
    gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,' + (kind === 'fire' ? 0.9 : 0.35) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
const TEXS = { fire: softTex('fire'), smoke: softTex('smoke'), water: softTex('water') };
const fireSet = new Set(fireMats), smokeSet = new Set(smokeMats);
const cDark = new THREE.Color(0x2a0a02), cWhite = new THREE.Color(0xffffff);
puff = function (mat, pos, v, life, s0, s1, rise) {
  const kind = fireSet.has(mat) ? 'fire' : smokeSet.has(mat) ? 'smoke' : 'water';
  const m = new THREE.SpriteMaterial({ map: TEXS[kind], color: mat.color.clone(), transparent: true, depthWrite: false,
    blending: kind === 'fire' ? THREE.AdditiveBlending : THREE.NormalBlending, rotation: Math.random() * 6.28, opacity: kind === 'smoke' ? 0.75 : 1 });
  if (kind === 'fire') m.color.lerp(cWhite, Math.random() * 0.4);
  const sp = new THREE.Sprite(m);
  sp.position.copy(pos); sp.scale.setScalar(s0 * 1.7);
  scene.add(sp);
  puffs.push({ m: sp, v, life, max: life, s0: s0 * 1.7, s1: s1 * 1.9, rise, kind, c0: m.color.clone(), spin: (Math.random() - 0.5) * 1.6 });
};
updatePuffs = function (dt) {
  for (const q of puffs) {
    q.life -= dt;
    const k = 1 - q.life / q.max;
    q.v.y += q.rise * dt;
    q.v.multiplyScalar(Math.max(0, 1 - 1.6 * dt));
    q.m.position.addScaledVector(q.v, dt);
    const sc = q.s0 + (q.s1 - q.s0) * (1 - Math.pow(1 - k, 2));
    q.m.scale.setScalar(Math.max(0.01, sc));
    const mm = q.m.material;
    if (mm) {
      mm.rotation += q.spin * dt;
      if (q.kind === 'fire') { mm.color.copy(q.c0).lerp(cDark, Math.min(1, k * 1.3)); mm.opacity = Math.pow(1 - k, 1.3); }
      else if (q.kind === 'smoke') mm.opacity = 0.75 * Math.min(1, k * 6) * Math.pow(1 - k, 1.4);
      else mm.opacity = 0.9 * (1 - k);
    }
  }
  for (const q of puffs) if (q.life <= 0) { scene.remove(q.m); if (q.m.material && q.m.material.dispose) q.m.material.dispose(); }
  puffs = puffs.filter(q => q.life > 0);
};
// sparks: glowing streaks that fall
const sparkCols = [0xffe082, 0xffb74d, 0xffffff, 0xff8a65];
boom = function (pos, n, scale = 1) {
  for (let i = 0; i < n; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex2, color: sparkCols[(Math.random() * 4) | 0], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.copy(pos); scene.add(sp);
    const v = V3(Math.random() * 2 - 1, Math.random() * 1.6 - 0.2, Math.random() * 2 - 1).normalize().multiplyScalar((10 + Math.random() * 26) * scale);
    const life = 0.8 + Math.random() * 1.2;
    parts.push({ m: sp, v, life, max: life, s: scale * (0.8 + Math.random() * 1.4) });
  }
};
updateParts = function (dt) {
  for (const q of parts) {
    q.life -= dt;
    q.v.y -= 18 * dt;
    q.v.multiplyScalar(0.985);
    q.m.position.addScaledVector(q.v, dt);
    q.m.scale.setScalar(Math.max(0.01, q.life / q.max) * q.s * 1.6);
  }
  for (const q of parts) if (q.life <= 0) { scene.remove(q.m); if (q.m.material && q.m.material.dispose && q.m.isSprite) q.m.material.dispose(); }
  parts = parts.filter(q => q.life > 0);
};
// a flash of light from big explosions
const boomLight = new THREE.PointLight(0xffa040, 0, 400, 2);
scene.add(boomLight);
const _bigBoom = bigBoom;
bigBoom = function (pos, power = 1) {
  _bigBoom(pos, power);
  boomLight.position.copy(pos); boomLight.intensity = 6 * power;
  snd.explosion(pos, power);
  // secondary blasts and a rolling dust ring on the ground
  for (let k = 0; k < 3; k++) setTimeout(() => { if (state === 'over' || state === 'falling') { emitFire(pos.clone().add(rndUnit().multiplyScalar(8 * power)), 18, power, 9); snd.play('explosion', { gain: 0.3, rate: 1.2 + Math.random() * 0.3, delay: 0 }); } }, 250 + k * 280 + Math.random() * 200);
  if (world !== 'deep' && pos.y - groundY(pos.x, pos.z) < 20) {
    const r = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0x8d7b68, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.position.set(pos.x, groundY(pos.x, pos.z) + 0.6, pos.z); scene.add(r);
    rings.push({ m: r, grow: 2.2, life: 1.8, max: 1.8 });
  }
};
const _splash = splash;
splash = function (pos, power = 1) {
  _splash(pos, power);
  const p0 = V3(pos.x, 0.3, pos.z);
  const wm = [partMats[2], new THREE.MeshBasicMaterial({ color: 0xb3e5fc })];
  for (let i = 0; i < 40; i++) puff(wm[i % 2], p0.clone().add(V3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)), V3((Math.random() - 0.5) * 6, 40 + Math.random() * 45, (Math.random() - 0.5) * 6).multiplyScalar(power * 0.8), 1.6 + Math.random(), 2.5 * power, 6 * power, -30);
  for (let i = 0; i < 50; i++) { const a = Math.random() * 6.28, s = 18 + Math.random() * 14; puff(wm[i % 2], p0, V3(Math.cos(a) * s, 14 + Math.random() * 12, Math.sin(a) * s).multiplyScalar(power), 1.2 + Math.random() * 0.6, 1.2 * power, 2.6 * power, -28); }
  for (let k = 0; k < 2; k++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(1, 1.5 + k * 0.6, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.position.set(pos.x, 0.2, pos.z); r.scale.setScalar(4 * power); scene.add(r);
    rings.push({ m: r, grow: 1.2 + k * 0.5, life: 3.5 + k, max: 3.5 + k });
  }
  snd.splash(pos, power);
};
// ditching: the plane hits the water, stays in one piece and sinks
let sink = null;
function startSink(reason, hard) {
  state = 'over'; boosting = false; autoOn = false; tapGame.stop();
  crashReason = reason + ' Máy bay chìm dần xuống đáy biển.';
  survivors = hard ? 0 : Math.round(paxOf() * 0.7);
  const pos = V3(P.x, 0.3, P.z);
  splash(pos, hard ? 3 : 2.4);
  if (hard || kt > 450) bigBoom(pos, 1);
  for (const b of burners) if (b.obj === player) b.life = 0;
  sink = { t: 0, theta: P.theta, phi: P.phi, roll: (Math.random() - 0.5) * 0.6 };
  P.y = 0.3;
  setTimeout(showMsg, 3600);
}
const _crash = crash;
crash = function (reason, at) {
  if (state !== 'play') return;
  if (world === 'earth' && terrainH(P.x, P.z) < 0 && kt < 2500 && (!at || at.y < 5)) { startSink(reason, false); return; }
  autoOn = false; tapGame.stop();
  _crash(reason, at);
};
const _impact = impact;
impact = function () {
  if (world === 'earth' && terrainH(P.x, P.z) < 0) { fall.done = true; startSink(crashReason || 'Rơi xuống biển!', true); return; }
  tapGame.stop();
  _impact();
};
function sinkStep(dt) {
  if (!sink) return;
  sink.t += dt;
  const t = sink.t;
  player.position.set(P.x, 0.2 - Math.max(0, t - 1.2) * Math.max(0, t - 1.2) * 0.45, P.z);
  P.theta = sink.theta + (-0.55 - sink.theta) * Math.min(1, t / 6);
  P.phi = sink.phi + sink.roll * Math.min(1, t / 5);
  player.rotation.set(P.theta, -P.psi, -P.phi, 'YXZ');
  player.updateMatrixWorld(true);
  P.y = Math.max(player.position.y, -4);
  if (t < 14 && Math.random() < dt * 30) {
    const b = V3(P.x + (Math.random() - 0.5) * 20, 0.3, P.z + (Math.random() - 0.5) * 20);
    puff(partMats[2], b, V3((Math.random() - 0.5) * 2, 3 + Math.random() * 3, (Math.random() - 0.5) * 2), 0.8, 0.8, 2.2, -4);
  }
  if (t > 1 && t < 9 && Math.random() < dt * 4) snd.play('splash', { gain: 0.12, rate: 1.6 + Math.random() * 0.4 });
  if (player.position.y < -40) sink = null;
}

// ================= Warnings, callouts, landing checklist =================
const CALLS = [[100, 'one hundred'], [50, 'fifty'], [40, 'forty'], [30, 'thirty'], [20, 'retard']];
let lastAltFt = 1e9;
function extrasStep(dt) {
  if (world === 'deep') return;
  const gh = terrainH(P.x, P.z), alt = P.y - gh, altFt = alt * 3.281;
  // gear comes up by itself after take-off (the pilot lowers it again to land)
  if (!landed && takeoffWatch && alt > 45 && vs > 0 && gearDown && !autoOn) { gearDown = false; takeoffWatch = false; snd.thump(0.6, 140); toast('Thu càng sau khi cất cánh (nhớ hạ càng khi hạ cánh: phím G)', 2400, '#c5e1a5'); }
  if (!landed && alt > 150) takeoffWatch = false;
  if (landed) takeoffWatch = true;
  const a = world === 'surface' ? { x: 0, z: 0, psi: 0, s: 0, c: 1, E: 0 } : nearestAirport();
  const dA = Math.hypot(a.x - P.x, a.z - P.z);
  const near = dA < 3200 && !landed && alt < 520 && state === 'play' && (vs < -1 || kt < 240) && !takeoffWatch;
  if (near && vs < -0.5) {
    if (!gearDown && alt < 80) { snd.say('Too low, gear', 4); toastOnce('gear', 'HẠ CÀNG! (phím G / nút CÀNG)', '#ff5252'); }
    if (gearDown) for (const [ft, w] of CALLS) if (lastAltFt > ft && altFt <= ft) snd.say(w, 2);
  }
  if (!landed && state === 'play' && alt < 160 && vs < -9) snd.say('Sink rate', 3);
  if (!landed && state === 'play' && alt < 110 && vs < -16) snd.say('Pull up', 2);
  if (!landed && state === 'play' && kt < stallKt() + 12 && alt > 15 && engOn) snd.say('Stall', 3);
  if (gearDown && !landed && kt > 330 && kt < 3000 && spaceK < 0.3 && !autoOn) toastOnce('gearspd', 'Càng đang hạ: bay quá nhanh! Thu càng (G)', '#ffab40');
  if (flaps && kt > 300 && spaceK < 0.3) toastOnce('flapspd', 'Cánh tà đang thả: quá tốc độ! Thu cánh tà (F)', '#ffab40');
  lastAltFt = altFt;
  // flaps add drag
  if (flaps && !landed) kt = Math.max(0, kt - flaps * 3 * dt);
  // the landing checklist on the approach
  if (near && !autoOn) {
    const hdgOK = Math.abs(Math.sin(P.psi - (a.psi || 0))) < 0.2;
    const ok = (b) => b ? '<span style="color:#76ff03">✔</span>' : '<span style="color:#ff5252">✘</span>';
    chkEl.innerHTML = '<b>HẠ CÁNH THỦ CÔNG</b><br>' +
      ok(kt < 230) + ' Tốc độ dưới 230 KT<br>' + ok(gearDown) + ' Hạ càng (G)<br>' + ok(flaps > 0) + ' Thả cánh tà (F)<br>' +
      ok(hdgOK) + ' Thẳng ' + (world === 'surface' ? 'bãi đáp' : 'đường băng') + '<br>' + ok(vs > -5) + ' Xuống chậm (V/S nhỏ)<br>' + ok(Math.abs(P.phi) < 0.2) + ' Cánh thăng bằng';
    chkEl.style.display = 'block';
  } else chkEl.style.display = 'none';
}

// ================= HUD pieces =================
function extraHud() {
  const parts = [];
  parts.push(gearK > 0.95 ? '<span style="color:#76ff03">CÀNG ▼</span>' : gearK < 0.05 ? '<span style="opacity:.75">CÀNG ▲</span>' : '<span style="color:#ffd54f">CÀNG …</span>');
  if (flaps) parts.push('<span style="color:#4fc3f7">TÀ ' + flaps * 15 + '°</span>');
  if (!engOn) parts.push('<span style="color:#ff5252;font-weight:bold">MÁY TẮT</span>');
  if (autoOn) parts.push('<span style="color:#4dd0e1;font-weight:bold">TỰ ĐỘNG</span>');
  return '<div style="font-size:12px">' + parts.join(' · ') + '</div>';
}
function surfHud(alt, vsFpm, status) {
  const b = surfBody, d = Math.hypot(P.x, P.z) / SPEED_SCALE / 1000;
  const rel = Math.atan2(-P.x, P.z) - P.psi, r = Math.atan2(Math.sin(rel), Math.cos(rel));
  const arrow = d < 0.05 ? '●' : ARROWS[((Math.round(r / (Math.PI / 4)) % 8) + 8) % 8];
  return '<div class="big">' + fmtNum(kt) + ' <span style="font-size:13px">KT</span></div>' +
    '<div style="color:#80deea;font-weight:bold">' + b.name.toUpperCase() + '</div>' +
    '<div><span class="lbl">ALT</span>' + alt.toLocaleString('en-US') + ' ft · ' + (vsFpm >= 0 ? '+' : '') + vsFpm + '</div>' +
    '<div style="color:#ffe082">' + arrow + ' Bãi đáp ' + d.toFixed(1).replace('.', ',') + ' km</div>' +
    '<div><span class="lbl">ĐIỂM</span>' + score.toLocaleString('vi-VN') + '</div><div>' + status + '</div>';
}

// ================= Livery / flag menu =================
let flagMenuBuilt = false, flagResume = false;
function openFlagMenu() {
  if (!flagMenuBuilt) {
    flagMenu.innerHTML = '<div class="box"><div class="head"><h2>Sơn cờ lên máy bay</h2><button class="close">XONG ✓</button></div>' +
      '<div class="mode"><button data-m="full">Sơn toàn thân</button><button data-m="tail">Cờ ở đuôi và thân</button></div>' +
      '<div class="grid">' + FLAG_ORDER.map(k => '<button data-k="' + k + '"><img src="' + flagCanvas(k, 96, 64).toDataURL() + '">' + FLAGS[k].name + '</button>').join('') + '</div></div>';
    flagMenuBuilt = true;
  }
  markFlagMenu();
  flagMenu.style.display = 'flex';
  flagResume = state === 'play';
  if (flagResume) state = 'paused';
}
function markFlagMenu() {
  for (const b of flagMenu.querySelectorAll('[data-k]')) b.classList.toggle('sel', b.dataset.k === flagKey);
  for (const b of flagMenu.querySelectorAll('[data-m]')) b.classList.toggle('sel', b.dataset.m === livMode);
}
function closeFlagMenu() {
  flagMenu.style.display = 'none';
  if (state === 'paused' && flagResume) state = 'play';
  flagResume = false;
  showMsg();
}
function applyLivery() {
  try { localStorage.setItem('md11-livery', JSON.stringify({ flag: flagKey, mode: livMode })); } catch (e) {}
  // repaint the plane in place: keep where it is and what it is doing
  const wasLanded = landed;
  if (board) finishBoarding();
  setPlane(planeIdx);
  landed = wasLanded;
  pose(0);
  for (const c of Object.values(surfCache)) c.flagKey = null;
}
flagMenu.addEventListener('pointerdown', e => e.stopPropagation());
flagMenu.addEventListener('click', e => {
  e.stopPropagation();
  if (e.target === flagMenu) { closeFlagMenu(); return; }     // tap outside the box closes it
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.k) { flagKey = b.dataset.k; applyLivery(); markFlagMenu(); return; }
  if (b.dataset.m) { livMode = b.dataset.m; applyLivery(); markFlagMenu(); return; }
  if (b.classList.contains('close')) closeFlagMenu();
});
addEventListener('keydown', e => { if (flagMenu.style.display === 'flex' && (e.code === 'Escape' || e.code === 'Enter')) { e.stopImmediatePropagation(); closeFlagMenu(); } }, true);
function toggleMute() { const m = snd.toggleMute(); document.getElementById('bMute').textContent = m ? '🔇' : '🔊'; toast(m ? 'Tắt âm thanh' : 'Bật âm thanh', 1000, '#c5cae9'); }
tap('bView', toggleView);
tap('bFlag', openFlagMenu);
tap('bMute', () => { snd.init(); toggleMute(); });
document.getElementById('bMute').textContent = snd.muted ? '🔇' : '🔊';

// ================= Every frame / reset =================
const _finishBoarding = finishBoarding;
finishBoarding = function () { const was = !!board; _finishBoarding(); if (was) { snd.chime(); takeoffWatch = true; } };
function extrasFrame(dt, now) {
  // gear animation
  const gT = gearDown ? 1 : 0;
  if (gearK !== gT) { gearK = clamp(gearK + (gT > gearK ? 1 : -1) * dt * 0.7, 0, 1); poseGear(); if (gearK === gT) snd.thump(0.5, 160); }
  engineCountdown(dt);
  if (state === 'over' || state === 'menu') { tapGame.stop(); engRing.style.display = 'none'; chkEl.style.display = 'none'; }
  sinkStep(dt);
  fovKick = Math.max(0, fovKick - dt * 12);
  boomLight.intensity = Math.max(0, boomLight.intensity - dt * 10);
  // vapor cone around Mach 1, and right after each Mach break
  vaporPulse = Math.max(0, vaporPulse - dt * 0.9);
  if (player && player.vapor) {
    const m = kt / MACH_KT, k = Math.max(clamp(1 - Math.abs(m - 1) / 0.07, 0, 1), vaporPulse) * (world === 'earth' && spaceK < 0.6 && state === 'play' ? 1 : 0);
    player.vapor.visible = k > 0.02;
    vaporMat.opacity = k * (0.45 + Math.random() * 0.12);
    vaporTex.offset.x = (now / 900) % 1;
  }
  if (player && player.diamonds) {
    const on = state === 'play' && engOn && (boosting || (kt > MACH_KT && throttle > 0.9 && player.camK < 1));
    for (const d of player.diamonds) { d.visible = on; if (on) d.scale.setScalar(d.userData.s * (0.8 + Math.random() * 0.4) * 2.2); }
  }
  // the button bar
  const playing = state === 'play' || state === 'falling' || state === 'paused';
  ctlBar.style.display = playing && flagMenu.style.display !== 'flex' ? 'flex' : 'none';
  CTL.gear.textContent = gearDown ? 'CÀNG ▼' : 'CÀNG ▲'; CTL.gear.className = gearDown ? 'on' : '';
  CTL.flaps.textContent = 'TÀ ' + flaps * 15 + '°'; CTL.flaps.className = flaps ? 'on' : '';
  CTL.eng.textContent = engOn ? 'TẮT MÁY' : 'BẬT MÁY'; CTL.eng.className = engOn ? '' : 'warn';
  CTL.auto.className = autoOn ? 'auto' : '';
  CTL.auto.textContent = autoOn ? 'TỰ ĐỘNG ✓' : 'TỰ ĐỘNG';
  CTL.tgt.style.display = world === 'deep' ? '' : 'none';
  CTL.gear.style.display = CTL.flaps.style.display = world === 'deep' ? 'none' : '';
}
function extrasReset() {
  engOn = true; lostCtl = false; engT = 0;
  gearDown = true; gearK = 1; flaps = 0;
  autoOn = false; apState = null; takeoffWatch = false;
  tapGame.stop(); sink = null; vaporPulse = 0; fovKick = 0;
  engRing.style.display = 'none'; chkEl.style.display = 'none';
}
