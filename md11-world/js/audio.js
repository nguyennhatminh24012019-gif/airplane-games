// MD-11 World: sound engine (loaded after the main script).
// Real recorded sounds (public domain / CC0, see assets/snd/CREDITS.txt) are mixed in layers
// that follow the flight: engine spool, wind by airspeed, runway rumble, space ambience,
// black-hole rumble, flybys of other aircraft; plus one-shots for booms, explosions, splashes,
// screams, touchdowns and the gear. Cockpit callouts use the browser's speech voice.
// If a file is missing the layer falls back to shaped noise, never to beeping tones.

const SND_FILES = {
  jet: 'assets/snd/jet.mp3',            // turbofan roar / whine (loop)
  fighter: 'assets/snd/fighter.mp3',    // fighter / afterburner roar (loop)
  wind: 'assets/snd/wind.mp3',          // airflow (loop)
  rocket: 'assets/snd/rocket.mp3',      // rocket launch roar (loop, X-10 boost)
  space: 'assets/snd/space.wav',        // eerie space ambience (loop)
  crowd: 'assets/snd/crowd.mp3',        // terminal / crowd chatter while boarding (loop)
  explosion: 'assets/snd/explosion.mp3',
  splash: 'assets/snd/splash.mp3',
  scream: 'assets/snd/scream.mp3',
  screech: 'assets/snd/gear.mp3',       // NASA shuttle landing gear touchdown
  crash: 'assets/snd/crash.mp3',
  chime: 'assets/snd/chime.mp3',
};

