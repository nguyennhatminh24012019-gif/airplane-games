// MD-11 World: the real Earth, the solar system, a black hole, wormholes and landing on other worlds.
// Loaded after the main script. Textures: Solar System Scope (CC BY 4.0, from NASA imagery).
//
// Three "worlds":
//   earth   - the normal game; high up, the real Earth (8K / 4K map) turns below you, centred on Vietnam
//   deep    - beyond 3200 units: the solar system at real size and distance (km), floating origin
//   surface - landed / flying low over the Moon, Mercury, Venus or Mars

const TEX = 'assets/tex/';
const texLoader = new THREE.TextureLoader();
const texCache = {};
function tex(name, cb) {
  if (texCache[name]) { if (cb) cb(texCache[name]); return texCache[name]; }
  const t = texLoader.load(TEX + name, cb);
  t.anisotropy = MAX_ANISO;
  return (texCache[name] = t);
}

// ================= The real Earth =================
// lat/lon (degrees) -> point on the unit sphere in Three.js SphereGeometry UV convention
function geoVec(lat, lon, r = 1) {
  const a = lat * Math.PI / 180, b = lon * Math.PI / 180;
  return V3(Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, -Math.cos(a) * Math.sin(b) * r);
}
// rotation that puts (lat, lon) on top (+y) with north towards -z and east towards +x
const _mL = new THREE.Matrix4(), _mW = new THREE.Matrix4().makeBasis(V3(1, 0, 0), V3(0, 1, 0), V3(0, 0, -1));
function earthQuat(lat, lon, q = new THREE.Quaternion()) {
  const a = lat * Math.PI / 180, b = lon * Math.PI / 180;
  const u = geoVec(lat, lon), e = V3(-Math.sin(b), 0, -Math.cos(b)), n = V3(-Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
  _mL.makeBasis(e, u, n).transpose();
  return q.setFromRotationMatrix(_mW.clone().multiply(_mL));
}
// the flat world is mapped onto the globe: the home airport is in central Vietnam
const geo = { lat0: 16.2, lon0: 106.8, x0: 0, z0: 0 };
const DEG_PER_UNIT = 0.0012;
function geoLatLon() {
  const lat = clamp(geo.lat0 - (P.z - geo.z0) * DEG_PER_UNIT, -84, 84);
  const lon = geo.lon0 + (P.x - geo.x0) * DEG_PER_UNIT / Math.cos(lat * Math.PI / 180);
  return [lat, ((lon + 540) % 360) - 180];
}

const earthSunDir = new THREE.Vector3(0, 1, 0);
const earthMat = new THREE.ShaderMaterial({
  uniforms: {
    dayMap: { value: null }, nightMap: { value: null }, cloudMap: { value: null },
    sunDir: { value: earthSunDir }, opacity: { value: 1 }, cloudShift: { value: 0 }, ready: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() {
      vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform sampler2D dayMap, nightMap, cloudMap; uniform vec3 sunDir; uniform float opacity, cloudShift, ready;
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
      float d = dot(N, sunDir), lit = smoothstep(-0.12, 0.2, d);
      vec3 day = ready > 0.5 ? texture2D(dayMap, vUv).rgb : vec3(0.1, 0.25, 0.5);
      vec3 night = ready > 0.5 ? texture2D(nightMap, vUv).rgb : vec3(0.0);
      float cs = ready > 0.5 ? texture2D(cloudMap, vUv + vec2(cloudShift - 0.0015, 0.0008)).r : 0.0;
      float ocean = smoothstep(0.02, 0.12, day.b - max(day.r, day.g) * 0.95);
      vec3 H = normalize(sunDir + V);
      float spec = pow(max(dot(N, H), 0.0), 70.0) * ocean * 0.55 * lit;
      vec3 col = day * (0.03 + 1.2 * max(d, 0.0)) * (1.0 - cs * 0.4) + vec3(1.0, 0.95, 0.85) * spec;
      col += night * vec3(1.0, 0.82, 0.55) * 1.7 * (1.0 - lit);
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      col = mix(col, vec3(0.32, 0.58, 1.0) * (0.15 + lit), rim * 0.65);
      gl_FragColor = vec4(col, opacity);
    }`,
  transparent: true,
});
const atmoMat = new THREE.ShaderMaterial({
  uniforms: { sunDir: { value: earthSunDir }, opacity: { value: 1 } },
  vertexShader: `
    varying vec3 vNV; varying vec3 vNW;
    void main() { vNV = normalize(normalMatrix * normal); vNW = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 sunDir; uniform float opacity; varying vec3 vNV; varying vec3 vNW;
    void main() {
      float i = clamp(-vNV.z / 0.32, 0.0, 1.0); i = i * i * (1.0 - smoothstep(0.85, 1.0, -vNV.z));
      float lit = 0.25 + 0.9 * smoothstep(-0.3, 0.4, dot(-vNW, sunDir) * -1.0);
      gl_FragColor = vec4(vec3(0.35, 0.62, 1.0) * i * lit * opacity * 1.4, 1.0);
    }`,
  side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
});
// swap the procedural Earth for the real one (textures stream in; the shader waits for them)
(() => {
  const { surf, cl, atmo } = earth.userData;
  surf.material = earthMat;
  cl.material = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  atmo.material = atmoMat;
  atmo.scale.setScalar(1.06 / 1.045);
  const big = !TOUCH && renderer.capabilities.maxTextureSize >= 8192;
  let n = 0;
  const done = () => { if (++n === 3) earthMat.uniforms.ready.value = 1; };
  earthMat.uniforms.dayMap.value = tex(big ? 'earth_8k.jpg' : 'earth_4k.jpg', done);
  earthMat.uniforms.nightMap.value = tex('earth_night.jpg', done);
  const ct = tex('earth_clouds.jpg', done);
  earthMat.uniforms.cloudMap.value = ct;
  cl.material.alphaMap = ct; cl.material.needsUpdate = true;
})();

// names on the globe, like a map
const PLACES = [
  ['VIỆT NAM', 16.6, 106.2, 1], ['Hà Nội', 21.03, 105.85, 2], ['TP. Hồ Chí Minh', 10.78, 106.7, 2], ['Đà Nẵng', 16.05, 108.2, 2],
  ['Huế', 16.46, 107.59, 3], ['Hải Phòng', 20.86, 106.68, 3], ['Cần Thơ', 10.03, 105.78, 3], ['Nha Trang', 12.24, 109.19, 3],
  ['Biển Đông', 13.5, 113.5, 4], ['Hoàng Sa', 16.5, 112.0, 3], ['Trường Sa', 10.0, 114.0, 3], ['Vịnh Bắc Bộ', 20.0, 107.8, 4],
  ['Lào', 19.2, 102.4, 1], ['Campuchia', 12.6, 104.9, 1], ['Thái Lan', 15.6, 101.0, 1], ['Trung Quốc', 33.0, 104.0, 1],
  ['Myanmar', 21.5, 96.0, 1], ['Malaysia', 4.2, 101.9, 1], ['Indonesia', -2.0, 117.0, 1], ['Philippines', 12.8, 122.5, 1],
  ['Nhật Bản', 36.5, 138.5, 1], ['Hàn Quốc', 36.4, 127.9, 1], ['Ấn Độ', 22.5, 79.0, 1], ['Úc', -25.0, 134.0, 1],
  ['Nga', 61.0, 96.0, 1], ['Mông Cổ', 46.8, 103.0, 1], ['Mỹ', 39.0, -98.0, 1], ['Canada', 58.0, -100.0, 1], ['Brazil', -10.0, -52.0, 1],
  ['Ai Cập', 26.8, 30.8, 1], ['Pháp', 46.6, 2.4, 1], ['Anh', 53.0, -1.5, 1], ['Đức', 51.2, 10.4, 1], ['Nam Phi', -30.0, 24.0, 1],
  ['Thái Bình Dương', 12.0, 160.0, 4], ['Ấn Độ Dương', -15.0, 80.0, 4], ['Đại Tây Dương', 20.0, -40.0, 4], ['Bắc Kinh', 39.9, 116.4, 3],
  ['Tokyo', 35.68, 139.7, 3], ['Bangkok', 13.75, 100.5, 3], ['Singapore', 1.35, 103.8, 3], ['Seoul', 37.57, 126.98, 3],
];
const geoLayer = document.createElement('div');
geoLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:1';
document.body.appendChild(geoLayer);
const placeEls = PLACES.map(([name, lat, lon, kind]) => {
  const el = document.createElement('div');
  el.textContent = name;
  const st = kind === 1 ? 'font-weight:800;font-size:13px;letter-spacing:1px;color:#fff' : kind === 2 ? 'font-weight:700;font-size:12px;color:#ffe082' : kind === 3 ? 'font-size:11px;color:#ffe9b0' : 'font-style:italic;font-size:12px;color:#9fd8ff';
  el.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 6px #000;display:none;' + st + (name === 'VIỆT NAM' ? ';color:#ffeb3b;font-size:15px' : '');
  if (kind === 2 || kind === 3) el.innerHTML = '<span style="color:#ff5252">●</span> ' + name;
  geoLayer.appendChild(el);
  return { el, v: geoVec(lat, lon, EARTH_R * 1.004), kind };
});
function updatePlaces(show) {
  const W = innerWidth, H = innerHeight, cp = camera.position, p = V3(), n = V3();
  const dist = earth.position.distanceTo(cp) - EARTH_R * earth.scale.x;
  for (const q of placeEls) {
    let vis = show && (q.kind !== 3 || dist < EARTH_R * earth.scale.x * 0.8);
    if (vis) {
      p.copy(q.v); earth.localToWorld(p);
      n.copy(p).sub(earth.position);
      vis = n.dot(V3().subVectors(cp, p)) > 0;
      if (vis) { p.project(camera); vis = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05; }
    }
    q.el.style.display = vis ? 'block' : 'none';
    if (vis) q.el.style.transform = 'translate(' + ((p.x * 0.5 + 0.5) * W) + 'px,' + ((-p.y * 0.5 + 0.5) * H) + 'px) translate(-50%,-50%)';
  }
}
// in the normal game: place the globe under the plane and turn it as you fly
function earthPose(dt) {
  const [lat, lon] = geoLatLon();
  const gap = clamp(150 + (P.y - SPACE_Y) * 0.25, 150, 650);
  earth.scale.setScalar(1);
  earth.position.set(P.x, P.y - gap - EARTH_R, P.z);
  earthQuat(lat, lon, earth.quaternion);
  earth.rotation.setFromQuaternion(earth.quaternion);
  earth.userData.cl.rotation.y += dt * 0.004;
  earthMat.uniforms.cloudShift.value = -earth.userData.cl.rotation.y / (Math.PI * 2);
  earthSunDir.copy(LIGHT_DIR);
  earthMat.uniforms.opacity.value = spaceK;
  earth.userData.cl.material.opacity = spaceK * 0.95;
  atmoMat.uniforms.opacity.value = spaceK;
}

// ================= The solar system (deep space) =================
const C_KMS = 299792.458;
const KMU = 5, RMAX = 3000;            // km per render unit near you; beyond RMAX bodies are drawn compressed
const DEEP_Y = 3200, EARTH_KM = 6371, ENTRY_ALT = 2800;
const AU = 149.6e6;
const S = new THREE.Vector3();          // your position in km, Earth at the origin
let vk = 0;                             // speed in km/s
let target = 'moon', deepBuilt = false, jump = null, spag = null, heatK = 0;
const earthQ0 = new THREE.Quaternion();
const helio = (a, ang, y = 0) => V3(a * Math.cos(ang) - AU, y, a * Math.sin(ang));
// positions relative to Earth (km). Planet angles are chosen so they spread around the sky.
const BODIES = [
  { id: 'sun', name: 'Mặt Trời', R: 696340, pos: V3(-AU, 0, 0), tex: 'sun.jpg', sun: true },
  { id: 'mercury', name: 'Sao Thủy', R: 2440, pos: helio(57.9e6, 0.6), tex: 'mercury.jpg', land: true, air: false, col: [0x8d8680, 0x5e5853], sky: [0x000000, 0x050505] },
  { id: 'venus', name: 'Sao Kim', R: 6052, pos: helio(108.2e6, -0.45, 2e6), tex: 'venus.jpg', land: true, air: true, col: [0xb3743d, 0x7a4a25], sky: [0xb8803e, 0xe8bc7a], fog: [120, 1100] },
  { id: 'earth', name: 'Trái Đất', R: EARTH_KM, pos: V3(0, 0, 0) },
  { id: 'moon', name: 'Mặt Trăng', R: 1737, pos: V3(0.42, 0.18, -0.89).normalize().multiplyScalar(384400), tex: 'moon.jpg', land: true, air: false, col: [0x9c9a96, 0x6a6864], sky: [0x000000, 0x020203] },
  { id: 'mars', name: 'Sao Hỏa', R: 3390, pos: helio(227.9e6, 0.32, -1.5e6), tex: 'mars.jpg', land: true, air: true, col: [0xb5603a, 0x7d3a20], sky: [0x8a5a40, 0xd9a274], fog: [300, 2000] },
  { id: 'jupiter', name: 'Sao Mộc', R: 69911, pos: helio(778.5e6, -0.55, 8e6), tex: 'jupiter.jpg', gas: true },
  { id: 'saturn', name: 'Sao Thổ', R: 58232, pos: helio(1432e6, 0.75, -2e7), tex: 'saturn.jpg', gas: true, rings: [74500, 140220] },
  { id: 'uranus', name: 'Sao Thiên Vương', R: 25362, pos: helio(2867e6, -1.2, 3e7), tex: 'uranus.jpg', gas: true },
  { id: 'neptune', name: 'Sao Hải Vương', R: 24622, pos: helio(4515e6, 2.5, -4e7), tex: 'neptune.jpg', gas: true },
];
const BODY = Object.fromEntries(BODIES.map(b => [b.id, b]));
const BH = { id: 'bh', name: 'Hố đen Gargantua', R: 5000, pos: V3(1.9e8, 7.0e7, -3.1e8), hole: true };
const WORMHOLES = [
  { id: 'w1', name: 'Lỗ giun Alpha', from: V3(-90000, 40000, -260000), to: 'saturn' },
  { id: 'w2', name: 'Lỗ giun Beta', from: BODY.moon.pos.clone().add(V3(30000, -6000, 22000)), to: 'neptune' },
  { id: 'w3', name: 'Lỗ giun Gamma', from: BODY.mars.pos.clone().add(V3(0, 40000, 60000)), to: 'jupiter' },
  { id: 'w4', name: 'Lỗ giun Delta', from: BODY.jupiter.pos.clone().add(V3(500000, 80000, 0)), to: 'uranus' },
  { id: 'w5', name: 'Lỗ giun Về Nhà', from: BODY.saturn.pos.clone().add(V3(-400000, 60000, 300000)), to: 'earth' },
  { id: 'w6', name: 'Lỗ giun Tử Thần', from: BODY.neptune.pos.clone().add(V3(150000, 0, -150000)), to: 'bh' },
  { id: 'w7', name: 'Lỗ giun Về Nhà 2', from: BODY.uranus.pos.clone().add(V3(150000, 50000, 100000)), to: 'earth' },
  { id: 'w8', name: 'Lỗ giun Omega', from: BH.pos.clone().add(V3(-2.5e6, 4e5, 1.5e6)), to: 'earth' },
];
for (const w of WORMHOLES) { w.R = 2500; w.pos = w.from; w.worm = true; }
const NAV = [...BODIES, BH, ...WORMHOLES];
const NAV_BY = Object.fromEntries(NAV.map(b => [b.id, b]));

const deepGroup = new THREE.Group(); deepGroup.visible = false; scene.add(deepGroup);
const unitSphere = new THREE.SphereGeometry(1, 64, 48);
let milky = null, bhGroup = null, bhLensHalo = null;
const glowTex2 = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,244,214,0.9)'); gr.addColorStop(0.4, 'rgba(255,190,90,0.25)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
})();
const diskMat = new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform float time; varying vec3 vP;
    void main() {
      float r = length(vP.xy), a = atan(vP.y, vP.x);
      float t = clamp((r - 1.5) / 5.5, 0.0, 1.0);
      float swirl = sin(a * 9.0 - time * 2.6 + r * 5.0) * 0.5 + 0.5;
      float fine = sin(a * 31.0 - time * 5.0 - r * 13.0) * 0.5 + 0.5;
      vec3 hot = mix(vec3(1.0, 0.97, 0.9), vec3(1.0, 0.55, 0.15), smoothstep(0.0, 0.45, t));
      hot = mix(hot, vec3(0.55, 0.08, 0.02), smoothstep(0.45, 1.0, t));
      float dop = 0.55 + 0.75 * (0.5 + 0.5 * sin(a));
      float alpha = (1.0 - t) * (0.55 + 0.3 * swirl + 0.15 * fine) * smoothstep(0.0, 0.06, t);
      gl_FragColor = vec4(hot * dop * alpha * 2.2, alpha);
    }`,
  side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
// the far side of the disk, bent over and under the hole by gravity: a thin, smooth glowing arc
const bhHaloMat = new THREE.ShaderMaterial({
  uniforms: diskMat.uniforms,
  vertexShader: diskMat.vertexShader,
  fragmentShader: `
    uniform float time; varying vec3 vP;
    void main() {
      float r = length(vP.xy), a = atan(vP.y, vP.x);
      float t = clamp((r - 1.25) / 1.95, 0.0, 1.0);
      float band = smoothstep(0.0, 0.08, t) * pow(1.0 - t, 2.2);
      float swirl = 0.85 + 0.15 * sin(a * 5.0 - time * 1.6 + r * 3.0);
      vec3 col = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.5, 0.12), smoothstep(0.0, 0.6, t));
      float dop = 0.6 + 0.6 * (0.5 + 0.5 * sin(a));
      float alpha = band * swirl * 0.75;
      gl_FragColor = vec4(col * dop * alpha * 1.8, alpha);
    }`,
  side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
const wormMat = new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: `
    uniform float time; varying vec3 vN; varying vec3 vV;
    void main() {
      float f = 1.0 - max(dot(vN, vV), 0.0);
      float a = atan(vN.y, vN.x);
      float sw = sin(a * 6.0 + f * 14.0 - time * 3.0) * 0.5 + 0.5;
      vec3 c = mix(vec3(0.1, 0.0, 0.25), vec3(0.2, 0.85, 1.0), f) + vec3(0.8, 0.3, 1.0) * sw * f * 0.6;
      float core = smoothstep(0.35, 0.0, f);
      c = mix(c, vec3(0.9, 0.95, 1.0), core * (0.6 + 0.4 * sin(time * 4.0)));
      gl_FragColor = vec4(c * (0.6 + f * 1.4), 0.85);
    }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
function buildDeep() {
  if (deepBuilt) return;
  deepBuilt = true;
  milky = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 32), new THREE.MeshBasicMaterial({ map: tex('milky_way.jpg'), side: THREE.BackSide, fog: false, color: 0x8a8a8a, depthWrite: false }));
  milky.renderOrder = -10;
  scene.add(milky); milky.visible = false;
  for (const b of BODIES) {
    if (b.id === 'earth') { b.mesh = earth; continue; }
    let m;
    if (b.sun) {
      m = new THREE.Mesh(unitSphere, new THREE.MeshBasicMaterial({ map: tex(b.tex), color: 0xffffff, fog: false }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex2, color: 0xffe2a0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      glow.scale.setScalar(9); m.add(glow);
    } else {
      m = new THREE.Mesh(unitSphere, new THREE.MeshStandardMaterial({ map: tex(b.tex), roughness: 0.95, metalness: 0, fog: false }));
    }
    if (b.rings) {
      const [r0, r1] = b.rings, rg = new THREE.RingGeometry(r0 / b.R, r1 / b.R, 160, 1);
      const pos = rg.attributes.position, uv = rg.attributes.uv;
      for (let i = 0; i < pos.count; i++) { const r = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, (r - r0 / b.R) / ((r1 - r0) / b.R), 0.5); }
      const ring = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: tex('saturn_ring.png'), side: THREE.DoubleSide, transparent: true, fog: false, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2 + 0.47;
      m.add(ring);
    }
    if (b.id === 'jupiter' || b.id === 'saturn') m.rotation.z = 0.05;
    if (b.id === 'uranus') m.rotation.z = 1.7;
    b.mesh = m; deepGroup.add(m);
  }
  // the black hole: shadow, accretion disk, the lensed far side of the disk arching over the top, photon ring
  bhGroup = new THREE.Group();
  bhGroup.add(new THREE.Mesh(unitSphere, new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })));
  const disk = new THREE.Mesh(new THREE.RingGeometry(1.5, 7, 160, 6), diskMat);
  disk.rotation.x = -Math.PI / 2 + 0.12; bhGroup.add(disk);
  bhLensHalo = new THREE.Mesh(new THREE.RingGeometry(1.25, 3.2, 160, 3), bhHaloMat);
  bhGroup.add(bhLensHalo);
  const photon = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.22, 128), new THREE.MeshBasicMaterial({ color: 0xfff2d0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  photon.userData.face = true; bhGroup.add(photon);
  BH.mesh = bhGroup; deepGroup.add(bhGroup);
  for (const w of WORMHOLES) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(unitSphere, wormMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.05, 8, 96), new THREE.MeshBasicMaterial({ color: 0x80deea, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    g.add(ring); g.userData.ring = ring;
    w.mesh = g; deepGroup.add(g);
  }
}
// draw a body at its true angular size: real distance up to RMAX, then pushed into a compressed shell
function placeBody(mesh, pos, R, scaleDiv = 1) {
  const rel = V3().subVectors(pos, S), D = Math.max(rel.length(), R * 1.0001);
  const dU = D / KMU;
  const r = dU < RMAX ? dU : RMAX + 2600 * (1 - 1 / (1 + Math.log10(dU / RMAX)));
  const rr = R / KMU * (r / dU);
  mesh.position.set(P.x, P.y, P.z).addScaledVector(rel.normalize(), r);
  mesh.scale.setScalar(rr / scaleDiv);
  return { D, r, rr };
}
const sunDirDeep = new THREE.Vector3();
const fogSave = scene.fog;
function setEarthWorldVisible(v) {
  for (const t of tiles) for (const k of ['mesh', 'water', 'trees', 'bodies', 'roofs', 'cars']) t[k].visible = v;
  for (const c of clouds) c.visible = v;
  for (const g of apGroups.values()) g.visible = v;
  skyDome.visible = v;
  for (const t of tornadoes) t.visible = v;
  for (const a of aiPlanes) a.m.visible = v;
}
function enterDeep() {
  buildDeep();
  world = 'deep';
  const [lat, lon] = geoLatLon();
  geo.back = { x: P.x, z: P.z };
  earthQuat(lat, lon, earthQ0);
  S.set(0, EARTH_KM + ENTRY_ALT, 0);
  vk = Math.max(5, kt * KT2MS / 1000);
  P.y = 0; P.x = 0; P.z = 0;
  clearSpace();
  for (const t of trails) scene.remove(t.m); trails = [];
  setEarthWorldVisible(false);
  deepGroup.visible = true; milky.visible = true;
  scene.fog = null; camera.far = 12000; camera.updateProjectionMatrix();
  sunDisc.visible = sunGlow.visible = moonDisc.visible = moonGlow.visible = false;
  earth.visible = true;
  if (!target || target === 'earth') target = 'moon';
  toast('RỜI QUỸ ĐẠO TRÁI ĐẤT · VŨ TRỤ SÂU! Chọn điểm đến bằng nút ĐÍCH (phím T)', 3600, '#80deea');
  snd.whoosh(1.6);
}
function leaveDeepTo(worldName) {
  deepGroup.visible = false; if (milky) milky.visible = false;
  world = worldName;
  scene.fog = fogSave; camera.far = 2200; camera.updateProjectionMatrix();
  heatK = 0; bhNear = 0;
}
// fly back down into the atmosphere: re-anchor the flat world under the new point on the globe
function exitToEarth() {
  const u = S.clone().normalize().applyQuaternion(earthQ0.clone().invert());
  const lat = Math.asin(clamp(u.y, -1, 1)) * 180 / Math.PI, lon = Math.atan2(-u.z, u.x) * 180 / Math.PI;
  const back = geo.back || { x: 0, z: 0 };
  P.x = back.x; P.z = back.z; P.y = DEEP_Y - 150;
  Object.assign(geo, { lat0: clamp(lat, -80, 80), lon0: lon, x0: P.x, z0: P.z });
  // heading: express the direction of flight in the new local frame (east +x, north -z, up +y)
  const qA = earthQuat(geo.lat0, lon).multiply(earthQ0.clone().invert());
  const f = fwdVec().applyQuaternion(qA);
  P.psi = Math.atan2(f.x, -f.z); P.theta = clamp(Math.asin(clamp(f.y, -1, 1)), -0.7, -0.15); P.phi = 0;
  kt = Math.max(kt, SPACE_KT * 1.05);
  leaveDeepTo('earth');
  setEarthWorldVisible(true);
  toast('TRỞ VỀ TRÁI ĐẤT! Bay xuống, hạ cánh ở sân bay gần nhất', 3200, '#ffab40');
}
const fwdVec = () => V3(Math.sin(P.psi) * Math.cos(P.theta), Math.sin(P.theta), -Math.cos(P.psi) * Math.cos(P.theta));
function fmtKm(d) {
  if (d < 1e6) return Math.round(d).toLocaleString('vi-VN') + ' km';
  if (d < 1e9) return (d / 1e6).toFixed(d < 1e7 ? 2 : 1).replace('.', ',') + ' triệu km';
  return (d / 1e9).toFixed(2).replace('.', ',') + ' tỷ km';
}
function fmtLight(d) {
  const s = d / C_KMS;
  return s < 60 ? s.toFixed(s < 10 ? 2 : 1).replace('.', ',') + ' giây ánh sáng' : s < 3600 ? (s / 60).toFixed(1).replace('.', ',') + ' phút ánh sáng' : (s / 3600).toFixed(1).replace('.', ',') + ' giờ ánh sáng';
}
function fmtTime(s) {
  if (!isFinite(s) || s > 3.6e6) return '—';
  if (s < 60) return Math.ceil(s) + ' giây';
  if (s < 3600) return Math.floor(s / 60) + ' phút ' + String(Math.floor(s % 60)).padStart(2, '0') + ' giây';
  return (s / 3600).toFixed(1).replace('.', ',') + ' giờ';
}

// ---- flying in deep space ----
function deepStep(dt) {
  if (spag) { spagStep(dt); return; }
  if (jump) { jumpStep(dt); return; }
  // steering (no ground, so the nose may point almost straight up or down)
  let yawIn = clamp(((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0) + touchYaw, -1, 1);
  let pitchIn = clamp(((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0) + touchPitch, -1, 1);
  boosting = !!keys.Space && engOn && !lostCtl;     // TĂNG TỐC button / Space
  const tg = NAV_BY[target];
  if (autoOn && tg) {   // autopilot: turn towards the target
    const d = V3().subVectors(tg.pos, S).normalize();
    const psiT = Math.atan2(d.x, -d.z), thT = Math.asin(clamp(d.y, -1, 1));
    const dp = Math.atan2(Math.sin(psiT - P.psi), Math.cos(psiT - P.psi));
    yawIn = clamp(dp * 2.5, -1, 1); pitchIn = clamp((clamp(thT, -1.4, 1.4) - P.theta) * 2.5, -1, 1);
  }
  if (lostCtl) { yawIn = Math.sin(performance.now() / 300) ; pitchIn = Math.cos(performance.now() / 410); }
  P.psi += yawIn * 0.9 * dt;
  P.phi += (yawIn * 0.6 - P.phi) * Math.min(1, dt * 3);
  if (lostCtl) P.phi += dt * 4;
  P.theta = clamp(P.theta + pitchIn * 0.8 * dt, -1.45, 1.45);
  // the drive: up to light speed on the throttle, 30× light speed while boosting ("warp").
  // Like a gravity well, speed is limited near planets so you can arrive without overshooting.
  let near = null, nearAlt = 1e20;
  for (const b of BODIES) { const a = b.pos.distanceTo(S) - b.R; if (a < nearAlt) { nearAlt = a; near = b; } }
  const dBH = BH.pos.distanceTo(S);
  const engine = engOn && !lostCtl;
  hyperStep(dt, engine);
  let vmax = engine ? (boosting ? 30 * C_KMS : C_KMS * Math.max(0.0005, throttle)) : vk;
  if (autoOn && tg && engine) vmax = tg.pos.distanceTo(S) > 3e6 ? 30 * C_KMS : C_KMS;
  vmax = Math.min(vmax, Math.max(3, 0.6 * nearAlt));
  if (dBH < 3e6) vmax = Math.min(vmax, Math.max(1, 0.05 * (dBH - BH.R)));
  if (autoOn && tg && !tg.worm) vmax = Math.min(vmax, Math.max(2, 0.5 * (tg.pos.distanceTo(S) - (tg.R || 0))));
  if (engine) vk += (vmax - vk) * Math.min(1, dt * (vmax > vk ? 0.7 : 2.5));
  else vk = Math.min(vk, Math.max(3, 0.6 * nearAlt));      // drifting: no thrust, the old speed carries on
  const f = fwdVec();
  S.addScaledVector(f, vk * dt);
  // the black hole pulls everything in
  bhNear = dBH < 3e6 ? clamp(1 - Math.log10(dBH / 2e4) / Math.log10(150), 0, 1) : 0;
  if (dBH < 3e6) {
    const pull = Math.min(2e5, 8000 * Math.pow(1e5 / dBH, 2));
    S.addScaledVector(V3().subVectors(BH.pos, S).normalize(), pull * dt);
    shake = Math.max(shake, bhNear * 0.8);
    if (dBH < 120000) toastOnce('bh2', 'KHÔNG THỂ THOÁT! BỊ HỐ ĐEN HÚT VÀO!', '#ff5252');
    else if (dBH < 600000) toastOnce('bh1', 'CẢNH BÁO: LỰC HÚT HỐ ĐEN! Quay đầu, TĂNG TỐC thoát ra!', '#ffab40');
    if (dBH < 25000) { startSpag(); return; }
  }
  // the Sun: heat
  const sunAlt = BODY.sun.pos.distanceTo(S) - BODY.sun.R;
  heatK = clamp(1 - sunAlt / (BODY.sun.R * 4), 0, 1);
  if (heatK > 0.3) toastOnce('heat', 'NÓNG QUÁ! Đang tiến quá gần Mặt Trời!', '#ff7043');
  // arrivals
  for (const b of BODIES) {
    const alt = b.pos.distanceTo(S) - b.R;
    if (b.id === 'earth') { if (alt < ENTRY_ALT && V3().subVectors(S, b.pos).dot(f) < 0) { exitToEarth(); return; } continue; }
    if (b.sun && alt < b.R * 0.3) { crash('Bay vào Mặt Trời và bị thiêu rụi ở hàng triệu độ!'); return; }
    if (b.gas && alt < b.R * 0.02) { crash('Lao vào ' + b.name + ': hành tinh khí không có mặt đất, áp suất khổng lồ nghiền nát máy bay!'); return; }
    if (b.land && alt < Math.max(60, b.R * 0.05)) { enterSurface(b); return; }
    if (b.land && alt < b.R * 0.6) toastOnce('near' + b.id, 'Đang tiếp cận ' + b.name + '. Bay xuống để hạ cánh (hoặc bấm TỰ ĐỘNG)', '#80deea');
  }
  for (const w of WORMHOLES) if (w.pos.distanceTo(S) < w.R) { startJump(w); return; }
  kt = vk / (KT2MS / 1000);
  vs = 0;
  for (const t of trails) scene.remove(t.m); trails = [];
  pose(dt);
}
const toastSeen = {};
function toastOnce(key, text, color) {
  const now = performance.now();
  if (now - (toastSeen[key] || -1e9) < 9000) return;
  toastSeen[key] = now; toast(text, 3000, color);
}
// wormhole: a short ride through the tunnel, then out near another world
function startJump(w) {
  jump = { t: 0, w, done: false };
  snd.whoosh(2.4); flash(0.4);
  toast('ĐI VÀO ' + w.name.toUpperCase() + '!', 2400, '#b388ff');
}
// ---- hyperdrive: hold TĂNG TỐC in deep space and the speed climbs to 1.37 × 10^3000 KT ----
// No number type can hold 10^3000, so the hyperdrive keeps the speed as its power of ten (exp).
const HYPER_MAX = 3000 + Math.log10(1.37);
let hyper = null, hyperHold = 0;
function fmtHyper(exp, html = true) {
  let e = Math.floor(exp), m = Math.pow(10, exp - e);
  if (m >= 9.995) { m = 1; e++; }
  const ms = m.toFixed(2).replace('.', ',');
  return html ? ms + ' × 10<sup>' + e + '</sup>' : ms + ' × 10^' + e;
}
// put the plane just outside a body (or wormhole / black hole), facing it
function placeNear(to) {
  const out = V3().subVectors(S, to.pos);
  if (out.lengthSq() < 1) out.set(0, 0, 1);
  out.normalize();
  if (to.id === 'earth') out.set(0.3, 0.9, 0.3).normalize();
  const dist = to.hole ? 1.6e6 : to.worm ? to.R * 30 : (to.R || 0) * (to.gas ? 6 : 4) + 30000;
  S.copy(to.pos).addScaledVector(out, dist);
  const back = out.clone().negate();
  P.psi = Math.atan2(back.x, -back.z); P.theta = clamp(Math.asin(back.y), -1.4, 1.4);
}
function hyperStep(dt, engine) {
  if (!hyper) {
    // one press of TĂNG TỐC starts it; from then on the speed climbs by itself
    if (!boosting) hyperHold = 0;          // the button must be let go before the next trip
    if (boosting && engine && !jump && !spag && !hyperHold) {
      hyper = { t: 0, e0: Math.log10(Math.max(vk, 1) / (KT2MS / 1000)), top: 0 };
      snd.whoosh(3); flash(0.3);
      toast('SIÊU TỐC! Tự tăng tới 1,37 × 10^3000 KT... (PHANH để dừng)', 2600, '#ea80fc');
    }
    return;
  }
  hyper.t += dt;
  if (keys.KeyB || !engine) {             // PHANH (or engines off) cancels it
    hyper = null; hyperHold = 1; vk = Math.min(vk, 30 * C_KMS);
    toast('Thoát siêu tốc', 1500, '#ea80fc');
    return;
  }
  const k = clamp(hyper.t / 5, 0, 1);
  hyper.exp = hyper.e0 + (HYPER_MAX - hyper.e0) * k * k * k;
  shake = Math.max(shake, 0.3 + k * 0.8);
  fovKick = Math.max(fovKick, 6 + k * 14);
  if (k >= 1) {
    hyper.top += dt;
    if (hyper.top < dt * 1.5) { snd.sonic(1000); toast('ĐẠT ' + fmtHyper(HYPER_MAX) + ' KT!', 2600, '#ffd54f'); }
    if (hyper.top > 1.4) {                 // the trip takes no time at all: arrive at the target
      const to = NAV_BY[target] || BODY.earth;
      placeNear(to);
      vk = 2000; hyper = null; hyperHold = 1;
      flash(0.9); snd.whoosh(2);
      toast('ĐÃ TỚI ' + to.name.toUpperCase() + ' trong chớp mắt!', 3000, '#ffd54f');
    }
  }
}
function jumpStep(dt) {
  jump.t += dt;
  shake = Math.max(shake, 0.6);
  if (!jump.done && jump.t > 1.2) {
    jump.done = true;
    const to = NAV_BY[jump.w.to];
    placeNear(to);
    vk = Math.min(vk, 2000);
    target = to.id;
    flash(0.8);
    toast('RA KHỎI LỖ GIUN gần ' + to.name + '!', 3000, '#b388ff');
  }
  if (jump.t > 2.4) jump = null;
  pose(dt);
}
// spaghettification: stretched into a long thin noodle and swallowed
function startSpag() {
  spag = { t: 0, s0: player.scale.x };
  state = 'falling';
  crashReason = 'Bay quá gần hố đen: máy bay bị kéo dài như sợi mì (hiệu ứng "spaghetti hóa") rồi bị nuốt chửng qua chân trời sự kiện!';
  toast('BỊ KÉO THÀNH SỢI MÌ!', 3500, '#ff5252');
  snd.whoosh(4.5);
}
function spagStep(dt) {
  spag.t += dt;
  const k = Math.min(1, spag.t / 4.5);
  const d = V3().subVectors(BH.pos, S), dist = d.length();
  d.normalize();
  P.psi = Math.atan2(d.x, -d.z); P.theta = clamp(Math.asin(d.y), -1.45, 1.45); P.phi += dt * (2 + k * 10);
  S.addScaledVector(d, Math.min(dist - BH.R * 0.5, (2000 + k * k * 60000) * dt));
  player.scale.set(spag.s0 * (1 - 0.92 * k), spag.s0 * (1 - 0.92 * k), spag.s0 * (1 + 40 * k * k));
  shake = 1.5; bhNear = 1;
  pose(dt);
  player.scale.set(spag.s0 * (1 - 0.92 * k), spag.s0 * (1 - 0.92 * k), spag.s0 * (1 + 40 * k * k));
  if (spag.t > 4.6) {
    spag = null; hyper = null; hyperHold = 0; survivors = 0;
    state = 'over'; flash(1);
    setTimeout(showMsg, 900);
  }
}

// ================= Surfaces of the Moon and the rocky planets =================
const SURF_SIZE = 14000, SURF_SEG = 220, PAD_R = 120;
const surfCache = {};
let surfGroup = null, surfFn = null, surfEarth = null;
function craterField(seed, amp, density) {
  const CELL = 520;
  const h2 = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + seed * 19.3) * 43758.5453; return s - Math.floor(s); };
  return (x, z) => {
    let h = Math.sin(x * 0.0016 + seed) * Math.cos(z * 0.0013 - seed) * amp * 0.6 + Math.sin(x * 0.0051 + z * 0.0037) * amp * 0.25;
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (let k = 0; k < 2; k++) {
        if (h2(i, j, k + 7) > density) continue;
        const cx = (i + h2(i, j, k)) * CELL, cz = (j + h2(i, j, k + 3)) * CELL;
        const r = 40 + Math.pow(h2(i, j, k + 5), 2) * 280, d = Math.hypot(x - cx, z - cz) / r;
        if (d < 1) h += -r * 0.22 * (1 - d * d) + r * 0.06;
        else if (d < 1.7) h += r * 0.06 * Math.pow(1 - (d - 1) / 0.7, 2);
      }
    }
    const pad = smooth(PAD_R * 2.5, PAD_R * 6, Math.hypot(x, z));
    return h * pad;
  };
}
function buildSurface(b) {
  if (surfCache[b.id]) return surfCache[b.id];
  const seed = b.id.length * 3.7 + b.R * 0.001;
  const amp = b.id === 'venus' ? 30 : b.id === 'mars' ? 26 : 18;
  const fn = craterField(seed, amp, b.id === 'mars' ? 0.35 : b.id === 'venus' ? 0.15 : 0.75);
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(SURF_SIZE, SURF_SIZE, SURF_SEG, SURF_SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c0 = new THREE.Color(b.col[0]), c1 = new THREE.Color(b.col[1]), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = fn(x, z);
    pos.setY(i, h);
    const n = 0.5 + 0.5 * Math.sin(x * 0.011 + Math.sin(z * 0.007) * 3) * Math.cos(z * 0.009);
    c.copy(c1).lerp(c0, clamp(0.35 + n * 0.4 + h / (amp * 6), 0, 1));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // fine dust / rock grain
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x2 = cv.getContext('2d'), id = x2.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 200 + Math.random() * 55 - (Math.random() < 0.04 ? 90 : 0); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  x2.putImageData(id, 0, 0);
  const grain = new THREE.CanvasTexture(cv); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(160, 160); grain.anisotropy = MAX_ANISO;
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 1, metalness: 0 }));
  ground.receiveShadow = true; g.add(ground);
  // the landing pad, its lights and a flag pole
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(PAD_R, PAD_R + 6, 1.2, 64), new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.9 }));
  pad.position.y = 0.3; pad.receiveShadow = true; g.add(pad);
  const mark = new THREE.MeshBasicMaterial({ color: 0xffd54f });
  for (const [w, d, x] of [[8, 90, -28], [8, 90, 28], [56, 8, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), mark); m.position.set(x, 1.0, 0); g.add(m); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD_R - 8, 1.6, 6, 64), mark); ring.rotation.x = Math.PI / 2; ring.position.y = 1.0; g.add(ring);
  const lights = [];
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0x40c4ff }));
    l.position.set(Math.cos(a) * (PAD_R + 4), 1.6, Math.sin(a) * (PAD_R + 4)); g.add(l); lights.push(l);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 30, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.7, roughness: 0.3 }));
  pole.position.set(PAD_R + 25, 15, -20); pole.castShadow = true; g.add(pole);
  const flagTex = new THREE.CanvasTexture(flagCanvas(flagKey, 192, 128));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
  fl.position.set(PAD_R + 25 + 9, 24, -20); fl.castShadow = true; g.add(fl);
  // a little base next to the pad
  const base = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 14, 24, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe8eaed, metalness: 0.4, roughness: 0.4 }));
  base.rotation.z = Math.PI / 2; base.rotation.y = Math.PI / 2; base.position.set(-PAD_R - 70, 0, 30); base.castShadow = true; g.add(base);
  g.visible = false; scene.add(g);
  return (surfCache[b.id] = { g, fn, lights, flag: fl, flagKey });
}
function enterSurface(b) {
  const s = buildSurface(b);
  if (s.flagKey !== flagKey) { s.flag.material.map = new THREE.CanvasTexture(flagCanvas(flagKey, 192, 128)); s.flagKey = flagKey; }
  leaveDeepTo('surface');
  surfBody = b; surfFn = s.fn; surfGroup = s.g; surfGroup.visible = true;
  setEarthWorldVisible(false);
  earth.visible = false;
  // sky and air of this world
  skyDome.visible = true;
  const [top, hor] = b.sky;
  skyTop.setHex(top); skyHor.setHex(hor); skyWarmK = 0; paintSky();
  scene.fog = b.fog ? new THREE.Fog(hor, b.fog[0], b.fog[1]) : new THREE.Fog(0x000000, 4000, 9000);
  stars.material.opacity = b.air ? 0 : 1;
  sunDisc.visible = sunGlow.visible = true; moonDisc.visible = moonGlow.visible = false;
  // the Earth hangs in the sky of the Moon
  if (b.id === 'moon') { surfEarth = true; earth.visible = true; }
  // approach from the south towards the pad
  P.x = 0; P.z = 5200; P.y = Math.max(surfH(0, 5200), surfH(0, 0)) + 750; P.psi = 0; P.theta = -0.08; P.phi = 0;
  kt = clamp(kt, 260, 520); vk = 0; landed = false; liftT = 0;
  for (const t of trails) scene.remove(t.m); trails = [];
  toast('ĐANG HẠ XUỐNG ' + b.name.toUpperCase() + '! Bãi đáp ở phía trước (cột sáng xanh)', 3600, '#80deea');
  snd.whoosh(1.4);
}
function leaveSurface() {
  const b = surfBody;
  surfGroup.visible = false; surfBody = null; surfFn = null; surfEarth = null;
  world = 'deep';
  const up = V3().subVectors(V3(0, 0, 0), b.pos).normalize();   // leave towards Earth
  S.copy(b.pos).addScaledVector(up, b.R * 1.12 + 200);
  P.x = P.y = P.z = 0;
  P.psi = Math.atan2(up.x, -up.z); P.theta = clamp(Math.asin(up.y), -1.4, 1.4);
  vk = 20; target = 'earth';
  deepGroup.visible = true; milky.visible = true; earth.visible = true; skyDome.visible = false;
  scene.fog = null; camera.far = 12000; camera.updateProjectionMatrix();
  stars.material.opacity = 1;
  toast('RỜI ' + b.name.toUpperCase() + '! Điểm đến: Trái Đất', 3000, '#80deea');
}
function surfH(x, z) { return surfFn ? surfFn(x, z) : 0; }
// pad beacon
const padBeam = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 900, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
padBeam.position.y = 450; padBeam.visible = false; scene.add(padBeam);

// ================= Navigation labels (deep space) =================
const navLayer = document.createElement('div');
navLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2';
document.body.appendChild(navLayer);
const navEls = NAV.map(b => {
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;left:0;top:0;display:none;white-space:nowrap;font-size:12px;text-align:center;text-shadow:0 1px 3px #000,0 0 5px #000;pointer-events:auto;cursor:pointer;padding:4px';
  el.addEventListener('pointerdown', e => { e.stopPropagation(); target = b.id; toast('Điểm đến: ' + b.name, 1500, '#80deea'); });
  navLayer.appendChild(el);
  return { b, el };
});
const tgtArrow = document.createElement('div');
tgtArrow.style.cssText = 'position:fixed;left:0;top:0;display:none;font-size:30px;color:#ffd54f;text-shadow:0 0 6px #000;pointer-events:none;z-index:2';
tgtArrow.textContent = '➤';
document.body.appendChild(tgtArrow);
function updateNav(show) {
  const W = innerWidth, H = innerHeight;
  tgtArrow.style.display = 'none';
  for (const n of navEls) {
    const b = n.b, mesh = b.mesh;
    if (!show || !mesh) { n.el.style.display = 'none'; continue; }
    const d = b.pos.distanceTo(S) - (b.R || 0);
    const p = mesh.position.clone().project(camera);
    const sel = b.id === target, front = p.z < 1;
    const onScreen = front && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.95;
    const show1 = onScreen && (sel || b.sun || !b.worm || d < 2e7);
    n.el.style.display = show1 ? 'block' : 'none';
    if (show1) {
      const col = b.hole ? '#ff8a80' : b.worm ? '#d1a8ff' : sel ? '#ffd54f' : '#cfe8ff';
      n.el.innerHTML = '<div style="color:' + col + ';font-weight:' + (sel ? 800 : 600) + '">' + (sel ? '◎ ' : '') + b.name + '</div><div style="opacity:.85;font-size:11px">' + fmtKm(Math.max(0, d)) + '</div>';
      n.el.style.transform = 'translate(' + ((p.x * 0.5 + 0.5) * W) + 'px,' + ((-p.y * 0.5 + 0.5) * H + 16) + 'px) translate(-50%,0)';
      n.el.style.border = sel ? '1px solid rgba(255,213,79,0.7)' : 'none';
      n.el.style.borderRadius = '6px';
    }
    if (sel && !onScreen) {   // arrow at the screen edge pointing at the target
      let x = p.x, y = p.y;
      if (!front) { x = -x; y = -y; }
      const a = Math.atan2(y, x), k = 0.86 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      tgtArrow.style.display = 'block';
      tgtArrow.style.transform = 'translate(' + ((Math.cos(a) * k * 0.5 + 0.5) * W - 15) + 'px,' + ((-Math.sin(a) * k * 0.5 + 0.5) * H - 18) + 'px) rotate(' + (-a) + 'rad)';
    }
  }
}
function cycleTarget(dir = 1) {
  const ids = NAV.filter(b => !b.worm || b.pos.distanceTo(S) < 5e7 || b.id === target).map(b => b.id);
  const i = ids.indexOf(target);
  target = ids[(i + dir + ids.length) % ids.length];
  toast('Điểm đến: ' + NAV_BY[target].name + ' · ' + fmtKm(NAV_BY[target].pos.distanceTo(S)), 1800, '#80deea');
}
// HUD lines for deep space
function deepHud() {
  const tg = NAV_BY[target];
  const d = tg ? Math.max(0, tg.pos.distanceTo(S) - (tg.R || 0)) : 0;
  let near = null, na = 1e20;
  for (const b of BODIES) { const a = b.pos.distanceTo(S) - b.R; if (a < na) { na = a; near = b; } }
  const c = vk / C_KMS;
  if (hyper && hyper.exp) return '<div class="big" style="color:#ea80fc">' + fmtHyper(hyper.exp) + ' <span style="font-size:13px">KT</span></div>' +
    '<div style="color:#ffd54f;font-weight:bold">SIÊU TỐC' + (hyper.exp >= HYPER_MAX - 1e-9 ? ' · TỐI ĐA' : '') + '</div>' +
    (tg ? '<div><span class="lbl">ĐÍCH</span>' + tg.name + '</div>' : '');
  return '<div class="big" style="color:' + (c >= 1 ? '#80deea' : '#7fd8ff') + '">' + (vk < 1e5 ? fmtNum(vk) : fmtNum(Math.round(vk / 1000)) + ' nghìn') + ' <span style="font-size:13px">km/s</span></div>' +
    '<div><span class="lbl">TỐC ĐỘ</span>' + (c >= 0.01 ? (c < 10 ? c.toFixed(2).replace('.', ',') : Math.round(c)) + ' × ánh sáng' : fmtNum(kt) + ' KT') + (boosting ? ' <b style="color:#ffd54f">WARP</b>' : '') + '</div>' +
    (tg ? '<div style="color:#ffd54f"><span class="lbl">ĐÍCH</span>' + tg.name + '</div><div style="color:#ffe082">' + fmtKm(d) + ' · ' + fmtLight(d) + '</div><div><span class="lbl">ĐẾN NƠI</span>' + fmtTime(d / Math.max(vk, 1e-3)) + '</div>' : '') +
    '<div><span class="lbl">GẦN NHẤT</span>' + near.name + ' ' + fmtKm(Math.max(0, na)) + '</div>' +
    (bhNear > 0.05 ? '<div style="color:#ff5252;font-weight:bold">HỐ ĐEN: ' + fmtKm(BH.pos.distanceTo(S)) + '</div>' : '') +
    (heatK > 0.2 ? '<div style="color:#ff7043;font-weight:bold">NHIỆT ĐỘ VỎ: ' + Math.round(200 + heatK * 3000) + '°C</div>' : '');
}

// ================= Every frame =================
let cosmosT = 0;
function cosmosUpdate(dt) {
  cosmosT += dt;
  diskMat.uniforms.time.value = cosmosT; wormMat.uniforms.time.value = cosmosT;
  const deep = world === 'deep';
  if (world === 'earth') {
    earth.visible = spaceK > 0.01;
    if (earth.visible) earthPose(dt);
    updatePlaces(earth.visible && spaceK > 0.45 && state !== 'boarding');
  }
  if (deep) {
    // light from the Sun, wherever you are
    sunDirDeep.subVectors(BODY.sun.pos, S).normalize();
    LIGHT_DIR.copy(sunDirDeep); earthSunDir.copy(sunDirDeep);
    sun.intensity = 1.5; sun.color.set(0xffffff); hemi.intensity = 0.1;
    stars.material.opacity = 1; landingLight.intensity = 0;
    for (const b of BODIES) {
      if (b.id === 'earth') {
        const r = placeBody(earth, b.pos, b.R, EARTH_R);
        earth.quaternion.copy(earthQ0);
        earthMat.uniforms.opacity.value = 1; earth.userData.cl.material.opacity = 0.95; atmoMat.uniforms.opacity.value = 1;
        earth.userData.cl.rotation.y += dt * 0.004;
        earthMat.uniforms.cloudShift.value = -earth.userData.cl.rotation.y / (Math.PI * 2);
        void r;
      } else placeBody(b.mesh, b.pos, b.R);
      if (b.mesh && !b.sun) b.mesh.rotation.y += dt * 0.01;
    }
    placeBody(BH.mesh, BH.pos, BH.R);
    // the lensed back side of the disk always faces you; the photon ring too
    if (bhLensHalo) { bhLensHalo.lookAt(camera.position); for (const ch of BH.mesh.children) if (ch.userData.face) ch.lookAt(camera.position); }
    for (const w of WORMHOLES) { placeBody(w.mesh, w.pos, w.R); w.mesh.userData.ring.rotation.z += dt * 0.8; w.mesh.userData.ring.lookAt(camera.position); }
    milky.position.copy(camera.position);
    updatePlaces(BODY.earth.pos.distanceTo(S) < 60000);
  } else if (world !== 'earth') updatePlaces(false);
  updateNav(deep && state !== 'over');
  // surface: Earth in the lunar sky, pad lights, the sun low over the horizon for long shadows
  padBeam.visible = world === 'surface' && !landed;
  if (world === 'surface') {
    SUN_DIR.set(-0.55, 0.42, 0.3).normalize(); LIGHT_DIR.copy(SUN_DIR); earthSunDir.copy(SUN_DIR);
    sun.intensity = surfBody.air ? 1.0 : 1.6; sun.color.set(surfBody.id === 'mars' ? 0xffe0c0 : 0xffffff);
    hemi.intensity = surfBody.air ? 0.45 : 0.12; landingLight.intensity = 0;
    sunDisc.material.color.setHex(0xfff6e0);
    if (surfEarth) {
      earth.visible = true;
      earth.scale.setScalar(70 / EARTH_R);
      earth.position.copy(camera.position).addScaledVector(V3(0.3, 0.55, -0.78).normalize(), 1700);
      earthMat.uniforms.opacity.value = 1; earth.userData.cl.material.opacity = 0.9; atmoMat.uniforms.opacity.value = 1;
    }
    const s = surfCache[surfBody.id];
    const on = Math.floor(cosmosT * 2) % 2 === 0;
    s.lights.forEach((l, i) => l.material.color.setHex((i % 2 === 0) === on ? 0x40c4ff : 0x0d2b40));
  }
}
// called from the main step when you climb high enough / out of a planet's sky
function worldTransitions() {
  if (world === 'earth' && P.y > DEEP_Y && kt >= SPACE_KT * 0.9) { enterDeep(); return true; }
  if (world === 'surface' && P.y > 2900) { leaveSurface(); return true; }
  return false;
}
function cosmosReset() {
  if (world === 'deep') leaveDeepTo('earth');
  if (world === 'surface') { surfGroup.visible = false; surfBody = null; surfFn = null; surfEarth = null; world = 'earth'; scene.fog = fogSave; }
  world = 'earth'; spag = null; jump = null; hyper = null; hyperHold = 0; heatK = 0; bhNear = 0;
  Object.assign(geo, { lat0: 16.2, lon0: 106.8, x0: 0, z0: 0 });
  setEarthWorldVisible(true);
  updateNav(false); updatePlaces(false);
}
// landing on another world: score it
function surfTouchdown() {
  const d = Math.hypot(P.x, P.z), b = surfBody;
  let visited = {};
  try { visited = JSON.parse(localStorage.getItem('md11-visited') || '{}'); } catch (e) {}
  const first = !visited[b.id];
  visited[b.id] = 1;
  try { localStorage.setItem('md11-visited', JSON.stringify(visited)); } catch (e) {}
  const pts = (d < PAD_R ? 1000 : 300) + (first ? 500 : 0);
  addScore(pts); landings++;
  landAt = null; stopped = false;
  toast((d < PAD_R ? 'HẠ CÁNH THÀNH CÔNG TRÊN ' : 'Hạ cánh an toàn trên ') + b.name.toUpperCase() + '! +' + pts + (first ? ' (lần đầu đặt chân!)' : ''), 4200, '#ffd54f');
  snd.say(b.id === 'moon' ? 'The Eagle has landed' : 'Touchdown', 10);
}