const snd = {
  ctx: null, master: null, buf: {}, raw: {}, loops: {}, muted: false, started: false, noise: null, brown: null,
  spool: 0, voiceT: 0, lastSay: {},
  // fetch the files right away (no AudioContext needed for that), decode once sound is allowed
  prefetch() {
    for (const [k, url] of Object.entries(SND_FILES)) {
      fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(ab => { if (ab) { this.raw[k] = ab; if (this.ctx) this.decode(k); } }).catch(() => {});
    }
    try { this.muted = localStorage.getItem('md11-mute') === '1'; } catch (e) {}
  },
  decode(k) {
    const ab = this.raw[k]; if (!ab || this.buf[k]) return;
    delete this.raw[k];
    const ok = b => { this.buf[k] = b; for (const l of Object.values(this.loops)) if (l.bufName === k) this.swapLoop(l); };
    try {
      const p = this.ctx.decodeAudioData(ab, ok, () => {});
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  },
  init() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.25;
        this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(comp); comp.connect(this.ctx.destination);
        this.noise = this.makeNoise(false); this.brown = this.makeNoise(true);
        for (const k of Object.keys(this.raw)) this.decode(k);
        this.startLoops();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      // iOS: a silent buffer played inside the touch unlocks the audio hardware
      if (!this.started) { this.started = true; const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.master); s.start(0); }
    } catch (e) { this.ctx = null; }
  },
  makeNoise(brown) {
    const n = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  },
  // a looping layer: source -> filter -> gain -> master
  loop(name, opt = {}) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = opt.type || 'lowpass'; f.frequency.value = opt.freq || 20000; f.Q.value = opt.q || 0.7;
    g.gain.value = 0;
    f.connect(g);
    let pan = null;
    if (opt.pan && c.createStereoPanner) { pan = c.createStereoPanner(); g.connect(pan); pan.connect(this.master); } else g.connect(this.master);
    const l = { name, bufName: opt.buf || name, f, g, pan, src: null, fallback: opt.fallback || 'brown', real: false };
    this.swapLoop(l);
    return (this.loops[name] = l);
  },
  swapLoop(l) {
    const b = this.buf[l.bufName];
    if (l.src && (l.real || !b)) return;
    if (l.src) { try { l.src.stop(); } catch (e) {} }
    const s = this.ctx.createBufferSource();
    s.buffer = b || (l.fallback === 'white' ? this.noise : this.brown);
    s.loop = true;
    if (b && b.duration > 3) { s.loopStart = Math.min(0.6, b.duration * 0.1); s.loopEnd = b.duration - Math.min(0.6, b.duration * 0.1); }
    s.connect(l.f);
    s.start(0, b ? Math.random() * Math.max(0.1, b.duration * 0.5) : 0);
    l.src = s; l.real = !!b;
  },
  set(l, gain, rate = 1, freq = null, pan = null) {
    if (!l) return;
    const t = this.ctx.currentTime;
    l.g.gain.setTargetAtTime(Math.max(0, gain), t, 0.08);
    if (l.src) l.src.playbackRate.setTargetAtTime(clamp(rate, 0.1, 4), t, 0.1);
    if (freq != null) l.f.frequency.setTargetAtTime(clamp(freq, 30, 20000), t, 0.08);
    if (pan != null && l.pan) l.pan.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.05);
  },
  startLoops() {
    this.loop('jet', { fallback: 'brown' });
    this.loop('fighter', { fallback: 'brown' });
    this.loop('rocket', { fallback: 'brown' });
    this.loop('wind', { fallback: 'white', type: 'bandpass', freq: 900, q: 0.5 });
    this.loop('space', { fallback: 'brown', freq: 900 });
    this.loop('crowd', { fallback: 'brown', freq: 2500 });
    this.loops.roll = this.loopNoise('roll', 'brown', 260);
    this.loops.hole = this.loopNoise('hole', 'brown', 90);
    this.loop('ai', { fallback: 'brown', pan: true, buf: 'jet' });
  },
  loopNoise(name, kind, freq) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = 0;
    f.connect(g); g.connect(this.master);
    const s = c.createBufferSource(); s.buffer = kind === 'white' ? this.noise : this.brown; s.loop = true; s.connect(f); s.start();
    return { name, bufName: null, f, g, src: s, real: true };
  },
  // one-shot sample; falls back to a noise burst
  play(name, o = {}) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, b = this.buf[name], s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = o.freq || 20000;
    s.buffer = b || this.brown;
    s.playbackRate.value = o.rate || 1;
    const t = c.currentTime + (o.delay || 0);
    const dur = o.dur || (b ? b.duration / (o.rate || 1) : 1.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain ?? 0.8), t + (o.attack || 0.01));
    g.gain.setValueAtTime(Math.max(0.0002, o.gain ?? 0.8), t + Math.max(0.02, dur - (o.fade || 0.3)));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); p.connect(this.master); } else g.connect(this.master);
    s.start(t, o.offset || 0);
    s.stop(t + dur + 0.05);
  },
  // gain and stereo position of a world point as heard at the camera
  at(pos, ref = 60) {
    if (!pos) return { gain: 1, pan: 0, delay: 0 };
    const rel = pos.clone().sub(camera.position), d = rel.length();
    const right = V3(1, 0, 0).applyQuaternion(camera.quaternion);
    return { gain: 1 / (1 + Math.pow(d / ref, 1.4)), pan: d > 1 ? rel.dot(right) / d * 0.8 : 0, delay: Math.min(1.5, d / 1100) };
  },
  explosion(pos, power = 1) {
    const a = this.at(pos, 120 * power);
    this.play('explosion', { gain: Math.min(1, 0.55 + power * 0.2) * a.gain + 0.05, rate: 0.85 + Math.random() * 0.2 - power * 0.05, pan: a.pan, delay: a.delay });
    this.play('crash', { gain: 0.5 * a.gain, rate: 0.9 + Math.random() * 0.2, pan: a.pan, delay: a.delay + 0.05 });
  },
  sonic(mach = 1) {
    // a real sonic boom is a double thunderclap ("N-wave"): the explosion recording, muffled and pitched down, twice
    const r = clamp(0.72 - mach * 0.01, 0.5, 0.75);
    this.play('explosion', { gain: 0.9, rate: r, freq: 1100, dur: 1.8, fade: 1.2 });
    this.play('explosion', { gain: 0.75, rate: r * 1.05, freq: 900, dur: 1.6, fade: 1.1, delay: 0.13 });
  },
  splash(pos, power = 1) {
    const a = this.at(pos, 150);
    this.play('splash', { gain: Math.min(1, 0.6 + power * 0.15) * a.gain + 0.1, rate: 0.8 + Math.random() * 0.2, pan: a.pan, delay: a.delay });
  },
  scream() {
    const b = this.buf.scream;
    const dur = b ? Math.min(b.duration, 1.2 + Math.random() * 1.2) : 0.9;
    const off = b ? Math.random() * Math.max(0, b.duration - dur) : 0;
    this.play('scream', { gain: 0.32 + Math.random() * 0.25, rate: 0.9 + Math.random() * 0.25, offset: off, dur, pan: Math.random() * 1.4 - 0.7, fade: 0.25 });
  },
  touchdown(hard = 0) { this.play('screech', { gain: 0.35 + hard * 0.4, rate: 0.95 + Math.random() * 0.1 }); this.thump(0.6 + hard); },
  // short mechanical thump (gear, doors): filtered noise burst
  thump(v = 0.6, freq = 180) { this.play('__thump', { gain: v, dur: 0.18, freq, fade: 0.15 }); },
  chime() {
    if (this.buf.chime) { this.play('chime', { gain: 0.5 }); return; }
    if (!this.ctx || this.muted) return;
    // two-tone cabin chime: struck bells (sine partials with a long decay)
    const c = this.ctx;
    [[784, 0], [622, 0.55]].forEach(([f, d]) => {
      for (const [m, a] of [[1, 0.16], [2.76, 0.04], [5.4, 0.015]]) {
        const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + d;
        o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.7);
      }
    });
  },
  // rising rush of air (wormhole, warp jump)
  whoosh(dur = 2.2) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; s.loop = true;
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(120, t); f.frequency.exponentialRampToValueAtTime(3500, t + dur * 0.7); f.frequency.exponentialRampToValueAtTime(200, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.1);
  },
  beep(f, d = 0.16, v = 0.09) {
    const c = this.ctx; if (!c || this.muted) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.02);
  },
  // cockpit voice (GPWS style callouts), each phrase at most once per `gap` seconds
  say(text, gap = 3, lang = 'en-US') {
    if (this.muted || !window.speechSynthesis) return;
    const now = performance.now() / 1000;
    if (now - (this.lastSay[text] || -99) < gap || now - this.voiceT < 0.9) return;
    this.lastSay[text] = now; this.voiceT = now;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.rate = 1.05; u.pitch = 0.75; u.volume = 0.9;
      const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith(lang.slice(0, 2)) && /male|david|daniel|alex|fred/i.test(v.name)) || speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith(lang.slice(0, 2)));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  },
  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('md11-mute', this.muted ? '1' : '0'); } catch (e) {}
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    if (this.muted && window.speechSynthesis) speechSynthesis.cancel();
    return this.muted;
  },
  // every frame: mix the loops from the state of the flight
  update(dt) {
    if (!this.ctx || !this.loops.jet) return;
    const L = this.loops, flying = state === 'play' || state === 'falling';
    const fighter = !!(player && player.camK && player.camK < 1);
    const deep = typeof world !== 'undefined' && world === 'deep';
    const vacuum = deep || spaceK > 0.7 || (world === 'surface' && surfBody && !surfBody.air);
    const cockpit = typeof viewMode !== 'undefined' && viewMode === 'cockpit';
    const engine = (typeof engOn === 'undefined' || engOn) && state !== 'over' && state !== 'menu';
    const thr = state === 'boarding' ? 0.08 : flying ? (boosting ? 1.15 : throttle) : 0;
    const target = engine ? thr : 0;
    this.spool += (target - this.spool) * Math.min(1, dt * (target > this.spool ? 0.55 : 0.8));
    const n1 = this.spool;
    // engines: turbofan whine for airliners, raw roar for fighters, rocket roar for the X-10 on boost
    const inside = cockpit ? 0.55 : 1;
    const muffle = vacuum ? 260 : cockpit ? 1400 : 16000;
    const eg = (0.08 + 0.42 * Math.min(1, n1)) * (vacuum ? 0.5 : 1) * inside * (state === 'over' ? 0 : 1);
    this.set(L.jet, fighter ? 0 : eg, 0.55 + 0.6 * n1, muffle);
    this.set(L.fighter, fighter ? eg * 1.1 : 0, 0.6 + 0.55 * n1, muffle);
    const rocketOn = flying && boosting && PLANES[planeIdx].maxKt >= SPACE_KT;
    this.set(L.rocket, rocketOn ? 0.55 * inside * (vacuum ? 0.6 : 1) : 0, 0.9, vacuum ? 300 : 9000);
    // wind: grows with airspeed, a deep buffet past Mach 1, none in space
    const air = deep ? 0 : (1 - spaceK) * (world === 'surface' ? (surfBody && surfBody.air ? 1 : 0) : 1);
    const v = flying || state === 'boarding' ? clamp(kt / 700, 0, 1.6) : 0;
    this.set(L.wind, air * Math.min(0.55, 0.04 + v * v * 0.35) * (cockpit ? 0.6 : 1), 0.8 + v * 0.35, 500 + v * 2500);
    // ground roll rumble
    this.set(L.roll, landed && flying ? Math.min(0.5, kt / 300) : 0, 1, 120 + kt);
    // space ambience, black hole rumble
    const spaceAmb = deep ? 1 : world === 'surface' && surfBody && !surfBody.air ? 0.5 : spaceK;
    this.set(L.space, 0.3 * spaceAmb, 1, 1400);
    const hole = typeof bhNear === 'number' ? bhNear : 0;
    this.set(L.hole, Math.min(0.9, hole * 0.9), 1, 40 + hole * 120);
    // terminal chatter during boarding
    this.set(L.crowd, state === 'boarding' ? 0.22 : 0, 1, 3000);
    // the nearest other aircraft: roar grows as it passes, pitch shifts (Doppler)
    let best = null, bd = 1e9;
    if (world === 'earth') for (const a of aiPlanes) { const d = a.m.position.distanceTo(camera.position); if (d < bd) { bd = d; best = a; } }
    if (best && bd < 400) {
      const rel = best.m.position.clone().sub(camera.position), dir = rel.clone().normalize();
      const vr = (best.vx * dir.x + best.vy * dir.y + best.vz * dir.z) - fwd.dot(dir) * speedOf(kt);
      const p = this.at(best.m.position, 45);
      this.set(L.ai, 0.9 * p.gain, clamp(1 - vr / 900, 0.6, 1.6), 12000, p.pan);
    } else this.set(L.ai, 0);
  },
};
snd.prefetch();
// the main script's little synthesiser now plays through the sound engine
sfx.init = () => snd.init();
sfx.scream = () => snd.scream();
sfx.beep = (f, d) => snd.beep(f, d);
