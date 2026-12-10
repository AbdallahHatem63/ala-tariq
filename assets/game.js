/* ============================================================
   ع طريق — v2 (نهار/غروب، مدينة مصرية، موديلات GLB بترخيص CC0)
   كود اللعبة من عندنا. موديلات العربيات: Kenney Car Kit (CC0).
   مفيش أي نداء خارجي: three.js + GLTFLoader + الموديلات كلها جوه الملف.
   ============================================================ */
(function () {
  'use strict';

  var MENU_A = 0.95;
  // ===== إعدادات بيبو: كل الأرقام بتتقرا من settings.js =====
  var GS = window.GAME_SETTINGS || {};
  function gsn(k, d) { var v = GS[k]; return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function gsColor(k) { var v = GS[k]; return (typeof v === 'string' && v) ? v : null; }
  var R = gsn('roadRadius', 560), ROAD_W = gsn('roadWidth', 46);   // ٥ حارات في كل اتجاه + جزيرة وسطى واسعة
  var LANES = [5.0, 8.6, 12.2, 15.8, 19.4];
  var NLANE = LANES.length;
  var SEGS = 360, TAU = Math.PI * 2;

  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var randInt = function (a, b) { return Math.floor(rand(a, b + 1)); };

  var QUALITY = {
    smooth: { pr: 1.0, traffic: 26, far: 1000, fogN: 90, fogF: 780 },
    medium: { pr: 1.3, traffic: 40, far: 1400, fogN: 110, fogF: 1050 },
    high:   { pr: 2.0, traffic: 58, far: 1800, fogN: 140, fogF: 1400 }
  };
  var quality = localStorage.getItem('atariq.q') || 'high';
  if (!QUALITY[quality]) quality = 'medium';

  // ---------- الأطوار ----------
  var MODES = {
    sprint: { key: 'sprint', name: 'سبق الطريق', sub: 'أسرع لفة في الدائري', time: 0, dmg: 1, traffic: 1, accel: 1, maxMul: 1, money: 1 },
    timed:  { key: 'timed', name: 'سابق الزمن', sub: '٦٠ ثانية… كل نزلة تزوّدك وقت', time: 60, dmg: 1, traffic: 1.08, accel: 1.06, maxMul: 1, money: 1.2 },
    shift:  { key: 'shift', name: 'وردية', sub: 'وصّل ٦ مشاوير قبل ما العربية تباظ', time: 0, dmg: 1, traffic: 1, accel: 1, maxMul: 1, money: 1.35 },
    chill:  { key: 'chill', name: 'مزاجك', sub: 'سواقة هادية… من غير خبط ولا قلق', time: 0, dmg: 0, traffic: 0.62, accel: 0.74, maxMul: 0.82, money: 0.85 }
  };
  var mode = localStorage.getItem('atariq.mode') || 'sprint';
  if (!MODES[mode]) mode = 'sprint';
  function M() { return MODES[mode] || MODES.sprint; }
  var FARES = 6;
  var timeLeft = 0, fares = 0, runWin = false, runCrashes = 0, fareBest = 0;
  var PROG = {
    cash: (function () { var v = localStorage.getItem('atariq.cash'); return v === null || v === '' ? 2000 : +v; })(),
    xp: +(localStorage.getItem('atariq.xp') || 0),
    runs: +(localStorage.getItem('atariq.runs') || 0),
    paint: localStorage.getItem('atariq.paint') || 'silver',
    upNitro: +(localStorage.getItem('atariq.upNitro') || 0),
    upArmor: +(localStorage.getItem('atariq.upArmor') || 0),
    weekKm: +(localStorage.getItem('atariq.weekKm') || 0),
    weekWeek: localStorage.getItem('atariq.weekWeek') || '',
    dailyKm: +(localStorage.getItem('atariq.dailyKm') || 0),
    dailyKey: localStorage.getItem('atariq.dailyKey') || '',
    dailyGot: localStorage.getItem('atariq.dailyGot') === '1',
    inviteUsed: localStorage.getItem('atariq.inviteUsed') === '1',
    vol: (function () { var v = localStorage.getItem('atariq.vol'); return v === null || v === '' ? 100 : Math.max(0, Math.min(100, +v)); })()
  };
  (function migrate() {
    var alt = ['atariq.money', 'atariq.balance', 'atariq.cashTotal', 'atariq.coinsTotal'];
    var bestCash = PROG.cash;
    for (var i = 0; i < alt.length; i++) {
      var v = +(localStorage.getItem(alt[i]) || 0);
      if (v > bestCash) bestCash = v;
    }
    if (bestCash !== PROG.cash) { PROG.cash = bestCash; try { localStorage.setItem('atariq.cash', String(Math.round(bestCash))); } catch (e) {} }
    if (localStorage.getItem('atariq.xp') === null) {
      var oldLevel = +(localStorage.getItem('atariq.level') || 0);
      PROG.xp = Math.max(+(localStorage.getItem('atariq.best') || 0), Math.max(0, oldLevel - 1) * 2000);
    }
  })();
  function saveProg() {
    try {
      localStorage.setItem('atariq.cash', String(Math.round(PROG.cash)));
      localStorage.setItem('atariq.xp', String(Math.round(PROG.xp)));
      localStorage.setItem('atariq.runs', String(PROG.runs));
      localStorage.setItem('atariq.paint', PROG.paint);
      localStorage.setItem('atariq.giftDay', String(PROG.giftDay || 0));
      localStorage.setItem('atariq.giftKey', PROG.giftKey || '');
      localStorage.setItem('atariq.upNitro', String(PROG.upNitro));
      localStorage.setItem('atariq.upArmor', String(PROG.upArmor));
      localStorage.setItem('atariq.weekKm', String(PROG.weekKm.toFixed(2)));
      localStorage.setItem('atariq.weekWeek', PROG.weekWeek);
      localStorage.setItem('atariq.dailyKm', String(PROG.dailyKm.toFixed(2)));
      localStorage.setItem('atariq.dailyKey', PROG.dailyKey);
      localStorage.setItem('atariq.dailyGot', PROG.dailyGot ? '1' : '0');
      localStorage.setItem('atariq.inviteUsed', PROG.inviteUsed ? '1' : '0');
    } catch (e) {}
  }
  function levelOf(xp) { return 1 + Math.floor(xp / 2000); }
  function weekId() {
    var d = new Date(), t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (t.getDay() + 6) % 7; t.setDate(t.getDate() - day + 3);
    var w1 = new Date(t.getFullYear(), 0, 4);
    var wk = 1 + Math.round(((t - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
    return t.getFullYear() + '-W' + wk;
  }
  var WEEK_GOAL = 15;   // كم في الأسبوع
  function trafficCount() { return Math.max(8, Math.round(QUALITY[quality].traffic * M().traffic * gsn('trafficCountMul', 1))); }

  // ---------- رندر ----------
  var canvas = document.getElementById('gl');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[quality].pr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  var scene = new THREE.Scene();
  var HAZE = new THREE.Color(0xcbe4f6);
  scene.fog = new THREE.Fog(HAZE, QUALITY[quality].fogN, QUALITY[quality].fogF);

  var camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.4, QUALITY[quality].far);

  // ---------- سما ----------
  var SKY_TOP = new THREE.Color(0x5b93c9), SKY_HOR = new THREE.Color(0xf7e0b0);
  var skyDome = null, skyMat = null;
  (function () {
    var mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: SKY_TOP }, hor: { value: SKY_HOR }, sa: { value: 0.55 },
                  sd: { value: new THREE.Vector3(0.55, 0.34, -0.75).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 hor; uniform float sa; uniform vec3 sd;' +
        'void main(){ float h=clamp(normalize(vP).y*1.9,0.0,1.0);' +
        ' vec3 c=mix(hor,top,pow(h,1.30));' +
        ' float sun=pow(max(0.0,dot(normalize(vP),sd)),22.0);' +
        ' c+=vec3(1.0,0.86,0.6)*sun*sa;' +
        ' gl_FragColor=vec4(c,1.0); }'
    });
    mat.depthWrite = false; mat.depthTest = false;
    skyMat = mat;
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), mat);
    skyDome.frustumCulled = false;
    skyDome.renderOrder = -1000;
    scene.add(skyDome);
  })();

  // ---------- إضاءة نهارية ----------
  var hemi = new THREE.HemisphereLight(0xc6dcf2, 0xa8946f, 0.66);
  scene.add(hemi);
  var sunDir = new THREE.Vector3(0.45, 0.78, 0.44).normalize();
  var sun = new THREE.DirectionalLight(0xffe3b4, 1.05);
  sun.position.set(420, 320, -560);
  scene.add(sun);
  scene.add(sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = false;
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
  sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 470;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.4;
  var amb = new THREE.AmbientLight(0xffffff, 0.22);
  scene.add(amb);

  // ---------- وقت اليوم (سما وإضاءة) ----------
  var TOD = {
    dawn:  { top: 0x4d8fca, hor: 0xf2ddbe, fog: 0xf2ddbe, sun: 0xffd6a2, sunI: 0.72, sunPos: [520, 130, -430], hs: 0xbcd4ee, hg: 0x9c8b6d, hi: 0.55, amb: 0.26, sa: 0.7 },
    noon:  { top: 0x3f8fd6, hor: 0xbcdcf4, fog: 0xcbe4f6, sun: 0xfff6e2, sunI: 1.24, sunPos: [190, 640, -270], hs: 0xd6ebfb, hg: 0xa8946f, hi: 0.72, amb: 0.22, sa: 0.18 },
    dusk:  { top: 0x2a6fb5, hor: 0xe6a074, fog: 0xe6a074, sun: 0xffae63, sunI: 0.88, sunPos: [-470, 140, -520], hs: 0xb08ba0, hg: 0x8a6b52, hi: 0.5, amb: 0.24, sa: 1.0 },
    night: { top: 0x101d40, hor: 0x1b2a48, fog: 0x1b2a48, sun: 0xb9cdf0, sunI: 0.34, sunPos: [-320, 430, -420], hs: 0x3c5177, hg: 0x232b3d, hi: 0.40, amb: 0.20, sa: 0.10 }
  };
  TOD.dawn.lamp = 0.25; TOD.noon.lamp = 0; TOD.dusk.lamp = 0.62; TOD.night.lamp = 1;
  TOD.dawn.wat = 0x2a6b86; TOD.noon.wat = 0x225f78; TOD.dusk.wat = 0x16394c; TOD.night.wat = 0x0a2431;
  var nightGlow = [], lampHeadMat = null, lampLensMat = null, nileWaterMat = null;
  var _lampA = new THREE.Color(0x554422), _lampB = new THREE.Color(0xffcf7a), _lampC = new THREE.Color();
  function applyNightW(w) {
    w = Math.max(0, Math.min(1, w));
    for (var i = 0; i < nightGlow.length; i++) {
      var o = nightGlow[i];
      o.mesh.visible = w > 0.03;
      if (o.mat) o.mat.opacity = o.op * w;
    }
    if (lampHeadMat) { _lampC.copy(_lampA).lerp(_lampB, w); lampHeadMat.emissive.copy(_lampC); }
  }
  function applyNight(k) { applyNightW(k === 'night' ? 1 : (k === 'dusk' ? 0.62 : (k === 'dawn' ? 0.25 : 0))); }
  window.__tod = function (k) { return setTimeOfDay(k); };
  function setTimeOfDay(k) {
    var t = TOD[k] || TOD.noon;
    if (skyMat) { skyMat.uniforms.top.value.set(t.top); skyMat.uniforms.hor.value.set(t.hor); skyMat.uniforms.sa.value = t.sa; }
    scene.fog.color.set(t.fog);
    sun.color.set(t.sun); sun.intensity = t.sunI;
    sun.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);
    sunDir.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]).normalize();
    hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = t.hi;
    amb.intensity = t.amb;
    if (window.__hazeBand) window.__hazeBand.material.color.copy(scene.fog.color);
    if (nileWaterMat) nileWaterMat.color.setHex(k === 'night' ? 0x0a2431 : (k === 'dusk' ? 0x16394c : 0x225f78));
    applyNight(k);
    var pi = DAYSEQ.indexOf(k);
    if (pi >= 0) dayPhase = pi / 4;
    return k;
  }
  // ---------- دورة يوم كاملة: نهار/غروب/ليل/فجر والشمس والقمر بيتحركوا ----------
  var DAYSEQ = ['dawn', 'noon', 'dusk', 'night'];
  var DAYLEN = 420;            // ثانية لليوم الكامل (٧ دقايق: نهار واضح وبطئ)
  // نبدأ دايمًا في النهار (ضهر) مهما كان وقت الجهاز — النهار لازم يبان من أول ثانية
  var dayPhase = 0.27;   // نبدأ ضهر صافي (بلند ٢٪ بس ناحية المغرب) — الأفق ما يبقاش رملي
  var _mixA = new THREE.Color(), _mixB = new THREE.Color();
  function mixHex(a, b, t) { _mixA.setHex(a); _mixB.setHex(b); return _mixA.lerp(_mixB, t); }
  var moon = (function () {
    var S = 128, cv = makeCanvas(S, S), x = cv.getContext('2d');
    var g = x.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,252,238,1)'); g.addColorStop(0.42, 'rgba(248,244,224,.95)');
    g.addColorStop(0.52, 'rgba(226,232,246,.35)'); g.addColorStop(1, 'rgba(200,215,240,0)');
    x.fillStyle = g; x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, TAU); x.fill();
    var m = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false, opacity: 0
    }));
    m.scale.set(72, 72, 1); m.frustumCulled = false; scene.add(m);
    return m;
  })();
  function setTodPhase(p) {
    p = ((p % 1) + 1) % 1;
    var f = p * 4, i = Math.floor(f) % 4, t = f - Math.floor(f);
    var A = TOD[DAYSEQ[i]], B = TOD[DAYSEQ[(i + 1) % 4]];
    t = t * t * (3 - 2 * t);
    if (skyMat) {
      skyMat.uniforms.top.value.copy(mixHex(A.top, B.top, t));
      skyMat.uniforms.hor.value.copy(mixHex(A.hor, B.hor, t));
      skyMat.uniforms.sa.value = lerp(A.sa, B.sa, t);
    }
    scene.fog.color.copy(mixHex(A.fog, B.fog, t));
    sun.color.copy(mixHex(A.sun, B.sun, t));
    sun.intensity = lerp(A.sunI, B.sunI, t);
    var sx = lerp(A.sunPos[0], B.sunPos[0], t), sy = lerp(A.sunPos[1], B.sunPos[1], t), sz = lerp(A.sunPos[2], B.sunPos[2], t);
    sun.position.set(sx, sy, sz);
    sunDir.set(sx, sy, sz).normalize();
    if (skyMat) skyMat.uniforms.sd.value.copy(sunDir);
    hemi.color.copy(mixHex(A.hs, B.hs, t));
    hemi.groundColor.copy(mixHex(A.hg, B.hg, t));
    hemi.intensity = lerp(A.hi, B.hi, t);
    amb.intensity = lerp(A.amb, B.amb, t);
    if (window.__hazeBand) window.__hazeBand.material.color.copy(scene.fog.color);
    if (nileWaterMat) nileWaterMat.color.copy(mixHex(A.wat, B.wat, t));
    var w = lerp(A.lamp, B.lamp, t);
    applyNightW(w);
    if (moon) {
      var mp = sunDir.clone().multiplyScalar(-460);
      moon.position.set(mp.x, mp.y, mp.z);
      moon.material.opacity = Math.max(0, Math.min(1, (w - 0.45) / 0.4));
      moon.visible = moon.material.opacity > 0.02;
    }
    return p;
  }
  window.__phase = function (v) { dayPhase = ((v % 1) + 1) % 1; return setTodPhase(dayPhase); };
  // النهار من أول ثانية: مفيش أي قراءة لساعة الجهاز (كانت بتخلي اللعبة تبدأ ليل بالليل)
  setTodPhase(dayPhase);

  // ---------- أدوات ----------
  function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(cv, rx, ry) {
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx || ry) t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function noise(ctx, w, h, n, lo, hi, alpha) {
    for (var i = 0; i < n; i++) {
      var g = randInt(lo, hi);
      ctx.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + alpha + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, rand(1, 3), rand(1, 3));
    }
  }

  // ---------- أسفلت ----------
  function asphaltTexture() {
    var W = 256, H = 512, cv = makeCanvas(W, H), x = cv.getContext('2d');
    x.fillStyle = '#414245'; x.fillRect(0, 0, W, H);
    noise(x, W, H, 9000, 24, 52, 0.34);
    for (var i = 0; i < 26; i++) {
      x.fillStyle = 'rgba(30,30,32,' + rand(0.05, 0.16).toFixed(2) + ')';
      x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, rand(8, 34), rand(6, 22), Math.random() * 3, 0, TAU); x.fill();
    }
    var wear = [0.147, 0.353, 0.647, 0.853];
    for (var w = 0; w < wear.length; w++) {
      var yy = wear[w] * H;
      var g2 = x.createLinearGradient(0, yy - 34, 0, yy + 34);
      g2.addColorStop(0, 'rgba(28,28,30,0)'); g2.addColorStop(0.5, 'rgba(28,28,30,0.16)'); g2.addColorStop(1, 'rgba(28,28,30,0)');
      x.fillStyle = g2; x.fillRect(0, yy - 34, W, 68);
    }
    // ---- علامات الطريق: خطين لكل حارة، تقطيع ثابت ٤ م خط / ٨ م فراغ ----
    // المحور x = على طول الطريق (بلاطة ٢٤ م)، والمحور y = عرض الطريق
    var yOf = function (lat) { return (lat + ROAD_W / 2) / ROAD_W * H; };
    var TILE_M = 24, DASH_M = 4, GAP_M = 8;
    var dashLen = DASH_M / TILE_M * W;
    var bounds = [], i2;
    for (i2 = 0; i2 < LANES.length - 1; i2++) bounds.push((LANES[i2] + LANES[i2 + 1]) / 2);
    x.fillStyle = 'rgba(228,223,210,0.88)';
    bounds.forEach(function (lat) {
      [-1, 1].forEach(function (sd) {
        var yy = Math.round(yOf(sd * lat)) - 1;
        for (var d2 = 0; d2 < TILE_M; d2 += DASH_M + GAP_M) {
          x.fillRect(d2 / TILE_M * W, yy, dashLen, 1.5);
        }
      });
    });
    // خط الحافة المستمر + خط الجزيرة الوسطى
    x.fillRect(0, Math.round(yOf(-22.3)) - 1, W, 2);
    x.fillRect(0, Math.round(yOf(22.3)) - 1, W, 2);
    x.fillRect(0, Math.round(yOf(-2.9)) - 1, W, 1.5);
    x.fillRect(0, Math.round(yOf(2.9)) - 1, W, 1.5);
    return tex(cv, 1, 1);
  }

  // ---------- واجهة عمارة ----------
  function facadeTexture(wall, opts) {
    opts = opts || {};
    var W = 1024, H = 512, cv = makeCanvas(W, H), x = cv.getContext('2d');
    x.fillStyle = wall; x.fillRect(0, 0, W, H);
    var vg = x.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(255,255,255,.10)'); vg.addColorStop(1, 'rgba(0,0,0,.16)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    for (var s = 0; s < 2400; s++) {
      x.fillStyle = 'rgba(0,0,0,' + rand(0.015, 0.05).toFixed(3) + ')';
      x.fillRect(Math.random() * W, Math.random() * H, rand(2, 9), rand(2, 7));
    }
    // أعمدة على الحواف
    x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(0, 0, 24, H); x.fillRect(W - 24, 0, 24, H);
    x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(24, 0, 4, H); x.fillRect(W - 28, 0, 4, H);
    var rows = 3, ch = H / rows, cols = 4, cw = W / cols;
    for (var r = 0; r < rows; r++) {
      var oy = r * ch;
      var ground = (r === rows - 1);
      if (!ground) {
        x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(0, oy, W, 7);
        x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, oy + 7, W, 4);
      }
      for (var c = 0; c < cols; c++) {
        var ox = c * cw;
        if (ground) {
          // محل: shutter أو واجهة زجاج
          var sx = ox + cw * 0.10, sw = cw * 0.80;
          var sy = oy + ch * 0.26, sh2 = ch * 0.70;
          x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(sx - 6, sy - 6, sw + 12, sh2 + 12);
          if ((c + (opts.v || 0)) % 3 === 2) {
            var gg = x.createLinearGradient(sx, sy, sx + sw, sy + sh2);
            gg.addColorStop(0, '#4a6272'); gg.addColorStop(0.5, '#2c3d49'); gg.addColorStop(1, '#56707f');
            x.fillStyle = gg; x.fillRect(sx, sy, sw, sh2);
            x.fillStyle = 'rgba(230,240,245,.28)';
            x.beginPath(); x.moveTo(sx, sy + sh2 * 0.62); x.lineTo(sx + sw * 0.55, sy); x.lineTo(sx + sw * 0.8, sy); x.lineTo(sx, sy + sh2 * 0.92); x.fill();
            x.fillStyle = 'rgba(20,24,28,.55)'; x.fillRect(sx + sw * 0.48, sy, 5, sh2);
          } else {
            x.fillStyle = '#8d9298'; x.fillRect(sx, sy, sw, sh2);
            for (var k = 0; k < 26; k++) {
              x.fillStyle = (k % 2) ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.16)';
              x.fillRect(sx, sy + k * (sh2 / 26), sw, sh2 / 27);
            }
            x.fillStyle = 'rgba(30,30,30,.75)'; x.fillRect(sx, sy, sw, 6);
          }
          // لافتة المحل
          x.fillStyle = opts.sign || '#2a5f8a';
          x.fillRect(ox + cw * 0.06, oy + ch * 0.06, cw * 0.88, ch * 0.15);
          x.fillStyle = 'rgba(255,255,255,.85)';
          x.fillRect(ox + cw * 0.14, oy + ch * 0.10, cw * 0.42, ch * 0.06);
          // مظلة
          if ((c + 1) % 2 === 0) {
            x.fillStyle = opts.awn || '#a63b30';
            x.beginPath();
            x.moveTo(ox + cw * 0.04, oy + ch * 0.21);
            x.lineTo(ox + cw * 0.96, oy + ch * 0.21);
            x.lineTo(ox + cw * 0.99, oy + ch * 0.28);
            x.lineTo(ox + cw * 0.01, oy + ch * 0.28);
            x.fill();
            x.fillStyle = 'rgba(255,255,255,.55)';
            for (var a2 = 0; a2 < 6; a2++) x.fillRect(ox + cw * (0.08 + a2 * 0.15), oy + ch * 0.21, cw * 0.045, ch * 0.07);
          }
        } else {
          var ww = cw * 0.40, wh = ch * 0.46;
          var wx = ox + (cw - ww) / 2, wy = oy + ch * 0.20;
          x.fillStyle = 'rgba(0,0,0,.30)'; x.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
          x.fillStyle = 'rgba(255,255,255,.34)'; x.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
          var gl = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
          gl.addColorStop(0, '#4a6070'); gl.addColorStop(0.55, '#243543'); gl.addColorStop(1, '#56707f');
          x.fillStyle = gl; x.fillRect(wx, wy, ww, wh);
          x.fillStyle = 'rgba(235,244,252,.30)';
          x.beginPath(); x.moveTo(wx, wy + wh * 0.58); x.lineTo(wx + ww * 0.6, wy); x.lineTo(wx + ww * 0.82, wy); x.lineTo(wx, wy + wh * 0.9); x.fill();
          x.fillStyle = 'rgba(14,18,22,.55)'; x.fillRect(wx, wy, ww, wh * 0.12);
          x.fillStyle = 'rgba(240,238,232,.85)'; x.fillRect(wx + ww / 2 - 2, wy, 4, wh);
          x.fillStyle = 'rgba(240,238,232,.70)'; x.fillRect(wx, wy + wh * 0.44, ww, 3);
          // عتبة
          x.fillStyle = 'rgba(255,255,255,.42)'; x.fillRect(wx - 9, wy + wh + 6, ww + 18, 6);
          x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(wx - 9, wy + wh + 12, ww + 18, 5);
          // شبشب/ستارة
          if ((c * 3 + r) % 5 === 0) {
            x.fillStyle = 'rgba(150,70,60,.55)'; x.fillRect(wx, wy, ww * 0.45, wh);
          } else if ((c + r * 2) % 7 === 0) {
            for (var v2 = 0; v2 < 9; v2++) {
              x.fillStyle = 'rgba(40,36,30,.45)';
              x.fillRect(wx + v2 * (ww / 9), wy, ww / 20, wh);
            }
          }
          // بلكونة
          if (opts.balcony && (c + r) % 2 === 0) {
            var by = wy + wh + 14;
            x.fillStyle = 'rgba(0,0,0,.20)'; x.fillRect(wx - 20, by, ww + 40, 10);
            x.fillStyle = 'rgba(250,247,240,.92)'; x.fillRect(wx - 22, by, ww + 44, 9);
            x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(wx - 22, by + 9, ww + 44, 6);
            for (var b3 = 0; b3 < 12; b3++) {
              x.fillStyle = 'rgba(60,58,54,.55)';
              x.fillRect(wx - 18 + b3 * ((ww + 36) / 12), by - 30, 4, 30);
            }
            x.fillStyle = 'rgba(60,58,54,.75)'; x.fillRect(wx - 22, by - 34, ww + 44, 6);
          }
          // تكييف
          if (opts.ac && (c * 5 + r) % 4 === 0) {
            x.fillStyle = '#dcd8cf'; x.fillRect(wx + ww - 34, wy + wh + 22, 32, 24);
            x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(wx + ww - 30, wy + wh + 26, 24, 16);
            x.fillStyle = 'rgba(60,60,60,.5)'; x.fillRect(wx + ww - 30, wy + wh + 44, 24, 3);
          }
        }
      }
    }
    // بقع ووساخ
    for (var g2 = 0; g2 < 60; g2++) {
      var gx = Math.random() * W, gy = Math.random() * H, gl2 = rand(20, 90);
      x.fillStyle = 'rgba(46,38,30,' + rand(0.02, 0.07).toFixed(3) + ')';
      x.fillRect(gx, gy, rand(2, 5), gl2);
    }
    x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, W, 4);
    x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(0, H - 6, W, 6);
    return tex(cv);
  }

  // ---------- خرسانة ----------
  function concreteTexture() {
    var S = 256, cv = makeCanvas(S, S), x = cv.getContext('2d');
    x.fillStyle = '#cfc9bd'; x.fillRect(0, 0, S, S);
    noise(x, S, S, 4200, 150, 215, 0.5);
    x.fillStyle = 'rgba(0,0,0,.10)';
    x.fillRect(0, S * 0.62, S, 3);
    return tex(cv, 1, 1);
  }

  // ---------- الطريق ----------
  var world = new THREE.Group(); scene.add(world);

  var groundMat = new THREE.MeshLambertMaterial({ color: 0x9d9585, map: tex((function () {
    var S = 256, cv = makeCanvas(S, S), x = cv.getContext('2d');
    x.fillStyle = '#a89f8d'; x.fillRect(0, 0, S, S);
    for (var b2 = 0; b2 < 34; b2++) {
      var rr2 = rand(10, 46), cxx = rand(0, S), cyy = rand(0, S);
      var gg2 = x.createRadialGradient(cxx, cyy, 1, cxx, cyy, rr2);
      var tone = Math.random() < 0.5 ? '120,108,86' : '186,176,154';
      gg2.addColorStop(0, 'rgba(' + tone + ',' + rand(0.18, 0.42).toFixed(2) + ')');
      gg2.addColorStop(1, 'rgba(' + tone + ',0)');
      x.fillStyle = gg2; x.beginPath(); x.arc(cxx, cyy, rr2, 0, Math.PI * 2); x.fill();
    }
    noise(x, S, S, 9000, 138, 212, 0.5);
    for (var cr = 0; cr < 26; cr++) {
      x.strokeStyle = 'rgba(96,86,68,' + rand(0.10, 0.26).toFixed(2) + ')';
      x.lineWidth = rand(0.7, 1.6);
      x.beginPath();
      var px2 = rand(0, S), py2 = rand(0, S);
      x.moveTo(px2, py2);
      for (var sg = 0; sg < 4; sg++) { px2 += rand(-18, 18); py2 += rand(-18, 18); x.lineTo(px2, py2); }
      x.stroke();
    }
    return cv;
  })(), 240, 240) });
  var ground = new THREE.Mesh(new THREE.CircleGeometry(2200, 72), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.name = 'ground';
  ground.receiveShadow = true;
  world.add(ground);
  var _grT = gsColor('grassTint'); if (_grT && _grT.toLowerCase() !== '#ffffff') { try { groundMat.color.set(_grT); } catch (e) {} }

  function ringGeometry(rIn, rOut, segs, vRepeat, y, a0, aLen) {
    var g = new THREE.BufferGeometry();
    var pos = [], uv = [], nor = [], idx = [];
    var _a0 = (a0 === undefined ? 0 : a0), _aL = (aLen === undefined ? TAU : aLen);
    for (var i = 0; i <= segs; i++) {
      var a = _a0 + i / segs * _aL, c = Math.cos(a), s = Math.sin(a);
      pos.push(c * rIn, y, s * rIn); uv.push(i / segs * vRepeat, 0); nor.push(0, 1, 0);
      pos.push(c * rOut, y, s * rOut); uv.push(i / segs * vRepeat, 1); nor.push(0, 1, 0);
    }
    for (var k = 0; k < segs; k++) {
      var a0 = k * 2, b0 = k * 2 + 1, a1 = k * 2 + 2, b1 = k * 2 + 3;
      idx.push(a0, b1, b0, a0, a1, b1);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }

  var road = new THREE.Mesh(ringGeometry(R - ROAD_W / 2, R + ROAD_W / 2, SEGS, Math.round(TAU * R / 24), 0),
    new THREE.MeshLambertMaterial({ map: asphaltTexture(), side: THREE.DoubleSide }));
  if (road.material.map) { road.material.map.anisotropy = 8; road.material.map.needsUpdate = true; }
  road.name = 'road';
  road.receiveShadow = true;
  world.add(road);
  var _asT = gsColor('asphaltTint'); if (_asT && _asT.toLowerCase() !== '#ffffff') { try { road.material.color.set(_asT); } catch (e) {} }

  // رصيف مرتفع 13سم وعرض 2م ببلاط وبردورة
  var SW = 2.0, SWY = 0.13, ROAD_EDGE = ROAD_W / 2;
  // مقطع الطريق الزراعي (معرّفة بدري: المواقف لازم تعرف عرض الطريق هناك عشان تقف عند حد الأسفلت الحقيقي)
  var AGRI_A0 = 2.05, AGRI_A1 = 2.72;
  function bandEdgeAt(a) {
    var e = 25.4;
    var agRamp = 14 / R, agSpan = (AGRI_A1 - AGRI_A0) + agRamp * 2;
    var d = ((a - (AGRI_A0 - agRamp) + Math.PI * 3) % TAU) - Math.PI;
    if (d >= 0 && d <= agSpan) {
      var k = Math.min(1, d / agRamp, (agSpan - d) / agRamp);
      e = lerp(25.4, 10.0, clamp(k, 0, 1));
    }
    return e;
  }
  var BARR_R = ROAD_EDGE + SW + 0.22;   // نص قطر خط السور: كل حاجة جنب الطريق بتبدأ من هنا
  function tileTexture() {
    var S = 256, cv = makeCanvas(S, S), x = cv.getContext('2d');
    x.fillStyle = '#8b877e'; x.fillRect(0, 0, S, S);
    noise(x, S, S, 3600, 118, 172, 0.40);
    // بلاط مربع 64px
    for (var gy = 0; gy < 4; gy++) for (var gx = 0; gx < 4; gx++) {
      var v = 0.94 + Math.random() * 0.12;
      x.fillStyle = 'rgba(' + Math.round(152 * v) + ',' + Math.round(148 * v) + ',' + Math.round(138 * v) + ',0.55)';
      x.fillRect(gx * 64 + 1, gy * 64 + 1, 62, 62);
    }
    x.strokeStyle = 'rgba(74,70,62,.75)'; x.lineWidth = 2.4;
    for (var i2 = 0; i2 <= 4; i2++) {
      x.beginPath(); x.moveTo(i2 * 64, 0); x.lineTo(i2 * 64, S); x.stroke();
      x.beginPath(); x.moveTo(0, i2 * 64); x.lineTo(S, i2 * 64); x.stroke();
    }
    for (var d = 0; d < 90; d++) {
      x.fillStyle = 'rgba(60,56,48,' + rand(0.05, 0.18).toFixed(2) + ')';
      x.fillRect(rand(0, S), rand(0, S), rand(1, 4), rand(1, 4));
    }
    return tex(cv, 1, 1);
  }
  var walkMat = new THREE.MeshLambertMaterial({ color: 0x9c9890, map: tileTexture(), side: THREE.DoubleSide });
  var curbMat2 = new THREE.MeshLambertMaterial({ color: 0xa8a294, side: THREE.DoubleSide });
  function curbWall(r, h, mat) {
    var c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, SEGS, 1, true), mat);
    c.position.y = h / 2;
    c.name = 'curb';
    world.add(c);
    return c;
  }
  var walk = new THREE.Mesh(ringGeometry(R + ROAD_EDGE, R + ROAD_EDGE + SW, SEGS, 1240, SWY), walkMat);
  walk.name = 'walk';
  walk.receiveShadow = true;
  world.add(walk);
  var walkIn = new THREE.Mesh(ringGeometry(R - ROAD_EDGE - SW, R - ROAD_EDGE, SEGS, 1240, SWY), walkMat);
  walkIn.name = 'walkIn';
  walkIn.receiveShadow = true;
  world.add(walkIn);
  (function curbShadow() {
    var sm = new THREE.MeshBasicMaterial({ color: 0x2a2620, transparent: true, opacity: 0.22, depthWrite: false });
    [[R + ROAD_EDGE - 0.55, R + ROAD_EDGE], [R - ROAD_EDGE, R - ROAD_EDGE + 0.55]].forEach(function (rg) {
      var sh2 = new THREE.Mesh(ringGeometry(rg[0], rg[1], SEGS, 300, 0.014), sm);
      sh2.renderOrder = 1; world.add(sh2);
    });
  })();
  curbWall(R + ROAD_EDGE, SWY, curbMat2);
  curbWall(R + ROAD_EDGE + SW, SWY, curbMat2);
  curbWall(R - ROAD_EDGE, SWY, curbMat2);
  curbWall(R - ROAD_EDGE - SW, SWY, curbMat2);

  // حيطة/سور ملزوق في الرصيف على الجانبين
  (function boundaryWall() {
    var brickTex = (function () {
      var W2 = 128, H2 = 64, cv = makeCanvas(W2, H2), x = cv.getContext('2d');
      x.fillStyle = '#9c7f5e'; x.fillRect(0, 0, W2, H2);
      for (var r2 = 0; r2 < 8; r2++) for (var c2 = 0; c2 < 4; c2++) {
        var off = (r2 % 2) * 16;
        var v2 = 0.86 + Math.random() * 0.28;
        x.fillStyle = 'rgba(' + Math.round(168 * v2) + ',' + Math.round(136 * v2) + ',' + Math.round(102 * v2) + ',0.95)';
        x.fillRect(c2 * 32 + off + 1, r2 * 8 + 1, 30, 6);
      }
      x.fillStyle = 'rgba(60,48,34,.20)'; x.fillRect(0, 0, W2, 4);
      return tex(cv, 1, 1);
    })();
    // حاجز طريق: كرسي خرساني + قوائم معدنية + عارضتين
    var kerbMat = new THREE.MeshLambertMaterial({ color: 0xb7b2a6, side: THREE.DoubleSide });
    var postMat = new THREE.MeshLambertMaterial({ color: 0x7d858a });
    var railMat = new THREE.MeshLambertMaterial({ color: 0x9aa2a7 });
    [1, -1].forEach(function (sd) {
      var rr2 = R + sd * (ROAD_EDGE + SW + 0.22);
      var kerb = new THREE.Mesh(new THREE.CylinderGeometry(rr2, rr2, 0.30, SEGS, 1, true), kerbMat);
      kerb.position.y = 0.15; kerb.name = 'bwall'; world.add(kerb);
      var capK = new THREE.Mesh(new THREE.CylinderGeometry(rr2 + 0.05, rr2 + 0.05, 0.07, SEGS, 1, true), railMat);
      capK.position.y = 0.32; world.add(capK);
      var n = Math.round(TAU * rr2 / 3.2);
      var posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.86, 0.11), postMat, n);
      var mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3(), ss = new THREE.Vector3(1, 1, 1);
      var ay = new THREE.Vector3(0, 1, 0);
      for (var pi2 = 0; pi2 < n; pi2++) {
        var ang = pi2 / n * TAU;
        pp.set(Math.cos(ang) * rr2, 0.75, Math.sin(ang) * rr2);
        qq.setFromAxisAngle(ay, -ang);
        mm.compose(pp, qq, ss);
        posts.setMatrixAt(pi2, mm);
      }
      posts.frustumCulled = false; world.add(posts);
      [0.62, 1.06].forEach(function (ry) {
        var rail = new THREE.Mesh(new THREE.TorusGeometry(rr2, 0.055, 6, 520), railMat);
        rail.rotation.x = -Math.PI / 2; rail.position.y = ry; world.add(rail);
      });
    });
  })();

  // فتحة في الجزيرة الوسطى قدام الورشة (زي فتحات اليو-ترن الحقيقية)
  var WSHOP_A = 3.15, MGAP_HALF = 35 / R;
  (function median() {
    var gapA = WSHOP_A, hw = MGAP_HALF;
    var a1 = gapA + hw, len1 = TAU - 2 * hw;
    var mat = new THREE.MeshLambertMaterial({ map: road.material.map, side: THREE.DoubleSide });
    var isl = new THREE.Mesh(ringGeometry(R - 2.6, R + 2.6, SEGS, 60, 0.07, a1, len1), mat);
    isl.name = 'median';
    isl.receiveShadow = true;
    world.add(isl);
    var curbMat = new THREE.MeshLambertMaterial({ color: 0xb0aa9e, side: THREE.DoubleSide });
    [R - 2.6, R + 2.6].forEach(function (rr) {
      var c = new THREE.Mesh(ringGeometry(rr - 0.12, rr + 0.12, SEGS, 60, 0.17, a1, len1), curbMat);
      world.add(c);
    });
    var jMat = new THREE.MeshLambertMaterial({ color: 0xcfcac0, side: THREE.DoubleSide });
    // الحاجز الخرساني: قوسين بس، فيه فتحة عند الورشة
    var t0 = Math.PI / 2 - (gapA + hw), tLen = TAU - 2 * hw;
    function barrier(rt, rb, h, y, m) {
      var g1 = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, SEGS, 1, true, t0, tLen), m);
      g1.position.y = y; world.add(g1); return g1;
    }
    barrier(R - 0.34, R - 0.40, 0.36, 0.35, jMat);
    barrier(R - 0.22, R - 0.30, 0.5, 0.74, jMat);
    barrier(R - 0.21, R - 0.21, 0.07, 1.01, new THREE.MeshLambertMaterial({ color: 0xb5afa2, side: THREE.DoubleSide }));
    // أسفلت الفتحة: قاطع من ناحية لناحية
    // أسفلت الفتحة بنفس مادة الطريق ونفس مقاس البلاطة — مفيش اختلاف لون ولا حد فاصل
    var crossMat = new THREE.MeshLambertMaterial({ map: road.material.map, side: THREE.DoubleSide });
    var cross = new THREE.Mesh(ringGeometry(R - 24, R + 24, 26, Math.max(1, Math.round(2 * hw * R / 24)), 0.05, gapA - hw, 2 * hw), crossMat);
    cross.receiveShadow = true; world.add(cross);
    // خطوط عابرة الفتحة
    var lm = new THREE.MeshBasicMaterial({ color: 0xe8e2d0 });
    for (var li = -3; li <= 3; li++) {
      var aa = gapA + li * (2.4 / R);
      var ln = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 12), lm);
      ln.rotation.x = -Math.PI / 2; ln.rotation.z = -aa;
      ln.position.set(Math.cos(aa) * (R - 4), 0.07, Math.sin(aa) * (R - 4));
      world.add(ln);
    }
  })();

  // ---------- عمارات ----------
  var FACADES = [
    { wall: '#c8b28e', balcony: true, ac: true, v: 0, sign: '#2a5f8a', awn: '#a63b30' },
    { wall: '#d9cdb6', balcony: true, ac: true, v: 1, sign: '#7a3b22', awn: '#2f6b4f' },
    { wall: '#b9ae9c', balcony: false, ac: true, v: 2, sign: '#3b3b52', awn: '#c07a24' },
    { wall: '#b6a493', balcony: true, ac: false, v: 3, sign: '#224a3f', awn: '#8a2f2a' },
    { wall: '#cdbfa4', balcony: true, ac: true, v: 4, sign: '#4a2f6b', awn: '#2b5f7a' },
    { wall: '#a99b86', balcony: false, ac: true, v: 5, sign: '#6b3a1f', awn: '#3f6b2f' }
  ];
  var buildings = [];
  var cityMeshes = [];
  var bldSlots = null;
  // زاوية الجراج/المعرض: معروفة من الأول عشان نسيب فراغ في العمارات قدامه
  var GARAGE_ARC = 30;
  // زاوية المعرض بعيدة عن الرادار (٢.٤٥) والكارتة (٤.١٥)
  var garageSpot = { a: 1.45 + Math.random() * 0.14, rad: R + 14.5 };
  // مقطع كوبري النيل: الناحية التانية من المعرض
  var NILE_LEN = 640;
  // الكوبري على بعد ~٨٠ متر من نقطة البداية عشان يبان من أول ثانية
  var NILE_A = 0.14;
  var NILE_DA = NILE_LEN / R;
  function inNile(a, margin) {
    var m = (margin || 0) / R;
    var d = ((a - NILE_A + Math.PI * 3) % TAU) - Math.PI;
    if (d < 0) d += TAU;
    return d > -m && d < NILE_DA + m;
  }
  // مقطع صحراوي حوالين الكارتة (٤.١٥) — من غير عمارات
  var TOLL_A = 4.15;
  function nearToll(a, m) {
    var d = ((a - TOLL_A + Math.PI * 3) % TAU) - Math.PI;
    return Math.abs(d) * R < (m || 62);
  }
  function nearGarage(a) {
    if (!garageSpot) return false;
    var d = ((a - garageSpot.a + Math.PI * 3) % TAU) - Math.PI;
    return Math.abs(d) * R < GARAGE_ARC;
  }
    // ============================================================
  //  واجهات العمارات — نسيج دور واحد + نسيج محلات، بيتكرروا بالعدل
  // ============================================================
  var SHOP_NAMES = ['بقالة الأمانة', 'مخبز الفلاح', 'صيدلية النور', 'كافيه النجوم', 'حلاق الأسطى',
    'ورشة الحاج سيد', 'مطعم البركة', 'سوبر ماركت', 'قطع غيار', 'توكيل بوتاجاز', 'عصير القصب', 'فرن بلدي'];
  function instUv(mat) {
    mat.onBeforeCompile = function (sh) {
      sh.vertexShader = 'attribute vec2 aUvS;\n' + sh.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvUv *= aUvS;\n#endif');
    };
    mat.customProgramCacheKey = function () { return 'instUv'; };
    return mat;
  }
  // نفس الفكرة بس بمقياس لكل وش على حدة (الأمامي بعرض الواجهة، والجنب بعمق المبنى)
  function instUv2(mat) {
    mat.onBeforeCompile = function (sh) {
      sh.vertexShader = 'attribute vec2 aUvS;\nattribute float aUvS2;\n' + sh.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvUv.y *= aUvS.y;\nvUv.x *= (abs(normal.z) > 0.5 ? aUvS.x : aUvS2);\n#endif');
    };
    mat.customProgramCacheKey = function () { return 'instUv2'; };
    return mat;
  }
  function wallBase(x, W, H, wall) {
    x.fillStyle = wall; x.fillRect(0, 0, W, H);
    var vg = x.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(255,255,255,.07)'); vg.addColorStop(1, 'rgba(0,0,0,.13)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    for (var s = 0; s < 700; s++) {
      x.fillStyle = 'rgba(0,0,0,' + rand(0.012, 0.045).toFixed(3) + ')';
      x.fillRect(Math.random() * W, Math.random() * H, rand(2, 11), rand(2, 8));
    }
    // بقع رطوبة من تحت
    for (var q = 0; q < 5; q++) {
      var qx = Math.random() * W, qw = rand(20, 70);
      var g2 = x.createLinearGradient(0, H, 0, H - 60);
      g2.addColorStop(0, 'rgba(60,50,40,.20)'); g2.addColorStop(1, 'rgba(60,50,40,0)');
      x.fillStyle = g2; x.fillRect(qx, H - 60, qw, 60);
    }
  }
  // دور سكني: 12م عرض × 6م ارتفاع، 3 بلكونات/شبابيك
  function floorTex(f) {
    if (f._ft) return f._ft;
    var W = 512, H = 256, cv = makeCanvas(W, H), x = cv.getContext('2d');
    wallBase(x, W, H, f.wall);
    // بلاطة السقف (تتكرر بشكل متصل)
    x.fillStyle = 'rgba(255,255,255,.20)'; x.fillRect(0, 0, W, 5);
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 5, W, 5);
    x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, H - 7, W, 7);
    var bays = 3, bw = W / bays;
    for (var b = 0; b < bays; b++) {
      var bx = b * bw, seed = (b * 7 + (f.v || 0) * 3) % 6;
      var ww = bw * 0.50, wh = H * 0.42, wx = bx + (bw - ww) / 2, wy = H * 0.20;
      // ظل تحت الشباك
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(wx - 6, wy - 6, ww + 12, wh + 14);
      // حلق خشب
      x.fillStyle = '#efe9dc'; x.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // زجاج
      var gl = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gl.addColorStop(0, '#33454f'); gl.addColorStop(0.45, '#141f27'); gl.addColorStop(1, '#41566a');
      x.fillStyle = gl; x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(226,238,246,.22)';
      x.beginPath(); x.moveTo(wx, wy + wh * 0.6); x.lineTo(wx + ww * 0.55, wy); x.lineTo(wx + ww * 0.78, wy); x.lineTo(wx, wy + wh * 0.92); x.fill();
      // ضلفتين
      x.fillStyle = '#e8e2d4'; x.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(wx, wy + wh * 0.46, ww, 3);
      // ستارة/شيش بأشكال مختلفة
      if (seed === 1) { x.fillStyle = 'rgba(150,72,58,.62)'; x.fillRect(wx, wy, ww * 0.42, wh); }
      else if (seed === 3) { x.fillStyle = 'rgba(70,90,120,.55)'; x.fillRect(wx + ww * 0.58, wy, ww * 0.42, wh); }
      else if (seed === 5) { x.fillStyle = 'rgba(210,200,180,.72)'; x.fillRect(wx, wy, ww, wh * 0.30); }
      // عتب
      x.fillStyle = 'rgba(252,248,238,.95)'; x.fillRect(wx - 9, wy + wh + 2, ww + 18, 7);
      x.fillStyle = 'rgba(0,0,0,.26)'; x.fillRect(wx - 9, wy + wh + 9, ww + 18, 5);
      // بلكونة
      if (f.balcony && (b + (f.v || 0)) % 2 === 0) {
        var by = wy + wh + 16;
        x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(wx - 26, by + 9, ww + 52, 9);
        x.fillStyle = 'rgba(248,244,235,.96)'; x.fillRect(wx - 26, by, ww + 52, 10);
        for (var k2 = 0; k2 < 14; k2++) {
          x.fillStyle = 'rgba(56,54,50,.60)';
          x.fillRect(wx - 22 + k2 * ((ww + 44) / 14), by - 34, 3, 34);
        }
        x.fillStyle = 'rgba(56,54,50,.80)'; x.fillRect(wx - 26, by - 39, ww + 52, 6);
        // غسيل معلق
        if (seed % 3 === 0) {
          var LAUND = ['#e8e2d8', '#c9534a', '#3f6fa0', '#e0b64a', '#7aa36b'];
          for (var l2 = 0; l2 < 4; l2++) {
            x.fillStyle = LAUND[(l2 + seed) % LAUND.length];
            var lx = wx - 14 + l2 * ((ww + 28) / 4);
            x.fillRect(lx, by - 30, ww * 0.16, rand(16, 26));
          }
        }
      }
      // تكييف
      if (f.ac && (b * 2 + (f.v || 0)) % 3 === 1) {
        var acx = wx + ww - 30, acy = wy + wh + 20;
        x.fillStyle = 'rgba(0,0,0,.20)'; x.fillRect(acx - 3, acy + 3, 34, 26);
        x.fillStyle = '#e3ded2'; x.fillRect(acx, acy, 32, 24);
        x.fillStyle = 'rgba(70,70,70,.55)'; x.fillRect(acx + 4, acy + 5, 24, 13);
        x.fillStyle = 'rgba(90,90,90,.45)'; x.fillRect(acx + 4, acy + 20, 24, 3);
      }
      // طبق دش
      if (seed === 2) {
        x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(wx + ww + 16, wy + wh - 6, 15, 11, 0, 0, TAU); x.fill();
        x.fillStyle = '#d9d4c8'; x.beginPath(); x.ellipse(wx + ww + 14, wy + wh - 8, 14, 10, 0, 0, TAU); x.fill();
        x.fillStyle = 'rgba(80,78,72,.6)'; x.beginPath(); x.ellipse(wx + ww + 14, wy + wh - 8, 9, 6, 0, 0, TAU); x.fill();
      }
    }
    // مواسير صرف
    x.fillStyle = 'rgba(120,112,98,.75)'; x.fillRect(W - 7, 0, 5, H);
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(W - 7, 0, 2, H);
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    f._ft = t; return t;
  }
  // الدور الأرضي: محلات مصرية
  function shopTex(f) {
    if (f._st) return f._st;
    var W = 512, H = 256, cv = makeCanvas(W, H), x = cv.getContext('2d');
    wallBase(x, W, H, f.wall);
    x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, H - 10, W, 10);
    var bays = 3, bw = W / bays;
    for (var b = 0; b < bays; b++) {
      var bx = b * bw, seed = (b * 5 + (f.v || 0) * 2) % 5;
      // فتحة المحل
      var sx = bx + bw * 0.07, sw = bw * 0.86;
      var sy = H * 0.30, sh2 = H * 0.62;
      x.fillStyle = 'rgba(0,0,0,.34)'; x.fillRect(sx - 5, sy - 5, sw + 10, sh2 + 12);
      if (seed === 0 || seed === 3) {
        // شيش معدني مقفول
        x.fillStyle = '#8b9096'; x.fillRect(sx, sy, sw, sh2);
        for (var k3 = 0; k3 < 30; k3++) {
          x.fillStyle = (k3 % 2) ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.18)';
          x.fillRect(sx, sy + k3 * (sh2 / 30), sw, sh2 / 32);
        }
        x.fillStyle = 'rgba(28,28,28,.8)'; x.fillRect(sx, sy, sw, 7);
        x.fillStyle = 'rgba(40,40,40,.5)'; x.fillRect(sx, sy + sh2 - 10, sw, 10);
      } else {
        // واجهة زجاج مفتوحة
        var gg = x.createLinearGradient(sx, sy, sx + sw, sy + sh2);
        gg.addColorStop(0, '#5b7285'); gg.addColorStop(0.45, '#2b3b47'); gg.addColorStop(1, '#6b8494');
        x.fillStyle = gg; x.fillRect(sx, sy, sw, sh2);
        x.fillStyle = 'rgba(235,244,252,.26)';
        x.beginPath(); x.moveTo(sx, sy + sh2 * 0.6); x.lineTo(sx + sw * 0.6, sy); x.lineTo(sx + sw * 0.82, sy); x.lineTo(sx, sy + sh2 * 0.94); x.fill();
        x.fillStyle = 'rgba(20,24,28,.55)'; x.fillRect(sx + sw * 0.5, sy, 5, sh2);
        // بضاعة جوه
        for (var p2 = 0; p2 < 5; p2++) {
          x.fillStyle = ['#c9534a', '#e0b64a', '#7aa36b', '#3f6fa0', '#d8d2c4'][p2];
          x.fillRect(sx + sw * (0.06 + p2 * 0.17), sy + sh2 * 0.55, sw * 0.11, sh2 * 0.22);
        }
      }
      // لافتة المحل — اسم مصري
      x.fillStyle = f.sign || '#2a5f8a';
      x.fillRect(bx + bw * 0.04, H * 0.05, bw * 0.92, H * 0.19);
      x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(bx + bw * 0.04, H * 0.05, bw * 0.92, 4);
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(bx + bw * 0.04, H * 0.22, bw * 0.92, 4);
      x.fillStyle = '#fdfaf2';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold 25px Tahoma,Arial,sans-serif';
      x.fillText(SHOP_NAMES[(b + (f.v || 0) * 3) % SHOP_NAMES.length], bx + bw / 2, H * 0.145);
      // مظلة
      if (seed === 1 || seed === 4) {
        x.fillStyle = f.awn || '#a63b30';
        x.beginPath();
        x.moveTo(bx + bw * 0.03, H * 0.26); x.lineTo(bx + bw * 0.97, H * 0.26);
        x.lineTo(bx + bw * 1.00, H * 0.33); x.lineTo(bx + bw * 0.00, H * 0.33); x.fill();
        x.fillStyle = 'rgba(255,255,255,.50)';
        for (var a3 = 0; a3 < 6; a3++) x.fillRect(bx + bw * (0.07 + a3 * 0.15), H * 0.26, bw * 0.04, H * 0.07);
      }
      // رصيف
      x.fillStyle = 'rgba(0,0,0,.20)'; x.fillRect(bx, H * 0.92, bw, 8);
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    f._st = t; return t;
  }

  function buildCity() {
    var geo = new THREE.BoxGeometry(12, 6, 12);
    var shopMats = FACADES.map(function (f) { return instUv(new THREE.MeshLambertMaterial({ map: shopTex(f), color: 0xffffff })); });
    var upMats = FACADES.map(function (f) { return instUv(new THREE.MeshLambertMaterial({ map: floorTex(f), color: 0xffffff })); });
    var roofGeo = new THREE.BoxGeometry(1, 0.5, 1);
    var roofMat = new THREE.MeshLambertMaterial({ color: 0x9a938a });
    var perMat = [[], [], [], []];
    var kerbRows = [[], [], [], []];
    var roofs = [], tanks = [];
    var N = 340;
    for (var i = 0; i < N; i++) {
      var a = Math.random() * TAU;
      if (inNile(a, 45)) continue;
      var outer = i % 2 === 0;
      var rad = 0;
      var kx = randInt(1, 2), kz = randInt(1, 2), ky = randInt(2, 7);
      if (Math.random() < 0.18) ky = randInt(8, 12);
      var w = 12 * kx, h = 6 * ky, d = 12 * kz;
      var gap = rand(1, 30);
      rad = outer ? R + 42 + 6 * kz + gap : R - 42 - 6 * kz - gap;
      var px = Math.cos(a) * rad, pz = Math.sin(a) * rad;
      var rot = -a + Math.PI / 2;
      var mi = randInt(0, 3);
      perMat[mi].push({ x: px, y: h / 2, z: pz, sx: kx, sy: ky, sz: kz, rot: rot });
      roofs.push({ x: px, y: h + 0.25, z: pz, sx: w + 0.8, sz: d + 0.8, rot: rot });
      if (Math.random() < 0.5) tanks.push({ x: px + rand(-w * 0.22, w * 0.22), y: h + 1.0, z: pz + rand(-d * 0.22, d * 0.22), rot: rot });
      buildings.push({ a: a, r: rad, h: h });
    }
    // ---------- صف ملاصق للطريق ----------
    [1, -1].forEach(function (sd) {
      var n2 = Math.round(TAU * (R + sd * 17) / 11.5);
      for (var ki = 0; ki < n2; ki++) {
        var ka = ki / n2 * TAU;
        if (inNile(ka, 14) || nearToll(ka, 40)) continue;
        var krad = R + sd * (21.0 + (ki % 3) * 1.3);
        var kky = 2 + (ki * 7) % 4;
        var kkz = 1 + (ki % 2);
        var kmi = (ki * 3) % 4;
        kerbRows[kmi].push({
          x: Math.cos(ka) * krad, y: 6 * kky / 2, z: Math.sin(ka) * krad,
          sx: 1, sy: kky, sz: kkz, rot: -ka + Math.PI / 2
        });
        if ((ki % 3) !== 0) tanks.push({ x: Math.cos(ka) * krad + rand(-3, 3), y: 6 * kky + 0.9, z: Math.sin(ka) * krad + rand(-3, 3), rot: -ka + Math.PI / 2 });
      }
    });
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), ax = new THREE.Vector3(0, 1, 0);
    var TINTS = [0xffffff, 0xf6ead4, 0xe9dcc4, 0xd9c3a4, 0xc9b79a, 0xe4d7c2, 0xbfb3a0, 0xd8c2b0, 0xc7ccd2, 0xdcd0be, 0xb8a894, 0xe8d3bc];
    function makePair(list, matSet, tintSet, mi2) {
      if (!list.length) return;
      var shopGeo = geo.clone(), upGeo = geo.clone();
      var shop = new THREE.InstancedMesh(shopGeo, matSet[0][mi2], list.length);
      var upN = 0;
      for (var z = 0; z < list.length; z++) if (list[z].sy > 1) upN++;
      var up = upN ? new THREE.InstancedMesh(upGeo, matSet[1][mi2], upN) : null;
      var su = new Float32Array(list.length * 2), uu = new Float32Array(upN * 2);
      var u = 0, col = new THREE.Color();
      for (var j = 0; j < list.length; j++) {
        var b = list[j];
        p.set(b.x, 3, b.z); q.setFromAxisAngle(ax, b.rot); s.set(b.sx, 1, b.sz);
        m.compose(p, q, s); shop.setMatrixAt(j, m);
        shop.setColorAt(j, col.setHex(tintSet[(j * 7 + mi2) % tintSet.length]));
        su[j * 2] = b.sx; su[j * 2 + 1] = 1;
        if (b.sy > 1 && up) {
          p.set(b.x, 6 + (b.sy - 1) * 3, b.z); s.set(b.sx, b.sy - 1, b.sz);
          m.compose(p, q, s); up.setMatrixAt(u, m);
          up.setColorAt(u, col.setHex(tintSet[(j * 7 + mi2) % tintSet.length]));
          uu[u * 2] = b.sx; uu[u * 2 + 1] = b.sy - 1; u++;
        }
      }
      shopGeo.setAttribute('aUvS', new THREE.InstancedBufferAttribute(su, 2));
      if (shop.instanceColor) shop.instanceColor.needsUpdate = true;
      shop.frustumCulled = false; cityMeshes.push(shop); world.add(shop);
      if (up) {
        upGeo.setAttribute('aUvS', new THREE.InstancedBufferAttribute(uu, 2));
        if (up.instanceColor) up.instanceColor.needsUpdate = true;
        up.frustumCulled = false; cityMeshes.push(up); world.add(up);
      }
    }
    for (var k = 0; k < 4; k++) makePair(perMat[k], [shopMats, upMats], TINTS, k);
    var KT = [0xffffff, 0xf3e7d2, 0xe6d9c0, 0xd6c3a8, 0xc4b49c, 0xe9dcc8];
    for (var kr = 0; kr < 4; kr++) makePair(kerbRows[kr], [shopMats, upMats], KT, kr);

    var rInst = new THREE.InstancedMesh(roofGeo, roofMat, roofs.length);
    for (var r2 = 0; r2 < roofs.length; r2++) {
      var rb = roofs[r2];
      p.set(rb.x, rb.y, rb.z); q.setFromAxisAngle(ax, rb.rot); s.set(rb.sx, 1, rb.sz);
      m.compose(p, q, s); rInst.setMatrixAt(r2, m);
    }
    rInst.frustumCulled = false; world.add(rInst);
    // خزانات مية على السطوح
    if (tanks.length) {
      var tankGeo = new THREE.CylinderGeometry(0.85, 0.85, 1.7, 10);
      var tankMat = new THREE.MeshLambertMaterial({ color: 0xd8d2c4 });
      var tInst = new THREE.InstancedMesh(tankGeo, tankMat, tanks.length);
      for (var t2 = 0; t2 < tanks.length; t2++) {
        var tb = tanks[t2];
        p.set(tb.x, tb.y + 0.85, tb.z); q.setFromAxisAngle(ax, 0); s.set(1, 1, 1);
        m.compose(p, q, s); tInst.setMatrixAt(t2, m);
      }
      tInst.frustumCulled = false; world.add(tInst);
    }
  }
  // ---------- عمارات من فن بيبو (بيلبوردات على الجانبين) ----------
  function buildBuildings() {
    var A = window.__BUILDINGS || [];
    if (!A.length) return;
    var geo = new THREE.PlaneGeometry(1, 1);
    var slots = [];
    var BANDS = [{ n: 620, lo: 42, hi: 48, h0: 15, h1: 23 }, { n: 420, lo: 52, hi: 72, h0: 14, h1: 21 }];
    // كل ناحية ليها مؤشرها المستقل: مفيش فراغ قدام بعضه في الناحيتين، ومفيش فراغ طويل
    BANDS.forEach(function (bd, bi) {
      [true, false].forEach(function (outer, side) {
        var cursor = Math.random() * 0.004;
        var guard = 0;
        while (cursor < TAU - 0.0002 && guard < bd.n * 6) {
          guard++;
          var ti = (Math.floor(Math.random() * A.length) + guard + bi + side) % A.length;   // تنويع: مش نفس العمارة بترتيب ثابت
          var hgt = rand(bd.h0, bd.h1);
          var wdt = hgt * A[ti].aspect;
          var gapM = rand(1.2, 5.5);
          var half = (wdt / 2 + gapM) / R;
          var remain = TAU - cursor;
          if (remain <= 2.2 / R) break;
          if (half * 2 > remain) {
            // املأ آخر الشريط بمبنى مقصوص على المقاس بدل ما تسيب فراغ
            half = remain / 2;
            wdt = Math.max(2.5, half * 2 * R - 0.2);
            hgt = Math.max(bd.h0 * 0.8, wdt / A[ti].aspect);
          }
          var aa = cursor + half;
          // فراغات: ٢٨٪ من المواضع تتسيب فاضية عشان البلد تتنفس
          if (Math.random() < 0.08) { cursor += half * 2 + rand(4, 10) / R; continue; }
          if (outer && nearGarage(aa)) { cursor += half * 2; continue; }
          if (nearShop(aa, 42)) { cursor += half * 2; continue; }
          if (inNile(aa, 95)) { cursor += half * 2; continue; }   // هامش ٩٥ متر عن شط النيل
          if (nearToll(aa, 66)) { cursor += half * 2; continue; }
          if (aa > 2.00 && aa < 2.78) { cursor += half * 2; continue; }   // المقطع الزراعي: حقول ونخل بدل العمارات
          slots.push({
            a: aa % TAU, h: hgt * (0.70 + Math.random() * 0.85), outer: outer,
            rad: outer ? R + rand(bd.lo, bd.hi) : R - rand(bd.lo, bd.hi),
            ti: ti
          });
          cursor += half * 2;
        }
      });
    });
    // ---------- حي كثيف قدام كاميرا الشاشة الرئيسية (عشان الخلفية تبان مدينة مش فراغ) ----------
    [true, false].forEach(function (outer, si2) {
      var n3 = 17;
      for (var mi2 = 0; mi2 < n3; mi2++) {
        var aa2 = MENU_A - 0.05 + (mi2 + si2 * 0.5) / n3 * 0.24;
        if (inNile(aa2, 60) || nearToll(aa2, 50)) continue;
        slots.push({
          a: aa2 % TAU, h: 13 + ((mi2 * 7 + si2 * 3) % 9) * 2.4, outer: outer,
          rad: outer ? R + 26.6 + (mi2 % 3) * 2.6 : R - 26.6 - (mi2 % 3) * 2.6,
          ti: (mi2 * 5 + si2) % A.length
        });
      }
    });
    bldSlots = slots;
    window.__blds = slots;
    var ax = new THREE.Vector3(0, 1, 0);
    var axX = new THREE.Vector3(1, 0, 0);
    var shTex = (function () {
      var cv = makeCanvas(64, 64), x = cv.getContext('2d');
      var g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
      g.addColorStop(0, 'rgba(0,0,0,0.42)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.20)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      var t2 = new THREE.CanvasTexture(cv); t2.anisotropy = 2; return t2;
    })();
    var shInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 0.9 }), slots.length);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    slots.forEach(function (s2, k) {
      var wdt = s2.h * A[s2.ti].aspect;
      var rad = s2.outer ? Math.max(s2.rad, R + 26.5) : Math.min(s2.rad, R - 26.5);
      s2.wdt = wdt; s2.frad = rad;
      q.setFromAxisAngle(axX, -Math.PI / 2);
      p.set(Math.cos(s2.a) * rad, 0.03, Math.sin(s2.a) * rad);
      sc.set(wdt * 1.05, wdt * 0.46, 1);
      m.compose(p, q, sc);
      shInst.setMatrixAt(k, m);
    });
    shInst.frustumCulled = false;
    world.add(shInst);
    // خزانات مياه على الأسطح: كسر الشكل الفلات
    (function roofTanks() {
      var n2 = Math.min(slots.length, 260);
      var tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.72, 0.72, 1.5, 8),
        new THREE.MeshLambertMaterial({ color: 0xd3d5d2 }), n2);
      var tv = new THREE.Vector3(), tq = new THREE.Quaternion(), ts2 = new THREE.Vector3(1, 1, 1), tm = new THREE.Matrix4();
      slots.slice(0, n2).forEach(function (s3, k) {
        var wd = s3.wdt || (s3.h * 0.8);
        tv.set(Math.cos(s3.a) * s3.frad + (Math.random() - 0.5) * wd * 0.35,
               s3.h + 0.72, Math.sin(s3.a) * s3.frad + (Math.random() - 0.5) * wd * 0.35);
        tm.compose(tv, tq, ts2); tanks.setMatrixAt(k, tm);
      });
      tanks.frustumCulled = false; world.add(tanks);
    })();
    // ألوان حيطة لكل نوع عمارة (للجوانب والسقف — العمق الحقيقي)
    var WALLC = [0xc3bcae, 0xcec8bb, 0xb6b1a6, 0xb0a89c, 0xc7c0b1, 0xa9a49b,
                 0xbcb2a2, 0xa8aeaa, 0xb8ab99, 0xd0c9ba, 0xa6adb1, 0xc2b6a2,
                 0xaf9c8c, 0xa3aab0, 0xc8c2b2, 0xb5ad9f];
    A.forEach(function (b, ti) {
      var tex = new THREE.TextureLoader().load(b.src);
      tex.anisotropy = 4;
      var mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide });
      var mine = slots.filter(function (s2) { return s2.ti === ti; });
      if (!mine.length) return;
      // جسم العمارة: صندوق بعمق حقيقي ورا الواجهة + سقف وبارابيت
      // جسم العمارة بواجهة حقيقية: شبابيك وبلكونات وتكييفات على كل الجوانب مش لون سادة
      var bodyMat = instUv2(new THREE.MeshLambertMaterial({ map: floorTex(FACADES[ti % FACADES.length]), color: 0xffffff }));
      var bodyGeo = new THREE.BoxGeometry(1, 1, 1);
      var body = new THREE.InstancedMesh(bodyGeo, bodyMat, mine.length);
      var bUv = new Float32Array(mine.length * 2);
      var bUv2 = new Float32Array(mine.length);
      var capMat = new THREE.MeshLambertMaterial({ color: 0xb2a894 });
      var cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), capMat, mine.length);
      var wc = new THREE.Color(WALLC[ti % WALLC.length]);
      var capc = new THREE.Color(0x9d9484);
      var bp = new THREE.Vector3(), bq = new THREE.Quaternion(), bs = new THREE.Vector3();
      var inst = new THREE.InstancedMesh(geo, mat, mine.length);
      var col = new THREE.Color();
      mine.forEach(function (s2, k) {
        p.set(Math.cos(s2.a) * s2.frad, s2.h / 2 - 0.55, Math.sin(s2.a) * s2.frad);
        var th = s2.outer ? Math.atan2(-Math.cos(s2.a), -Math.sin(s2.a)) : Math.atan2(Math.cos(s2.a), Math.sin(s2.a));
        q.setFromAxisAngle(ax, th);
        sc.set(s2.wdt, s2.h, 1);
        m.compose(p, q, sc);
        inst.setMatrixAt(k, m);
        var v = 0.955 + Math.random() * 0.09;
        col.setRGB(Math.min(1, v * 1.01), v, v * 0.995);
        inst.setColorAt(k, col);
        // العمق: الجسم ورا الواجهة على الناحية البعيدة عن الطريق
        var outS = s2.outer ? 1 : -1;
        var dep = Math.max(5, s2.wdt * 0.62);
        var rx = Math.cos(s2.a) * outS, rz = Math.sin(s2.a) * outS;
        var fr = s2.frad;
        bp.set(Math.cos(s2.a) * fr + rx * (dep / 2), s2.h / 2 - 0.55, Math.sin(s2.a) * fr + rz * (dep / 2));
        bq.setFromAxisAngle(ax, th); bs.set(s2.wdt * 0.99, s2.h, dep);
        m.compose(bp, bq, bs); body.setMatrixAt(k, m);
        var vv = 0.97 + Math.random() * 0.06;
        body.setColorAt(k, new THREE.Color(wc.r * vv, wc.g * vv, wc.b * vv));
        // تكرار الواجهة: دور كل ٣.٢ متر، شباكين كل ٧ متر
        bUv[k * 2] = Math.max(1, s2.wdt / 7);
        bUv[k * 2 + 1] = Math.max(1, s2.h / 3.2);
        bUv2[k] = Math.max(1, dep / 7);
        // بارابيت السقف
        bp.set(Math.cos(s2.a) * fr + rx * (dep / 2), s2.h - 0.55 + 0.18, Math.sin(s2.a) * fr + rz * (dep / 2));
        bs.set(s2.wdt * 1.03, 0.42, dep * 1.03);
        m.compose(bp, bq, bs); cap.setMatrixAt(k, m);
        cap.setColorAt(k, capc);
      });
      bodyGeo.setAttribute('aUvS', new THREE.InstancedBufferAttribute(bUv, 2));
      bodyGeo.setAttribute('aUvS2', new THREE.InstancedBufferAttribute(bUv2, 1));
      if (body.instanceColor) body.instanceColor.needsUpdate = true;
      inst.frustumCulled = false;
      inst.castShadow = (quality === 'high');
      world.add(inst);
      body.frustumCulled = false; body.castShadow = (quality === 'high'); body.receiveShadow = true; world.add(body);
      cap.frustumCulled = false; cap.castShadow = (quality === 'high'); world.add(cap);
    });
  }
  buildBuildings();

  // ---------- سوق شعبي (معلم نادر: واحد أو اتنين في اللفة) ----------
  var souqSpots = [];
  function buildSouq() {
    var S = window.__SOUQ;
    if (!S) return;
    var tex = new THREE.TextureLoader().load(S.src);
    tex.anisotropy = 4;
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.4, depthWrite: true, fog: true });
    var shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
    var shGeo = new THREE.CircleGeometry(0.5, 26);
    shGeo.rotateX(-Math.PI / 2);
    var HH = 6.3, WW = Math.min(HH * (S.aspect || 2.0), 10.4);
    var a0 = Math.random() * TAU;
    [a0, (a0 + Math.PI + rand(-0.45, 0.45)) % TAU].forEach(function (a) {
      var lat = (Math.random() < 0.5) ? 13.15 : -13.15;
      var rad = R + lat;
      var sp = new THREE.Sprite(mat);
      sp.center.set(0.5, 0.02);
      sp.position.set(Math.cos(a) * rad, 0.03, Math.sin(a) * rad);
      sp.scale.set(WW, HH, 1);
      world.add(sp);
      var sh = new THREE.Mesh(shGeo, shMat);
      sh.position.set(Math.cos(a) * rad, 0.015, Math.sin(a) * rad);
      sh.scale.set(WW * 0.95, 1, WW * 0.42);
      world.add(sh);
      souqSpots.push({ a: a, rad: rad });
    });
    window.__souq = souqSpots;
  }
  // السوق الـ2D اتشال (ملاحظة بيبو رقم ٢) — مساحة فاضية بدل الصورة

  // ---------- الجراج: المكان جاهز، الصورة بتوصل من بيبو ----------
  (function buildGarage() {
    var cv = makeCanvas(256, 160), x = cv.getContext('2d');
    x.fillStyle = '#d8d2c6'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#9aa3aa'; x.fillRect(18, 46, 220, 108);
    for (var i2 = 0; i2 < 22; i2++) {
      x.fillStyle = 'rgba(255,255,255,' + (i2 % 2 ? 0.16 : 0.06) + ')';
      x.fillRect(18, 46 + i2 * 5, 220, 4);
    }
    x.fillStyle = '#3a3f45'; x.fillRect(18, 46, 220, 8);
    x.fillStyle = '#1f5fa8'; x.fillRect(60, 8, 136, 34);
    x.fillStyle = '#fff'; x.font = 'bold 26px "Segoe UI",Tahoma,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('جراج', 128, 26);
    var tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4;
    var a = garageSpot.a + 19 / R;
    var rad = R + 27.4;
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.9),
      new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide }));
    wall.position.set(Math.cos(a) * rad, 3.45, Math.sin(a) * rad);
    wall.lookAt(0, 3.45, 0);
    world.add(wall);
    // مظلة صغيرة فوق باب الجراج
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.25, 1.7),
      new THREE.MeshLambertMaterial({ color: 0x5f666d }));
    canopy.position.set(Math.cos(a) * (rad - 0.6), 5.5, Math.sin(a) * (rad - 0.6));
    canopy.lookAt(0, 5.5, 0);
    world.add(canopy);
    garageSpot.rad = rad;
    window.__garage = garageSpot;
  })();

  // ---------- معرض العربيات (جراج حقيقي في الشارع) ----------
  var showSpot = null, showCars = [], showNear = false;
  var TUT = [
    'دوس W بنزين · ↑ نيترو · Space فرملة',
    'دوس كلاكس (H) — العربيات اللي قدامك هتوسّع',
    'خد غرزة بين عربيتين — بتبقى أسرع',
    'رادار قدامك — نزّل تحت ١٠٠ كم/س'
  ];
  var tutStep = -1;
  function buildShowroom() {
    if (!garageSpot) return;
    var a0 = garageSpot.a;
    function put(mesh, rad, y) {
      mesh.position.set(Math.cos(a0) * rad, y, Math.sin(a0) * rad);
      mesh.lookAt(0, y, 0);
      mesh.castShadow = true;
      world.add(mesh);
      return mesh;
    }
    // ساحة المعرض من الرصيف لغاية المبنى
    var apron = new THREE.Mesh(new THREE.PlaneGeometry(44, 18),
      new THREE.MeshLambertMaterial({ color: 0xb4aea2 }));
    apron.rotation.x = -Math.PI / 2;
    apron.rotation.z = -a0 + Math.PI / 2;
    apron.position.set(Math.cos(a0) * (R + 21.5), 0.02, Math.sin(a0) * (R + 21.5));
    world.add(apron);
    // خطوط الأرض
    var lineMat = new THREE.MeshBasicMaterial({ color: 0xf0ead8 });
    [-11.5, -5.2, 5.2, 11.5].forEach(function (off) {
      var l = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 12), lineMat);
      l.rotation.x = -Math.PI / 2;
      l.rotation.z = -a0 + Math.PI / 2;
      var aa = a0 + off / R;
      l.position.set(Math.cos(aa) * (R + 20.5), 0.04, Math.sin(aa) * (R + 20.5));
      world.add(l);
    });
    // مبنى المعرض
    var frameMat = new THREE.MeshLambertMaterial({ color: 0xd8d4c9 });
    var back = put(new THREE.Mesh(new THREE.BoxGeometry(46, 12, 9), frameMat), R + 32.5, 6);
    var glass = put(new THREE.Mesh(new THREE.BoxGeometry(42, 7.6, 0.4),
      new THREE.MeshLambertMaterial({ color: 0x24455e })), R + 27.9, 4.4);
    var roofEdge = put(new THREE.Mesh(new THREE.BoxGeometry(47, 1.1, 10.4),
      new THREE.MeshLambertMaterial({ color: 0xf5c518 })), R + 32.5, 12.4);
    // لافتة المعرض
    var cvS = makeCanvas(512, 128), xs = cvS.getContext('2d');
    xs.fillStyle = '#14161c'; xs.fillRect(0, 0, 512, 128);
    xs.fillStyle = '#f5c518'; xs.font = 'bold 62px "Segoe UI",Tahoma,sans-serif';
    xs.textAlign = 'center'; xs.textBaseline = 'middle';
    xs.fillText('معرض ع طريق', 256, 64);
    var stx = new THREE.CanvasTexture(cvS); stx.anisotropy = 4;
    put(new THREE.Mesh(new THREE.PlaneGeometry(24, 6),
      new THREE.MeshBasicMaterial({ map: stx, side: THREE.DoubleSide })), R + 27.6, 9.4);
    // العربيات المعروضة
    var perRow = 6;
    CARS.forEach(function (c, i) {
      var row = Math.floor(i / perRow), col = i % perRow;
      var along = (col - (perRow - 1) / 2) * 6.6;
      var rad = row ? R + 23.6 : R + 17.4;
      var aa = a0 + along / R;
      var cx = Math.cos(aa) * rad, cz = Math.sin(aa) * rad;
      var m = carSprite(c.k, 1, 4.4, 1.85);
      m.position.set(cx, 0.03, cz);
      m.rotation.y = -aa + Math.PI / 2;
      world.add(m);
      var cv = makeCanvas(256, 96), x = cv.getContext('2d');
      x.fillStyle = 'rgba(18,20,26,.92)'; x.fillRect(0, 0, 256, 96);
      x.strokeStyle = '#f5c518'; x.lineWidth = 5; x.strokeRect(3, 3, 250, 90);
      x.fillStyle = '#fff'; x.font = 'bold 28px "Segoe UI",Tahoma,sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(c.n, 128, 32);
      x.fillStyle = '#f5c518'; x.font = 'bold 25px "Segoe UI",Tahoma,sans-serif';
      x.fillText(c.price ? c.price.toLocaleString('en-US') + ' ج' : 'معاك', 128, 68);
      var ptx = new THREE.CanvasTexture(cv); ptx.anisotropy = 4;
      var plate = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.16),
        new THREE.MeshLambertMaterial({ map: ptx, side: THREE.DoubleSide }));
      plate.position.set(cx, 2.5, cz);
      plate.lookAt(0, 2.5, 0);
      world.add(plate);
      showCars.push({ k: c.k, a: aa, rad: rad });
    });
    showSpot = { a: a0, rad: R + 19 };
    window.__show = showSpot;
  }

  // ---------- رادار سرعة (١٠٠ كم/س) ----------
  var radar = { a: 2.45, warned: false, passed: false, fine: 150 };
  (function buildRadar() {
    var a = radar.a, rad = R - 20.6;   // ناحية اللاعب عشان يبان
    var steel = new THREE.MeshLambertMaterial({ color: 0xb6bcc1 });
    var dark = new THREE.MeshLambertMaterial({ color: 0x4a5158 });
    var pole = new THREE.Mesh(new THREE.BoxGeometry(0.34, 7.4, 0.34), steel);
    pole.position.set(Math.cos(a) * rad, 3.7, Math.sin(a) * rad); world.add(pole);
    var arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 11.5), steel);
    arm.position.set(Math.cos(a) * (rad + 5.4), 7.2, Math.sin(a) * (rad + 5.4));
    arm.rotation.y = -a; world.add(arm);
    var camBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.62), new THREE.MeshLambertMaterial({ color: 0xe8b420 }));
    camBox.position.set(Math.cos(a) * (rad + 8.6), 6.85, Math.sin(a) * (rad + 8.6));
    camBox.rotation.y = -a; world.add(camBox);
    var lens = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x243040 }));
    lens.position.set(Math.cos(a) * (rad + 9.25), 6.85, Math.sin(a) * (rad + 9.25));
    lens.lookAt(0, 6.85, 0); world.add(lens);
    var cv = makeCanvas(256, 160), x = cv.getContext('2d');
    x.fillStyle = '#f4f2ea'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#c0271e'; x.fillRect(0, 0, 256, 30);
    x.fillStyle = '#fff'; x.font = 'bold 22px "Segoe UI",Tahoma,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('رادار السرعة', 128, 16);
    x.beginPath(); x.arc(128, 92, 50, 0, TAU); x.fillStyle = '#fff'; x.fill();
    x.lineWidth = 9; x.strokeStyle = '#c0271e'; x.stroke();
    x.fillStyle = '#1b1b1b'; x.font = 'bold 44px "Segoe UI",Tahoma,sans-serif';
    x.fillText('١٠٠', 128, 94);
    var tx2 = new THREE.CanvasTexture(cv); tx2.anisotropy = 4;
    var boardMat = new THREE.MeshLambertMaterial({ map: tx2, side: THREE.DoubleSide });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), boardMat);
    var bs = a + 0.004;
    board.position.set(Math.cos(bs) * (rad + 0.4), 3.1, Math.sin(bs) * (rad + 0.4));
    board.lookAt(0, 3.1, 0); world.add(board);
    var bPole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 0.14), steel);
    bPole.position.set(Math.cos(bs) * (rad + 0.4), 1.6, Math.sin(bs) * (rad + 0.4)); world.add(bPole);
    var aw = a - 200 / R;
    var wcv = makeCanvas(256, 140), wx = wcv.getContext('2d');
    wx.fillStyle = '#f4f2ea'; wx.fillRect(0, 0, 256, 140);
    wx.fillStyle = '#c0271e'; wx.fillRect(0, 0, 256, 26);
    wx.fillStyle = '#fff'; wx.font = 'bold 20px "Segoe UI",Tahoma,sans-serif';
    wx.textAlign = 'center'; wx.textBaseline = 'middle';
    wx.fillText('قدامك رادار', 128, 14);
    wx.fillStyle = '#1b1b1b'; wx.font = 'bold 34px "Segoe UI",Tahoma,sans-serif';
    wx.fillText('١٠٠ كم/س', 128, 62);
    wx.font = 'bold 20px "Segoe UI",Tahoma,sans-serif';
    wx.fillStyle = '#3a3a3a'; wx.fillText('التزم بالسرعة', 128, 104);
    var wtex = new THREE.CanvasTexture(wcv); wtex.anisotropy = 4;
    var wboard = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.58),
      new THREE.MeshLambertMaterial({ map: wtex, side: THREE.DoubleSide }));
    var wr = R - 20.6;
    wboard.position.set(Math.cos(aw) * wr, 3.0, Math.sin(aw) * wr);
    wboard.lookAt(0, 3.0, 0); world.add(wboard);
    var wp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 0.14), steel);
    wp.position.set(Math.cos(aw) * wr, 1.6, Math.sin(aw) * wr); world.add(wp);
    radar.signA = aw;
  })();

  // ---------- مركز تصليح على الطريق (يصلّح العربية لما تتكسر) ----------
  var repairSpot = null;
  // ---------- ورشة على جانب الطريق (مرجع بيبو) ----------
  var shopNear = false;
  function nearShop(a, m) {
    var d = ((a - WSHOP_A + Math.PI * 3) % TAU) - Math.PI;
    return Math.abs(d) < (m || 30) / R;
  }
  (function buildWorkshop() {
    var a = WSHOP_A;
    var tx0 = -Math.sin(a), tz0 = Math.cos(a);
    // الورشة على ناحية اللاعب (الداخلية) — نفس الناحية اللي بيسوق فيها
    function at(off, y) {
      var rad = R + off;
      return new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad);
    }
    // طوب أحمر
    var bc = makeCanvas(256, 256), bx = bc.getContext('2d');
    bx.fillStyle = '#8f3b2c'; bx.fillRect(0, 0, 256, 256);
    for (var r2 = 0; r2 < 16; r2++) for (var c2 = 0; c2 < 8; c2++) {
      var off2 = (r2 % 2) * 16, v2 = 0.82 + Math.random() * 0.3;
      bx.fillStyle = 'rgba(' + Math.round(176 * v2) + ',' + Math.round(72 * v2) + ',' + Math.round(52 * v2) + ',0.95)';
      bx.fillRect(c2 * 32 + off2 + 1, r2 * 16 + 1, 30, 14);
    }
    var brickTex = new THREE.CanvasTexture(bc);
    brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping; brickTex.repeat.set(4, 3);
    brickTex.anisotropy = 4;
    var brickMat = new THREE.MeshLambertMaterial({ map: brickTex });
    // المبنى
    var bld = new THREE.Mesh(new THREE.BoxGeometry(16, 7.4, 9), brickMat);
    bld.position.copy(at(36, 3.7));
    bld.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    bld.castShadow = true; bld.receiveShadow = true; world.add(bld);
    // فتحة الورشة (باب مفتوح)
    var bay = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.2),
      new THREE.MeshLambertMaterial({ color: 0x1c2126 }));
    bay.position.copy(at(31.4, 2.6));
    bay.rotation.y = -Math.PI / 2 - a; world.add(bay);
    // لافتة الورشة
    var scv = makeCanvas(768, 150), sx2 = scv.getContext('2d');
    sx2.fillStyle = '#b3261e'; sx2.fillRect(0, 0, 768, 150);
    sx2.strokeStyle = '#fff'; sx2.lineWidth = 7; sx2.strokeRect(9, 9, 750, 132);
    sx2.fillStyle = '#fff'; sx2.textAlign = 'center'; sx2.textBaseline = 'middle';
    sx2.font = 'bold 74px "Segoe UI",Tahoma,sans-serif';
    sx2.fillText('ورشة الدائري', 384, 60);
    sx2.font = 'bold 34px "Segoe UI",Tahoma,sans-serif';
    sx2.fillStyle = '#ffe08a';
    sx2.fillText('صيانة · سمكرة · إطارات', 384, 116);
    var stx = new THREE.CanvasTexture(scv); stx.anisotropy = 4;
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.75),
      new THREE.MeshBasicMaterial({ map: stx, side: THREE.DoubleSide }));
    sign.position.copy(at(30.6, 7.6)); sign.rotation.y = -Math.PI / 2 - a; world.add(sign);
    // مظلة على المدخل
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.30, 4.0),
      new THREE.MeshLambertMaterial({ color: 0x6b7278 }));
    canopy.position.copy(at(27.8, 6.35));
    canopy.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    canopy.castShadow = true; world.add(canopy);
    [-5.4, 5.4].forEach(function (o2) {
      var pst = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 5.2, 8),
        new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }));
      pst.position.copy(new THREE.Vector3(
        Math.cos(a) * (R - 26.4) + tx0 * o2, 3.1, Math.sin(a) * (R - 27.2) + tz0 * o2));
      world.add(pst);
    });
    // رامب/حفرة الصيانة + خطوط تحذير
    var ramp = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 3.0),
      new THREE.MeshLambertMaterial({ color: 0x55595e }));
    ramp.position.copy(at(21.7, 0.09)); ramp.receiveShadow = true;
    ramp.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); world.add(ramp);
    var hz = makeCanvas(128, 128), hx = hz.getContext('2d');
    hx.fillStyle = '#f0c000'; hx.fillRect(0, 0, 128, 128);
    hx.fillStyle = '#20242c';
    for (var d2 = -128; d2 < 128; d2 += 32) { hx.beginPath(); hx.moveTo(d2, 0); hx.lineTo(d2 + 16, 0); hx.lineTo(d2 + 16 + 128, 128); hx.lineTo(d2 + 128, 128); hx.fill(); }
    var hzTex = new THREE.CanvasTexture(hz); hzTex.wrapS = hzTex.wrapT = THREE.RepeatWrapping; hzTex.repeat.set(6, 1);
    var strip = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.9),
      new THREE.MeshBasicMaterial({ map: hzTex }));
    strip.rotation.x = -Math.PI / 2;
    strip.position.copy(at(23.9, 0.05));
    strip.rotation.z = Math.atan2(-Math.cos(a), -Math.sin(a));
    world.add(strip);
    // أقماع
    var coneMat = new THREE.MeshLambertMaterial({ color: 0xe2551b });
    for (var c3 = 0; c3 < 4; c3++) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 10), coneMat);
      var o3 = (c3 - 1.5) * 2.6;
      cone.position.set(Math.cos(a) * (R - 22.9) + tx0 * o3, 0.42, Math.sin(a) * (R - 23.6) + tz0 * o3);
      cone.castShadow = true; world.add(cone);
    }
    // عامل الورشة
    var wk = new THREE.Sprite(new THREE.SpriteMaterial({
      map: personTexture(3, true), transparent: true, alphaTest: 0.3, fog: true
    }));
    wk.center.set(0.5, 0); wk.scale.set(1.05, 2.1, 1);
    wk.position.copy(new THREE.Vector3(Math.cos(a) * (R + 24.8) + tx0 * 3.4, 0.12, Math.sin(a) * (R + 26.6) + tz0 * 3.4));
    world.add(wk);
    // نور الورشة
    var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
    lamp.position.copy(at(24.9, 5.0)); world.add(lamp);
    nightGlow.push({ mesh: lamp, mat: null, op: 1 });
    repairSpot = { a: a, rad: R + 21.9 };
    window.__repair = repairSpot;
    window.__shop = { a: a };
  })();

  // ---------- شخصيات ٢D (سبرايت) + مواقف فيها مرشد ----------
  var stopSpots = [];
  // صور الناس (٢D) — تتحمّل من ملف الفن؛ مفيش شخصيات 3D في اللعبة
  var peopleSwap = [];
  function peopleArt() { return window.__peopleArt || []; }   // [{url:'assets/p1.webp'}, ...]
  function peopleArtTex(seed, vest) {
    var ARR = peopleArt();
    if (!ARR.length) return null;
    var e = ARR[(seed + (vest ? 1 : 0)) % ARR.length];
    if (!e) return null;
    if (e.__tex) return e.__tex;
    if (!e.__img) {
      e.__img = new Image();
      e.__img.onload = function () {
        var t = new THREE.Texture(e.__img); t.needsUpdate = true;
        t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
        if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
        e.__tex = t;
        for (var i = 0; i < peopleSwap.length; i++) {
          var w = peopleSwap[i];
          if ((w.seed + (w.vest ? 1 : 0)) % ARR.length === (seed + (vest ? 1 : 0)) % ARR.length) w.sp.material.map = t;
        }
      };
      e.__img.src = e.url;
    }
    return null;
  }
  function personTexture(seed, vest) {
    var art0 = peopleArtTex(seed, vest); if (art0) return art0;
    var W = 64, H = 128, cv = makeCanvas(W, H), x = cv.getContext('2d');
    var skin = ['#c98d63', '#a9714c', '#dfb28a', '#8d5f3f'][seed % 4];
    var shirt = vest ? '#e8a020' : ['#3b6ea5', '#b3462f', '#4a7a4a', '#d8d2c4', '#6b4a86'][seed % 5];
    var pants = ['#2f3a44', '#3f4a55', '#5a4a3a'][seed % 3];
    x.fillStyle = pants; x.fillRect(23, 80, 8, 40); x.fillRect(34, 80, 8, 40);
    x.fillStyle = '#232323'; x.fillRect(21, 118, 12, 7); x.fillRect(33, 118, 12, 7);
    x.fillStyle = shirt; x.fillRect(19, 42, 27, 40);
    x.fillStyle = shirt; x.fillRect(13, 44, 7, 32); x.fillRect(45, 44, 7, 32);
    x.fillStyle = skin; x.fillRect(13, 75, 7, 9); x.fillRect(45, 75, 7, 9);
    x.fillStyle = skin; x.fillRect(28, 32, 9, 11);
    x.beginPath(); x.arc(32, 23, 11, 0, TAU); x.fill();
    x.fillStyle = '#241c16'; x.beginPath(); x.arc(32, 19, 11, Math.PI, TAU); x.fill();
    if (vest) { x.fillStyle = '#f5e04a'; x.fillRect(19, 56, 27, 5); }
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  }
  function buildStops() {
    var texs = [0,1,2,3,4,5,6].map(function (i) { return personTexture(i, false); });
    var gTex = personTexture(2, true);
    var signCv = makeCanvas(256, 96), sx = signCv.getContext('2d');
    sx.fillStyle = '#0f4d2e'; sx.fillRect(0, 0, 256, 96);
    sx.fillStyle = '#fff'; sx.font = 'bold 44px "Segoe UI",Tahoma,sans-serif';
    sx.textAlign = 'center'; sx.textBaseline = 'middle';
    sx.fillText('موقف', 128, 50);
    var signTex = new THREE.CanvasTexture(signCv); signTex.anisotropy = 4;
    var poleMat = new THREE.MeshLambertMaterial({ color: 0xb0b6bb });
    var benchMat = new THREE.MeshLambertMaterial({ color: 0x8a6a4a });
    for (var k = 0; k < 8; k++) {
      var a = k / 8 * TAU + 0.21;
      var sd = -1;                       // المواقف على الرصيف اللي السواق بيوصله
      var edge = Math.min(ROAD_EDGE + 1.05, Math.max(6, bandEdgeAt(a) - 0.8));   // في الزراعي الطريق أضيق — الموقف يقف عند آخر الأسفلت
      var rad = R + sd * edge;
      var cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      var tx = -Math.sin(a), tz = Math.cos(a);
      var pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), poleMat);
      pole.position.set(cx, 1.35, cz); world.add(pole);
      var sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56),
        new THREE.MeshLambertMaterial({ map: signTex, side: THREE.DoubleSide }));
      sign.position.set(cx, 2.55, cz); sign.lookAt(cx - tx * 12, 2.55, cz - tz * 12); world.add(sign);
      var bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.45), benchMat);
      bench.position.set(cx + tx * 1.4, 0.55, cz + tz * 1.4);
      bench.rotation.y = -a; world.add(bench);
      var ppl = [];
      for (var p = 0; p < 3; p++) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: (p === 0 ? gTex : texs[(k * 3 + p) % texs.length]),
          transparent: true, alphaTest: 0.32, fog: true
        }));
        sp.center.set(0.5, 0.0);
        sp.scale.set(0.95, 1.92, 1);
        peopleSwap.push({ sp: sp, seed: (k * 3 + p) % 7, vest: (p === 0) });
        ppl.push(sp);
        var off = (p - 1) * 0.95 + (p === 0 ? 1.15 : 0);
        sp.position.set(cx + tx * off + (p === 0 ? 0 : Math.cos(a) * -0.35 * sd),
                         0.14, cz + tz * off + (p === 0 ? 0 : Math.sin(a) * -0.35 * sd));
        world.add(sp);
      }
      // منطقة الموقف الصفرا على الطريق — السواق يشوفها من بعيد
      var zoneMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.5, depthWrite: false });
      var zone = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 9.5), zoneMat);
      zone.rotation.x = -Math.PI / 2;
      zone.rotation.z = -a;
      zone.position.set(Math.cos(a) * (rad - sd * 2.2), 0.035, Math.sin(a) * (rad - sd * 2.2));
      world.add(zone);
      stopSpots.push({ a: a, rad: rad, zone: zone, people: ppl });
    }
    window.__stops = stopSpots;
  }
  buildStops();

  // ---------- إشارات مرور (بدل السوق) ----------
  var signals = [], sigRedMat = null, sigGrnMat = null, sigAmberMat = null;
  (function buildSignals() {
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x9aa1a7 });
    var boxMat = new THREE.MeshLambertMaterial({ color: 0x232a31 });
    sigRedMat = new THREE.MeshBasicMaterial({ color: 0x4a1414 });
    sigAmberMat = new THREE.MeshBasicMaterial({ color: 0x4a3a12 });
    sigGrnMat = new THREE.MeshBasicMaterial({ color: 0x14401f });
    var lensGeo = new THREE.CircleGeometry(0.15, 14);
    var N = 16;
    for (var k = 0; k < N; k++) {
      var a = (k + 0.35) / N * TAU;
      var sd = (k % 2) ? 1 : -1;
      var rad = R + sd * (ROAD_EDGE + 1.5);
      var cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      var nx = Math.cos(a) * sd, nz = Math.sin(a) * sd;         // ناحية الطريق
      var tx = -Math.sin(a), tz = Math.cos(a);                  // اتجاه السير
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.3, 8), poleMat);
      pole.position.set(cx, 2.65, cz); pole.castShadow = true; world.add(pole);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.6), poleMat);
      arm.position.set(cx - nx * 1.8, 5.05, cz - nz * 1.8);
      arm.rotation.y = Math.atan2(-nx, -nz); world.add(arm);
      var hx = cx - nx * 3.5, hz = cz - nz * 3.5;
      var house = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.28, 0.34), boxMat);
      house.position.set(hx, 4.42, hz); house.castShadow = true;
      house.rotation.y = Math.atan2(-tx, -tz); world.add(house);
      // العدسات في وش الإشارة اللي بيقابل السواق
      var faceX = -tx * 0.19, faceZ = -tz * 0.19;
      var rotY = Math.atan2(-tx, -tz);
      [['r', sigRedMat, 0.40], ['a', sigAmberMat, 0.0], ['g', sigGrnMat, -0.40]].forEach(function (L) {
        var lens = new THREE.Mesh(lensGeo, L[1]);
        lens.position.set(hx + faceX, 4.42 + L[2], hz + faceZ);
        lens.rotation.y = rotY;
        world.add(lens);
      });
      signals.push({ a: a });
    }
    window.__signals = signals;
  })();
  function updateSignals() {
    var red = (state === 'play') && player.speed < 6.5;
    if (sigRedMat) sigRedMat.color.setHex(red ? 0xff2a1c : 0x4a1414);
    if (sigGrnMat) sigGrnMat.color.setHex(red ? 0x14401f : 0x35e06a);
    if (sigAmberMat) sigAmberMat.color.setHex(red ? 0x4a3a12 : 0x4a3a12);
    return red;
  }

  // ---------- كلاكس ----------
  var lastHorn = -99, hornCalls = 0, hornHeld = false, btnHeld = false, lastBeep = -99, btnHeldT = 0;
  function hornReact() {
    // كل عربية تتفاعل لوحدها: تبطّأ شوية في حارتها — من غير أي زحزحة جانبية
    for (var i = 0; i < traffic.length; i++) {
      var t = traffic[i];
      if (!t.mesh || !t.mesh.visible) continue;
      var da = ((t.a - player.a + Math.PI * 3) % TAU) - Math.PI;
      var along = da * R;
      if (along > 0.5 && along < 34 && t.dir === 1) {
        if (t.baseSpd0 === undefined) t.baseSpd0 = t.baseSpd;
        t.baseSpd = Math.max(6, t.baseSpd0 * 0.7);
        t.hornSlowT = 1.6;
      }
    }
    if (Math.random() < 0.3) speak(randInt(0, 1) ? 'كلاكس ليه يا اسطى؟' : 'خد بالك من الطريق يا اسطى');
  }
  var hornOn = false;
  function hornTick(dt) {
    var held = hornHeld || btnHeld;
    var now = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) / 1000;
    if (btnHeld && btnHeldT && now - btnHeldT > 6) btnHeld = false;   // اللمسة ضاعت
    if (state !== 'play' || !held) {
      if (hornOn) { hornOn = false; try { Sfx.hornStop(); } catch (e) {} }
      return;
    }
    if (!hornOn) {
      hornOn = true;
      window.__beeps = (window.__beeps || 0) + 1;
      try { Sfx.hornStart(); } catch (e) {}
      if (now - lastHorn > 0.7) { lastHorn = now; hornCalls++; hornReact(); }
    }
  }
  function doHorn() { hornHeld = true; }
  try {
    window.addEventListener('keydown', function (e) {
      if (e.key === 'h' || e.key === 'H') { hornHeld = true; }
    });
    window.addEventListener('keyup', function (e) {
      if (e.key === 'h' || e.key === 'H') { hornHeld = false; }
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'e' || e.key === 'E') {
        if (showNear && typeof openShowroom === 'function') openShowroom();
      }
    });
    window.addEventListener('blur', function () { hornHeld = false; btnHeld = false; });
  } catch (e) {}
  var __hornVis = null;
  function syncHornVis() {
    var b = document.getElementById('hornBtn');
    if (!b) return;
    var show = (state === 'play');
    if (__hornVis === show) return;
    __hornVis = show;
    b.style.display = show ? 'flex' : 'none';
  }
  (function hornButton() {
    try {
      var b = document.createElement('div');
      b.id = 'hornBtn';
      b.innerHTML = '<svg viewBox="0 0 24 24" style="width:30px;height:30px;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round">' +
        '<path d="M3.5 9.2h3.2L12 5.6v12.8L6.7 14.8H3.5z"/>' +
        '<path d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8"/><path d="M18.1 6a8.6 8.6 0 0 1 0 12"/></svg>';
      b.setAttribute('aria-label', 'كلاكس');
      b.style.cssText = 'position:fixed;left:16px;bottom:150px;width:64px;height:64px;border-radius:14px;' +
        'background:rgba(18,22,28,.62);border:2px solid rgba(255,255,255,.38);color:#fff;' +
        'display:flex;align-items:center;justify-content:center;' +
        'z-index:60;user-select:none;-webkit-user-select:none;touch-action:manipulation';
      // ضغط مستمر: بنمسك المؤشر على الزرار، وبنفك من على مستوى النافذة
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault(); btnHeld = true; btnHeldT = (performance.now ? performance.now() : Date.now()) / 1000;
        try { b.setPointerCapture(e.pointerId); } catch (err) {}
      });
      b.addEventListener('touchstart', function (e) { e.preventDefault(); btnHeld = true; btnHeldT = (performance.now ? performance.now() : Date.now()) / 1000; }, { passive: false });
      b.addEventListener('pointerup', function (e) { e.preventDefault(); btnHeld = false; });
      b.addEventListener('pointerout', function () { btnHeld = false; });
      b.addEventListener('pointerleave', function (e) { if (!e || e.pointerType === 'mouse') btnHeld = false; });
      b.addEventListener('touchend', function () { btnHeld = false; });
      window.addEventListener('pointerup', function () { btnHeld = false; }, true);
      window.addEventListener('pointercancel', function () { btnHeld = false; }, true);
      window.addEventListener('touchend', function () { btnHeld = false; }, true);
      window.addEventListener('touchcancel', function () { btnHeld = false; }, true);
      document.body.appendChild(b);
    } catch (e) {}
  })();

  var LOGO_SRC = window.__LOGO_SRC || 'logo.png';
  var MUSIC_SRC = window.__MUSIC_SRC || 'music.mp3';
  // ---------- شاشة التحميل: نسبة حقيقية (لوجو + موسيقى + الموديلات) ----------
  (function loaderScreen() {
    var el = document.getElementById('loader'), bar = document.getElementById('ldBar');
    if (!el || !bar) return;
    var logoOk = false, musicOk = false, t0 = Date.now(), stopped = false;
    var im = new Image();
    im.onload = im.onerror = function () { logoOk = true; };
    im.src = LOGO_SRC;
    // الموسيقى بقت data URI جوه الملف: مفيش HEAD على data: (الـspec بيسمح بـGET بس)
    if (/^data:/.test(MUSIC_SRC)) { musicOk = true; }
    else { try {
      fetch(MUSIC_SRC, { method: 'HEAD' }).then(function () { musicOk = true; })
        .catch(function () { musicOk = true; });
    } catch (e) { musicOk = true; } }
    function finish() {
      if (stopped) return; stopped = true;
      bar.style.width = '100%';
      el.classList.add('ld-out');
      setTimeout(function () { el.style.display = 'none'; }, 460);
    }
    window.__loadFinish = finish;
    var t = setInterval(function () {
      var md = (typeof loadTotal !== 'undefined' && loadTotal) ? Math.min(1, loadDone / loadTotal) : 0;
      var pb = document.getElementById('btnPlay');
      var ready = !!(pb && !pb.disabled);
      var p = 0.18 * (logoOk ? 1 : 0) + 0.17 * (musicOk ? 1 : 0) + 0.65 * md;
      if (ready) p = 1;
      var _pc = Math.max(6, Math.min(100, Math.round(p * 100)));
      bar.style.width = _pc + '%';
      var _tx = document.getElementById('ldTxt');
      if (_tx) _tx.textContent = 'بنحمل الطريق… ' + _pc + '%';
      window.__loadPct = _pc;
      if (ready || Date.now() - t0 > 2600) { clearInterval(t); finish(); }
    }, 90);
  })();

  // ---------- فتح الصوت على أول لمسة (شرط المتصفحات على الموبايل) ----------
  (function audioUnlock() {
    var done = false;
    function go() {
      if (done) return; done = true;
      try { Sfx.unlock(); } catch (e) {}
      window.__audioUnlocked = true;
    }
    ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'].forEach(function (ev) {
      try { window.addEventListener(ev, go, true); } catch (e) {}
    });
    window.__unlockAudio = go;
  })();

  // ---------- عربيات التحدي ----------
  var chalCar = null, chalT = 0, chalNext = 40;
  function spawnChallenger() {
    var kinds = ['porsche', 'moto_sport', 'u9', 'cyber', 'verna_black'];
    var kn = kinds[randInt(0, kinds.length - 1)];
    var t = {};
    t.dirHint = 1;
    window.__forceKind = kn;
    spawnTraffic(t, 2);
    window.__forceKind = null;
    t.chal = true;
    t.a = (player.a - rand(6, 16) / R + TAU) % TAU;
    t.lat = player.lat + (player.lat < 0 ? -3.6 : 3.6);
    if (Math.abs(t.lat) > 20.5) t.lat = player.lat + (player.lat < 0 ? 3.6 : -3.6);
    t.spd = player.speed + rand(8, 14);
    t.baseSpd = t.spd;
    t.chalT = 0;
    chalCar = t;
    chalNext = rand(45, 85);
    chalT = 0;
    speak('عربية بتتحداك! شدّ معاها');
  }

  // ---------- توست مؤجل + جُمل الزباين ----------
  var toastQ = [], lastNag = -99, lastLine = -99;
  function toastLater(m, dt2) { toastQ.push({ m: m, t: (clock || 0) + dt2 }); }
  function speak(m) {
    if ((clock || 0) - lastLine < 1.2) { toastLater(m, 1.3); return; }
    lastLine = clock || 0;
    toast(m);
  }

  function nearSpot(spot, m) {
    if (!spot) return false;
    var d = Math.abs(((player.a - spot.a + Math.PI) % TAU + TAU) % TAU - Math.PI);
    return d * R < m;
  }

  // ---------- كارتة الطريق (شكل بس: مفتوحة للاعب، مفيش دفع) ----------
  var toll = null;
  (function buildToll() {
    var aT = 4.15;
    var g = new THREE.Group();
    g.position.set(Math.cos(aT) * R, 0, Math.sin(aT) * R);
    g.rotation.y = -aT;
    world.add(g);
    var conMat = new THREE.MeshLambertMaterial({ color: 0xdcd8cf });
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x5f666d });
    var steelMat = new THREE.MeshLambertMaterial({ color: 0xa9afb5 });
    var glassMat = new THREE.MeshLambertMaterial({ color: 0x2d4a63 });
    // سقف + فاشيا + لوحة
    var roof = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.6, 6.4), conMat);
    roof.position.set(0, 8.60, 0); g.add(roof);
    var fascia = new THREE.Mesh(new THREE.BoxGeometry(26.6, 1.15, 0.32), darkMat);
    fascia.position.set(0, 7.80, 3.05); g.add(fascia);
    var cv = makeCanvas(512, 96), x = cv.getContext('2d');
    x.fillStyle = '#123a6b'; x.fillRect(0, 0, 512, 96);
    x.fillStyle = '#fff'; x.font = 'bold 50px "Segoe UI",Tahoma,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('كارتة الطريق', 256, 50);
    var bt = new THREE.CanvasTexture(cv); bt.anisotropy = 4;
    var boardMat = new THREE.MeshLambertMaterial({ map: bt, side: THREE.DoubleSide });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.72), boardMat);
    board.position.set(0, 7.80, 3.23); g.add(board);
    var fascia2 = new THREE.Mesh(new THREE.BoxGeometry(26.6, 1.15, 0.32), darkMat);
    fascia2.position.set(0, 7.80, -3.05); g.add(fascia2);
    var board2 = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.72), boardMat);
    board2.position.set(0, 7.80, -3.23); board2.rotation.y = Math.PI; g.add(board2);
    // أعمدة
    [-12.6, -6.4, 6.4, 12.6].forEach(function (lx) {
      var p2 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 8.60, 0.58), steelMat);
      p2.position.set(lx, 4.30, 0); g.add(p2);
    });
    // كبائن
    var cabLats = [-12.7, -2.7, 2.7, 12.7];
    cabLats.forEach(function (lx) {
      var body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.6, 2.1), conMat);
      body.position.set(lx, 1.3, 1.2); g.add(body);
      var win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 2.14), glassMat);
      win.position.set(lx, 1.85, 1.2); g.add(win);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 2.4), darkMat);
      cap.position.set(lx, 2.68, 1.2); g.add(cap);
    });
    // حواجز مخططة
    var stripeTex = (function () {
      var W2 = 128, H2 = 16, c2 = makeCanvas(W2, H2), x2 = c2.getContext('2d');
      for (var i3 = 0; i3 < 8; i3++) {
        x2.fillStyle = i3 % 2 ? '#f2f2f2' : '#c8332b';
        x2.fillRect(i3 * 16, 0, 16, H2);
      }
      var t2 = new THREE.CanvasTexture(c2); t2.anisotropy = 4; return t2;
    })();
    var armMat = new THREE.MeshLambertMaterial({ map: stripeTex });
    var arms = [];
    [-3.6, -7.2, -10.8, 3.6, 7.2, 10.8].forEach(function (lx) {
      var piv = new THREE.Group();
      var anchor = lx < 0 ? -2.7 : 2.7;
      piv.position.set(anchor, 1.12, 0.35);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 0.28), armMat);
      arm.position.set(lx < 0 ? -1.75 : 1.75, 0, 0);
      piv.add(arm);
      var counter = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), steelMat);
      counter.position.set(lx < 0 ? 0.35 : -0.35, 0, 0);
      piv.add(counter);
      piv.rotation.z = lx < 0 ? -0.95 : 0.95;
      g.add(piv);
      arms.push({ piv: piv, side: lx < 0 ? -1 : 1, open: lx < 0 ? -0.95 : 0.95, closed: 0 });
    });
    toll = { a: aT, group: g, arms: arms };
    window.__toll = { a: aT, arms: arms.length };
  })();

  function animateToll(t) {
    if (!toll) return;
    var cyc = (Math.sin(t * 0.5) + 1) * 0.5;          // 0..1
    for (var i = 0; i < toll.arms.length; i++) {
      var A = toll.arms[i];
      if (A.side < 0) { A.piv.rotation.z = A.open; continue; }   // ناحية اللاعب: مفتوحة دايمًا
      var target = cyc > 0.35 ? A.open : A.closed;
      A.piv.rotation.z += (target - A.piv.rotation.z) * 0.06;
    }
  }

  // ---------- شبابيك مولّعة بالليل ----------
  var litWin = (function () {
    var n = 1400;
    var geo = new THREE.PlaneGeometry(1, 1);
    var mat = new THREE.MeshBasicMaterial({ color: 0xffd489, transparent: true, opacity: 0.9, depthWrite: false });
    var inst = new THREE.InstancedMesh(geo, mat, n);
    inst.frustumCulled = false;
    inst.count = 0;
    world.add(inst);
    return { inst: inst, mat: mat, n: n };
  })();
  nightGlow.push({ mesh: litWin.inst, mat: litWin.mat, op: 0.9 });
  (function fillWindows() {
    var S = bldSlots || [];
    var T = THREE, m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), sc = new T.Vector3(), ax = new T.Vector3(0, 1, 0);
    var k = 0;
    for (var i = 0; i < S.length && k < litWin.n - 6; i++) {
      var s2 = S[i];
      if (!s2.frad || s2.frad > R + 30) continue;
      var th = s2.frad > R ? Math.atan2(-Math.cos(s2.a), -Math.sin(s2.a)) : Math.atan2(Math.cos(s2.a), Math.sin(s2.a));
      var per = 4 + Math.floor(Math.random() * 3);
      for (var j = 0; j < per && k < litWin.n; j++) {
        var hy = 2 + Math.random() * Math.max(1, s2.h - 3);
        var off = (Math.random() - 0.5) * s2.wdt * 0.62;
        var offx = Math.cos(s2.a + Math.PI / 2) * off, offz = Math.sin(s2.a + Math.PI / 2) * off;
        p.set(Math.cos(s2.a) * (s2.frad - 0.15) + offx, hy, Math.sin(s2.a) * (s2.frad - 0.15) + offz);
        q.setFromAxisAngle(ax, th);
        sc.set(0.85 + Math.random() * 0.5, 1.15 + Math.random() * 0.6, 1);
        m.compose(p, q, sc);
        litWin.inst.setMatrixAt(k++, m);
      }
    }
    litWin.inst.count = k;
    litWin.inst.instanceMatrix.needsUpdate = true;
    window.__litWinCount = k;
  })();

  // ---------- تفاصيل الأرضية: بقع رمل وشقوق وحصى وزرع ----------
  (function groundDetail() {
    var OUT = R + ROAD_EDGE + SW + 0.3;
    // بقع رمل داكنة/فاتحة
    var patchTex = (function () {
      var S = 128, cv = makeCanvas(S, S), x = cv.getContext('2d');
      var g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(112,96,70,0.72)');
      g.addColorStop(0.5, 'rgba(138,122,94,0.42)');
      g.addColorStop(1, 'rgba(150,136,108,0)');
      x.fillStyle = g; x.beginPath(); x.arc(64, 64, 63, 0, TAU); x.fill();
      for (var i = 0; i < 40; i++) { x.fillStyle = 'rgba(90,78,58,' + rand(0.05, 0.2).toFixed(2) + ')'; x.beginPath(); x.arc(rand(10, 118), rand(10, 118), rand(1, 5), 0, TAU); x.fill(); }
      var t = new THREE.CanvasTexture(cv); return t;
    })();
    var NP = 900;
    var pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    var pi = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: patchTex, transparent: true, depthWrite: false, opacity: 0.85 }), NP);
    var m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p4 = new THREE.Vector3(), s4 = new THREE.Vector3();
    var ay = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    for (var i = 0; i < NP; i++) {
      var a = Math.random() * TAU, side = Math.random() < 0.5 ? 1 : -1;
      var rad = R + side * (OUT + Math.pow(Math.random(), 1.6) * 150);
      var w = rand(3, 14);
      p4.set(Math.cos(a) * rad, 0.012, Math.sin(a) * rad);
      q4.setFromAxisAngle(ay, Math.random() * TAU);
      s4.set(w, 1, w * rand(0.55, 1.0));
      m4.compose(p4, q4, s4); pi.setMatrixAt(i, m4);
      var v = 0.82 + Math.random() * 0.3; col.setRGB(v, v * 0.97, v * 0.9); pi.setColorAt(i, col);
    }
    pi.frustumCulled = false; pi.renderOrder = -1; world.add(pi);

    // حصى صغير
    var NG = 1400;
    var gg = new THREE.CircleGeometry(1, 5); gg.rotateX(-Math.PI / 2);
    var gi = new THREE.InstancedMesh(gg, new THREE.MeshLambertMaterial({ color: 0x8b8272 }), NG);
    for (var j = 0; j < NG; j++) {
      var a2 = Math.random() * TAU, side2 = Math.random() < 0.5 ? 1 : -1;
      var rad2 = R + side2 * (OUT + Math.pow(Math.random(), 1.4) * 90);
      var sz = rand(0.10, 0.34);
      p4.set(Math.cos(a2) * rad2, 0.03, Math.sin(a2) * rad2);
      q4.setFromAxisAngle(ay, Math.random() * TAU);
      s4.set(sz, 1, sz * rand(0.7, 1.3));
      m4.compose(p4, q4, s4); gi.setMatrixAt(j, m4);
    }
    gi.frustumCulled = false; world.add(gi);

    // زرع/عشب قليل
    var weedTex = (function () {
      var S = 96, cv = makeCanvas(S, S), x = cv.getContext('2d');
      for (var b = 0; b < 16; b++) {
        x.strokeStyle = 'rgba(' + Math.round(rand(96, 132)) + ',' + Math.round(rand(126, 168)) + ',' + Math.round(rand(58, 88)) + ',0.95)';
        x.lineWidth = rand(1.4, 3.2);
        x.beginPath(); x.moveTo(48 + rand(-9, 9), 92);
        x.quadraticCurveTo(48 + rand(-30, 30), rand(46, 70), 48 + rand(-34, 34), rand(10, 40));
        x.stroke();
      }
      return new THREE.CanvasTexture(cv);
    })();
    var NW = 520;
    var wg = new THREE.PlaneGeometry(1, 1);
    var wi = new THREE.InstancedMesh(wg, new THREE.MeshLambertMaterial({ map: weedTex, alphaTest: 0.35, side: THREE.DoubleSide }), NW);
    for (var k = 0; k < NW; k++) {
      var a3 = Math.random() * TAU, side3 = Math.random() < 0.5 ? 1 : -1;
      var rad3 = R + side3 * (OUT + Math.pow(Math.random(), 1.3) * 70);
      var hh = rand(0.5, 1.5);
      p4.set(Math.cos(a3) * rad3, hh / 2, Math.sin(a3) * rad3);
      q4.setFromAxisAngle(ay, Math.random() * TAU);
      s4.set(hh * rand(0.8, 1.3), hh, 1);
      m4.compose(p4, q4, s4); wi.setMatrixAt(k, m4);
      var v3 = 0.85 + Math.random() * 0.3; col.setRGB(v3, v3, v3); wi.setColorAt(k, col);
    }
    wi.frustumCulled = false; world.add(wi);
  })();

  // ---------- سد الأفق: حزام ضباب + صف مبانٍ بعيد ----------
  (function horizonHaze() {
    var hz = (function () {
      var S = 8, H = 128, cv = makeCanvas(S, H), x = cv.getContext('2d');
      var g = x.createLinearGradient(0, H, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, S, H);
      return new THREE.CanvasTexture(cv);
    })();
    var mat = new THREE.MeshBasicMaterial({ map: hz, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, color: 0xffffff, opacity: 0.95 });
    var band = new THREE.Mesh(new THREE.CylinderGeometry(680, 680, 60, 96, 1, true), mat);
    band.position.y = 24; band.renderOrder = -5; band.name = 'hazeBand';
    band.frustumCulled = false;
    mat.color.copy(scene.fog.color);
    world.add(band);
    window.__hazeBand = band;
  })();

  // ---------- آثار الكاوتش ----------
  var marks = (function () {
    var N = 460;
    var geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    var mat = new THREE.MeshBasicMaterial({ color: 0x15171b, transparent: true, opacity: 0.30, depthWrite: false });
    var inst = new THREE.InstancedMesh(geo, mat, N);
    inst.frustumCulled = false;
    inst.count = 0;
    scene.add(inst);
    var idx = 0, used = 0;
    var M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), AY = new THREE.Vector3(0, 1, 0);
    function put(x, z, yaw, w, len) {
      P.set(x, 0.03, z); Q.setFromAxisAngle(AY, yaw); SC.set(w, 1, len);
      M4.compose(P, Q, SC); inst.setMatrixAt(idx, M4);
      idx = (idx + 1) % N; used = Math.min(used + 1, N); inst.count = used;
      inst.instanceMatrix.needsUpdate = true;
    }
    function clear() { idx = 0; used = 0; inst.count = 0; inst.instanceMatrix.needsUpdate = true; }
    return { put: put, clear: clear };
  })();
  window.__marksClear = marks.clear;

  // ---------- خطوط السرعة ----------
  var speedFx = (function () {
    var n = 44, pos = new Float32Array(n * 6), dat = [];
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var m = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: true, depthWrite: false, fog: false });
    var ls = new THREE.LineSegments(g, m);
    ls.frustumCulled = false; ls.renderOrder = 9; ls.visible = false;
    scene.add(ls);
    for (var i = 0; i < n; i++) dat.push({ r: 2.4 + Math.random() * 5.5, th: Math.random() * TAU, z: -6 - Math.random() * 26, l: 1.5 + Math.random() * 2.6 });
    return {
      update: function (dt, spd, cam) {
        var k = clamp((spd - 24) / 34, 0, 1);
        m.opacity = k * 0.30;
        ls.visible = k > 0.03;
        if (!ls.visible) return;
        ls.position.copy(cam.position);
        ls.quaternion.copy(cam.quaternion);
        for (var i2 = 0; i2 < n; i2++) {
          var d = dat[i2];
          d.z += (spd * 0.85 + 16) * dt * 1.5;
          if (d.z > -1.2) { d.z = -30 - Math.random() * 10; d.r = 2.4 + Math.random() * 5.5; d.th = Math.random() * TAU; }
          var x = Math.cos(d.th) * d.r, y = clamp(Math.sin(d.th) * d.r * 0.55, -3.2, 0.45);
          pos[i2 * 6] = x; pos[i2 * 6 + 1] = y; pos[i2 * 6 + 2] = d.z;
          pos[i2 * 6 + 3] = x; pos[i2 * 6 + 4] = y; pos[i2 * 6 + 5] = d.z - d.l;
        }
        g.attributes.position.needsUpdate = true;
      }
    };
  })();

  // ---------- ترابي/رصيف تحت صف العمارات ----------
  (function dirtStrips() {
    var mat = new THREE.MeshLambertMaterial({ color: 0x9b8c72, map: groundMat.map });
    [[R + ROAD_EDGE + SW, R + 17.8], [R - 17.8, R - ROAD_EDGE - SW]].forEach(function (rg) {
      var g = new THREE.RingGeometry(rg[0], rg[1], 160, 1);
      g.rotateX(-Math.PI / 2);
      var mesh = new THREE.Mesh(g, mat);
      mesh.position.y = -0.02;
      mesh.frustumCulled = false;
      world.add(mesh);
    });
  })();

  // ---------- آثار الكاوتش ----------
  var marks = (function () {
    var N = 460;
    var geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    var mat = new THREE.MeshBasicMaterial({ color: 0x15171b, transparent: true, opacity: 0.30, depthWrite: false });
    var inst = new THREE.InstancedMesh(geo, mat, N);
    inst.frustumCulled = false;
    inst.count = 0;
    scene.add(inst);
    var idx = 0, used = 0;
    var M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), AY = new THREE.Vector3(0, 1, 0);
    function put(x, z, yaw, w, len) {
      P.set(x, 0.03, z); Q.setFromAxisAngle(AY, yaw); SC.set(w, 1, len);
      M4.compose(P, Q, SC); inst.setMatrixAt(idx, M4);
      idx = (idx + 1) % N; used = Math.min(used + 1, N); inst.count = used;
      inst.instanceMatrix.needsUpdate = true;
    }
    function clear() { idx = 0; used = 0; inst.count = 0; inst.instanceMatrix.needsUpdate = true; }
    return { put: put, clear: clear };
  })();
  window.__marksClear = marks.clear;

  // ---------- خطوط السرعة ----------
  var speedFx = (function () {
    var n = 44, pos = new Float32Array(n * 6), dat = [];
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var m = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: true, depthWrite: false, fog: false });
    var ls = new THREE.LineSegments(g, m);
    ls.frustumCulled = false; ls.renderOrder = 9; ls.visible = false;
    scene.add(ls);
    for (var i = 0; i < n; i++) dat.push({ r: 2.4 + Math.random() * 5.5, th: Math.random() * TAU, z: -6 - Math.random() * 26, l: 1.5 + Math.random() * 2.6 });
    return {
      update: function (dt, spd, cam) {
        var k = clamp((spd - 24) / 34, 0, 1);
        m.opacity = k * 0.30;
        ls.visible = k > 0.03;
        if (!ls.visible) return;
        ls.position.copy(cam.position);
        ls.quaternion.copy(cam.quaternion);
        for (var i2 = 0; i2 < n; i2++) {
          var d = dat[i2];
          d.z += (spd * 0.85 + 16) * dt * 1.5;
          if (d.z > -1.2) { d.z = -30 - Math.random() * 10; d.r = 2.4 + Math.random() * 5.5; d.th = Math.random() * TAU; }
          var x = Math.cos(d.th) * d.r, y = clamp(Math.sin(d.th) * d.r * 0.55, -3.2, 0.45);
          pos[i2 * 6] = x; pos[i2 * 6 + 1] = y; pos[i2 * 6 + 2] = d.z;
          pos[i2 * 6 + 3] = x; pos[i2 * 6 + 4] = y; pos[i2 * 6 + 5] = d.z - d.l;
        }
        g.attributes.position.needsUpdate = true;
      }
    };
  })();

  // ---------- نخيل ----------
  // مقطع الطريق الزراعي: حارات ضيقة، حقول وزرع وشجر — من غير شجر على الطريق السريع
  var AGRI_A0 = 2.05, AGRI_A1 = 2.72;   // (اتعرّفت فوق مع bandEdgeAt — ده تكرار مقصود يحافظ على نفس القيم)
  function inAgri(a, m) {
    var d = ((a - AGRI_A0 + Math.PI * 3) % TAU);
    return d < (AGRI_A1 - AGRI_A0) + (m || 0) / R;
  }
  // نخلة مرسومة بالكانفس: جذع حلقات + ٩ سعفات مايلة + بلح
  function makePalmTex() {
    var W = 384, H = 512, cv = makeCanvas(W, H), c = cv.getContext('2d');
    var cx = W * 0.5, base = H - 4, topY = H * 0.315, topX = cx + 12;
    // الجذع
    for (var y = base; y > topY; y -= 3) {
      var t = (base - y) / (base - topY);
      var w = 30 * (1 - 0.42 * t) * (1 + 0.06 * Math.sin(t * 46));
      var xx = cx + 12 * t * t;
      var g = c.createLinearGradient(xx - w / 2, 0, xx + w / 2, 0);
      g.addColorStop(0, '#4a3520'); g.addColorStop(0.42, '#96754a'); g.addColorStop(1, '#3f2d1b');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(xx, y, w / 2, 5.2, 0, 0, Math.PI * 2); c.fill();
    }
    // سعفات
    function frond(ang, len, wid, c0, c1) {
      c.save(); c.translate(topX, topY); c.rotate(ang);
      var g = c.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, c0); g.addColorStop(0.72, c1); g.addColorStop(1, 'rgba(120,160,70,0.85)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(len * 0.5, -wid, len, wid * 0.42);
      c.quadraticCurveTo(len * 0.5, wid * 0.30, 0, 0);
      c.fill();
      c.strokeStyle = 'rgba(26,54,22,0.42)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -wid * 0.36, len, wid * 0.40); c.stroke();
      // تشريح السعفة
      c.strokeStyle = 'rgba(24,52,20,0.20)'; c.lineWidth = 1.2;
      for (var q = 0.18; q < 0.95; q += 0.10) {
        var px = len * q, py = -wid * 0.5 * (q * (1.4 - q));
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + len * 0.10, py + wid * 0.30); c.stroke();
      }
      c.restore();
    }
    var fan = [-2.62, -2.18, -1.78, -1.42, -1.05, -0.70, -0.34, 0.02, 0.36];
    for (var i = 0; i < fan.length; i++) {
      var mid = (i === 4);
      frond(fan[i], mid ? 168 : 150 - Math.abs(i - 4) * 9, mid ? 62 : 54, '#25501c', '#4e8a33');
    }
    // سعفات مايلة لتحت
    frond(0.62, 150, 58, '#1f4418', '#3f7629');
    frond(-2.92, 148, 58, '#1f4418', '#3f7629');
    // بلح
    c.fillStyle = '#b4762c';
    for (var d = 0; d < 9; d++) {
      var ax2 = topX - 16 + (d % 3) * 11, ay2 = topY + 24 + Math.floor(d / 3) * 12;
      c.beginPath(); c.arc(ax2, ay2, 5.2, 0, Math.PI * 2); c.fill();
    }
    var tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4;
    return { tex: tx, aspect: W / H };
  }
  function buildPalms() {
    var A = window.__TREE_ART;
    var palm = null;
    try { palm = makePalmTex(); } catch (e) { palm = null; }
    if (!palm && !A) return;
    var tex = palm ? palm.tex : new THREE.TextureLoader().load(A.src);
    tex.anisotropy = 4;
    if (palm) A = { aspect: palm.aspect };
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.38, depthWrite: true, fog: true });
    var H = 13.5;
    // نخل على حافة الحقول (١٥-٤٢ متر) وصف بعيد للعمق (٦٠-٩٥ متر)، في المقطع الزراعي بس
    var n = 190;
    for (var i = 0; i < n; i++) {
      var a = AGRI_A0 + Math.random() * (AGRI_A1 - AGRI_A0);
      var sd = i % 2 ? 1 : -1;
      var far = i > 130;
      var rad = far ? R + sd * (BARR_R + 34 + Math.random() * 34) : R + sd * (BARR_R + 2.6 + Math.random() * 17);
      var hh = H * rand(0.8, 1.25);
      var sp = new THREE.Sprite(mat);
      sp.center.set(0.5, 0.02);
      sp.scale.set(hh * A.aspect, hh, 1);
      sp.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      world.add(sp);
    }
  }
  buildPalms();
  // ---------- حقول زراعية على جانبي المقطع الزراعي ----------
  (function buildFields() {
    var S = 128, cv = makeCanvas(S, S), x = cv.getContext('2d');
    x.fillStyle = '#5b6b40'; x.fillRect(0, 0, S, S);
    for (var i = 0; i < 900; i++) {
      var v = 0.75 + Math.random() * 0.5;
      x.fillStyle = 'rgba(' + Math.round(96 * v) + ',' + Math.round(116 * v) + ',' + Math.round(70 * v) + ',.9)';
      x.fillRect(Math.random() * S, Math.random() * S, rand(2, 7), rand(2, 5));
    }
    // خطوط زرع
    for (var r = 0; r < 16; r++) {
      x.fillStyle = 'rgba(38,64,22,.42)'; x.fillRect(0, r * 8 + 2, S, 3);
    }
    var t2 = new THREE.CanvasTexture(cv); t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(22, 22);
    var fmat = new THREE.MeshLambertMaterial({ map: t2 });
    var _fT = gsColor('grassTint'); if (_fT && _fT.toLowerCase() !== '#ffffff') { try { fmat.color.set(_fT); } catch (e) {} }
    [1, -1].forEach(function (sd) {
      var r0 = R + sd * 25, r1 = R + sd * 78;
      var g = ringGeometry(Math.min(r0, r1), Math.max(r0, r1), 90, 6, 0.04);
      var mesh = new THREE.Mesh(g, fmat);
      // قص الشكل على المقطع الزراعي بس
      var pos = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv;
      mesh.geometry = g;
      var a0 = AGRI_A0, a1 = AGRI_A1;
      var geoSeg = ringGeometry(Math.min(r0, r1), Math.max(r0, r1), 40, 6, 0.04);
      mesh.geometry.dispose();
      var m2 = new THREE.Mesh(geoSeg, fmat);
      m2.rotation.y = 0;
      // بلاطة مقصوصة: نعمل حلقة كاملة ونحرّكها بزاوية البداية
      m2.geometry = ringGeometry(Math.min(r0, r1), Math.max(r0, r1), 40, 6, 0.04);
      world.add(m2);
      m2.visible = false;   // (تحت: نسخة مقطوعة صح)
    });
    // نسخة مقطوعة بالزاوية: نستخدم حلقة كاملة ونلفّها ونقصّ بالـtheta عبر هندسة مخصّصة
    function ringArc(rIn, rOut, a0, a1, segs) {
      var g = new THREE.BufferGeometry();
      var pos2 = [], uv2 = [], nor2 = [], idx2 = [];
      for (var i2 = 0; i2 <= segs; i2++) {
        var a = a0 + (a1 - a0) * i2 / segs, c = Math.cos(a), s2 = Math.sin(a);
        pos2.push(c * rIn, 0.04, s2 * rIn); uv2.push(i2 / segs * 6, 0); nor2.push(0, 1, 0);
        pos2.push(c * rOut, 0.04, s2 * rOut); uv2.push(i2 / segs * 6, 6); nor2.push(0, 1, 0);
      }
      for (var k2 = 0; k2 < segs; k2++) {
        var a3 = k2 * 2, b3 = k2 * 2 + 1, c3 = k2 * 2 + 2, d3 = k2 * 2 + 3;
        idx2.push(a3, d3, b3, a3, c3, d3);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv2, 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor2, 3));
      g.setIndex(idx2);
      return g;
    }
    // شريط ترابي بين السور والحقل
    var dcv = makeCanvas(64, 64), dc = dcv.getContext('2d');
    dc.fillStyle = '#96876f'; dc.fillRect(0, 0, 64, 64);
    for (var di = 0; di < 620; di++) {
      var dv = 0.55 + Math.random() * 0.9;
      dc.fillStyle = 'rgba(' + Math.round(132 * dv) + ',' + Math.round(108 * dv) + ',' + Math.round(74 * dv) + ',.9)';
      dc.fillRect(Math.random() * 64, Math.random() * 64, rand(1, 5), rand(1, 4));
    }
    for (var dj = 0; dj < 9; dj++) {
      dc.fillStyle = 'rgba(74,62,44,.35)'; dc.fillRect(0, dj * 7 + 3, 64, 1.4);
    }
    for (var dk = 0; dk < 26; dk++) {
      dc.fillStyle = 'rgba(196,188,170,.55)';
      dc.beginPath(); dc.arc(Math.random() * 64, Math.random() * 64, rand(0.7, 1.7), 0, 6.3); dc.fill();
    }
    var dt = new THREE.CanvasTexture(dcv); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(20, 20);
    var dmat = new THREE.MeshLambertMaterial({ map: dt });
    [1, -1].forEach(function (sd) {
      var d0 = R + sd * (BARR_R + 0.45), d1 = R + sd * (BARR_R + 3.1);
      var dd = new THREE.Mesh(ringArc(Math.min(d0, d1), Math.max(d0, d1), AGRI_A0, AGRI_A1, 60), dmat);
      dd.position.y = 0.03; world.add(dd);
    });
    [1, -1].forEach(function (sd) {
      // نجيل حوالين الطريق كله (مش المقطع الزراعي بس) — الأرض البيضا اختفت من جنب الحاجز
      var rIn = R + sd * (BARR_R + 0.30), rOut = R + sd * (BARR_R + 82);
      var mesh = new THREE.Mesh(ringGeometry(Math.min(rIn, rOut), Math.max(rIn, rOut), 200, 26, 0.02), fmat);
      mesh.receiveShadow = true;
      world.add(mesh);
    });
  })();

  // ---------- سور زراعي (قوائم خشب + عارضتين) على المقطع الزراعي ----------
  (function buildFarmFence() {
    var SPAN = 6.0;                                   // المسافة بين القوائم
    var a0 = AGRI_A0 + 0.004, a1 = AGRI_A1 - 0.004;
    var nPer = Math.max(2, Math.round((a1 - a0) * R / SPAN));
    var total = nPer * 2;
    var postMat = new THREE.MeshLambertMaterial({ color: 0x8a6a45 });
    var railMat = new THREE.MeshLambertMaterial({ color: 0xa2825a });
    var posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 1.3, 0.13), postMat, total);
    var rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), railMat, total * 2);
    var dummy = new THREE.Object3D(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
    var ri = 0;
    for (var si = 0; si < 2; si++) {
      var sd = si ? 1 : -1, rad = R + sd * (BARR_R + 3.3);
      for (var k = 0; k < nPer; k++) {
        var aa = a0 + (a1 - a0) * k / (nPer - 1);
        var cx = Math.cos(aa) * rad, cz = Math.sin(aa) * rad;
        dummy.position.set(cx, 0.65, cz); dummy.rotation.set(0, -aa, 0); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix(); posts.setMatrixAt(si * nPer + k, dummy.matrix);
        if (k < nPer - 1) {
          var ab = a0 + (a1 - a0) * (k + 1) / (nPer - 1);
          p1.set(cx, 0, cz); p2.set(Math.cos(ab) * rad, 0, Math.sin(ab) * rad);
          var len = p1.distanceTo(p2);
          for (var li = 0; li < 2; li++) {
            var hy = li ? 1.05 : 0.55;
            dummy.position.set((p1.x + p2.x) / 2, hy, (p1.z + p2.z) / 2);
            dummy.lookAt(p2.x, hy, p2.z);
            dummy.scale.set(1, 1, len);
            dummy.updateMatrix(); rails.setMatrixAt(ri++, dummy.matrix);
          }
        }
      }
    }
    posts.count = total; rails.count = ri;
    posts.castShadow = true; rails.castShadow = false;
    world.add(posts); world.add(rails);
  })();

  // ---------- أعمدة نور ----------
  function buildLamps() {
    var n = 120;
    // ٣ موديلات مختلفة: عامود مستقيم براس مايل، عامود رفيع بذراع طويل، عامود قصير
    var poleGeo = new THREE.CylinderGeometry(0.11, 0.20, 1, 10);
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
    var baseGeo = new THREE.CylinderGeometry(0.30, 0.40, 0.55, 10);
    var baseMat = new THREE.MeshLambertMaterial({ color: 0x6f7479 });
    // ذراع منحني حقيقي (تيوب على منحنى)
    var curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0),
      new THREE.Vector3(0.12, 0.62, 0),
      new THREE.Vector3(0.62, 1.05, 0),
      new THREE.Vector3(1.22, 1.20, 0),
      new THREE.Vector3(1.85, 1.16, 0)
    ]);
    var armGeo = new THREE.TubeGeometry(curve, 14, 0.065, 6, false);
    var headGeo = new THREE.BoxGeometry(0.86, 0.15, 0.34);
    var headMat = new THREE.MeshLambertMaterial({ color: 0xcfd3d6, emissive: 0x3a2e14 });
    lampHeadMat = headMat;
    var capGeo = new THREE.BoxGeometry(0.9, 0.07, 0.38);
    var lensGeo = new THREE.PlaneGeometry(0.7, 0.26);
    var lensMat = new THREE.MeshBasicMaterial({ color: 0xffe2ad, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    lampLensMat = lensMat;

    var poles = new THREE.InstancedMesh(poleGeo, poleMat, n);
    poles.castShadow = true;
    var bases = new THREE.InstancedMesh(baseGeo, baseMat, n);
    var arms = new THREE.InstancedMesh(armGeo, poleMat, n);
    var heads = new THREE.InstancedMesh(headGeo, headMat, n);
    var caps = new THREE.InstancedMesh(capGeo, poleMat, n);
    var lenses = new THREE.InstancedMesh(lensGeo, lensMat, n);

    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    var ax = new THREE.Vector3(0, 1, 0);
    var v3 = new THREE.Vector3();
    var headPos = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU + 0.013;
      var outer = i % 2 === 0;
      var rad = outer ? R + ROAD_W / 2 + 1.35 : R - ROAD_W / 2 - 1.35;
      var dirIn = outer ? -1 : 1;
      var hh = outer ? (9.4 + (i % 3) * 0.7) : (8.6 + (i % 3) * 0.55);
      var sc = 0.94 + (i % 4) * 0.045;
      var cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      var th = Math.atan2(-dirIn * Math.sin(a), dirIn * Math.cos(a));

      // القاعدة
      p.set(cx, 0.27, cz); q.setFromAxisAngle(ax, -a); s.set(1, 1, 1);
      m.compose(p, q, s); bases.setMatrixAt(i, m);
      // العامود
      p.set(cx, hh * sc * 0.5, cz); s.set(1, hh * sc, 1);
      m.compose(p, q, s); poles.setMatrixAt(i, m);
      // الذراع المنحني من قمة العامود
      p.set(cx, hh * sc, cz); q.setFromAxisAngle(ax, th); s.set(sc, sc, sc);
      m.compose(p, q, s); arms.setMatrixAt(i, m);
      // الراس عند نهاية الذراع
      v3.set(1.85, 1.16, 0).applyAxisAngle(ax, th);
      var hx = cx + v3.x * sc, hy = hh * sc + v3.y * sc, hz = cz + v3.z * sc;
      headPos.push([hx, hy, hz]);
      p.set(hx, hy, hz); q.setFromAxisAngle(ax, th);
      s.set(1, 1, 1); m.compose(p, q, s); heads.setMatrixAt(i, m);
      p.set(hx, hy + 0.11, hz); s.set(1, 1, 1);
      m.compose(p, q, s); caps.setMatrixAt(i, m);
      // العدسة تحت الراس
      p.set(hx, hy - 0.085, hz);
      var e2 = new THREE.Euler(-Math.PI / 2, 0, 0);
      q.setFromEuler(e2);
      var qy = new THREE.Quaternion().setFromAxisAngle(ax, th);
      q.premultiply(qy);
      s.set(1, 1, 1); m.compose(p, q, s); lenses.setMatrixAt(i, m);
    }
    [poles, bases, arms, heads, caps, lenses].forEach(function (o) {
      o.frustumCulled = false; world.add(o);
    });

    var poolTex = (function () {
      var cv = makeCanvas(128, 128), x = cv.getContext('2d');
      var g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,214,140,0.85)');
      g.addColorStop(0.45, 'rgba(255,198,120,0.34)');
      g.addColorStop(1, 'rgba(255,190,110,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      var t2 = new THREE.CanvasTexture(cv); t2.anisotropy = 2; return t2;
    })();
    var poolGeo = new THREE.PlaneGeometry(1, 1);
    poolGeo.rotateX(-Math.PI / 2);
    var poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    var pools = new THREE.InstancedMesh(poolGeo, poolMat, n);
    for (var q2 = 0; q2 < n; q2++) {
      var hp = headPos[q2];
      p.set(hp[0], 0.09, hp[2]);
      q.setFromAxisAngle(ax, 0); s.set(15, 1, 15);
      m.compose(p, q, s); pools.setMatrixAt(q2, m);
    }
    pools.frustumCulled = false;
    world.add(pools);
    nightGlow.push({ mesh: pools, mat: poolMat, op: 0.55 });
    nightGlow.push({ mesh: lenses, mat: lensMat, op: 0.95 });
  }
  buildLamps();

  // ---------- أفق بعيد من صور العمارات ----------
  (function farCity() {
    var A = window.__BUILDINGS || [];
    if (!A.length) return;
    var geo = new THREE.PlaneGeometry(1, 1);
    var ax = new THREE.Vector3(0, 1, 0);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    var rings = [{ n: 95, lo: 55, hi: 90, h0: 14, h1: 24 }, { n: 110, lo: 130, hi: 260, h0: 22, h1: 34 }, { n: 170, lo: 300, hi: 620, h0: 20, h1: 46 }];
    A.forEach(function (b, ti) {
      var tex = new THREE.TextureLoader().load(b.src);
      tex.anisotropy = 2;
      var mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, color: 0xffffff });
      var mine = [];
      rings.forEach(function (ring) {
        for (var i2 = ti; i2 < ring.n; i2 += A.length) {
          var a = (i2 / ring.n) * TAU + rand(-0.012, 0.012);
          var outer = (i2 % 2 === 0);
          var rad = outer ? R + rand(ring.lo, ring.hi) : R - rand(ring.lo, ring.hi);
          mine.push({ a: a, rad: rad, h: rand(ring.h0, ring.h1) });
        }
      });
      var inst = new THREE.InstancedMesh(geo, mat, mine.length);
      mine.forEach(function (s2, k) {
        var wdt = s2.h * b.aspect * (s2.rad > R + 100 || s2.rad < R - 100 ? 1.55 : 1.12);
        p.set(Math.cos(s2.a) * s2.rad, s2.h / 2 - 0.35, Math.sin(s2.a) * s2.rad);
        var th = s2.rad > R ? Math.atan2(-Math.cos(s2.a), -Math.sin(s2.a)) : Math.atan2(Math.cos(s2.a), Math.sin(s2.a));
        q.setFromAxisAngle(ax, th);
        sc.set(wdt, s2.h, 1);
        m.compose(p, q, sc); inst.setMatrixAt(k, m);
        var v = 0.93 + Math.random() * 0.12;
        col.setRGB(v, v, v * 0.99); inst.setColorAt(k, col);
      });
      inst.frustumCulled = false;
      world.add(inst);
    });
  })();

  // ---------- لافتات على الجانبين ----------
  (function signs() {
    var words = ['بنزين', 'كشري', 'إسماعيلية', 'صيدلية', 'مخبز', 'غيار زيت'];
    var cols = ['#1f6f3f', '#b23a2c', '#1c5fa8', '#f2b705', '#5a3f8f', '#2a8f8f'];
    var dists = ['٥٠٠ م', '١ كم', '٢ كم', '٨٠٠ م', '٣٠٠ م', '١.٥ كم'];
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
    var frameMat = new THREE.MeshLambertMaterial({ color: 0x4c5157 });
    var collarMat = new THREE.MeshLambertMaterial({ color: 0x7c8187 });
    for (var i = 0; i < 24; i++) {
      var a = (i / 24) * TAU + 0.05;
      // مفيش لوحات قدام المعرض ولا وهي واقفة في ماية النيل
      if (nearGarage(a) || inNile(a, 12) || nearToll(a, 70)) continue;
      var rad = R + ROAD_W / 2 + 2.9;
      var cv = makeCanvas(384, 192), x = cv.getContext('2d');
      var col = cols[i % cols.length];
      var g2 = x.createLinearGradient(0, 0, 0, 192);
      g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0.35)');
      x.fillStyle = col; x.fillRect(0, 0, 384, 192);
      x.fillStyle = g2; x.globalAlpha = 0.55; x.fillRect(0, 0, 384, 192); x.globalAlpha = 1;
      x.strokeStyle = '#e9e6df'; x.lineWidth = 7; x.strokeRect(10, 10, 364, 172);
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.strokeRect(4, 4, 376, 184);
      x.fillStyle = '#fff'; x.font = 'bold 74px "Segoe UI",Tahoma,sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(words[i % words.length], 192, 84);
      // شريط مسافة تحت
      x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(24, 132, 336, 40);
      x.fillStyle = '#20242a'; x.font = 'bold 30px "Segoe UI",Tahoma,sans-serif';
      x.fillText('على بعد ' + dists[i % dists.length], 192, 152);
      var tex2 = new THREE.CanvasTexture(cv); tex2.anisotropy = 4;
      var board = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 3.75),
        new THREE.MeshLambertMaterial({ map: tex2, side: THREE.DoubleSide }));
      var gy = 5.4, ca = Math.cos(a), sa2 = Math.sin(a), ta = a + Math.PI / 2;
      board.position.set(ca * rad, gy, sa2 * rad);
      board.lookAt(0, gy, 0);
      world.add(board);
      var frame = new THREE.Mesh(new THREE.BoxGeometry(7.85, 4.1, 0.16), frameMat);
      frame.position.set(ca * (rad + 0.1), gy, sa2 * (rad + 0.1));
      frame.lookAt(0, gy, 0);
      world.add(frame);
      for (var k = -1; k <= 1; k += 2) {
        var px2 = ca * rad + Math.cos(ta) * 2.7 * k, pz2 = sa2 * rad + Math.sin(ta) * 2.7 * k;
        var pl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, gy, 8), poleMat);
        pl.position.set(px2, gy / 2, pz2);
        world.add(pl);
        var col2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.62), collarMat);
        col2.position.set(px2, 0.45, pz2);
        col2.lookAt(0, 0.45, 0);
        world.add(col2);
      }
    }
  })();


  // ============================================================
  //  عربيات Sprites — فن من عندنا (٢D billboards زي الأصل)
  // ============================================================
  // ---------- ظل تلامس (بلوب) تحت كل عربية ----------
  var shadowTex = (function () {
    var S = 128, cv = makeCanvas(S, S), x = cv.getContext('2d');
    var g = x.createRadialGradient(S / 2, S / 2, S * 0.06, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.92)');
    g.addColorStop(0.34, 'rgba(0,0,0,0.78)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.85, 'rgba(0,0,0,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    var t2 = new THREE.CanvasTexture(cv); t2.anisotropy = 2; return t2;
  })();
  var shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.74 });
  var shadowGeo = new THREE.PlaneGeometry(1, 1);
  function makeCarShadow(w, l) {
    var m = new THREE.Mesh(shadowGeo, shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w * 1.32, l * 0.72, 1);
    m.renderOrder = 1;
    m.frustumCulled = false;
    return m;   // الظل بيتضاف جوه جروب العربية نفسها: صفر إزاحة في العالم
  }
  var playerShadow = null;

  var CAR_ART = {
    sedan:     { body: '#c9d2da', dark: '#8b959e', roof: '#eef3f7', glass: '#243441', stripe: null, tall: 0, w: 2.25, h: 1.58, wheels: 2 },
    taxi:      { body: '#f6f7f4', dark: '#b9bdb6', roof: '#ffffff', glass: '#26343f', stripe: '#f2b705', tall: 0.06, w: 2.2, h: 1.6, wheels: 2, sign: true },
    microbus:  { body: '#eef1f3', dark: '#adb5bb', roof: '#ffffff', glass: '#22303c', stripe: '#2f6fb5', tall: 0.55, w: 2.45, h: 2.5, wheels: 2 },
    truck:     { body: '#dfe3e6', dark: '#828b92', roof: '#cfd5da', glass: '#1f2a33', stripe: '#c4453a', tall: 0.9, w: 2.8, h: 3.5, wheels: 4 },
    suv:       { body: '#33414d', dark: '#151d24', roof: '#42525f', glass: '#131d25', stripe: null, tall: 0.22, w: 2.3, h: 1.9, wheels: 2 },
    hatchback: { body: '#c0392b', dark: '#7d241b', roof: '#d14b3c', glass: '#22303c', stripe: null, tall: 0, w: 2.1, h: 1.5, wheels: 2 },
    police:    { body: '#f4f6f8', dark: '#b6bdc3', roof: '#ffffff', glass: '#22303c', stripe: '#1f4e9c', tall: 0.04, w: 2.2, h: 1.6, wheels: 2, bar: true }
  };
  var carTexCache = {};
  var ART_TEX = {};
  function artTexture(kind) {
    var A = (window.__TRAFFIC_ART || {})[kind];
    if (!A) return null;
    if (ART_TEX[kind]) return ART_TEX[kind];
    var img = new Image();
    var tex = new THREE.Texture(img);
    tex.anisotropy = 2;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    img.onload = function () { tex.needsUpdate = true; };
    img.src = A.src;
    ART_TEX[kind] = tex;
    return tex;
  }

  function rr(x, a, b, w, h, r) {
    x.beginPath();
    x.moveTo(a + r, b);
    x.arcTo(a + w, b, a + w, b + h, r);
    x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r);
    x.arcTo(a, b, a + w, b, r);
    x.closePath();
  }

  function carTexture(kind, view) {
    var at = artTexture(kind);
    if (at) return at;
    var key = kind + '_' + view;
    if (carTexCache[key]) return carTexCache[key];
    var A = CAR_ART[kind] || CAR_ART.sedan;
    var W = 512, H = 340, cv = makeCanvas(W, H), x = cv.getContext('2d');
    var rear = view === 'rear';

    var bw = 0.90 * W, bx = (W - bw) / 2;
    var bodyTop = H * (0.40 - A.tall * 0.22);
    var bodyBot = H * 0.86;
    var bodyH = bodyBot - bodyTop;

    // عجل
    x.fillStyle = '#15171a';
    var tw = bw * 0.17, th = H * 0.17;
    rr(x, bx - tw * 0.35, bodyBot - th * 0.72, tw, th, tw * 0.28); x.fill();
    rr(x, bx + bw - tw * 0.65, bodyBot - th * 0.72, tw, th, tw * 0.28); x.fill();

    // كابينة/سقف
    var cw = bw * 0.80, cx = (W - cw) / 2, cTop = bodyTop - bodyH * (0.55 + A.tall * 0.5);
    var gRoof = x.createLinearGradient(0, cTop, 0, bodyTop);
    gRoof.addColorStop(0, A.roof); gRoof.addColorStop(1, A.dark);
    x.fillStyle = gRoof;
    x.beginPath();
    x.moveTo(cx + cw * 0.08, cTop);
    x.lineTo(cx + cw * 0.92, cTop);
    x.lineTo(cx + cw, bodyTop + 2);
    x.lineTo(cx, bodyTop + 2);
    x.closePath(); x.fill();

    // جسم
    var gBody = x.createLinearGradient(0, bodyTop, 0, bodyBot);
    gBody.addColorStop(0, A.roof);
    gBody.addColorStop(0.42, A.body);
    gBody.addColorStop(1, A.dark);
    x.fillStyle = gBody;
    rr(x, bx, bodyTop, bw, bodyH, 16); x.fill();

    // خط جانبي/شريط
    if (A.stripe) {
      x.fillStyle = A.stripe;
      x.fillRect(bx + 4, bodyTop + bodyH * 0.42, bw - 8, bodyH * 0.11);
    }

    // إزاز
    var gw = cw * 0.74, gh = (bodyTop - cTop) * 0.62, gx = (W - gw) / 2, gy = cTop + (bodyTop - cTop) * 0.16;
    var gGlass = x.createLinearGradient(gx, gy, gx + gw * 0.6, gy + gh);
    gGlass.addColorStop(0, '#6f8ba6'); gGlass.addColorStop(0.35, A.glass); gGlass.addColorStop(1, '#101a22');
    x.fillStyle = gGlass;
    rr(x, gx, gy, gw, gh, 8); x.fill();
    // انعكاس
    x.globalAlpha = 0.5;
    x.fillStyle = '#dfeaf4';
    x.beginPath(); x.moveTo(gx + gw * 0.06, gy + gh); x.lineTo(gx + gw * 0.34, gy); x.lineTo(gx + gw * 0.5, gy); x.lineTo(gx + gw * 0.2, gy + gh); x.closePath(); x.fill();
    x.globalAlpha = 1;

    // فوانيس
    var lw = bw * 0.2, lh = bodyH * 0.19, ly = bodyTop + bodyH * 0.34;
    if (rear) {
      x.save();
      x.shadowColor = 'rgba(255,40,30,.9)'; x.shadowBlur = 26;
      x.fillStyle = '#e8342a';
      rr(x, bx + bw * 0.06, ly, lw, lh, 6); x.fill();
      rr(x, bx + bw * 0.94 - lw, ly, lw, lh, 6); x.fill();
      x.restore();
      x.fillStyle = 'rgba(255,220,200,.75)';
      rr(x, bx + bw * 0.09, ly + lh * 0.22, lw * 0.5, lh * 0.3, 4); x.fill();
      rr(x, bx + bw * 0.91 - lw * 0.5, ly + lh * 0.22, lw * 0.5, lh * 0.3, 4); x.fill();
    } else {
      x.save();
      x.shadowColor = 'rgba(255,240,190,.95)'; x.shadowBlur = 30;
      x.fillStyle = '#fff6d8';
      rr(x, bx + bw * 0.05, ly, lw, lh * 0.9, 7); x.fill();
      rr(x, bx + bw * 0.95 - lw, ly, lw, lh * 0.9, 7); x.fill();
      x.restore();
      x.fillStyle = '#1c1f22';
      rr(x, bx + bw * 0.3, ly + lh * 0.1, bw * 0.4, lh * 0.62, 6); x.fill();
    }

    // أكصدام
    x.fillStyle = 'rgba(20,24,28,.55)';
    rr(x, bx + 6, bodyBot - bodyH * 0.20, bw - 12, bodyH * 0.18, 8); x.fill();

    // نمرة
    if (rear) {
      x.fillStyle = '#f2f2ee';
      rr(x, W / 2 - bw * 0.11, bodyBot - bodyH * 0.19, bw * 0.22, bodyH * 0.1, 4); x.fill();
      x.fillStyle = '#5a6068';
      x.fillRect(W / 2 - bw * 0.07, bodyBot - bodyH * 0.145, bw * 0.14, 3);
    }

    // تظليل تحت الجسم
    var gUnder = x.createLinearGradient(0, bodyBot - bodyH * 0.3, 0, bodyBot);
    gUnder.addColorStop(0, 'rgba(0,0,0,0)'); gUnder.addColorStop(1, 'rgba(0,0,0,.42)');
    x.fillStyle = gUnder;
    rr(x, bx, bodyBot - bodyH * 0.3, bw, bodyH * 0.3, 10); x.fill();

    // حواف جانبية غامقة
    var gEdge = x.createLinearGradient(bx, 0, bx + bw, 0);
    gEdge.addColorStop(0, 'rgba(0,0,0,.30)'); gEdge.addColorStop(0.16, 'rgba(0,0,0,0)');
    gEdge.addColorStop(0.84, 'rgba(0,0,0,0)'); gEdge.addColorStop(1, 'rgba(0,0,0,.34)');
    x.fillStyle = gEdge;
    rr(x, bx, bodyTop, bw, bodyH, 16); x.fill();

    // لمعة السقف
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(cx + cw * 0.12, cTop + 3); x.lineTo(cx + cw * 0.88, cTop + 3); x.stroke();

    // تاكسي/شرطة
    if (A.sign) {
      x.fillStyle = '#111'; rr(x, W / 2 - 26, cTop - 26, 52, 22, 5); x.fill();
      x.fillStyle = '#ffd23f'; x.fillRect(W / 2 - 20, cTop - 21, 40, 12);
    }
    if (A.bar) {
      x.fillStyle = '#1f4e9c'; rr(x, W / 2 - 54, cTop - 20, 44, 16, 4); x.fill();
      x.fillStyle = '#c0392b'; rr(x, W / 2 + 10, cTop - 20, 44, 16, 4); x.fill();
    }

    var t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    t.needsUpdate = true;
    carTexCache[key] = t;
    return t;
  }

  // مقاسات واقعية بالمتر: [العرض، الارتفاع]
  var KIND_DIM = {
    moto: [1.00, 1.47], moto2: [1.00, 1.47], moto_sport: [1.06, 1.42], scooter: [0.85, 1.38],
    tuktuk: [1.65, 1.66], bajaj: [1.59, 1.61],
    fiat128: [1.83, 1.35], beetle: [1.91, 1.41], verna: [2.08, 1.41], verna_white: [2.08, 1.41], verna_black: [2.08, 1.41],
    porsche: [2.19, 1.23], u9: [2.36, 1.52], cyber: [2.38, 1.69], byd_f3: [1.82, 1.46], tesla: [2.14, 1.44],
    van_suz: [1.91, 1.80], van_blue: [2.27, 2.04], pickup: [2.24, 1.79], microbus: [2.36, 2.38], truck: [2.95, 3.28],
    sedan: [2.12, 1.41], taxi: [2.08, 1.42], suv: [2.24, 1.66], hatchback: [1.95, 1.35], police: [2.12, 1.42]
  };
  var CAR_VIS = 0.88;   // مقياس شكل العربية على الشاشة (بيبو: صغّر شكل العربيات)
  function dimOf(kind) { return KIND_DIM[kind] || [1.8, 1.5]; }

  // نسبة الصورة بتحكم الشكل: بنحافظ على نسبة أبعاد الفن بدل ما نمدد السبرايت
  function fitAspectNow(sp, w, h, a) {
    if (!(a > 0.2 && a < 6) || !(w > 0) || !(h > 0)) return false;
    var A = w * h, nw = Math.sqrt(A * a), nh = nw / a;
    sp.scale.set(nw, nh, 1); return true;
  }
  var _bakeCache = {};
  function bakeCarShadow(map) {
    try {
      if (!map) return null;
      if (map.__baked) return map;
      if (_bakeCache[map.uuid]) return _bakeCache[map.uuid];
      var im = map.image;
      if (!im || !im.width || !im.height) return null;
      var W = im.width, H = im.height, band = Math.max(6, Math.round(H * 0.11));
      var cv = makeCanvas(W, H + band), x = cv.getContext('2d');
      x.clearRect(0, 0, W, H + band);
      x.drawImage(im, 0, 0, W, H);
      var R = W * 0.5;
      var g = x.createRadialGradient(W / 2, H, R * 0.08, W / 2, H, R);
      g.addColorStop(0, 'rgba(0,0,0,0.62)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, H - Math.round(band * 0.55), W, Math.round(band * 1.55));
      var t = new THREE.CanvasTexture(cv);
      t.flipY = map.flipY;
      try { t.encoding = map.encoding; } catch (e) {}
      t.anisotropy = map.anisotropy || 1;
      t.__baked = 1; t.__band = band; t.__baseH = H;
      _bakeCache[map.uuid] = t;
      return t;
    } catch (e) { return null; }
  }
  function spriteBaseAlign(sp, map) {
    try {
      if (map && map.__baked) { sp.center.set(0.5, map.__band / (map.__baseH + map.__band)); return true; }
      var im = map && map.image;
      if (!im || !im.width || !im.height) return false;
      var W = 128, H = 128, cv = makeCanvas(W, H), x = cv.getContext('2d');
      x.clearRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H);
      var d = x.getImageData(0, 0, W, H).data;
      var top = -1, bot = -1, lf = W, rt = -1, xx, yy, al;
      for (yy = 0; yy < H; yy++) for (xx = 0; xx < W; xx++) {
        al = d[(yy * W + xx) * 4 + 3];
        if (al > 40) { if (top < 0) top = yy; bot = yy; if (xx < lf) lf = xx; if (xx > rt) rt = xx; }
      }
      if (top < 0 || bot < 0) return false;
      var cx = ((lf + rt) / 2 + 0.5) / W;
      var by = (map.flipY === false) ? ((top + 1) / H) : (1 - (bot + 1) / H);
      sp.center.set(cx, by);
      return true;
    } catch (e) { return false; }
  }
  function fitLater(sp, w, h, map) {
    var tries = 0;
    var iv = setInterval(function () {
      var im = map && map.image;
      if (im && im.width) {
        if (sp.material && sp.material.map === map) {
          var b = bakeCarShadow(map);
          if (b && b !== map) { map = b; sp.material.map = b; sp.material.needsUpdate = true; im = b.image; }
        }
        if (fitAspectNow(sp, w, h, im.width / im.height)) { spriteBaseAlign(sp, map); clearInterval(iv); }
      }
      else if (++tries > 100) clearInterval(iv);
    }, 60);
  }
  function carSprite(kind, dir, len, wid) {
    var view = dir < 0 ? 'front' : 'rear';
    var ART = window.__TRAFFIC_ART || {};
    var key = (view === 'front' && ART[kind + '_f']) ? kind + '_f' : kind;
    var A = CAR_ART[kind] || CAR_ART.sedan;
    var mat = new THREE.SpriteMaterial({
      map: carTexture(key, view), transparent: true, alphaTest: 0.34,
      depthWrite: true, fog: true
    });
    var sp = new THREE.Sprite(mat);
    sp.center.set(0.5, 0);
    var P = ART[key];
    var DM = dimOf(kind);
    sp.scale.set(DM[0] * CAR_VIS, DM[1] * CAR_VIS, 1);
    fitLater(sp, DM[0] * CAR_VIS, DM[1] * CAR_VIS, mat.map);
    var g = new THREE.Group();
    g.add(sp);
    addShadow(g, len, wid);
    g.userData.sprite = sp;
    g.userData.kind = kind;
    g.userData.len = len;
    g.userData.wid = wid;
    return g;
  }

  // ============================================================
  //  موديلات العربيات (GLB مدمج)
  // ============================================================
  var MODELS = {};          // name -> {proto, len, wid, hgt, wheels:[names], frontPlusZ}
  var modelNames = ['sedan', 'taxi', 'van', 'suv', 'delivery', 'hatchback-sports', 'truck'];

  function b64buf(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }

  var manager = new THREE.LoadingManager();
  manager.setURLModifier(function (url) {
    if (/colormap/i.test(url)) return window.__COLORMAP;
    return url;
  });
  var gltfLoader = new THREE.GLTFLoader(manager);

  var loadTotal = modelNames.length, loadDone = 0;
  var loadWrap = document.getElementById('loadWrap');
  var loadBar = document.getElementById('loadBar');

  function prepModel(name, gltf) {
    var root = gltf.scene;
    var frontZ = 0, fc = 0, wheels = [];
    root.traverse(function (o) {
      if (/wheel-front/i.test(o.name)) { frontZ += o.position.z; fc++; }
      if (/^wheel/i.test(o.name)) wheels.push(o);
    });
    var frontPlusZ = fc ? frontZ / fc > 0 : true;

    var box = new THREE.Box3().setFromObject(root);
    var size = new THREE.Vector3(); box.getSize(size);
    var center = new THREE.Vector3(); box.getCenter(center);

    var rawLen = Math.max(size.z, 0.001);
    root.traverse(function (o) {
      if (o.isMesh) {
        o.frustumCulled = true;
        var m = o.material;
        if (m) {
          m.metalness = 0.05; m.roughness = 0.82;
          if (m.map) m.map.anisotropy = 4;
        }
      }
    });
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);

    MODELS[name] = {
      proto: root, rawLen: rawLen,
      w: size.x, h: size.y, len: size.z,
      off: { x: -center.x, y: -box.min.y, z: -center.z },
      wheels: wheels, frontPlusZ: frontPlusZ
    };
  }

  function makeCar(name, targetLen, tint) {
    var m = MODELS[name];
    if (!m) return null;
    var g = new THREE.Group();
    var inst = m.proto.clone(true);
    var s = targetLen / m.rawLen;
    inst.scale.set(s, s, s);
    inst.position.set(m.off.x * s, m.off.y * s, m.off.z * s);
    if (!m.frontPlusZ) inst.rotation.y = Math.PI;
    g.add(inst);
    if (tint) {
      inst.traverse(function (o) {
        if (o.isMesh && o.material) {
          var mm = o.material.clone();
          mm.color = new THREE.Color(tint);
          o.material = mm;
        }
      });
    }
    var wheels = [];
    inst.traverse(function (o) {
      if (/^wheel/i.test(o.name)) wheels.push(o);
      if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; }
    });
    g.userData.wheels = wheels;
    g.userData.len = m.len * s;
    g.userData.wid = m.w * s;
    return g;
  }

  // ظل بسيط تحت العربية
  var shadowTex = (function () {
    var S = 128, cv = makeCanvas(S, S), x = cv.getContext('2d');
    var g = x.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(0,0,0,.46)'); g.addColorStop(0.45, 'rgba(0,0,0,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    var t = new THREE.CanvasTexture(cv); return t;
  })();
  function addShadow(g, len, wid) {
    // كل عربية مرور بتاخد ظل تلامس حقيقي وقت الإنشاء — مكانها جوه جروب العربية نفسها
    try {
      var m = makeCarShadow(wid || 1.9, len || 4.4);
      m.scale.set((wid || 1.9) * 1.06, (len || 4.4) * 0.5, 1);   // ظل تلامس ملزوق تحت الكاوتش، مش بلوب طالع برّه العربية
      m.material = shadowMat.clone();
      m.material.opacity = 0.46;
      m.position.set(0, 0.05, 0);
      g.add(m);
      g.userData.shadow = m;
    } catch (e) {}
  }

  // ============================================================
  //  اللاعب
  // ============================================================
  var MAXSPD = 63, NITROSPD = 84, CAR_ACC = 1;
  // سرعة اللاعب على قد عربيته
  function refreshCarPerf() {
    var c = (typeof CAR_BY !== 'undefined' && CAR_BY && CAR_BY[PROG.car]) || null;
    var kmh = gsn('playerSpeedKmh', 0) > 0 ? gsn('playerSpeedKmh', 0) : ((c && c.spd) || 170);
    MAXSPD = kmh / 3.6;
    NITROSPD = MAXSPD * gsn('nitroSpeedMul', 1.32);
    CAR_ACC = (c && c.acc) || 1;
    return kmh;
  }
  var player = {
    a: 0.95, lat: 5, latV: 0, speed: 0, hp: 100, coins: 0, cash: 0,
    dist: 0, nitro: 1, lean: 0, bob: 0, dead: false, mesh: null, top: 0, score: 0, hpMax: 100,
    drifting: false, slip: 0, yaw: 0, markT: 0, sqT: 0, tickT: 0, pax: 0, fullNag: 0
  };

  function playerPose() {
    var a = player.a, r = R + player.lat;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  }

  // ============================================================
  //  المرور
  // ============================================================
  var traffic = [];
  var trafficGroup = new THREE.Group(); scene.add(trafficGroup);

  // سرعات المرور الحقيقية بالمتر/ثانية لكل نوع
  var TSPD = { microbus: [11, 17], tuktuk: [6, 10], bajaj: [6, 10], van_blue: [10, 15], van_suz: [10, 15],
    fiat128: [11, 17], verna: [13, 22], verna_white: [13, 22], verna_black: [13, 22], beetle: [11, 16],
    pickup: [9, 14], truck: [8, 12], moto: [9, 15], moto2: [9, 15], scooter: [7, 12], moto_sport: [16, 26],
    porsche: [20, 30], u9: [18, 26], cyber: [16, 24] };
  function playerDims() {
    var k = PROG.car || 'verna_white';
    var D = { moto: { len: 2.1, w: 0.9 }, moto2: { len: 2.1, w: 0.9 }, moto_sport: { len: 2.1, w: 0.85 },
      scooter: { len: 1.7, w: 0.75 }, tuktuk: { len: 2.6, w: 1.35 }, van_suz: { len: 3.6, w: 1.55 },
      microbus: { len: 4.9, w: 1.95 }, truck: { len: 6.4, w: 2.25 }, fiat128: { len: 3.9, w: 1.6 },
      verna_white: { len: 4.3, w: 1.72 }, byd_f3: { len: 4.4, w: 1.75 }, porsche: { len: 4.5, w: 1.9 },
      u9: { len: 4.6, w: 1.95 }, tesla: { len: 4.7, w: 1.9 }, cyber: { len: 5.4, w: 2.0 } };
    return D[k] || { len: 4.55, w: 1.9 };
  }
  var TRAFFIC_KINDS = [
    { n: 'microbus', len: 4.9, w: 1.95 },
    { n: 'microbus', len: 4.9, w: 1.95 },
    { n: 'microbus', len: 4.9, w: 1.95 },
    { n: 'microbus', len: 4.9, w: 1.95 },
    { n: 'microbus', len: 4.9, w: 1.95 },
    { n: 'tuktuk', len: 2.6, w: 1.35 },
    { n: 'tuktuk', len: 2.6, w: 1.35 },
    { n: 'tuktuk', len: 2.6, w: 1.35 },
    { n: 'tuktuk', len: 2.6, w: 1.35 },
    { n: 'tuktuk', len: 2.6, w: 1.35 },
    { n: 'van_blue', len: 4.8, w: 1.9 },
    { n: 'van_blue', len: 4.8, w: 1.9 },
    { n: 'van_blue', len: 4.8, w: 1.9 },
    { n: 'van_suz', len: 3.6, w: 1.55 },
    { n: 'van_suz', len: 3.6, w: 1.55 },
    { n: 'van_suz', len: 3.6, w: 1.55 },
    { n: 'fiat128', len: 3.9, w: 1.6 },
    { n: 'fiat128', len: 3.9, w: 1.6 },
    { n: 'fiat128', len: 3.9, w: 1.6 },
    { n: 'fiat128', len: 3.9, w: 1.6 },
    { n: 'fiat128', len: 3.9, w: 1.6 },
    { n: 'fiat128', len: 3.9, w: 1.6 },
    { n: 'verna', len: 4.3, w: 1.72 },
    { n: 'verna', len: 4.3, w: 1.72 },
    { n: 'verna', len: 4.3, w: 1.72 },
    { n: 'verna_white', len: 4.3, w: 1.72 },
    { n: 'verna_black', len: 4.3, w: 1.72 },
    { n: 'beetle', len: 4.1, w: 1.6 },
    { n: 'pickup', len: 5.3, w: 1.9 },
    { n: 'pickup', len: 5.3, w: 1.9 },
    { n: 'truck', len: 12.0, w: 2.55 },
    { n: 'moto', len: 2.1, w: 0.9 },
    { n: 'moto2', len: 2.1, w: 0.9 },
    { n: 'scooter', len: 1.9, w: 0.8 },
    { n: 'scooter', len: 1.9, w: 0.8 },
    { n: 'scooter', len: 1.9, w: 0.8 },
    { n: 'scooter', len: 1.9, w: 0.8 },
    { n: 'scooter', len: 1.9, w: 0.8 }
,
    { n: 'bajaj', len: 2.8, w: 1.35 },
    { n: 'bajaj', len: 2.8, w: 1.35 },
    { n: 'bajaj', len: 2.8, w: 1.35 },
    { n: 'bajaj', len: 2.8, w: 1.35 },
    { n: 'u9', len: 4.9, w: 2.03 },
    { n: 'porsche', len: 4.5, w: 1.85 },
    { n: 'cyber', len: 5.7, w: 2.0 },
    { n: 'moto_sport', len: 2.1, w: 0.85 }
  ];

  function spawnTraffic(t, first) {
    var kind = window.__forceKind ? { n: window.__forceKind, len: 4.5, w: 1.9 } : TRAFFIC_KINDS[randInt(0, TRAFFIC_KINDS.length - 1)];
    var dir = Math.random() < 0.5 ? 1 : -1;
    if (t.dirHint) { dir = t.dirHint; t.dirHint = 0; }
    // العربية الجاية في الوش لازم يكون ليها صورة وش، وإلا تبقى ماشية مع الاتجاه
    if (dir < 0 && !((window.__TRAFFIC_ART || {})[kind.n + '_f'])) dir = 1;
    if (t.mesh) { trafficGroup.remove(t.mesh); t.mesh = null; }
    var mesh = carSprite(kind.n, dir, kind.len, kind.w);
    t.mesh = mesh;
    t.len = kind.len; t.wid = kind.w; t.kindName = kind.n;
    trafficGroup.add(mesh);
    t.dir = dir;
    t.lat = dir > 0 ? -LANES[randInt(0, NLANE - 1)] : LANES[randInt(0, NLANE - 1)];
    t.station = false; t.stopT = 0; t.wrongWay = false;
    if (kind.n === 'microbus' && Math.random() < 0.75) t.station = true;
    // مفيش عربيات ماشية عكس الاتجاه: كل عربية في حاراتها الصح
    t.wrongWay = false;
    if (kind.n === 'truck') { t.lat = dir > 0 ? -LANES[4] : LANES[4]; }
    t.lane = t.lat;
    var sp2 = TSPD[kind.n] || [10, 22];
    t.baseSpd = rand(sp2[0], sp2[1]) * gsn('trafficSpeedMul', 1);
    t.spd = t.baseSpd;
    t.lcT = rand(2, 12);
    if (first === 2) {
      var offn = rand(0.012, 0.36) * (Math.random() < 0.72 ? 1 : -1);
      t.a = (player.a + offn + TAU) % TAU;
    } else if (first) {
      t.a = Math.random() * TAU;
    } else {
      var off = rand(0.05, 0.95) * (Math.random() < 0.62 ? 1 : -1);
      t.a = (player.a + off + TAU) % TAU;
    }
    t.spin = 0;
    if (t.mesh) t.mesh.userData.dir = t.dir;
    for (var tr = 0; tr < 12; tr++) {
      var clash = false;
      for (var kk = 0; kk < traffic.length; kk++) {
        var oo = traffic[kk];
        if (oo === t || !oo.mesh || oo.dir !== t.dir) continue;
        var dd2 = ((oo.a - t.a + Math.PI * 3) % TAU) - Math.PI;
        var gapM = Math.abs(dd2 * R);
        var need = Math.abs(oo.lat - t.lat) <= 1.85 ? 18 : 9;
        if (gapM < need) { clash = true; break; }
      }
      if (!clash) break;
      t.a = (player.a + rand(0.05, 0.95) * (Math.random() < 0.5 ? 1 : -1) + TAU) % TAU;
      t.lat = t.dir > 0 ? -LANES[randInt(0, NLANE - 1)] : LANES[randInt(0, NLANE - 1)];
      t.lane = t.lat;
    }
    return true;
  }

  function laneClear(t, nl) {
    for (var k = 0; k < traffic.length; k++) {
      var o = traffic[k];
      if (o === t || !o.mesh || o.dir !== t.dir) continue;
      if (Math.abs(o.lat - nl) > 2.2) continue;
      var dd = ((o.a - t.a + Math.PI * 3) % TAU) - Math.PI;
      if (Math.abs(dd * R) < (t.len + o.len) / 2 + 10) return false;
    }
    return true;
  }

  function separateTraffic() {
    var i, j, t, o, dl, dd, m, minGap, push, f, sgn;
    for (i = 0; i < traffic.length; i++) {
      t = traffic[i]; if (!t.mesh) continue;
      for (j = i + 1; j < traffic.length; j++) {
        o = traffic[j]; if (!o.mesh || o.dir !== t.dir) continue;
        dl = Math.abs(o.lat - t.lat);
        if (dl > 1.85) continue;
        dd = ((o.a - t.a + Math.PI * 3) % TAU) - Math.PI;
        sgn = t.dir > 0 ? 1 : -1;
        m = dd * R * sgn;
        minGap = (t.len + o.len) / 2 + 7.5;
        if (Math.abs(m) < minGap) {
          push = (minGap - Math.abs(m)) * 0.5;
          f = m >= 0 ? 1 : -1;
          if (!t.fixed) t.a = (t.a - f * sgn * push / R + TAU) % TAU;
          if (!o.fixed) o.a = (o.a + f * sgn * push / R + TAU) % TAU;
        }
      }
    }
  }

  var STATIONS = [];
  (function () {
    for (var i = 0; i < 10; i++) STATIONS.push({ a: (i / 10) * TAU + 0.15, name: 'محطة' });
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
    var signMat = new THREE.MeshLambertMaterial({ color: 0x1c5fa8 });
    for (var k = 0; k < STATIONS.length; k++) {
      var a = STATIONS[k].a, rad = R + 15.5;
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 6), poleMat);
      pole.position.set(Math.cos(a) * rad, 1.6, Math.sin(a) * rad);
      world.add(pole);
      var bd = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.12), signMat);
      bd.position.set(Math.cos(a) * rad, 3.3, Math.sin(a) * rad);
      bd.lookAt(0, 3.3, 0);
      world.add(bd);
    }
  })();
  function stationGapAhead(t) {
    var best = 1e9;
    for (var i = 0; i < STATIONS.length; i++) {
      var d = ((STATIONS[i].a - t.a) * t.dir + TAU) % TAU;
      if (d * R < best) best = d * R;
    }
    return best;
  }

  function updateTrafficAI(dt) {
    var i, j, t, o;
    for (i = 0; i < traffic.length; i++) {
      t = traffic[i];
      if (!t.mesh || t.fixed) continue;
      // ميكروباص بيقف على المحطة
      if (t.station && !t.wrongWay) {
        var gap = stationGapAhead(t);
        if (t.stopT > 0) { t.stopT -= dt; t.spd = Math.max(0, t.spd - 5.5 * dt); }
        else if (gap < 26) { t.spd = Math.max(0, t.spd - 6.5 * dt); if (gap < 4.5 && t.spd < 1.2) { t.stopT = rand(2.5, 5.0); } }
      }
      t.lcT -= dt;
      var isMoto = (t.kindName === 'moto' || t.kindName === 'moto2' || t.kindName === 'scooter' || t.kindName === 'moto_sport');
      if (isMoto) {
        if (t.wv === undefined) t.wv = rand(1.0, 2.6);
        t.wv -= dt;
        if (t.wv <= 0) {
          t.wv = rand(1.2, 3.0);
          var lns = LANES.map(function (L) { return t.dir > 0 ? -L : L; });
          var candM = lns[randInt(0, lns.length - 1)];
          if (laneClear(t, candM)) t.lane = candM;
        }
      } else if (t.lcT <= 0) {
        t.lcT = rand(5, 14);
        if (Math.random() < 0.5) {
          var lanes = LANES.map(function (L) { return t.dir > 0 ? -L : L; });
          var candL = lanes[randInt(0, lanes.length - 1)];
          if (laneClear(t, candL)) t.lane = candL;
        }
      }
      var dl = t.lane - t.lat;
      t.lat += clamp(dl, -1, 1) * Math.min(1, dt * (isMoto ? 4.2 : 2.6));
      var want = t.baseSpd;
      for (j = 0; j < traffic.length; j++) {
        o = traffic[j];
        if (o === t || !o.mesh || o.dir !== t.dir) continue;
        if (Math.abs(o.lat - t.lat) > 3.4) continue;
        var d = t.dir > 0 ? (o.a - t.a) : (t.a - o.a);
        d = (d % TAU + TAU) % TAU;
        var gap = d * R;
        if (gap > 0.5 && gap < 40) {
          // مسافة أمان تزيد مع السرعة، والاقتراب تدريجي مش فرملة فجائية
          var keep = 7 + t.spd * 0.95;
          var cap = o.spd + clamp((gap - keep) * 0.85, -o.spd, 14);
          want = Math.min(want, Math.max(0, cap));
        }
      }
      t.spd += clamp(want - t.spd, -6.5 * dt, 5.5 * dt);   // فرملة هادية (٠.٦ ج) وتسريع طبيعي
      t.spd = Math.max(2, t.spd);
    }
  }

  function initTraffic(n) {
    trafficGroup.clear();
    traffic = [];
    for (var i = 0; i < n; i++) {
      var t = { a: 0, lat: 5, spd: 20, dir: 1, mesh: null, len: 4.5, wid: 1.9, spin: 0 };
      var mode = 1;
      if (i < Math.floor(n * 0.34)) mode = 2;
      else if (i < Math.floor(n * 0.72)) mode = 0;
      if (spawnTraffic(t, mode)) {
        var L0 = LANES[i % LANES.length];
        t.lat = (t.dir > 0 ? -L0 : L0); t.lane = t.lat;
        traffic.push(t);
      }
    }
  }

  function placeTraffic(t, dt) {
    if (!t.mesh) return;
    // ثابت كل فريم: ناحية اللاعب (lat سالب) كلها في اتجاهه، والناحية التانية (lat موجب) كلها عكسه
    if (t.dir > 0 ? (t.lat > -2.6) : (t.lat < 2.6)) {
      t.lat = t.dir > 0 ? -Math.abs(t.lat || 5) : Math.abs(t.lat || 5);
      if (t.dir > 0 ? (t.lat > -2.6) : (t.lat < 2.6)) t.lat = t.dir > 0 ? -5 : 5;
      t.lane = t.lat;
    }
    t.a = (t.a + t.dir * t.spd * dt / R + TAU) % TAU;
    var r = R + t.lat;
    t.mesh.position.set(Math.cos(t.a) * r, 0.02, Math.sin(t.a) * r);
    // ظل تلامس تحت عربية المرور
    if (!t.shadow) { try { t.shadow = makeCarShadow(t.wid || 1.9, t.len || 4.4); t.mesh.add(t.shadow); t.shadow.position.set(0, 0.09, 0); } catch (e) {} }
    var sp = t.mesh.userData.sprite;
    if (sp) sp.material.rotation = Math.sin(t.a * 40) * 0.006;
  }

  // ============================================================
  //  كوينز
  // ============================================================
  // ============================================================
  //  المشوار (مهمّات)
  // ============================================================
  var STOPS = [
    'كوبري الساعة', 'نزلة المعادي', 'محور صفط اللبن', 'نزلة العاشر', 'الطريق الزراعي',
    'كوبري أكتوبر', 'نزلة العبور', 'مدخل الإسماعيلية', 'محور المشير', 'نزلة المنيب'
  ];
  var mission = { idx: 0, next: 700, name: STOPS[0] };

  function nextMission() {
    mission.idx++;
    mission.name = STOPS[mission.idx % STOPS.length];
    mission.lastDist = mission.next;
    mission.next = player.dist + rand(900, 1800);
  }

  // ============================================================
  //  صوت
  // ============================================================
  var Sfx = (function () {
    var ctx = null, on = localStorage.getItem('atariq.sound') !== '0';
    function ac() {
      if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    // فتح الصوت على الموبايل: لازم resume جوه أول لمسة
    function unlock() {
      var c = ac(); if (!c) return 'none';
      try { c.resume(); } catch (e) {}
      loadSamples();
      try { musicLoad(c); if (mus.on) musicStart(); } catch (e) {}
      if (state === 'play' || state === 'menu') { try { engineStart(); } catch (e) {} }
      return c.state;
    }
    function liveNodes() {
      var n = 0;
      if (eng && eng.layers) for (var i = 0; i < eng.layers.length; i++) if (eng.layers[i].src) n++;
      if (eng && eng.synth && eng.o1) n += 3;
      return n;
    }
    function blip(f, d, type, vol) {
      if (!on) return; var c = ac(); if (!c) return;
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(vol || 0.06, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d);
      o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + d);
    }
    var eng = null;
    // ===== صوت الموتور: مولّد حي (مذبذبات + ضوضاء) — مش معتمد على أي عينة =====
    var sndBufs = {}, samplesAsked = false, sndFail = 0, sndLayers = false;
    var hornSrc = null, hornG = null;   // كلاكس متصل طول ما دايس   // sndLayers=false: العينات طبقة إضافية بس، المولّد هو الأساس
    function b64ToBuf(b64) {
      var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
      for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
      return u.buffer;
    }
    function loadSamples() {
      if (samplesAsked) return; samplesAsked = true;
      var S = window.__SND; if (!S) return;
      var c = ac(); if (!c) return;
      Object.keys(S).forEach(function (k) {
        try {
          c.decodeAudioData(b64ToBuf(S[k]), function (buf) { sndBufs[k] = buf; },
            function () { sndFail++; });
        } catch (e) { sndFail++; }
      });
    }
    function noiseBuf(c, secs) {
      var n = Math.max(1, Math.floor(c.sampleRate * (secs || 2)));
      var b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    // ---- المولّد: جسم سن منشار + نبض LFO + ضوضاء شكمان ----
    function buildSynth(E) {
      var c = E.c;
      try {
        var o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 36;
        var o2 = c.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 73;
        var g2 = c.createGain(); g2.gain.value = 0.42;
        var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 3.0;
        var eg = c.createGain(); eg.gain.value = 0.55;
        o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(eg); eg.connect(E.master);
        var lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 18;
        var lg = c.createGain(); lg.gain.value = 0.26;
        lfo.connect(lg); lg.connect(eg.gain);
        var ns = c.createBufferSource(); ns.buffer = noiseBuf(c, 2.0); ns.loop = true;
        var nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 320; nf.Q.value = 0.9;
        var ng = c.createGain(); ng.gain.value = 0.34;
        ns.connect(nf); nf.connect(ng); ng.connect(E.master);
        var an = c.createAnalyser(); an.fftSize = 512; E.master.connect(an);
        o1.start(); o2.start(); lfo.start(); ns.start();
        E.o1 = o1; E.o2 = o2; E.lp = lp; E.eg = eg; E.lfo = lfo; E.lg = lg; E.nf = nf; E.ng = ng; E.an = an;
        E.synth = true;
      } catch (e) { E.synth = false; E.err = String((e && e.message) || e); }
    }
    function isSilentEngine(k) {          // موتوسيكل أو كهربائية: مفيش صوت موتور خالص
      var t = k || PROG.car;
      return t === 'u9' || t === 'cyber' || t === 'scooter' || t === 'moto' || t === 'moto2' || t === 'moto_sport' || t === 'tesla';
    }
    function engineStart() {
      if (isSilentEngine()) { if (eng) { try { engineStop(); } catch (e) {} } return; }
      var c = ac(); if (!c) return;
      try { c.resume(); } catch (e) {}
      if (eng && eng.c === c && eng.alive && eng.synth) return;   // شغال خلاص
      if (eng) { try { engineStop(); } catch (e) {} }
      var master = c.createGain(); master.gain.value = 0.0001; master.connect(c.destination);
      var E = { c: c, master: master, spd: 0, alive: true, layers: [], synth: false };
      eng = E;
      buildSynth(E);
      loadSamples();
      if (sndLayers) { try { attachLayers(); } catch (e) {} }
    }
    function attachLayers() {
      if (!sndLayers || !eng || !eng.layers) return;
      var c = eng.c;
      try {
        ['eng_lo', 'eng_mid', 'eng_hi'].forEach(function (k) {
          if (!sndBufs[k]) return;
          for (var li = 0; li < eng.layers.length; li++) if (eng.layers[li].k === k) return;
          var src = c.createBufferSource(); src.buffer = sndBufs[k]; src.loop = true;
          var g = c.createGain(); g.gain.value = 0.0001;
          src.connect(g); g.connect(eng.master);
          try { src.start(0, Math.random() * 0.3); } catch (e) { src.start(0); }
          eng.layers.push({ k: k, src: src, g: g });
        });
      } catch (e) {}
    }
    function engineUpdate(spd) {
      if (isSilentEngine()) { if (eng) { try { engineStop(); } catch (e) {} } return; }
      if (!eng) { engineStart(); if (!eng) return; }     // رجعنا لعربية بعافية → الموتور يرجع
      var c = eng.c;
      if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
      var k = clamp(spd || 0, 0, 300), t = c.currentTime;
      eng.spd = k;
      var live = on ? 1 : 0;
      var f = 34 + k * 0.42;                       // تردد الإشعال 34..160 هرتز
      try {
        if (eng.synth) {
          eng.o1.frequency.setTargetAtTime(f, t, 0.07);
          eng.o2.frequency.setTargetAtTime(f * 2.02, t, 0.07);
          eng.lp.frequency.setTargetAtTime(380 + k * 7.5, t, 0.09);
          eng.lfo.frequency.setTargetAtTime(Math.max(6, f * 0.5), t, 0.07);
          eng.nf.frequency.setTargetAtTime(280 + k * 3.2, t, 0.1);
          eng.ng.gain.setTargetAtTime(live * (0.20 + Math.min(0.26, k * 0.0016)), t, 0.12);
        }
        for (var i = 0; i < eng.layers.length; i++) {
          var L = eng.layers[i];
          var w = L.k === 'eng_lo' ? clamp((14 - k) / 14, 0, 1) : (L.k === 'eng_hi' ? clamp((k - 18) / 14, 0, 1) : 0.5);
          L.g.gain.setTargetAtTime(live * w * 0.35, t, 0.08);
          L.src.playbackRate.setTargetAtTime(0.94 + Math.min(0.22, k * 0.005), t, 0.1);
        }
        eng.master.gain.setTargetAtTime(live * (0.115 + Math.min(0.085, k * 0.0018)) * volMul(), t, 0.1);
      } catch (e) {}
    }
    function level() {
      try {
        if (!eng || !eng.an) return 0;
        var n = 256, arr = new Uint8Array(n);
        eng.an.getByteTimeDomainData(arr);
        var sum = 0;
        for (var i = 0; i < n; i++) { var v = (arr[i] - 128) / 128; sum += v * v; }
        return Math.sqrt(sum / n);
      } catch (e) { return -1; }
    }
    // ===== صرير كاوتش (توليف): ضوضاء برنين بيتحرك مع شدة الانزلاق =====
    var sk = null;
    function skid(intensity, speed) {
      var c = ac(); if (!c) return;
      loadSamples();
      if (sndBufs.skid) {
        if (!sk || !sk.sample) {
          try {
            var ss = c.createBufferSource(); ss.buffer = sndBufs.skid; ss.loop = true;
            var sg = c.createGain(); sg.gain.value = 0.0001;
            ss.connect(sg); sg.connect(c.destination);
            try { ss.start(0, Math.random() * 1.2); } catch (e) { ss.start(0); }
            sk = { c: c, sample: true, src: ss, g: sg };
          } catch (e) { sk = sk || null; }
        }
        if (sk && sk.sample) {
          var t0 = c.currentTime;
          var lv = (on && intensity > 0.02 && speed > 8) ? 1 : 0;
          sk.g.gain.setTargetAtTime(lv * Math.min(0.075, intensity * 0.085) || 0.0001, t0, lv ? 0.05 : 0.13);
          if (lv) sk.src.playbackRate.setTargetAtTime(0.86 + intensity * 0.34, t0, 0.08);
          return;
        }
      }
      if (!sk || sk.sample) sk = null;
      if (!sk) {
        try {
          var buf = noiseBuf(c, 2.0);
          var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
          var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 7;
          var bp2 = c.createBiquadFilter(); bp2.type = 'peaking'; bp2.frequency.value = 2400; bp2.Q.value = 3; bp2.gain.value = 6;
          var g = c.createGain(); g.gain.value = 0.0001;
          src.connect(bp); bp.connect(bp2); bp2.connect(g); g.connect(c.destination); src.start();
          sk = { c: c, bp: bp, bp2: bp2, g: g };
        } catch (e) { sk = null; return; }
      }
      var t = c.currentTime;
      var live = (on && intensity > 0.02 && speed > 8) ? 1 : 0;
      sk.g.gain.setTargetAtTime(live * Math.min(0.055, intensity * 0.06) || 0.0001, t, live ? 0.05 : 0.12);
      if (live) {
        var wob = Math.sin(t * 11) * 90 + Math.sin(t * 27.3) * 45;
        sk.bp.frequency.setTargetAtTime(820 + intensity * 780 + wob, t, 0.05);
        sk.bp2.frequency.setTargetAtTime(2100 + intensity * 900, t, 0.06);
      }
    }
    function engineStop() {
      if (!eng) return;
      var E = eng; eng = null; E.alive = false;
      try { E.master.gain.setTargetAtTime(0.0001, E.c.currentTime, 0.12); } catch (e) {}
      setTimeout(function () {
        try { E.o1.stop(); E.o2.stop(); E.lfo.stop(); } catch (e) {}
        try { for (var i = 0; i < E.layers.length; i++) E.layers[i].src.stop(); } catch (e) {}
      }, 350);
    }
    // ===== الموسيقى: ملف خارجي music.mp3 — شغالة loop، أهدى من الموتور، وبتتحفظ حالتها =====
    var mus = {
      buf: null, src: null, gain: null, asked: false, playing: false,
      on: localStorage.getItem('atariq.music') !== '0', vol: 0.20
    };
    function musicLoad(c) {
      if (mus.asked) return; mus.asked = true;
      try {
        fetch(MUSIC_SRC).then(function (r) {
          if (!r.ok) throw new Error('no file');
          return r.arrayBuffer();
        }).then(function (ab) {
          return new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); });
        }).then(function (buf) {
          mus.buf = buf;
          if (mus.on) musicStart();
        }).catch(function () { /* مفيش ملف — اللعبة تكمل عادي */ });
      } catch (e) {}
    }
    function musicStart() {
      if (!mus.buf) return;
      var c = ac(); if (!c) return;
      try { if (c.state === 'suspended') c.resume(); } catch (e) {}
      if (mus.src) { musicLevel(1); return; }
      try {
        var src = c.createBufferSource();
        src.buffer = mus.buf; src.loop = true;
        var g = c.createGain(); g.gain.value = 0.0001;
        src.connect(g); g.connect(c.destination);
        src.start(0);
        mus.src = src; mus.gain = g; mus.playing = true;
        musicLevel(1);
      } catch (e) {}
    }
    function musicLevel(k) {
      if (!mus.gain) return;
      var c = ac(); if (!c) return;
      var lvl = mus.on ? mus.vol * k * volMul() : 0.0001;
      try { mus.gain.gain.setTargetAtTime(Math.max(0.0001, lvl), c.currentTime, 0.35); } catch (e) {}
    }
    function musicSet(on2) {
      mus.on = !!on2;
      try { localStorage.setItem('atariq.music', mus.on ? '1' : '0'); } catch (e) {}
      if (mus.on) { if (!mus.src) { var c = ac(); if (c) { musicLoad(c); musicStart(); } } else musicLevel(state === 'play' ? 1 : 0.35); }
      else musicLevel(0);
      return mus.on;
    }
    function musicDuck(k) { musicLevel(k); }

    return {
      engineStart: engineStart, engineUpdate: engineUpdate, engineStop: engineStop, skid: skid,
      musicLoad: musicLoad, musicStart: musicStart, musicSet: musicSet, musicDuck: musicDuck,
      musicOn: function () { return mus.on; }, musicReady: function () { return !!mus.buf; },
      unlock: unlock, state: function () { var c = ac(); return c ? c.state : 'none'; },
      nodes: liveNodes, engineRunning: function () { return !!(eng && eng.alive && eng.synth); },
      level: level,
      dbg: function () { return { bufs: Object.keys(sndBufs), layers: eng && eng.layers ? eng.layers.length : -1, synth: !!(eng && eng.synth), err: eng && eng.err, horn: !!sndBufs.horn, lvl: +level().toFixed(4) }; },
      bufsNow: function () { return Object.keys(sndBufs); },
      coin: function () { blip(880, 0.08, 'square', 0.05); setTimeout(function () { blip(1320, 0.09, 'square', 0.045); }, 55); },
      crash: function () { blip(90, 0.25, 'sawtooth', 0.12); },
      reach: function () { blip(660, 0.1, 'triangle', 0.07); setTimeout(function () { blip(990, 0.16, 'triangle', 0.07); }, 90); },
      nitro: function () { blip(300, 0.2, 'sine', 0.05); },
      hornStart: function () {
        if (!on) return;
        var c = ac(); if (!c || hornSrc) return;
        loadSamples();
        var g = c.createGain(); g.gain.value = 0.0001; g.connect(c.destination);
        g.gain.linearRampToValueAtTime(0.5, c.currentTime + 0.04);
        hornG = g;
        if (hornProfile() === 'heavy' && sndBufs.horn) {
          try {
            var hs = c.createBufferSource(); hs.buffer = sndBufs.horn;
            hs.loop = true; hs.playbackRate.value = 1.0;
            hs.connect(g); hs.start();
            hornSrc = hs; return;
          } catch (e) {}
        }
        try {                                  // كلاكس متصنع حسب نوع العربية
          var P = HORN_CFG[hornProfile()] || HORN_CFG.car;
          var o1 = c.createOscillator(), o2 = c.createOscillator();
          o1.type = P.ta; o1.frequency.value = P.a; o2.type = P.tb; o2.frequency.value = P.b;
          var og = c.createGain(); og.gain.value = P.g;
          o1.connect(og); o2.connect(og); og.connect(g);
          o1.start(); o2.start();
          var extra = [o1, o2];
          if (P.lfo) {                         // رعشة سريعة: بيكلاكس زي الموتوسيكل/التوك توك
            var lf = c.createOscillator(), lg = c.createGain();
            lf.frequency.value = P.lfo; lg.gain.value = P.g * 0.45;
            lf.connect(lg); lg.connect(og.gain); lf.start(); extra.push(lf);
          }
          hornSrc = { stop: function (t) { for (var q = 0; q < extra.length; q++) { try { extra[q].stop(t); } catch (e) {} } } };
        } catch (e) {}
      },
      hornStop: function () {
        if (!hornSrc) return;
        var c = ac();
        try {
          if (hornG && c) hornG.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.12);
          var src = hornSrc; hornSrc = null;
          setTimeout(function () { try { src.stop(c ? c.currentTime + 0.02 : 0); } catch (e) {} }, 140);
        } catch (e) { hornSrc = null; }
        hornG = null;
      },
      horn: function (dur) {
        if (!on) return;
        var DL = dur || 0.16;
        var c = ac(); if (!c) return;
        loadSamples();
        if (sndBufs.horn) {
          try {
            var hs = c.createBufferSource(); hs.buffer = sndBufs.horn;
            hs.playbackRate.value = 0.97 + Math.random() * 0.06;
            var hg = c.createGain(); hg.gain.value = 0.55;
            hs.connect(hg); hg.connect(c.destination); hs.start();
            return;
          } catch (e) {}
        }
        try {
          var t0 = c.currentTime + 0.005;
          var g = c.createGain(); g.gain.value = 0.0001; g.connect(c.destination);
          var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1000; bp.Q.value = 0.7; bp.connect(g);
          var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260; hp.connect(bp);
          [[420, 0.75], [528, 0.55], [843, 0.22]].forEach(function (pr) {
            var o = c.createOscillator(); o.type = 'square'; o.frequency.value = pr[0];
            var og = c.createGain(); og.gain.value = pr[1];
            o.connect(og); og.connect(hp); o.start(t0); o.stop(t0 + DL + 0.06);
          });
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.012);
          g.gain.setValueAtTime(0.16, t0 + Math.max(0.03, DL - 0.03));
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + DL + 0.03);
        } catch (e) {}
      },
      brake: function () {
        if (!on) return; var c = ac(); if (!c) return;
        var buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.22), c.sampleRate);
        var dd = buf.getChannelData(0);
        for (var i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / dd.length);
        var src = c.createBufferSource(); src.buffer = buf;
        var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.9;
        var g = c.createGain(); g.gain.value = 0.09;
        src.connect(bp); bp.connect(g); g.connect(c.destination); src.start();
      },
      horn: function () {
        if (!on) return; var c = ac(); if (!c) return;
        [392, 494].forEach(function (f) {
          var o = c.createOscillator(), g = c.createGain();
          o.type = 'square'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, c.currentTime);
          g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.32);
          o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.34);
        });
      },
      squeal: function () {
        if (!on) return; var c = ac(); if (!c) return;
        var buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.35), c.sampleRate);
        var dd = buf.getChannelData(0);
        for (var i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
        var src = c.createBufferSource(); src.buffer = buf;
        var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 6;
        var g = c.createGain(); g.gain.value = 0.05;
        src.connect(bp); bp.connect(g); g.connect(c.destination); src.start();
      },
      tick: function () { blip(1400, 0.03, 'square', 0.03); },
      setMuted: function (v) {
        on = !v;
        try { localStorage.setItem('atariq.sound', on ? '1' : '0'); } catch (e) {}
        if (!on) engineStop(); else if (state === 'play') { engineStart(); engineUpdate(player.speed); }
        return on;
      },
      toggle: function () { on = !on; localStorage.setItem('atariq.sound', on ? '1' : '0'); return on; },
      isOn: function () { return on; },
      volMul: volMul,
      setVol: function (v) { PROG.vol = Math.max(0, Math.min(100, Math.round(v * 100))); try { localStorage.setItem('atariq.vol', String(PROG.vol)); } catch (e) {} try { if (state === 'play') engineUpdate(player.speed); } catch (e) {} try { musicLevel(1); } catch (e) {} return PROG.vol; }
    };
  })();

  function fmtN(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function volMul() { return Math.max(0, Math.min(1, (typeof PROG !== 'undefined' && PROG && PROG.vol !== undefined ? PROG.vol : 100) / 100)); }

  // ============================================================
  //  حالة اللعب
  // ============================================================
  var warnT = 0;
  var state = 'menu';   // menu | play | pause | over
  var cabinOn = false;  // كاميرا السواق: مقفولة افتراضيًا
  var BUILD_ID = 'b69';   // رقم البيلد — يتغيّر مع كل تسليم
  function runScore() { return Math.round(player.cash + player.dist / 10); }
  var last = 0, frozen = false, tAcc = 0;
  var keys = {};

  var el = {
    hud: document.getElementById('hud'), menu: document.getElementById('menu'),
    over: document.getElementById('over'), pause: document.getElementById('pause'),
    spd: document.getElementById('spd'), coins: document.getElementById('coins'),
    cash: document.getElementById('cash'), timer: document.getElementById('timer'),
    hpbar: document.getElementById('hpbar'), nbar: document.getElementById('nbar'),
    missName: document.getElementById('missName'), missDist: document.getElementById('missDist'),
    toast: document.getElementById('toast'), flash: document.getElementById('flash'),
    oDist: document.getElementById('oDist'), oCoins: document.getElementById('oCoins'), oScore: document.getElementById('oScore'),
    oCash: document.getElementById('oCash'), overTitle: document.getElementById('overTitle'),
    overSub: document.getElementById('overSub'), bestLine: document.getElementById('bestLine'),
    overBest: document.getElementById('overBest'), oTop: document.getElementById('oTop'),
    minimap: document.getElementById('minimap'),
    score: document.getElementById('score'), goalRow: document.getElementById('goalRow'), pax: document.getElementById('pax'),
    taxiPill: document.getElementById('taxiPill'), taxiArr: document.getElementById('taxiArr'),
    taxiLab: document.getElementById('taxiLab'), taxiDist: document.getElementById('taxiDist'),
    hudMode: document.getElementById('hudMode'), hudLevel: document.getElementById('hudLevel'),
    timerRow: document.querySelector('.timerrow'), timerLbl: document.getElementById('timerLbl')
  };
  function fill(node) { if (!node) return null; return node.querySelector('i') || node; }
  var hpFill = fill(el.hpbar), nFill = fill(el.nbar);
  var _taxiV = new THREE.Vector3();
  el.nitroBox = document.querySelector('.nitro');

  var clock = 0;
  function fmtTime(s) {
    var m = Math.floor(s / 60), ss = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (ss < 10 ? '0' : '') + ss;
  }
  var toastT = 0;
  var toastQueue = [], toastTimer = null, toastBusy = false;
  function toast(msg, kind) {
    if (!el.toast || !msg) return;
    if (toastBusy) { if (toastQueue.length < 8) toastQueue.push({ m: msg, k: kind }); return; }
    showToast(msg, kind);
  }
  function toastFresh(msg, kind) {            // بيقطع الطابور ويعرض فورًا — للعدادات اللي لازم تتطابق مع الهود
    toastQueue.length = 0;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    toastBusy = false;
    showToast(msg, kind);
  }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : (d || 0); }
  window.__nanLog = window.__nanLog || [];
  function nanLog(tag) { try { if (window.__nanLog.length < 40) window.__nanLog.push(tag + '@' + (Math.round((clock || 0) * 10) / 10)); } catch (e) {} }
  function showToast(msg, kind) {
    toastBusy = true;
    toastT = 0;
    el.toast.textContent = msg;
    el.toast.className = 'on' + (kind ? ' ' + kind : '');   // kind='ride' للركوب/التنزيل — لونه مختلف عن مكافآت المسافة
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('on');
      toastBusy = false;
      if (toastQueue.length) { var nx = toastQueue.shift(); setTimeout(function () { showToast(nx.m, nx.k); }, 200); }
    }, 3000);
  }

  // ============================================================
  //  بدء / نهاية
  // ============================================================
  var playerMesh = null;
  var silverAtlas = null;
  function makeSilverAtlas() {
    if (silverAtlas) return silverAtlas;
    var m = MODELS.sedan, img = null;
    if (!m) return null;
    m.proto.traverse(function (o) { if (o.isMesh && o.material && o.material.map && !img) img = o.material.map.image; });
    if (!img) return null;
    var S = 256, cv = makeCanvas(S, S), x = cv.getContext('2d');
    x.drawImage(img, 0, 0, S, S);
    var d = x.getImageData(0, 0, S, S), px = d.data;
    for (var i = 0; i < px.length; i += 4) {
      var r = px[i], g = px[i + 1], b = px[i + 2];
      if (r > 85 && r > g * 1.4 && r > b * 1.4) {
        var lum = r * 0.36 + g * 0.5 + b * 0.14;
        var v = Math.min(238, 148 + lum * 0.55);
        px[i] = v; px[i + 1] = v + 3; px[i + 2] = v + 9;
      }
    }
    x.putImageData(d, 0, 0);
    silverAtlas = new THREE.CanvasTexture(cv);
    silverAtlas.flipY = false;
    silverAtlas.encoding = THREE.sRGBEncoding;
    silverAtlas.anisotropy = 4;
    return silverAtlas;
  }

  // كلاكس كل فئة: نقل = التقيل، عربية عادية، موتوسيكل، توك توك
  function hornProfile() {
    var k = PROG.car || '';
    if (k === 'truck') return 'heavy';                     // التقيل للنقل بس
    if (k === 'moto' || k === 'moto2' || k === 'moto_sport' || k === 'scooter') return 'moto';
    if (k === 'tuktuk' || k === 'bajaj') return 'tuktuk';
    return 'car';
  }
  var HORN_CFG = {
    car:    { a: 400, b: 500, ta: 'square',   tb: 'square',   g: 0.10, lfo: 0 },
    moto:   { a: 640, b: 800, ta: 'square',   tb: 'sawtooth', g: 0.075, lfo: 24 },
    tuktuk: { a: 300, b: 386, ta: 'sawtooth', tb: 'square',   g: 0.085, lfo: 11 },
    heavy:  { a: 415, b: 523, ta: 'square',   tb: 'sawtooth', g: 0.12, lfo: 0 }
  };
  var playerTex = null, nitroFlames = [], flameParts = [], smokeParts = [];
  function makeFlameTex() {
    var W = 64, H = 128, cv = makeCanvas(W, H), x = cv.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.16, 'rgba(150,220,255,0.80)');
    g.addColorStop(0.46, 'rgba(80,150,255,0.52)');
    g.addColorStop(0.74, 'rgba(255,150,40,0.30)');
    g.addColorStop(1, 'rgba(255,80,0,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(7, 6); x.quadraticCurveTo(1, 62, 32, H - 2);
    x.quadraticCurveTo(63, 62, 57, 6); x.quadraticCurveTo(32, -8, 7, 6);
    x.closePath(); x.fill();
    var g2 = x.createRadialGradient(32, 26, 1, 32, 26, 28);
    g2.addColorStop(0, 'rgba(255,255,255,0.95)');
    g2.addColorStop(1, 'rgba(200,240,255,0)');
    x.fillStyle = g2; x.beginPath(); x.arc(32, 26, 28, 0, TAU); x.fill();
    var t = new THREE.CanvasTexture(cv); t.needsUpdate = true; return t;
  }
  function makeSmokeTex() {
    var S = 64, cv = makeCanvas(S, S), x = cv.getContext('2d');
    var g = x.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(210,210,205,0.55)');
    g.addColorStop(0.55, 'rgba(185,185,180,0.24)');
    g.addColorStop(1, 'rgba(170,170,165,0)');
    x.fillStyle = g; x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, TAU); x.fill();
    return new THREE.CanvasTexture(cv);
  }
  // شكمان كل عربية: مكان الشكمان (x شمال/يمين، y ارتفاع، back مسافة لورا)
  function exhaustPts() {
    var k = PROG.car || '';
    if (k === 'moto' || k === 'moto2' || k === 'moto_sport' || k === 'scooter' || k === 'bajaj') return [{ x: -0.10, y: 0.46, back: 1.00 }];
    if (k === 'tuktuk') return [{ x: -0.14, y: 0.50, back: 1.45 }];
    if (k === 'truck') return [{ x: -0.52, y: 0.62, back: 2.55 }, { x: 0.52, y: 0.62, back: 2.55 }];
    if (k === 'porsche' || k === 'u9' || k === 'cyber') return [{ x: -0.40, y: 0.44, back: 2.15 }, { x: 0.40, y: 0.44, back: 2.15 }];
    return [{ x: -0.30, y: 0.44, back: 2.10 }];      // عربية عادية: شكمان واحد
  }
  function makePartPool(n, tex, ord, blend) {
    var arr = [];
    for (var i = 0; i < n; i++) {
      var m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending: blend, fog: false, opacity: 0 });
      var sp = new THREE.Sprite(m); sp.visible = false; sp.renderOrder = ord; scene.add(sp);
      arr.push({ sp: sp, t: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1 });
    }
    return arr;
  }
  function buildFlames() {
    if (flameParts.length) return;
    flameParts = makePartPool(40, makeFlameTex(), 902, THREE.AdditiveBlending);
    smokeParts = makePartPool(20, makeSmokeTex(), 901, THREE.NormalBlending);
    nitroFlames = flameParts;
  }
  function freePart(pool) {
    for (var i = 0; i < pool.length; i++) if (pool[i].t <= 0) return pool[i];
    return null;
  }
  function buildPlayer() {
    buildFlames();
    if (playerMesh) { scene.remove(playerMesh); playerMesh = null; }
    playerMesh = carSprite('sedan', 1, 4.55, 1.95);
    if (window.__PLAYER_CAR) {
      if (!playerTex) {
        playerTex = new THREE.TextureLoader().load(window.__PLAYER_CAR);
        playerTex.anisotropy = 8;   // TextureLoader بيعمل needsUpdate لوحده — تكرارها كانت بتطلع تحذير «image is undefined»
      }
      var psp0 = playerMesh.userData.sprite;
      var asp = window.__PLAYER_CAR_ASPECT || 1.13;
      psp0.material.map = playerTex;
      psp0.material.color.set(PAINTS[PROG.paint] ? PAINTS[PROG.paint].c : '#ffffff');
      psp0.material.needsUpdate = true;
      var pd = dimOf(PROG.car || 'verna_white');
      psp0.scale.set(pd[0], pd[1], 1);
      fitAspectNow(psp0, pd[0], pd[1], asp);
      fitLater(psp0, pd[0], pd[1], playerTex);
      psp0.center.set(0.5, 0);
    }
    if (!playerMesh) return;
    var st = (PROG.car && PROG.car !== 'verna_white') ? null : makeSilverAtlas();
    if (st) {
      playerMesh.traverse(function (o) {
        if (o.isMesh && o.material) {
          var mm = o.material.clone();
          if (mm.map) mm.map = st;
          o.material = mm;
        }
      });
    }
    addShadow(playerMesh, 4.55, 1.9);
    scene.add(playerMesh);
    player.mesh = playerMesh;
  }

  function resetGame() {
    player.a = MENU_A; player.lat = -5; player.latV = 0; player.speed = 0; player.pax = 0; runDist = 0;
    shiftBoardT = 0;
    if (M().key === 'shift') { player.lat = -20.6; shiftBoardT = 2.6; }   // وردية: واقف على جنب لحد ما الركاب يركبوا
    player.hpMax = 240 + PROG.upArmor * 24;
    player.hp = player.hpMax; player.coins = 0; player.cash = 0; player.dist = 0; player.invT = 0;
    player.fareCash = 0; player.bonusCash = 0; player.fines = 0;
    player.nitro = 1; player.dead = false; player.lean = 0; player.top = 0; player.score = 0;
    player.steerS = 0; player.scrapeT = 0; player.hitT = 0; player.nitroOn = false;
    mission.idx = 0; mission.name = STOPS[0]; mission.lastDist = 0; mission.next = 700; taxiFares = 0;
    clock = 0; tAcc = 0;
    // المواقف كلها ترجع تفتح مع كل جولة (كل موقف بقى بياخد استراحة بدل ما يتقفل للأبد)
    for (var _si = 0; _si < stopSpots.length; _si++) {
      var _sp = stopSpots[_si]; _sp.done = false; _sp.cool = 0; _sp.last = 0;
      if (_sp.zone) _sp.zone.visible = true;
      if (_sp.people) for (var _pi = 0; _pi < _sp.people.length; _pi++) _sp.people[_pi].visible = true;
    }
    tripReset();
    if (window.__marksClear) window.__marksClear();
    timeLeft = M().time; fares = 0; runWin = false; runCrashes = 0; fareBest = 0;
    if (PROG.weekWeek !== weekId()) { PROG.weekWeek = weekId(); PROG.weekKm = 0; saveProg(); }
    initTraffic(trafficCount());
    placeAll(0);
    snapCamera();
  }

  var DAILY_GOAL = 5;
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function dailyChallengeRoll() {
    var k = todayKey();
    if (PROG.dailyKey !== k) { PROG.dailyKey = k; PROG.dailyKm = 0; PROG.dailyGot = false; saveProg(); }
  }

  var dailyPendingHtml = null;
  var userTouched = false;
  function anySheetOpen() {
    var a = document.getElementById('modal'), b = document.getElementById('sheet');
    if (a && !a.classList.contains('hidden')) return true;
    if (b && !b.classList.contains('hidden')) return true;
    return false;
  }
  try {
    window.addEventListener('pointerdown', function () { userTouched = true; }, true);
    window.addEventListener('keydown', function () { userTouched = true; }, true);
  } catch (e) {}

  function dailyCheck() {
    try {
      var d = new Date();
      var k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      var last = localStorage.getItem('atariq.daily') || '';
      if (last === k) {                       // اتقبضت النهاردة — لسه بنوري التفاصيل في الكارت
        var st0 = +(localStorage.getItem('atariq.streak') || 1);
        dailyPendingHtml = '<div class="m-item"><span>مكافأة اليوم<small>يوم ' + st0 + ' على التوالي · اتقبضت النهاردة</small></span><b>✓</b></div>' +
          '<div class="m-item"><span>تحدي اليوم<small>امشي ' + DAILY_GOAL + ' كم النهاردة</small></span><b>+' + fmtN(1000) + ' ج</b></div>' +
          '<div class="m-item"><span>بكرة<small>كل يوم بتدخل تاخد أكتر</small></span><b>+' + fmtN(Math.min(2500, 300 + st0 * 200)) + ' ج</b></div>';
        return 0;
      }
      var y = new Date(d.getTime() - 86400000);
      var yk = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
      var streak = (last === yk) ? (+(localStorage.getItem('atariq.streak') || 0) + 1) : 1;
      var rew = Math.min(2500, 300 + (streak - 1) * 200);
      // b41: المكافأة اليومية بقت في شاشة «هدية الطريق» السبعة أيام — مفيش دفع هنا تاني
      saveProg();
      try { syncMenu(); } catch (e3) {}
      localStorage.setItem('atariq.daily', k);
      localStorage.setItem('atariq.streak', String(streak));
      dailyChallengeRoll();
      var h = '<div class="m-item"><span>مكافأة اليوم<small>يوم ' + streak + ' على التوالي</small></span><b>+' + fmtN(rew) + ' ج</b></div>' +
        '<div class="m-item"><span>تحدي اليوم<small>امشي ' + DAILY_GOAL + ' كم النهاردة</small></span><b>+' + fmtN(1000) + ' ج</b></div>' +
        '<div class="m-item"><span>بكرة<small>كل يوم بتدخل تاخد أكتر</small></span><b>+' + fmtN(Math.min(2500, 300 + streak * 200)) + ' ج</b></div>';
      dailyPendingHtml = h;
      dailyPendingHtml = null;
      return rew;
    } catch (e) { return 0; }
  }
  window.__daily = dailyCheck;

  function startGame() {
    if (!CAR_ART.sedan) return;
    try { closeModal(); } catch (e) {}
    syncHornVis();
    if (PROG.car && PROG.car !== 'verna_white') applyCar(PROG.car);
    buildPlayer();
    resetGame();
    state = 'play';
    el.menu.classList.add('hidden'); el.over.classList.add('hidden'); el.pause.classList.add('hidden');
    el.hud.classList.remove('hidden');
    try { Sfx.unlock(); } catch (e) {}
    try { refreshCarPerf(); } catch (e) {}
    Sfx.engineStart(); Sfx.engineUpdate(0);
    try { Sfx.musicStart(); Sfx.musicDuck(1); } catch (e) {}
    syncHud();
    try { if (localStorage.getItem('atariq.tut') !== '1') { tutStep = 0; toastLater(TUT[0], 2.8); } } catch (e) {}
    toast(M().key === 'chill' ? 'مزاجك… خد وقتك في السواقة' : (M().key === 'shift' ? 'وردية جديدة… وصّل ' + FARES + ' مشاوير' : 'يلا بينا… خد بالك من العربية'));
  }

  var runWhy = 'quit';
  function endGame(win, why) {
    if (state !== 'play') return;
    state = 'over';
    player.dead = true;
    runWin = !!win;
    runWhy = why || (win ? 'win' : 'quit');
    // المسافة بتتحول لفلوس بنفس سعر النقطة (١ ج لكل ١٠ متر) — نفس اللي بيشوفه اللاعب في الـHUD
    if (!isFinite(player.dist)) { player.dist = 0; nanLog('end.dist'); }
    var distEarn = num(Math.round(player.dist / 10));
    var fareCash = num(Math.round(player.fareCash || 0));      // أجرة الركاب + مكافأة المشاوير
    var bonusCash = num(Math.round(player.bonusCash || 0));    // تحديات وغرز
    var finesCash = num(Math.round(player.fines || 0));        // رادار
    var rideCash = num(player.cash) + distEarn;
    player.cash = rideCash;
    player.score = Math.round(rideCash);      // النقاط = الفلوس اللي دخلت — مفيش عدّ مزدوج
    window.__lastEnd = { dist: Math.round(player.dist), distEarn: distEarn, fareCash: fareCash, bonusCash: bonusCash, finesCash: finesCash, rideCash: rideCash, score: player.score };
    var moneyParts = ['مسافة ' + fmtN(distEarn) + ' ج'];
    if (fareCash > 0 || fares > 0) moneyParts.push('مشاوير ' + fmtN(fareCash) + ' ج' + (fares > 0 ? ' (' + fares + ' مشوار)' : ''));
    if (bonusCash > 0) moneyParts.push('مكافآت ' + fmtN(bonusCash) + ' ج');
    if (finesCash > 0) moneyParts.push('غرامات -' + fmtN(finesCash) + ' ج');
    var moneyLine = moneyParts.join(' · ');
    var best = +(localStorage.getItem('atariq.best') || 0);
    if (player.dist > best) { localStorage.setItem('atariq.best', Math.round(player.dist)); best = Math.round(player.dist); }
    PROG.cash += player.cash;
    PROG.xp += Math.round(player.dist / 4) + player.cash / 2;
    PROG.runs += 1;
    PROG.weekKm += player.dist / 1000;
    var dk2 = todayKey();
    if (PROG.dailyKey !== dk2) { PROG.dailyKey = dk2; PROG.dailyKm = 0; PROG.dailyGot = false; }
    PROG.dailyKm += player.dist / 1000;
    var challengeWon = false;
    if (!PROG.dailyGot && PROG.dailyKm >= DAILY_GOAL) { PROG.dailyGot = true; PROG.cash += 1000; challengeWon = true; }
    saveProg();
    if (el.oDist) el.oDist.textContent = (player.dist / 1000).toFixed(2);
    if (el.oScore) el.oScore.textContent = player.score.toLocaleString('en-US');
    if (el.oCash) el.oCash.textContent = Math.round(rideCash).toLocaleString('en-US');
    if (el.oTop) el.oTop.textContent = Math.round(player.top * 3.6);
    var sc = document.getElementById('shiftCard');
    var againBtn = document.getElementById('btnAgain');
    if (sc) {
      if (M().key === 'shift') {
        sc.classList.remove('hidden');
        sc.innerHTML = '<h4>ملخص الوردية</h4>' +
          '<div class="shift-row"><span>المشاوير<small> من ' + FARES + '</small></span><b>' + fares + ' مشوار</b></div>' +
          '<div class="shift-row"><span>الفلوس اللي كسبتها<small>' + moneyLine + '</small></span><b>' + fmtN(rideCash) + ' ج</b></div>' +
          '<div class="shift-row"><span>الخبطات</span><b>' + runCrashes + '</b></div>' +
          '<div class="shift-row"><span>أحسن مشوار<small> أعلى أجرة في الوردية</small></span><b>' + (fareBest > 0 ? fmtN(fareBest) + ' ج' : '—') + '</b></div>';
      } else sc.classList.add('hidden');
    }
    if (againBtn) againBtn.textContent = (M().key === 'shift' && win) ? 'وردية جديدة' : 'تاني';
    var ss = document.getElementById('statScore');
    if (ss) ss.style.display = 'none';   // النقاط = الفلوس في نفس المشوار، مكررة
    var sk = document.getElementById('statCash');
    if (sk) sk.style.display = (M().key === 'shift') ? 'none' : '';   // الفلوس موجودة في ملخص الوردية بالتفصيل
    var sg = document.querySelector('#over .stats');
    if (sg) sg.classList.toggle('three', M().key !== 'shift');
    syncHornVis();
    var t = document.getElementById('overTitle'), sub = document.getElementById('overSub');
    if (t) t.textContent = win ? 'الوردية خلصت' :
      (runWhy === 'hp' ? 'العربية باظت' :
        (runWhy === 'time' || (M().time > 0 && timeLeft <= 0) ? 'خلص الوقت' :
          (M().key === 'chill' ? 'مشوار هادي' : 'خلصت المشوار')));
    if (sub) sub.textContent = (win ? 'سلّمت ' + FARES + ' مشاوير.' : (M().time > 0 && timeLeft <= 0 ? 'الوقت خلص.' : '')) +
      ' ' + (player.dist / 1000).toFixed(2) + ' كم · ' + moneyLine +
      ' · الإجمالي ' + Math.round(rideCash).toLocaleString('en-US') + ' ج دخل رصيدك.';
    if (el.overBest) el.overBest.textContent = 'أحسن مشوار: ' + (best / 1000).toFixed(2) + ' كم  ·  ليفل ' + levelOf(PROG.xp) + '  ·  رصيدك ' + fmtN(PROG.cash) + ' ج' +
      (challengeWon ? '  ·  تحدي اليوم اكتمل +1000 ج' : '  ·  تحدي اليوم ' + Math.min(DAILY_GOAL, PROG.dailyKm).toFixed(1) + '/' + DAILY_GOAL + ' كم');
    Sfx.engineStop();
    player.cash = 0;          // اتضافت على PROG.cash فوق — لو سيبناها econ والـHUD بيعدّوها مرتين
    el.over.classList.remove('hidden');
    el.hud.classList.add('hidden');
    syncMenu();
  }

  function togglePause(force) {
    if (state === 'play' && force !== false) { state = 'pause'; Sfx.engineStop(); try { Sfx.musicDuck(0.30); } catch (e) {} el.pause.classList.remove('hidden'); }
    else if (state === 'pause') {
      state = 'play'; el.pause.classList.add('hidden');
      try { Sfx.engineStart(); Sfx.engineUpdate(player.speed); Sfx.musicDuck(1); } catch (e) {}
    }
  }

  // ============================================================
  //  فيزياء/تحديث
  // ============================================================
  var dayAcc = 0;
  var shiftBoardT = 0;   // ثواني استنى الركاب يركبوا قبل ما العربية تتحرك (وضع وردية)
  var coastT = 0;        // بعد الفرملة: ثواني من غير تسريع تلقائي (بتخلي اللاعب يقدر يمسك ٤٠–٥٠ كم/س)
  var runDist = 0;       // مسافة الجولة كاملة (player.dist ممكن تترجع بأدوات الاختبار)
  // ---------- الزباين: تاخد راكب وانت ماشي، وكل عربية سعتها مختلفة ----------
  var CAP = { microbus: 14, van_suz: 8, tuktuk: 3, truck: 2, moto: 1, moto2: 1, moto_sport: 1, scooter: 1,
              verna_white: 4, fiat128: 4, porsche: 2, u9: 4, cyber: 5 };
  function carCap() { return CAP[PROG.car] || 4; }
  // ---------- المشوار في الوردية: ركوب عند موقف + تنزيل عند موقف الوصول ----------
  // كان الموقف بيتقفل للأبد بعد أول استخدام، فما كانش ممكن تخلص ٦ مشاوير (٨ مواقف = ٤ مشاوير بس).
  // دلوقتي الموقف بيرجع يشتغل بعد STOP_COOL ثانية، ومشوار الوردية ليه موقف وصول واضح.
  var TRIP_STOPS = 2;          // (مش مستخدمة) كان ثابت — بقى طول المشوار بيتظبط على سرعة اللاعب
  var STOP_COOL = 8;           // ثواني قبل ما الموقف يستقبل حد تاني
  var BOARD_SPD = 14;          // أقصى سرعة للركوب/التنزيل بالمتر/ثانية (٥٠ كم/س)
  var BOARD_ARC = 12;          // طول منطقة الموقف على الطريق بالمتر
  var BOARD_LAT = 20;          // التسامح العرضي بالمتر (النطاق الجنبي كله — الرصيف أوسع من الرصيف المرسوم)
  // مكان الموقف العرضي الحقيقي: في المقطع الزراعي الطريق أضيق، فنقرّبه لأقرب نقطة السواق يقدر يوصلها
  function stopLat(s2) { return clamp(s2.rad - R, -bandEdgeAt(s2.a) + 0.6, -2.6); }
  var tripDest = -1, tripFrom = -1;
  function stopFwd(s2) { return ((s2.a - player.a + TAU) % TAU) * R; }   // المسافة للأمام على الطريق
  function tripReset() { tripDest = -1; tripFrom = -1; }
  // الموقف بياخد راكب واحد، وبعدها يستريح شوية ويرجع (بدل ما يتقفل للأبد)
  function finishStop(s2) {
    s2.done = true; s2.cool = clock + STOP_COOL;
    if (s2.zone) s2.zone.visible = false;
    if (s2.people) for (var i = 0; i < s2.people.length; i++) s2.people[i].visible = false;
  }
  function stopsTick() {
    for (var i = 0; i < stopSpots.length; i++) {
      var s2 = stopSpots[i];
      if (!s2.done || !s2.cool || clock < s2.cool) continue;
      s2.done = false; s2.cool = 0;
      if (s2.zone) s2.zone.visible = true;
      if (s2.people) for (var p = 0; p < s2.people.length; p++) s2.people[p].visible = true;
    }
  }
  // لو الراكب عدّى موقف الوصول، الوجهة تتنقل للموقف اللي بعده بدل ما يلف الطريق كله تاني
  function tripTick() {
    if (M().key !== 'shift' || player.pax <= 0 || tripDest < 0) return;
    var s2 = stopSpots[tripDest];
    if (!s2) { tripReset(); return; }
    if (stopFwd(s2) > TAU * R - 150) tripDest = (tripDest + 1) % stopSpots.length;   // عدّى الموقف؟ (بقى وراه) الوجهة تتنقل لللي بعده
  }
  // فرملة تلقائية عند الموقف: زي التاكسي اللي بيهدي عند الرصيف — عشان المشوار يخلص من غير ما تحتاج تهدّي بنفسك
  function stopsAssist() {
    if (M().key !== 'shift' || state !== 'play' || frozen) return;
    var target = null, bd = 1e9;
    if (player.pax > 0) {
      if (tripDest < 0) return;
      target = stopSpots[tripDest];
    } else {
      for (var i = 0; i < stopSpots.length; i++) {
        var s2 = stopSpots[i];
        if (s2.done) continue;
        if (Math.abs(player.lat - stopLat(s2)) > 14) continue;   // الفرملة التلقائية في حارة الموقف بس
        var f = stopFwd(s2);
        if (f < 2 || f > 75) continue;
        if (f < bd) { bd = f; target = s2; }
      }
    }
    if (!target) return;
    if (Math.abs(player.lat - stopLat(target)) > 14) return;
    var fwd = stopFwd(target);
    if (fwd > 75) return;
    var capSpd = Math.max(9, Math.min(30, fwd * 0.38));   // كل ما تقرب من الموقف، السرعة المسموحة تقل
    if (player.speed > capSpd) player.speed = capSpd;
  }
  function tryBoard() {
    if (state !== 'play' || frozen) return;
    if (player.speed > BOARD_SPD) return;
    var cap = carCap(), shift = (M().key === 'shift');
    for (var i = 0; i < stopSpots.length; i++) {
      var s2 = stopSpots[i];
      if (s2.done) continue;
      // في الوردية: الراكب اللي معاك بيتنزّل عند موقف الوصول بس
      if (shift && player.pax > 0 && tripDest >= 0 && i !== tripDest) continue;
      var d = Math.abs(((player.a - s2.a + Math.PI * 3) % TAU) - Math.PI) * R;
      if (d > BOARD_ARC) continue;
      if (Math.abs(player.lat - stopLat(s2)) > BOARD_LAT) continue;
      if (clock - (s2.last || -9) < 1.2) continue;
      s2.last = clock;
      var readyDrop = shift ? (player.pax > 0) : (player.pax >= cap);   // وردية: أي راكب معاك بيتنزّل
      if (readyDrop) {
        var got = player.pax * (9 + Math.round(Math.random() * 8));
        player.cash += got; player.score += Math.round(got * gsn('farePointsMul', 1)); player.fareCash = (player.fareCash || 0) + got;
        if (M().key === 'shift') {
          fares++;                                   // المشوار بيتحسب هنا: عند التنزيل
          if (got > fareBest) fareBest = got;
          toastFresh('نزّلت ' + player.pax + ' راكب  +' + fmtN(got) + ' ج   (' + fares + '/' + FARES + ')', 'ride');
          tripReset();
          if (fares >= FARES) { player.pax = 0; finishStop(s2); endGame(true); return; }
        } else toast('نزّلت ' + player.pax + ' راكب  +' + fmtN(got) + ' ج', 'ride');
        say('يلا بقى، سلام عليكم', s2.people && (s2.people[1] || s2.people[0]));
        player.pax = 0;
        finishStop(s2);
        return;
      }
      player.pax++;
      if (shift) {
        // طول المشوار بيتظبط على متوسط سرعتك: مشوار ≈ ١٠٠ ثانية (دقيقة ونص لتانين) مهما كنت سايق إزاي
        var _leg = TAU * R / stopSpots.length;
        var _av = clock > 25 ? runDist / clock : 10;                       // م/ث
        var _want = clamp(_av * 95, 460, 1900);                               // متر
        var _n = Math.max(1, Math.min(stopSpots.length - 2, Math.round(_want / _leg)));
        tripFrom = i; tripDest = (i + _n) % stopSpots.length;
      }
      var fare = 12 + Math.round(Math.random() * 16);
      player.cash += fare; player.fareCash = (player.fareCash || 0) + fare;
      toast('راكب طلع  +' + fare + ' ج   (' + player.pax + '/' + cap + ')', 'ride');
      say('آه على بركة الله', s2.people && (s2.people[1] || s2.people[0]));
      if (Sfx.coin) Sfx.coin(); else Sfx.reach();
      finishStop(s2);
      return;
    }
  }

  // ============================================================
  //  كلام الركاب: فقاعة نص فوق الزبون + صوت
  // ============================================================
  var bubbleSp = null, bubbleT = 0;
  function bubbleTexture(text) {
    var W = 512, H = 160, cv = makeCanvas(W, H), x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.96)';
    x.strokeStyle = 'rgba(20,22,26,.18)'; x.lineWidth = 4;
    rr(x, 6, 6, W - 12, 118, 26); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(W / 2 - 16, 122); x.lineTo(W / 2 + 16, 122); x.lineTo(W / 2, 154); x.closePath();
    x.fillStyle = 'rgba(255,255,255,.96)'; x.fill();
    x.fillStyle = '#1b2027';
    x.font = 'bold 44px "Segoe UI",Tahoma,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, W / 2, 66);
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  }
  // ملفات صوت الركاب (mp3) — لو موجودة بتشتغل، ولو لأ نرجع لنطق المتصفح
  var VOICE_FILES = {
    'آه على بركة الله': 'board', 'يلا بقى، سلام عليكم': 'dropoff', 'يا ابني براحه هقع': 'fast',
    'على جنب يا سطا': 'side', 'المقطم': 'landmark', 'توكتوك': 'tuktuk'
  };
  var VOICE_AUD = {};
  function voiceFor(text) {
    var k = VOICE_FILES[text]; if (!k) return null;
    var a = VOICE_AUD[k];
    if (a) return a.err ? null : a;
    try {
      a = new Audio('assets/voices/' + k + '.mp3'); a.preload = 'auto';
      a.addEventListener('canplaythrough', function () { a.ok = true; });
      a.addEventListener('error', function () { a.ok = false; a.err = true; });
      VOICE_AUD[k] = a;
      return a;
    } catch (e) { VOICE_AUD[k] = null; }
    return null;
  }
  (function voiceRetryHook() {
    var go = function () {
      var t = window.__voiceRetry;
      if (!t) return;
      window.__voiceRetry = null;
      var va = voiceFor(t);
      if (va) { try { va.currentTime = 0; va.play(); } catch (e) {} }
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, go, { passive: true });
    });
  })();
  function speakText(text) {
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'ar-EG'; u.rate = 1.0; u.pitch = 1.0; u.volume = 1;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }
  function say(text, sp) {
    var va = voiceFor(text);
    if (va) {
      try {
        va.currentTime = 0;
        var pr = va.play();
        if (pr && pr.catch) pr.catch(function () {
          // المتصفح رفض التشغيل (مفيش لمسة من المستخدم) — نسكت ونحاول تاني بعد أول لمسة
          window.__voiceRetry = text;
        });
        window.__voicePlayed = text;
      } catch (e) { window.__voiceRetry = text; }
    }
    // مفيش ملف صوت؟ السطر بيفضل نص بس — ممنوع نطق المتصفح للركاب
    if (!sp) {
      var best = null, bd = 1e9;
      for (var i = 0; i < stopSpots.length; i++) {
        var st = stopSpots[i];
        var d = Math.abs(((player.a - st.a + Math.PI * 3) % TAU) - Math.PI) * R;
        if (d < bd && st.people.length) { bd = d; best = st.people[1] || st.people[0]; }
      }
      if (best && bd <= 45) sp = best;   // الراكب اللي قدامك بس
    }
    if (!sp) return;
    if (!bubbleSp) {
      bubbleSp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false }));
      bubbleSp.scale.set(4.4, 1.38, 1);
      bubbleSp.center.set(0.5, 0);
      scene.add(bubbleSp);
    }
    var _oldBub = bubbleSp.material.map;
    bubbleSp.material.map = bubbleTexture(text);
    if (_oldBub && _oldBub !== bubbleSp.material.map) { try { _oldBub.dispose(); } catch (e) {} }
    bubbleSp.material.needsUpdate = true;
    if (sp) bubbleSp.position.set(sp.position.x, 2.05, sp.position.z);
    else { var pb2 = playerPose(); bubbleSp.position.set(pb2.x, 2.62, pb2.z); }   // الراكب جوه العربية
    bubbleSp.visible = true;
    bubbleT = 3.2;
    window.__lastSay = text;
  }
  function sayTick(dt) {
    if (bubbleT > 0) { bubbleT -= dt; if (bubbleT <= 0 && bubbleSp) bubbleSp.visible = false; }
  }

  // عدّاد «الركاب فاضلهم NN متر» فوق أقرب موقف
  var distSp = null;
  function distTexture(n, dest) {
    var W = 512, H = 128, cv = makeCanvas(W, H), x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(20,22,26,.82)';
    rr(x, 8, 14, W - 16, 100, 22); x.fill();
    x.fillStyle = '#ffd23f';
    var txt = (dest ? 'فاضل للوصلة ' : 'الركاب فاضلهم ') + n + ' متر';
    var fs = 46, maxW = W - 64;
    x.font = 'bold ' + fs + 'px "Segoe UI",Tahoma,sans-serif';
    // التكست بيتصغّر لحد ما يدخل جوه البوكس — من غير قص
    while (fs > 20 && x.measureText(txt).width > maxW) {
      fs -= 2;
      x.font = 'bold ' + fs + 'px "Segoe UI",Tahoma,sans-serif';
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(txt, W / 2, 64);
    window.__lastDistLabel = { t: txt, fs: fs, w: Math.round(x.measureText(txt).width), max: maxW };
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  }
  var distLast = -1, distTick = 0;
  function distTickFn(dt) {
    if (state !== 'play') { if (distSp) distSp.visible = false; return; }
    distTick -= dt; if (distTick > 0) return;
    distTick = 0.15;
    var best = null, bd = 1e9, carry = (M().key === 'shift' && player.pax > 0 && tripDest >= 0) ? stopSpots[tripDest] : null;
    if (carry) { best = carry; bd = stopFwd(carry); }
    else for (var i = 0; i < stopSpots.length; i++) {
      var st = stopSpots[i];
      if (st.done) continue;
      var d = Math.abs(((player.a - st.a + Math.PI * 3) % TAU) - Math.PI) * R;
      if (d < bd) { bd = d; best = st; }
    }
    if (!best || bd > (carry ? 700 : 140)) { if (distSp) distSp.visible = false; return; }
    if (!distSp) {
      distSp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }));
      distSp.scale.set(7.6, 1.9, 1);
      distSp.center.set(0.5, 0);
      scene.add(distSp);
    }
    var n = Math.max(0, Math.round(bd));
    if (n !== distLast) {
      distLast = n;
      var _oldTex = distSp.material.map;
      var _newTex = distTexture(n, !!carry);
      distSp.material.map = _newTex;
      distSp.material.needsUpdate = true;
      if (_oldTex && _oldTex !== _newTex) {                       // القديم كان بيتساب للـGC — بقى بيتشال فورًا
        try { if (_oldTex.image) { _oldTex.image.width = 1; _oldTex.image.height = 1; } } catch (e) {}
        try { _oldTex.dispose(); } catch (e) {}
      }
    }
    distSp.position.set(Math.cos(best.a) * (best.rad - 2.2), 2.6, Math.sin(best.a) * (best.rad - 2.2));
    distSp.visible = true;
  }

  function placeAll(dt) {
    // دورة اليوم
    dayPhase = (dayPhase + dt / DAYLEN) % 1;
    dayAcc += dt;
    if (dayAcc > 0.1) { dayAcc = 0; setTodPhase(dayPhase); }
    if (typeof animateToll === 'function') animateToll(clock || 0);
    if (feluccas.length) {
      for (var fi = 0; fi < feluccas.length; fi++) {
        var F = feluccas[fi];
        F.a += F.sp * dt / R;
        if (F.a > NILE_A + NILE_DA - 0.03) F.a = NILE_A + 0.03;   // المركب ما يطلعش على الرمل
        F.g.position.set(Math.cos(F.a) * F.rad, 0.1 + Math.sin((clock || 0) * 1.3 + F.ph) * 0.07, Math.sin(F.a) * F.rad);
        F.g.rotation.y = Math.atan2(-Math.cos(F.a), -Math.sin(F.a)) + Math.PI / 2;
        F.g.rotation.z = Math.sin((clock || 0) * 0.9 + F.ph) * 0.045;
      }
    }
    if (toastQ.length && clock) {
      for (var qi = toastQ.length - 1; qi >= 0; qi--) {
        if (clock >= toastQ[qi].t) { toast(toastQ[qi].m); toastQ.splice(qi, 1); }
      }
    }
    updateSignals();
    if (state === 'play') {
      stopsTick(); tripTick(); stopsAssist();
      tryBoard();
      if (player.speed > 62 && clock - lastNag > 9) { lastNag = clock; speak('ما تهدي علينا يا اسطى هتموتنا'); }
      if (!chalCar || !chalCar.mesh) { chalT += dt; if (chalT > chalNext) spawnChallenger(); }
      else {
        chalCar.chalT = (chalCar.chalT || 0) + dt;
        var dc = ((player.a - chalCar.a + Math.PI * 3) % TAU) - Math.PI;
        if (chalCar.chal && dc > 0.0012) {
          chalCar.chal = false;
          player.cash += 300; player.score += 250; player.bonusCash = (player.bonusCash || 0) + 300;
          speak('كسبت التحدي  +٣٠٠ج');
        }
        if (chalCar.chalT > 26 || Math.abs(dc) * R > 320) { chalCar.chal = false; chalCar = null; chalT = 0; }
      }
    }
    if (state === 'play') {
      // غرز: بنعدّي جنب عربية على مسافة قريبة وبسرعة
      if (player.speed > 20) {
        for (var ti2 = 0; ti2 < traffic.length; ti2++) {
          var tc = traffic[ti2];
          if (!tc.mesh) continue;
          var dA2 = ((tc.a - player.a + Math.PI * 3) % TAU) - Math.PI;
          var dm2 = dA2 * R;
          if (dm2 < -18 || dm2 > 18) { tc.passed = false; continue; }
          if (tc.passed) continue;
          if (Math.abs(tc.lat - player.lat) < 3.4 && dm2 > 1.2 && dm2 < 9) {
            tc.passed = true;
            player.threads = (player.threads || 0) + 1;
            if (player.threads % 3 === 0) {
              var thr = ['غرزة نضيفة يا اسطى', 'إيدك حلوة في الغرز', 'عدّيتها بالعافية يا معلم'];
              speak(thr[player.threads % thr.length]);
              player.cash += 20; player.bonusCash = (player.bonusCash || 0) + 20;
            }
          }
        }
      }
      // تعليم أول دقيقة (أول جولة بس)
      if (tutStep >= 0) {
        var okT = false;
        if (tutStep === 0) okT = player.dist > 45;
        else if (tutStep === 1) okT = (window.__beeps || 0) > 0;
        else if (tutStep === 2) okT = (player.threads || 0) > 0;
        else if (tutStep === 3) okT = !!radar.passed;
        if (okT) {
          tutStep++;
          if (tutStep < TUT.length) speak(TUT[tutStep]);
          else {
            tutStep = -1;
            try { localStorage.setItem('atariq.tut', '1'); } catch (e) {}
            toast('تمام كده — كمل مشوارك');
          }
        }
      }
      var drA = ((radar.a - player.a + Math.PI * 3) % TAU) - Math.PI;
      var drM = drA * R;
      if (drM > 0 && drM < 230 && !radar.warned) { radar.warned = true; speak('رادار قدامك — ١٠٠ كم/س'); }
      if (drM <= 0 && drM > -40 && !radar.passed) {
        radar.passed = true;
        var kmhR = player.speed * 3.6;
        if (kmhR > 100) {
          var fine = Math.min(Math.round(player.cash), radar.fine);
          var _cashBefore = player.cash; player.cash = Math.max(0, player.cash - radar.fine); player.fines = (player.fines || 0) + (_cashBefore - player.cash);
          toast('مخالفة رادار: ' + Math.round(kmhR) + ' كم/س  ' + (fine > 0 ? '-' + fine + 'ج' : 'إنذار'));
          Sfx.crash();
        } else {
          toast('عدّيت الرادار صح  ' + Math.round(kmhR) + ' كم/س');
        }
      }
      if (drM < -500) { radar.passed = false; radar.warned = false; }
    }
    if (state === 'play' && showSpot && nearSpot(showSpot, 26)) {
      if (!showNear) { showNear = true; speak('المعرض قدامك — دوس E تشوف العربيات'); }
    } else if (showNear && (!showSpot || !nearSpot(showSpot, 30))) { showNear = false; }
    if (state === 'play' && repairSpot && nearSpot(repairSpot, 11)) {
      shopNear = true;
      if (Math.abs(player.speed) < 2.5 && player.hp < player.hpMax - 1) askRepair();      // وقف على جنب → العامل بيسأل
    } else if (shopNear && (!repairSpot || !nearSpot(repairSpot, 15))) { shopNear = false; repairAsked = false; }
    // نيترو: شعلة جزيئات حقيقية لورا من الشكمان + دخان خفيف لما النيترو مقفول
    if (flameParts.length) {
      var pp2 = playerPose();
      var fw2 = { x: -Math.sin(player.a), z: Math.cos(player.a) };
      var rt2 = { x: Math.cos(player.a), z: Math.sin(player.a) };
      var pts = exhaustPts();
      var small = (pts.length === 1 && pts[0].back < 1.6) ? 0.55 : 1;
      var on = !!player.nitroOn;
      var nEm = on ? Math.min(4, Math.max(1, Math.round(dt * 46))) : 0;
      for (var e2 = 0; e2 < pts.length; e2++) {
        var pt = pts[e2];
        var jx = pp2.x - fw2.x * pt.back + rt2.x * pt.x;
        var jz = pp2.z - fw2.z * pt.back + rt2.z * pt.x;
        for (var q2 = 0; q2 < nEm; q2++) {
          var fp = freePart(flameParts); if (!fp) break;
          fp.sp.position.set(jx + rand(-0.05, 0.05), pt.y + rand(-0.05, 0.05), jz + rand(-0.05, 0.05));
          var jv = player.speed * 0.14 + 6.0;                 // اللهب بيخرج لورا
          fp.vx = -fw2.x * jv + rt2.x * rand(-0.9, 0.9);
          fp.vz = -fw2.z * jv + rt2.z * rand(-0.9, 0.9);
          fp.vy = rand(0.15, 1.6);
          fp.max = 0.12 + Math.random() * 0.08;
          fp.t = fp.max;
          fp.s0 = (0.55 + Math.random() * 0.35) * small;
          var hh = Math.random();
          fp.sp.material.color.setHex(hh < 0.45 ? 0xdff1ff : (hh < 0.85 ? 0xffc070 : 0xff7a20));
        }
        // دخان الشكمان: مش مع النيترو
        if (!on && Math.random() < Math.min(1, dt * 11)) {
          var sm = freePart(smokeParts);
          if (sm) {
            sm.sp.position.set(jx + rand(-0.08, 0.08), pt.y + 0.05, jz + rand(-0.08, 0.08));
            sm.vx = -fw2.x * 1.4 + rt2.x * rand(-0.4, 0.4);
            sm.vz = -fw2.z * 1.4 + rt2.z * rand(-0.4, 0.4);
            sm.vy = rand(0.45, 0.95);
            sm.max = 0.95 + Math.random() * 0.5;
            sm.t = sm.max;
            sm.s0 = (0.50 + Math.random() * 0.30) * small;
            sm.sp.material.color.setHex(0xd8d8d2);
          }
        }
      }
      function stepParts(pool, grow, alpha) {
        for (var i2 = 0; i2 < pool.length; i2++) {
          var p2 = pool[i2];
          if (p2.t <= 0) { if (p2.sp.visible) p2.sp.visible = false; continue; }
          p2.t -= dt;
          if (p2.t <= 0) { p2.sp.visible = false; continue; }
          var k2 = p2.t / p2.max;
          p2.sp.position.x += p2.vx * dt; p2.sp.position.y += p2.vy * dt; p2.sp.position.z += p2.vz * dt;
          var sc2 = p2.s0 * (grow ? (1.9 - k2 * 0.9) : (0.35 + k2 * 1.05));
          p2.sp.visible = true;
          p2.sp.scale.set(sc2 * (grow ? 1.0 : 0.78), sc2 * (grow ? 1.0 : 1.95), 1);
          p2.sp.material.opacity = alpha * k2 * k2;
        }
      }
      stepParts(flameParts, false, 0.95);
      stepParts(smokeParts, true, 0.42);
    }
    if (player.mesh) {
      var p = playerPose();
      player.mesh.position.set(p.x, 0.02, p.z);
      var psp = player.mesh.userData.sprite;
      if (psp) {
        psp.material.rotation = player.lean * 0.7 + player.slip;
        var sh = Math.min(0.035, player.speed * 0.0006);
        psp.position.y = rand(-sh, sh);
        psp.position.x = rand(-sh * 0.6, sh * 0.6);
      }
    }
    for (var i = 0; i < traffic.length; i++) placeTraffic(traffic[i], dt);
  }

  // كتلة كل نوع: بتحكم قوة الخبطة
  var KIND_MASS = { moto: 0.3, moto2: 0.3, moto_sport: 0.3, scooter: 0.25, tuktuk: 0.55, bajaj: 0.55,
    verna: 1, verna_white: 1, verna_black: 1, fiat128: 0.95, beetle: 0.95, porsche: 0.9, cyber: 1.5, u9: 1.4, tesla: 1.4,
    van_suz: 1.15, van_blue: 1.3, pickup: 1.4, microbus: 1.6, truck: 2.3 };
  function massOf(n) { return KIND_MASS[n] || 1; }

  // خبط الحواجز/السور: بيبطّأ وبيزقّ، من غير ضرر على الصحة
  var repairAsked = false;
  function askRepair() {
    if (state !== 'play' || repairAsked) return;
    repairAsked = true;
    var cost = repairCost();
    var full = player.hp >= player.hpMax - 1;
    if (full) { toast('العربية تمام… مش محتاجة حاجة'); return; }
    var body = '<div class="ask">' +
      (full ? 'العربية تمام… مش محتاجة حاجة' :
        '<b>عايز تصلح؟</b><br><small>التكلفة ' + cost + ' ج · حالتك ' + Math.round(player.hp) + '/' + Math.round(player.hpMax) + '</small>') +
      '</div><div class="btns"><button data-r="yes">أه</button><button data-r="no">لا</button></div>';
    openModal('الورشة', 'العامل واقف جنبك', body);
  }
  // modalBody معرّف تحت بـ var (بيتحطّ في 5113)، فكان null هنا والليسنر عمره ما اتعلّق.
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#modalBody button[data-r]') : null;
    if (!b) return;
    var r = b.getAttribute('data-r');
    closeModal();
    if (r === 'yes') repairCar();
  });
  function repairCost() {
    var miss = Math.max(0, player.hpMax - player.hp);
    return Math.max(40, Math.ceil(miss * 1.6 / 10) * 10);
  }
  function repairCar() {
    if (state !== 'play') return;
    if (player.hp >= player.hpMax - 1) { toast('العربية تمام… مش محتاجة حاجة'); return; }
    var cost = repairCost();
    if (PROG.cash < cost) { toast('الإصلاح بيكلّف ' + cost + ' ج — مش معاك'); return; }
    PROG.cash -= cost;
    player.hp = player.hpMax;
    saveProg();
    toast('الورشة صلّحت العربية  -' + fmtN(cost) + ' ج');
    repairAsked = false;
    try { Sfx.reach(); } catch (e) {}
  }

  function wallBump(v) {
    var k = clamp(Math.abs(v) / 9, 0.25, 1);
    player.speed *= (1 - 0.22 * k);
    player.hitT = 0.25;
    Sfx.crash();
    if (v > 4.5) toast('خبطت في الرصيف… خد بالك');
  }

  var __lastHitId = null;
  function crash(amount, pushLat, info) {
    if (player.hp <= 0) return;
    if (state === 'play') runCrashes++;
    if (player.invT > 0) { player.speed *= 0.9; return; }   // ثانية سماح: الخبطة الواحدة مش بتتكرر
    try {
      var rec = { d: Math.round(player.dist), sp: +player.speed.toFixed(1), a: +amount.toFixed(2), hp: Math.round(player.hp) };
      if (info) {
        rec.k = info.k; rec.rel = +(+info.rel).toFixed(1); rec.ds = +(+info.ds).toFixed(2); rec.id = info.id;
        rec.same = (info.id === __lastHitId);
        __lastHitId = info.id;
      }
      (window.__crashLog = window.__crashLog || []).push(rec);
      if (window.__crashLog.length > 200) window.__crashLog.shift();
    } catch (e) {}
    amount = amount * M().dmg * 0.16;   // الخبطة البسيطة تنقص جزء صغير جدًا، والشديدة تنقص أكتر
    if (amount <= 0) { player.speed *= 0.72; Sfx.brake(); return; }
    player.hp = Math.max(0, player.hp - amount);
    var hpPct = player.hp / player.hpMax;
    if (hpPct <= 0.35 && !player._hpWarn) { player._hpWarn = 1; toast('العربية بتباظ… خد بالك'); try { Sfx.brake(); } catch (e) {} }
    if (hpPct > 0.4) player._hpWarn = 0;
    if (el.flash) { el.flash.style.opacity = '0.55'; }
    Sfx.crash();
    player.speed *= 0.42;
    player.invT = 0.9;
    if (pushLat) { player.latV = pushLat; }
    if (player.hp <= 0) endGame(false, 'hp');
  }

  function update(dt) {
    if (player.invT > 0) player.invT = Math.max(0, player.invT - dt);
    // مدخلات
    var left = keys['ArrowLeft'] || keys['a'] || keys['A'];
    var right = keys['ArrowRight'] || keys['d'] || keys['D'];
    // التحكم الأساسي زي بيبو: ↑ نيترو، ↓ رجوع، مسافة فرملة/وقوف، W بنزين
    var gas = keys['w'] || keys['W'];
    var hand = keys[' '] || keys['Spacebar'] || keys['Space'];      // سبيس = فرامل يد: وقفة كاملة
    var brake = hand || keys['s'] || keys['S'];
    var rev = keys['ArrowDown'] || keys['x'] || keys['X'];
    var nitroKey = keys['ArrowUp'] || keys['Shift'] || keys['shift'];
    hornTick(dt);
    for (var hi = 0; hi < traffic.length; hi++) {
      var th = traffic[hi];
      if (th.hornSlowT > 0) { th.hornSlowT -= dt; if (th.hornSlowT <= 0 && th.baseSpd0 !== undefined) th.baseSpd = th.baseSpd0; }
    }

    var accel = 15 * M().accel * CAR_ACC, maxSpd = MAXSPD * M().maxMul;
    var wasNitro = player.nitroOn;
    // هيستيريسيس: بعد ما يفضى مايرجعش يشتغل غير لما يتملى شوية — كان بيرعش
    if (player.nitro <= 0.02) { player.nitroLock = true; player.nitroReady = false; }
    if (player.nitro >= 0.55) player.nitroLock = false;
    if (!nitroKey) player.nitroReady = true;          // لازم تسيب الزرار وتدوس تاني
    player.nitroOn = !!(nitroKey && player.nitroReady && !player.nitroLock && player.nitro > 0.02 && player.speed > 3);
    // شلنا الدفعة اللحظية (+7 م/ث): كانت بتعمل رجّة عند لحظة الضغط
    if (nitroKey && player.nitro > 0.02) {
      maxSpd = NITROSPD * M().maxMul * 1.10; accel = gsn('nitroAccel', 38) * M().accel * CAR_ACC;
      player.nitro = Math.max(0, player.nitro - dt * gsn('nitroDrainPerSec', 0.20) / (1 + PROG.upNitro * 0.4));   // ~5 ثواني نيترو كامل
    } else {
      player.nitro = Math.min(1, player.nitro + dt * gsn('nitroRefillPerSec', 0.16));   // يتملى في ~6 ثواني
    }

    if (shiftBoardT > 0 && state === 'play') {
      shiftBoardT -= dt; player.speed = 0; player.latV = 0;
      if (shiftBoardT <= 0) { player.pax = 1; toast('راكب ركب — يلا بينا', 'ride'); try { Sfx.coin(); } catch (e) {} }
    }
    if (!rev && (gas || nitroKey || (state === 'play' && player.speed < 25 && !brake && coastT <= 0)) && shiftBoardT <= 0) player.speed += accel * dt;   // بنزين/نيترو/سير ٩٠ — الرجوع والفرملة بيلغوها
    if (hand) {                                                      // فرامل اليد: تقف على صفر وتثبت مكانها
      player.speed = Math.max(0, player.speed - (34 + Math.abs(player.speed) * 0.95) * dt);
      if (player.speed < 0.4) player.speed = 0;
    } else if (brake) player.speed -= Math.min(26 + Math.abs(player.speed) * 0.5, 34) * dt;   // فرملة عادية (S): من ٩٠ كم/س في ~١٠ متر
    if (rev) {                                                     // ▼ على الموبايل: فرملة متدرجة (٩ م/ث²) وبعدين رجوع لورا
      if (player.speed > 0.6) player.speed = Math.max(0, player.speed - 9 * dt);
      else player.speed = Math.max(-7, player.speed - 5 * dt);
    }
    if (rev || brake) coastT = 1.5;                                // بعد الفرملة: مسافة قصيرة من غير تسريع تلقائي (تقدر تمسك ٤٠–٥٠ كم/س)
    else if (coastT > 0) coastT = Math.max(0, coastT - dt);
    if (!gas && !brake && !rev) player.speed = Math.max(0, player.speed - 5.5 * dt);
    // نهاية النيترو: ننزل بالسرعة بهدوء مش نقصها فجأة (كان بيبقى فيه رجّة)
    if (player.speed > maxSpd) player.speed = Math.max(maxSpd, player.speed - 12 * dt);
    player.speed = clamp(player.speed, -7, maxSpd);
    if (player.speed > player.top) player.top = player.speed;

    // توجيه جانبي + انزلاق/درِفت
    // يمين = يمين (lat بيقل ناحية اليمين) والتوجيه تدريجي
    var steerIn = (left ? 1 : 0) - (right ? 1 : 0);
    var spdK = clamp(player.speed / 26, 0, 1.7);
    // غرز: استجابة أسرع مع السرعة، وثبات في الخط لما تسيب الدركسيون
    player.steerS = lerp(player.steerS || 0, steerIn, Math.min(1, dt * 26));
    // جوه فتحة الجزيرة: توجيه أقوى عشان العبور يبقى سهل مش مهمة
    var gapD0 = ((player.a - WSHOP_A + Math.PI * 3) % TAU) - Math.PI;
    var nearGap = Math.abs(gapD0) < MGAP_HALF;
    var steerAcc = 29 * (0.80 + spdK * 0.60) * (nearGap ? 2.6 : 1);
    player.latV += player.steerS * steerAcc * dt;
    // داخل الفتحة: سرعة عبور جانبية مضمونة (~١٤ م/ث) عشان العبور يبقى ٢-٣ ثواني
    if (nearGap && steerIn) player.latV = steerIn * 14;
    var maxLat = (18 + spdK * 10) * (nearGap ? 2.0 : 1);
    player.latV = clamp(player.latV, -maxLat, maxLat);
    player.drifting = (brake && player.speed > 16 && Math.abs(steerIn) > 0) || (nitroKey && player.speed > 24 && Math.abs(steerIn) > 0);
    var grip = player.drifting ? 0.55 : 0.05;
    // تصفير سريع للانحراف لما مفيش تحكم: العربية تثبت في حارتها مش تفضل تزحف
    if (!steerIn && !player.drifting) {
      // مفيش تحكم: العربية تقف على خطها فورًا ومتزحفش
      player.latV *= Math.pow(0.0004, dt);
      if (Math.abs(player.latV) < 0.7) player.latV = 0;
      if (!nearGap && Math.abs(player.latV) < 0.7) {
        // تثبيت في نص الحارة الأقرب
        var lnC = 0, lnD = 1e9;
        for (var li2 = 0; li2 < LANES.length; li2++) {
          var d2 = Math.abs(player.lat + LANES[li2]);
          if (d2 < lnD) { lnD = d2; lnC = -LANES[li2]; }
        }
        if (lnD < 2.4) player.lat = lerp(player.lat, lnC, Math.min(1, dt * 5));
      }
    }
    player.latV *= Math.pow(grip, dt);
    player.slip = lerp(player.slip, player.drifting ? clamp(-player.latV * 0.02, -0.35, 0.35) : 0, Math.min(1, dt * 8));
    if (state === 'play') {
      var skidI = player.drifting ? Math.min(1, Math.abs(player.latV) / 13) : 0;
      if (player.scrapeT > 0) skidI = Math.max(skidI, 0.45);
      Sfx.skid(skidI, player.speed);
    }
    player.lat += player.latV * dt;
    // حد الأسفلت: مفيش طلوع على الرصيف العالي — العربية بتخبط في البردورة وبترجع
    var latLim = ROAD_EDGE - 1.0;
    if (player.lat > latLim) { player.lat = latLim; if (player.latV > 0) player.latV = 0; }
    if (player.lat < -latLim) { player.lat = -latLim; if (player.latV < 0) player.latV = 0; }

    // آثار الكاوتش + صرير
    if (player.drifting && player.speed > 9) {
      player.markT += dt;
      var fw0 = { x: -Math.sin(player.a), z: Math.cos(player.a) };
      var rt0 = { x: Math.cos(player.a), z: Math.sin(player.a) };
      var cx0 = Math.cos(player.a) * (R + player.lat), cz0 = Math.sin(player.a) * (R + player.lat);
      var yawM = Math.PI - player.a + player.slip;
      var stepM = 0.035;
      while (player.markT > stepM) {
        player.markT -= stepM;
        var bx = cx0 - fw0.x * 1.35, bz = cz0 - fw0.z * 1.35;
        var segLen = Math.max(0.55, player.speed * stepM * 1.3);
        marks.put(bx + rt0.x * 0.82, bz + rt0.z * 0.82, yawM, 0.26, segLen);
        marks.put(bx - rt0.x * 0.82, bz - rt0.z * 0.82, yawM, 0.26, segLen);
      }
      player.sqT += dt;
      if (player.sqT > 0.55) { player.sqT = 0; Sfx.squeal(); }
    } else { player.markT = 0; player.sqT = 0; }

    if (player.scrapeT > 0) player.scrapeT -= dt;
    if (player.hitT > 0) player.hitT -= dt;

    // إشارات (تكّة)
    if (steerIn !== 0) {
      player.tickT += dt;
      if (player.tickT > 0.42) { player.tickT = 0; Sfx.tick(); }
    } else player.tickT = 0;

    // حدود الأسفلت الحقيقية: العربية ما تخرجش عن الطريق خالص
    var bandEdge = bandEdgeAt(player.a);
    var latMin = -bandEdge, latMax = -2.6;   // كتف واسع: تقدر تطلع على رامب الورشة
    // فتحة الجزيرة: تقدر تعدّي للناحية التانية عند الورشة بس
    var gapD = ((player.a - WSHOP_A + Math.PI * 3) % TAU) - Math.PI;
    var inGap = Math.abs(gapD) < MGAP_HALF;
    if (inGap) { latMin = -22.4; latMax = 22.4; }
    else if (player.lat > 0) { latMin = 2.6; latMax = bandEdge; }   // على الناحية التانية: الجزيرة حيطة
    if (player.lat < latMin || player.lat > latMax) {
      var tgtLat = clamp(player.lat, latMin, latMax);
      var dLat = tgtLat - player.lat;
      var stepLat = clamp(dLat, -16 * dt, 16 * dt);   // رجوع سلس مش نقلة
      player.lat += stepLat;
      if (Math.abs(dLat) > 0.02) {
        if (Math.abs(player.latV) > 4.5) wallBump(player.latV);
        else player.speed *= Math.pow(0.30, dt);      // تبطّأ جامد على حد الأسفلت
        player.latV *= 0.25;   // تهدية مش قذف لبرّا
      }
    }

    // على الرصيف: تبطّأ بس، من غير أي قوة تزقّ العربية
    if (Math.abs(player.lat) > 21.4 && Math.abs(player.lat) < 25.6) player.speed *= Math.pow(0.55, dt);
    // ميل الجسم
    var targetLean = clamp(player.latV * 0.012, -0.09, 0.09);   // +latV = شمال → ميل شمال
    player.lean = lerp(player.lean, targetLean, Math.min(1, dt * 6));

    // مسافة
    var d = player.speed * dt;
    player.dist += d; runDist += Math.abs(d);
    player.a = (player.a + d / R) % TAU;

    // مشوار
    if (player.dist >= mission.next) {
      var kmJob = Math.max(0.3, (mission.next - (mission.lastDist || 0)) / 1000);
      var jr = jobReward(kmJob);
      var reward = jr.reward;
      player.cash += reward; player.score += 100; player.fareCash = (player.fareCash || 0) + reward;
      var msg = jr.msg + '  +' + reward + 'ج';
      if (M().time > 0) { timeLeft += 12; msg = jr.msg + '  +12 ثانية'; }
      if (jobOf().k === 'taxi') taxiFares++;
      // عدّاد مشاوير الوردية بيتزوّد عند تنزيل الراكب (tryBoard) مش عند المسافة
      speak('«على جنب يا اسطى»');
      toastLater(msg, 1.6);
      toastLater('«استنى يا اسطى»', 3.4);
      Sfx.reach();
      nextMission();
      if (M().key === 'shift') mission.next = player.dist + rand(jobGap()[0], jobGap()[1]);
      if (M().key === 'shift' && fares >= FARES) { endGame(true); return; }   // احتياطي لو العدّاد وصل من مسار تاني
    }

    // تصادم مع المرور
    var pDim = playerDims();
    var px = Math.cos(player.a) * (R + player.lat), pz = Math.sin(player.a) * (R + player.lat);
    var nearGap = 99;
    for (var j = 0; j < traffic.length; j++) {
      var t = traffic[j];
      if (!t.mesh) continue;
      var da2 = ((t.a - player.a + Math.PI * 3) % TAU) - Math.PI;
      var along2 = da2 * R;
      if (Math.abs(along2) > 40) continue;
      var tx = Math.cos(t.a) * (R + t.lat), tz = Math.sin(t.a) * (R + t.lat);
      var dx = tx - px, dz = tz - pz;
      var halfL = (t.len + pDim.len) / 2 + 0.25;
      var halfW = (t.wid + pDim.w) / 2 + 0.02;
      if (Math.abs(along2) < halfL && Math.abs(dx * -Math.sin(player.a) + dz * Math.cos(player.a)) < 0.001) { /* noop */ }
      // مسافة في اتجاه السير + مسافة جانبية
      var fwd = { x: -Math.sin(player.a), z: Math.cos(player.a) };
      var side = { x: Math.cos(player.a), z: Math.sin(player.a) };
      var df = dx * fwd.x + dz * fwd.z;
      var ds = dx * side.x + dz * side.z;
      if (df > 0 && df < 16 && Math.abs(ds) < 2.8 && df < nearGap) nearGap = df;
      var eL = Math.abs(df) / halfL, eW = Math.abs(ds) / halfW;
      if (eL * eL + eW * eW < 1) {
        var rel = Math.abs(player.speed - t.dir * t.spd);
        var mss = massOf(t.kindName);
        var deep = (1 - Math.sqrt(eL * eL + eW * eW)) * 2.4;
        var pushDir = (ds > 0 ? -1 : 1);
        var tMin = t.dir > 0 ? -20.5 : 3.0, tMax = t.dir > 0 ? -3.0 : 20.5;
        if (deep < 0.4 || rel < 4.5) {
          player.speed *= 0.97;
          player.latV += pushDir * 1.6;
          if (t.mesh) t.lane = clamp(t.lat - pushDir * 1.1, tMin, tMax);
          if (!(player.scrapeT > 0)) { player.scrapeT = 0.6; Sfx.brake(); }
        } else {
          if (t._id === undefined) t._id = (window.__tid = (window.__tid || 0) + 1);
          crash(clamp(2.5 + rel * 0.42, 4, 26) * mss, pushDir * 8 * Math.min(1.6, mss), { k: t.kindName || t.kind, rel: rel, ds: ds, id: t._id });
          player.speed *= 0.8;
          if (t.mesh) { t.lane = clamp(t.lat - pushDir * 1.4, tMin, tMax); t.spd = Math.max(4, t.spd * 0.6); t.hitT = 0.5; }
        }
      }
    }

    if (warnT > 0) warnT -= dt;
    if (nearGap < 14 && warnT <= 0) { toast('خد بالك… عربية قدامك'); warnT = 3.2; }

    // إعادة توليد البعيد
    for (var k = 0; k < traffic.length; k++) {
      var tt = traffic[k];
      var da3 = Math.abs(((tt.a - player.a + Math.PI * 3) % TAU) - Math.PI);
      if (da3 > 2.2) spawnTraffic(tt, false);
    }

    updateTrafficAI(dt);
    separateTraffic();
    placeAll(dt);
    sayTick(dt); distTickFn(dt);
    // كلام الركاب: السرعة العالية، الوقوف جنب الموقف، ومعلم على الطريق
    if (state === 'play') {
      if (player.pax > 0 && player.speed > 34 && clock - (window.__fastSay || -99) > 240) {
        window.__fastSay = clock; say('يا ابني براحه هقع');     // نادرة جدًا: فوق ١٢٢ كم/س، مرة كل ٤ دقايق بالكتير
      }
      if (player.pax >= carCap() && brake && Math.abs(player.speed) < 6 && clock - (window.__sideSay || -99) > 30) {
        var bd2 = 1e9;
        for (var si = 0; si < stopSpots.length; si++) {
          var dd = Math.abs(((player.a - stopSpots[si].a + Math.PI * 3) % TAU) - Math.PI) * R;
          if (dd < bd2) bd2 = dd;
        }
        if (bd2 < 14) { window.__sideSay = clock; say('على جنب يا سطا'); }
      }
      if (!window.__lmDone && player.dist > 900 && player.pax > 0) {
        window.__lmDone = true; say('المقطم');
        // «توكتوك» بتتقال بس لو هو سايق توكتوك — مش في عربية
        if (PROG.car === 'tuktuk') setTimeout(function () { say('توكتوك'); }, 1700);
      }
    }
    Sfx.engineUpdate(player.speed);
    try { sndTick(); } catch (e) {}
    clock += dt;
    if (M().time > 0) {
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) { endGame(false, 'time'); return; }
    }

    // HUD
    if (!isFinite(player.speed)) { player.speed = 0; nanLog('speed'); }
    if (!isFinite(player.dist)) { player.dist = 0; nanLog('dist'); }
    if (!isFinite(player.hp) || !isFinite(player.hpMax) || player.hpMax <= 0) { player.hp = player.hpMax = 240; nanLog('hp'); }
    if (!isFinite(timeLeft)) { timeLeft = 0; nanLog('timeLeft'); }
    var kmh = num(Math.round(player.speed * 3.6));
    if (el.spd && el.spd.textContent !== String(kmh)) el.spd.textContent = kmh;
    if (el.coins) el.coins.textContent = num(player.coins);
    if (el.cash) el.cash.textContent = num(balance()).toLocaleString('en-US');
    if (el.timer) el.timer.textContent = M().time > 0 ? fmtTime(num(timeLeft)) : ((num(player.dist) / 1000).toFixed(2) + ' كم');
    if (el.timerLbl) {
      var tl = M().time > 0 ? 'الوقت' : 'المسافة';
      if (el.timerLbl.textContent !== tl) el.timerLbl.textContent = tl;
    }
    if (el.timerRow) el.timerRow.classList.toggle('danger', M().time > 0 && timeLeft <= 10);
    if (el.score) el.score.textContent = num(state === 'over' ? Math.round(player.score) : runScore()).toLocaleString('en-US');
    if (el.goalRow) {
      var J2 = jobOf();
      var gr = M().key === 'shift' ? (J2.label + ': ' + fares + ' من ' + FARES) : '';   // صف التاكسي في الوردية بس
      el.goalRow.classList.toggle('on', !!gr);
      if (el.goalRow.textContent !== gr) el.goalRow.textContent = gr;
    }
    // ليب نقطة التاكسي: مسافة + سهم ناحية أقرب نقطة (أو نقطة الوصول لو معاك راكب)
    if (el.taxiPill) {
      var taxiOn = (M().key === 'shift' && state === 'play');
      el.taxiPill.classList.toggle('show', taxiOn);
      if (taxiOn) {
        var carrying = (player.pax > 0 && tripDest >= 0 && stopSpots[tripDest]);
        var tg = carrying ? stopSpots[tripDest] : null;
        if (!tg) {
          var bdT = 1e9;
          for (var ti = 0; ti < stopSpots.length; ti++) {
            var ts2 = stopSpots[ti];
            if (ts2.done) continue;
            var ft = stopFwd(ts2);
            if (ft < bdT) { bdT = ft; tg = ts2; }
          }
        }
        if (tg) {
          var dM = Math.round(stopFwd(tg));
          var slowT = (dM < 140 && player.speed * 3.6 > 52);
          el.taxiPill.classList.toggle('slow', slowT);
          el.taxiLab.textContent = (carrying ? 'الوصلة' : 'أقرب زبون') + (slowT ? ' · هدّي' : '');
          if (el.taxiDist.textContent !== String(dM)) el.taxiDist.textContent = dM;
          // سهم بيلف ناحية النقطة على الشاشة
          if (el.taxiArr && camera) {
            _taxiV.set(Math.cos(tg.a) * tg.rad, 1.6, Math.sin(tg.a) * tg.rad).project(camera);
            var degT = (_taxiV.z > 1) ? 180 : Math.atan2(_taxiV.x, -_taxiV.y) * 180 / Math.PI;
            el.taxiArr.style.transform = 'rotate(' + Math.round(degT) + 'deg)';
          }
        }
      }
    }
    var hpFrac = num(player.hp / player.hpMax);
    if (hpFill) hpFill.style.width = Math.max(0, Math.min(100, hpFrac * 100)) + '%';
    // تحذير: لمعة حمرا + صوت لما العربية تبقى تعبانة
    var lowHp = hpFrac < 0.35 && state === 'play';
    if (document.body) document.body.classList.toggle('lowhp', lowHp);
    if (lowHp && !player.lowWarn) {
      player.lowWarn = 1;
      toast('العربية تعبانة… خد بالك أو صلّحها');
      try { Sfx.crash(); } catch (e) {}
    }
    if (!lowHp && hpFrac > 0.4) player.lowWarn = 0;
    // ظل تحت العربية بتاعتك وكل عربية في المرور
    try {
      if (!playerShadow) { var pd = dimOf(PROG.car); playerShadow = makeCarShadow(pd[0], pd[0] * 2.05); playerMesh.add(playerShadow); playerShadow.position.set(0, 0.09, 0); }

    } catch (e) {}
    if (el.hpbar) {
      var hpP = player.hp / player.hpMax * 100;
      el.hpbar.style.setProperty('--hp', hpP + '%');
      el.hpbar.style.background = hpP <= 35 ? '#e0413a' : (hpP <= 60 ? '#e8a33a' : '#38c46a');
    }
    if (nFill) nFill.style.width = Math.round(player.nitro * 100) + '%';
    // النيترو يختفي وهو فاضي أو بيتملى، ويظهر بس لما يبقى جاهز أو شغال
    if (el.nitroBox) {
      var nShow = player.nitroOn || player.nitro >= 0.985;
      if (nShow !== player._nShown) { player._nShown = nShow; el.nitroBox.classList.toggle('hidden', !nShow); }
    }
    if (el.missName && el.missName.textContent !== mission.name) el.missName.textContent = mission.name;
    var remain = Math.max(0, mission.next - player.dist);
    if (el.missDist) el.missDist.textContent = (remain / 1000).toFixed(1);   // الوحدة ' كم' في الـHTML
    if (el.pax) { var pt = player.pax + '/' + carCap(); if (el.pax.textContent !== pt) el.pax.textContent = pt; }

    if (toastT > 0) { toastT -= dt; if (toastT <= 0 && el.toast) el.toast.classList.remove('on'); }
    if (el.flash) {
      var op = parseFloat(el.flash.style.opacity || '0');
      if (op > 0) el.flash.style.opacity = String(Math.max(0, op - dt * 1.8));
    }

    drawMinimap();
  }

  // ============================================================
  //  الكاميرا
  // ============================================================
  var camPos = new THREE.Vector3(0, 6, -20), camLook = new THREE.Vector3();
  function snapCamera() {
    var p = playerPose();
    var fwd = { x: -Math.sin(player.a), z: Math.cos(player.a) };
    camPos.set(p.x - fwd.x * 9.2, 3.4, p.z - fwd.z * 9.2);
  }
  var menuT = 0;
  function menuCamera(dt) {
    menuT += dt;
    var p = playerPose();
    var fwd = { x: -Math.sin(player.a), z: Math.cos(player.a) };
    var sway = Math.sin(menuT * 0.5) * 0.55;
    // الكاميرا متزحلقة ناحية شمال الطريق: العربية تبقى على يمين الكادر وكاملة
    var px2 = fwd.z, pz2 = -fwd.x;
    var SIDE = -3.4;
    camera.position.set(p.x - fwd.x * 6.9 - px2 * SIDE + sway * fwd.z, 2.5, p.z - fwd.z * 6.9 - pz2 * SIDE - sway * fwd.x);
    camera.lookAt(p.x + fwd.x * 13 - px2 * 0.9, 1.2, p.z + fwd.z * 13 - pz2 * 0.9);
    if (Math.abs(camera.fov - 58) > 0.05) { camera.fov = 58; camera.updateProjectionMatrix(); }
  }
  function setCabin(v) {
    cabinOn = !!v;
    try { localStorage.setItem('atariq.cabin', cabinOn ? '1' : '0'); } catch (e) {}
    if (player.mesh) player.mesh.visible = !cabinOn;
    return cabinOn;
  }
  try { cabinOn = localStorage.getItem('atariq.cabin') === '1'; } catch (e) {}
  function updateCamera(dt) {
    var sp = player.speed;
    var p0 = playerPose(), fwd0 = { x: -Math.sin(player.a), z: Math.cos(player.a) };
    if (cabinOn) {
      var ch = 1.22, cf = 0.30;
      var cx = p0.x + fwd0.x * cf, cz = p0.z + fwd0.z * cf;
      var kk = Math.min(1, dt * 18);
      camPos.x = lerp(camPos.x, cx, kk); camPos.z = lerp(camPos.z, cz, kk); camPos.y = lerp(camPos.y, ch, kk);
      camera.position.set(camPos.x, camPos.y, camPos.z);
      camLook.set(p0.x + fwd0.x * (16 + sp * 0.15), 1.35, p0.z + fwd0.z * (16 + sp * 0.15));
      camera.lookAt(camLook);
      camera.rotateZ(-player.lean * 0.5);
      if (player.mesh) player.mesh.visible = false;
      if (Math.abs(camera.fov - 70) > 0.05) { camera.fov = 70; camera.updateProjectionMatrix(); }
      var pc = playerPose();
      if (sunDir.y > 0.10 && quality === 'high') {
        sun.castShadow = true;
        sun.target.position.set(pc.x, 0, pc.z);
        sun.position.set(pc.x + sunDir.x * 235, sunDir.y * 235, pc.z + sunDir.z * 235);
        sun.target.updateMatrixWorld();
      }
      return;
    }
    if (player.mesh && !player.mesh.visible) player.mesh.visible = true;
    var back = 6.5 + sp * 0.022;    // قريب من العربية: العربية كبيرة وواضحة في نص الشاشة
    var up = 3.02 + sp * 0.010;
    var p = playerPose();
    var fwd = { x: -Math.sin(player.a), z: Math.cos(player.a) };
    var tx = p.x - fwd.x * back;
    var tz = p.z - fwd.z * back;
    var k = Math.min(1, dt * 14);
    var ddx = tx - camPos.x, ddz = tz - camPos.z;
    if (ddx * ddx + ddz * ddz > 900) { camPos.x = tx; camPos.z = tz; camPos.y = up; }
    else {
      camPos.x = lerp(camPos.x, tx, k);
      camPos.z = lerp(camPos.z, tz, k);
      camPos.y = lerp(camPos.y, up, k);
    }
    // اهتزاز خفيف مع السرعة
    var shake = shakeOn ? Math.min(0.09, sp * 0.0016) : 0;
    camera.position.set(camPos.x + rand(-shake, shake), camPos.y + rand(-shake, shake), camPos.z + rand(-shake, shake));
    var ahead = 8.6 + sp * 0.15;
    camLook.set(p.x + fwd.x * ahead, 1.5, p.z + fwd.z * ahead);
    camera.lookAt(camLook);
    camera.rotateZ(-player.lean * 1.15);   // الأفق يتحرك مع الميل، مش ضده
    if (Math.abs(camera.fov - 64) > 0.05) { camera.fov = 64; camera.updateProjectionMatrix(); }
    if (sunDir.y > 0.10 && quality === 'high') {
      sun.castShadow = true;
      sun.target.position.set(p.x, 0, p.z);
      sun.position.set(p.x + sunDir.x * 235, sunDir.y * 235, p.z + sunDir.z * 235);
      sun.target.updateMatrixWorld();
    } else sun.castShadow = false;
    var fov = 64 + Math.min(16, sp * 0.22) + (player.nitroOn ? 7 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  // ============================================================
  //  الميني ماب
  // ============================================================
  var mm = el.minimap ? el.minimap.getContext('2d') : null;
  function drawMinimap() {
    if (!mm) return;
    var W = 208, H = 336, cx = W / 2, cy = H * 0.74;
    var RANGE = 150;                       // ١٥٠ متر قدام وورا
    var sc = (H * 0.92) / (RANGE * 1.6);
    var pp = playerPose();
    var a = player.a, fx = -Math.sin(a), fz = Math.cos(a), rx = -fz, rz = fx;
    function proj(x, z) {
      var dx = x - pp.x, dz = z - pp.z;
      var u = dx * fx + dz * fz, v = dx * rx + dz * rz;
      return [cx + v * sc, cy - u * sc];
    }
    mm.clearRect(0, 0, W, H);
    mm.save();
    // قص مستطيل بحواف مدورة (مش دايرة)
    var rr = 26;
    mm.beginPath();
    mm.moveTo(rr, 0); mm.lineTo(W - rr, 0); mm.quadraticCurveTo(W, 0, W, rr);
    mm.lineTo(W, H - rr); mm.quadraticCurveTo(W, H, W - rr, H);
    mm.lineTo(rr, H); mm.quadraticCurveTo(0, H, 0, H - rr);
    mm.lineTo(0, rr); mm.quadraticCurveTo(0, 0, rr, 0); mm.closePath();
    mm.clip();
    mm.fillStyle = 'rgba(10,14,20,.72)'; mm.fillRect(0, 0, W, H);
    // الطريق: شريط مستقيم في النص
    var rw = ROAD_W * sc;
    mm.fillStyle = 'rgba(104,108,116,.98)';
    mm.fillRect(cx - rw / 2, 0, rw, H);
    // جزيرة وسطى + حافات
    mm.fillStyle = 'rgba(238,236,228,.92)';
    mm.fillRect(cx - 1.2, 0, 2.4, H);
    mm.fillStyle = 'rgba(245,243,235,.75)';
    mm.fillRect(cx - rw / 2 + 1.2, 0, 1.6, H);
    mm.fillRect(cx + rw / 2 - 2.8, 0, 1.6, H);
    // حارات متقطعة
    mm.fillStyle = 'rgba(240,238,230,.45)';
    for (var li = 1; li <= 4; li++) {
      var lx = cx - rw / 2 + (rw / 5) * li;
      for (var yy = 0; yy < H; yy += 18) mm.fillRect(lx - 0.7, yy, 1.4, 9);
    }
    // المرور
    for (var j = 0; j < traffic.length; j++) {
      var t = traffic[j]; if (!t.mesh) continue;
      var q2 = proj(t.mesh.position.x, t.mesh.position.z);
      if (q2[1] < -6 || q2[1] > H + 6 || q2[0] < -6 || q2[0] > W + 6) continue;
      mm.fillStyle = t.dir > 0 ? 'rgba(120,200,255,.95)' : 'rgba(255,120,120,.95)';
      mm.beginPath(); mm.arc(q2[0], q2[1], 4.2, 0, TAU); mm.fill();
      mm.strokeStyle = 'rgba(0,0,0,.45)'; mm.lineWidth = 1; mm.stroke();
    }
    // المواقف اللي لسه فيها ركاب
    for (var k2 = 0; k2 < stopSpots.length; k2++) {
      var sp2 = stopSpots[k2]; if (sp2.done) continue;
      var q3 = proj(Math.cos(sp2.a) * sp2.rad, Math.sin(sp2.a) * sp2.rad);
      if (q3[1] < -6 || q3[1] > H + 6) continue;
      mm.fillStyle = '#f5c518'; mm.beginPath(); mm.arc(q3[0], q3[1], 4.6, 0, TAU); mm.fill();
      mm.strokeStyle = 'rgba(20,20,20,.6)'; mm.lineWidth = 1.2; mm.stroke();
    }
    // رادار السرعة
    if (radar && radar.a !== undefined) {
      var q4 = proj(Math.cos(radar.a) * R, Math.sin(radar.a) * R);
      if (q4[1] > -6 && q4[1] < H + 6) {
        mm.fillStyle = '#ff4136'; mm.beginPath(); mm.arc(q4[0], q4[1], 4.6, 0, TAU); mm.fill();
      }
    }
    mm.restore();
    // العربية: سهم في النص تحت
    mm.save(); mm.translate(cx, cy);
    mm.beginPath(); mm.moveTo(0, -11); mm.lineTo(7.5, 8); mm.lineTo(0, 4.5); mm.lineTo(-7.5, 8); mm.closePath();
    mm.fillStyle = '#4ade80'; mm.fill();
    mm.strokeStyle = 'rgba(0,0,0,.55)'; mm.lineWidth = 1.6; mm.stroke();
    mm.restore();
  }


  // ============================================================
  //  اللوب
  // ============================================================
  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    if (frozen) { renderer.render(scene, camera); return; }
    syncHornVis();
    if (state === 'play') update(dt);
    else if (state === 'menu') {
      player.a += dt * 0.02;
      if (player.mesh) {
        var p = playerPose();
        player.mesh.position.set(p.x, 0, p.z);
      }
      for (var i = 0; i < traffic.length; i++) placeTraffic(traffic[i], dt);
    }
    if (state === 'menu') menuCamera(dt); else updateCamera(dt);
    try { document.body.classList.toggle('inmenu', state === 'menu'); } catch (e) {}
    if (state === 'play') speedFx.update(dt, player.speed, camera);
    else if (speedFx) speedFx.update(dt, 0, camera);
    if (skyDome) skyDome.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', function () {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  window.addEventListener('keydown', function (e) {
    keys[e.key] = true;
    if (e.key === 'Shift') keys['Shift'] = true;
    if (e.key === 'm' || e.key === 'M') {
      var son = Sfx.toggle();
      if (!son) Sfx.engineStop(); else if (state === 'play') { Sfx.engineStart(); Sfx.engineUpdate(player.speed); }
      syncSnd();
      toast(son ? 'الصوت شغال' : 'الصوت مقفول');
    }
    if ((e.key === 'c' || e.key === 'C') && state === 'play') {
      var cb = setCabin(!cabinOn);
      toast(cb ? 'كاميرا السواق' : 'كاميرا ورا العربية');
    }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state === 'play' || state === 'pause') togglePause(); }
    if ((e.key === 'h' || e.key === 'H') && state === 'play') Sfx.horn();
    if (e.key === 'Enter') {
      if (state === 'menu') startGame();
      else if (state === 'over') startGame();
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].indexOf(e.key) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.key] = false; if (e.key === 'Shift') keys['Shift'] = false; });
  window.addEventListener('blur', function () { keys = {}; });

  // ============================================================
  //  الأزرار
  // ============================================================
  function on(id, fn) { var n = document.getElementById(id); if (n) n.addEventListener('click', fn); }
  on('btnPlay', function () { try { giftOpen(); } catch (e) {} startGame(); });
  (function playTouch() {
    var b = document.getElementById('btnPlay');
    if (!b) return;
    b.addEventListener('touchend', function (e) {
      try { e.preventDefault(); } catch (er) {}
      if (state === 'menu' && !b.disabled) startGame();
    }, { passive: false });
  })();
  on('btnSettings', function () { openSettings(); });
  on('btnRoute', function () { setMode('sprint'); toast('مسار ' + M().name + ' — ' + (document.getElementById('mRouteDist') || {}).textContent); });
  on('btnRandom', function () {
    var ks = ['sprint', 'chill', 'shift', 'timed'];
    setMode(ks[Math.floor(Math.random() * ks.length)]);
    var mine = CARS.filter(function (c) { return PROG.cars.indexOf(c.k) >= 0; });
    if (mine.length > 1) { var pick = mine[Math.floor(Math.random() * mine.length)]; PROG.car = pick.k; saveCars(); applyCar(pick.k); try { refreshCarPerf(); } catch (e) {} }
    syncMenu(); toast('عشوائي: ' + M().name + ' · ' + (CAR_BY[PROG.car] ? CAR_BY[PROG.car].n : ''));
  });
  on('btnWrench', openWorkshop);
  on('btnPaint', function () { toast('الدهان راجع قريب — بيبو لسه بيظبطه'); });
  on('btnMail', function () { if (typeof openInvite === 'function') openInvite(); else toast('مفيش رسايل جديدة'); });
  on('btnGift', function () {
    try {
      var got = dailyCheck();
      if (dailyPendingHtml) { openModal('مكافأة اليوم', got > 0 ? 'نوّرت يا اسطى. الفلوس دخلت جيبك.' : 'ده حساب النهاردة.', dailyPendingHtml); dailyPendingHtml = null; }
      else toast('هدية اليوم اتلمّت');
    } catch (e) { toast('هدية اليوم اتلمّت'); }
  });
  on('btnStore2', function () { toast('قريب على Google Play — العب دلوقتي من المتصفح'); });
  on('btnSheetClose', function () { var sh = document.getElementById('sheet'); if (sh) sh.classList.add('hidden'); });
  // ============================================================
  //  لوحات الواجهة (بروفايل/جراج/متجر/تحدي/اعزم/إعدادات)
  // ============================================================
  var PAINTS = {
    silver: { c: '#ffffff', n: 'فضي', cost: 0 },
    red:    { c: '#d9433a', n: 'أحمر', cost: 600 },
    blue:   { c: '#3d78c9', n: 'أزرق', cost: 600 },
    black:  { c: '#40464e', n: 'أسود', cost: 900 },
    sand:   { c: '#e2c98d', n: 'بيج', cost: 1200 }
  };
  var owned = [];
  try { owned = JSON.parse(localStorage.getItem('atariq.paints') || '["silver"]'); } catch (e) { owned = ['silver']; }
  if (!owned || !owned.length) owned = ['silver'];
  function saveOwned() { try { localStorage.setItem('atariq.paints', JSON.stringify(owned)); } catch (e) {} }
  function money() { return Math.round(PROG.cash); }
  function balance() { return Math.round(PROG.cash + (state === 'play' ? player.cash : 0)); }

  // ============================================================
  //  الزباين حسب نوع العربية
  // ============================================================
  var JOBS = {
    microbus:    { k: 'fare', label: 'أجرة', pax: [7, 14], mul: 1.7, gap: [434, 744] },
    van_suz:     { k: 'fare', label: 'أجرة', pax: [4, 7], mul: 1.25, gap: [403, 682] },
    van_blue:    { k: 'fare', label: 'أجرة', pax: [4, 8], mul: 1.3, gap: [403, 682] },
    tuktuk:      { k: 'fare', label: 'أجرة', pax: [1, 3], mul: 0.8, gap: [235, 471] },
    bajaj:       { k: 'fare', label: 'أجرة', pax: [1, 3], mul: 0.85, gap: [235, 471] },
    truck:       { k: 'cargo', label: 'بضاعة', mul: 2.6, gap: [558, 930] },
    pickup:      { k: 'cargo', label: 'بضاعة', mul: 1.9, gap: [496, 868] },
    moto:        { k: 'delivery', label: 'توصيل', mul: 0.7, gap: [186, 384] },
    moto2:       { k: 'delivery', label: 'توصيل', mul: 0.7, gap: [186, 384] },
    moto_sport:  { k: 'delivery', label: 'توصيل', mul: 0.75, gap: [186, 384] },
    scooter:     { k: 'delivery', label: 'توصيل', mul: 0.6, gap: [173, 347] },
    fiat128:     { k: 'taxi', label: 'تاكسي', mul: 1.0, gap: [279, 558] },
    verna:       { k: 'taxi', label: 'تاكسي', mul: 1.05, gap: [279, 558] },
    verna_black: { k: 'taxi', label: 'تاكسي', mul: 1.05, gap: [279, 558] },
    beetle:      { k: 'taxi', label: 'تاكسي', mul: 1.0, gap: [279, 558] },
    porsche:     { k: 'none', label: 'لوكس', mul: 0, gap: [558, 1116] },
    cyber:       { k: 'none', label: 'لوكس', mul: 0, gap: [558, 1116] },
    u9:          { k: 'none', label: 'لوكس', mul: 0, gap: [558, 1116] }
  };
  var taxiFares = 0;
  function jobOf() { return JOBS[PROG.car] || JOBS.fiat128; }
  function jobGap() { var J = jobOf(); return J.gap || [520, 860]; }
  function jobReward(km) {
    var J = jobOf(), base = 250 * M().money;
    if (J.k === 'none') return { reward: Math.round(70 * M().money), msg: mission.name + '  مفيش زباين… الطريق لك' };
    if (J.k === 'fare') {
      var pax = randInt(J.pax[0], J.pax[1]);
      return { reward: Math.round(60 * M().money * J.mul * pax), msg: pax + ' راكب: ' + mission.name };
    }
    if (J.k === 'cargo') {
      var tons = randInt(2, 6);
      return { reward: Math.round(110 * M().money * J.mul * (tons / 3)), msg: 'شحنة ' + tons + ' طن: ' + mission.name };
    }
    if (J.k === 'delivery') {
      var ord = randInt(1, 2);
      return { reward: Math.round(180 * M().money * J.mul * ord), msg: (ord > 1 ? 'طلبتين' : 'طلب') + ': ' + mission.name };
    }
    if (taxiFares < 3) return { reward: Math.round(base * J.mul), msg: 'راكب تاكسي: ' + mission.name };
    var meter = Math.round((base * 0.55) + km * 90 * M().money);
    return { reward: meter, msg: 'عداد: ' + mission.name + '  (' + km.toFixed(1) + ' كم)' };
  }

  // ============================================================
  //  المعرض: عربيات وأسعار واستيكرات
  // ============================================================
  // price = تمن الشراء، spd = أقصى سرعة كم/س، acc = معامل التسارع
  var CARS = [
    { k: 'verna_white', n: 'فيرنا', price: 0, spd: 195, acc: 1.0, cat: 'taxi', stab: 62, dur: 55 },
    { k: 'byd_f3', n: 'بي واي دي F3', price: 11000, spd: 170, acc: 1.05, cat: 'royal', stab: 58, dur: 60 },
    { k: 'fiat128', n: 'فيات ١٢٨', price: 3800, spd: 135, acc: 0.92, cat: 'classic', stab: 50, dur: 70 },
    { k: 'scooter', n: 'سكوتر كهربائي', price: 4200, ev: 1, spd: 90, acc: 1.15, cat: 'mech', stab: 34, dur: 30 },
    { k: 'moto', n: 'موتوسيكل', price: 5000, spd: 145, acc: 1.35, cat: 'mech', stab: 40, dur: 34 },
    { k: 'moto2', n: 'موتوسيكل دليفري', price: 7200, spd: 140, acc: 1.28, cat: 'mech', stab: 46, dur: 38 },
    { k: 'moto_sport', n: 'موتوسيكل سبورت', price: 15500, spd: 215, acc: 1.55, cat: 'mech', stab: 44, dur: 30 },
    { k: 'tuktuk', n: 'تكتك', price: 6800, spd: 100, acc: 1.02, cat: 'taxi', stab: 40, dur: 62 },
    { k: 'van_suz', n: 'سوزوكي فان', price: 9000, spd: 130, acc: 0.90, cat: 'taxi', stab: 58, dur: 68 },
    { k: 'microbus', n: 'ميكروباص', price: 14000, spd: 110, acc: 0.82, cat: 'taxi', stab: 55, dur: 72 },
    { k: 'truck', n: 'نقل', price: 20000, spd: 90, acc: 0.62, cat: 'work', stab: 48, dur: 88 },
    { k: 'porsche', n: 'بورش', price: 34000, spd: 275, acc: 1.45, cat: 'lux', stab: 90, dur: 45 },
    { k: 'u9', n: 'U9 كهربائية', price: 46000, ev: 1, spd: 245, acc: 1.35, cat: 'royal', stab: 88, dur: 60 },
    { k: 'tesla', n: 'تسلا كهربائية', price: 52000, ev: 1, spd: 250, acc: 1.42, cat: 'royal', stab: 92, dur: 64 },
    { k: 'cyber', n: 'سايبر ترك كهربائية', price: 62000, ev: 1, spd: 225, acc: 1.20, cat: 'royal', stab: 82, dur: 75 }
  ];
  // العربيات الكهربائية مالهاش صوت موتور خالص
  var EV_KINDS = { u9: 1, cyber: 1, scooter: 1, tesla: 1 };
  function isEV(k) { return !!EV_KINDS[k || PROG.car]; }
  var CAR_BY = {};
  CARS.forEach(function (c) { CAR_BY[c.k] = c; });
  try { buildShowroom(); } catch (e) {}
  // ---------- كوبري النيل ----------
  var feluccas = [];
  (function buildNile() {
    var a0 = NILE_A, dA = NILE_DA;
    var waterMat = new THREE.MeshLambertMaterial({ color: 0x225f78 });
    nileWaterMat = waterMat;
    var N = 28, segW = NILE_LEN / N;
    var WD = 96, wr = ROAD_W / 2 + 4.0 + WD / 2;
    // شط مائل: حافة رملية نازلة للمية بدل الحافة المستقيمة
    var bankMat = new THREE.MeshLambertMaterial({ color: 0xb3a68b });
    for (var bi = 0; bi < N; bi++) {
      var ba = a0 + (bi + 0.5) * dA / N;
      [1, -1].forEach(function (sd) {
        var bg = new THREE.PlaneGeometry(segW * 1.1, 7.5);
        bg.rotateX(-Math.PI / 2);
        var bm = new THREE.Mesh(bg, bankMat);
        bm.position.set(Math.cos(ba) * (R + sd * (ROAD_W / 2 + 3.4)), 0.035, Math.sin(ba) * (R + sd * (ROAD_W / 2 + 3.4)));
        bm.rotation.y = Math.atan2(-Math.cos(ba), -Math.sin(ba));
        bm.rotation.z = sd * 0.13;   // ميل الشط
        world.add(bm);
      });
    }
    for (var i = 0; i < N; i++) {
      var aa = a0 + (i + 0.5) * dA / N;
      for (var si = 0; si < 2; si++) {
        var sd = si ? 1 : -1;
        var g2 = new THREE.PlaneGeometry(segW * 1.1, WD);
        g2.rotateX(-Math.PI / 2);
        var m2 = new THREE.Mesh(g2, waterMat);
        m2.position.set(Math.cos(aa) * (R + sd * wr), 0.08, Math.sin(aa) * (R + sd * wr));
        m2.rotation.y = Math.atan2(-Math.cos(aa), -Math.sin(aa));
        world.add(m2);
      }
    }
    // حواجز الكوبري على الجانبين
    var parMat = new THREE.MeshLambertMaterial({ color: 0xe6e0d2, side: THREE.DoubleSide });
    var railMat = new THREE.MeshLambertMaterial({ color: 0x2b6f8c, side: THREE.DoubleSide });
    [1, -1].forEach(function (sd) {
      var rr = R + sd * (ROAD_W / 2 + 0.5);
      var pg = new THREE.CylinderGeometry(rr, rr, 1.5, 90, 1, true, Math.PI / 2 - (a0 + dA), dA);
      var pm = new THREE.Mesh(pg, parMat);
      pm.position.y = 0.75;
      pm.frustumCulled = false;
      world.add(pm);
      var rg2 = new THREE.CylinderGeometry(rr, rr, 0.16, 90, 1, true, Math.PI / 2 - (a0 + dA), dA);
      var rm = new THREE.Mesh(rg2, railMat);
      rm.position.y = 1.62;
      rm.frustumCulled = false;
      world.add(rm);
    });
    // فلوكات
    var hullMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2f });
    var sailMat = new THREE.MeshLambertMaterial({ color: 0xf3efe2, side: THREE.DoubleSide });
    for (var f = 0; f < 10; f++) {
      var fa = a0 + Math.random() * dA;
      var frad = R + (Math.random() < 0.5 ? 1 : -1) * (38 + Math.random() * 110);
      var grp = new THREE.Group();
      var hull = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.95, 2.2), hullMat);
      hull.position.y = 0.35; grp.add(hull);
      var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.2, 6), hullMat);
      mast.position.set(-0.6, 3.6, 0); grp.add(mast);
      var sailGeo = new THREE.BufferGeometry();
      sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.55, 0.9, 0, -0.55, 7.0, 0, 4.6, 0.9, 0
      ], 3));
      sailGeo.computeVertexNormals();
      var sail = new THREE.Mesh(sailGeo, sailMat);
      grp.add(sail);
      grp.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
      grp.position.set(Math.cos(fa) * frad, 0.1, Math.sin(fa) * frad);
      grp.rotation.y = Math.atan2(-Math.cos(fa), -Math.sin(fa)) + Math.PI / 2;
      world.add(grp);
      feluccas.push({ g: grp, a: fa, rad: frad, sp: 0.9 + Math.random() * 1.6, ph: Math.random() * TAU });
    }
    // لافتة قبل الكوبري
    var cvN = makeCanvas(512, 160), xn = cvN.getContext('2d');
    xn.fillStyle = '#0f4f6b'; xn.fillRect(0, 0, 512, 160);
    xn.strokeStyle = '#fff'; xn.lineWidth = 6; xn.strokeRect(6, 6, 500, 148);
    xn.fillStyle = '#fff'; xn.textAlign = 'center'; xn.textBaseline = 'middle';
    xn.font = 'bold 54px "Segoe UI",Tahoma,sans-serif';
    xn.fillText('كوبري النيل', 256, 58);
    xn.font = 'bold 30px "Segoe UI",Tahoma,sans-serif';
    xn.fillStyle = '#9fd8ea';
    xn.fillText('عدّي بالراحة', 256, 116);
    var ntx = new THREE.CanvasTexture(cvN); ntx.anisotropy = 4;
    var sgn = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.7),
      new THREE.MeshBasicMaterial({ map: ntx, side: THREE.DoubleSide }));
    var sa = a0 - 130 / R;
    sgn.position.set(Math.cos(sa) * (R + 14.6), 6.4, Math.sin(sa) * (R + 14.6));
    sgn.lookAt(0, 6.4, 0);
    world.add(sgn);
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 8),
      new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }));
    pole.position.set(Math.cos(sa) * (R + 14.6), 2.1, Math.sin(sa) * (R + 14.6));
    world.add(pole);
    window.__nile = { a0: a0, len: NILE_LEN };
  })();
  // ---------- لافتات الطريق المصرية + كوبري مشاة (مرجع بيبو) ----------
  (function buildRoadFurniture() {
    var postMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
    function plate(title, sub, bg, fg, w, h) {
      var W = 512, H = Math.round(512 * h / w), cv = makeCanvas(W, H), x = cv.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = fg; x.lineWidth = 9; x.strokeRect(12, 12, W - 24, H - 24);
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold ' + (sub ? 60 : 68) + 'px "Segoe UI",Tahoma,sans-serif';
      x.fillText(title, W / 2, sub ? H * 0.38 : H * 0.5);
      if (sub) { x.font = 'bold 40px "Segoe UI",Tahoma,sans-serif'; x.fillText(sub, W / 2, H * 0.74); }
      var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
    }
    var BLUE = '#0f3f78', WHITE = '#ffffff', YEL = '#f0c000';
    // ---- يافطات إرشاد معدنية مصرية (مرجع بيبو: أزرق غامق + إطار أبيض + سهم) ----
    function guideTex(title, sub, opt) {
      opt = opt || {};
      var W = 512, H = opt.h || 300;
      var cv = makeCanvas(W, H), x = cv.getContext('2d');
      x.fillStyle = opt.bg || '#0b3d91'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#ffffff'; x.lineWidth = 10;
      x.strokeRect(9, 9, W - 18, H - 18);
      x.fillStyle = '#ffffff'; x.textAlign = 'right'; x.textBaseline = 'middle';
      function fit(txt, size, maxW) {
        var fs = size;
        do {
          x.font = 'bold ' + fs + 'px "Segoe UI",Tahoma,sans-serif';
          if (x.measureText(txt).width <= maxW) break;
          fs -= 2;
        } while (fs > 14);
        return fs;
      }
      var padR = 40, maxW = W - padR - 132;   // مساحة السهم على الشمال
      fit(title, opt.fs || 66, maxW);
      x.fillText(title, W - padR, sub ? H * 0.34 : H * 0.5);
      if (sub) {
        fit(sub, 38, maxW);
        x.fillText(sub, W - padR, H * 0.66);
      }
      if (opt.arrow !== false) {
        // سهم لفوق على الشمال
        x.fillStyle = '#ffffff';
        var ax = 84, ay = H * 0.5;
        x.beginPath();
        x.moveTo(ax, ay - 62); x.lineTo(ax + 34, ay - 16); x.lineTo(ax + 12, ay - 16);
        x.lineTo(ax + 12, ay + 66); x.lineTo(ax - 12, ay + 66); x.lineTo(ax - 12, ay - 16);
        x.lineTo(ax - 34, ay - 16); x.closePath(); x.fill();
      }
      if (opt.chev) {
        x.strokeStyle = '#ffffff'; x.lineWidth = 8;
        for (var c2 = 0; c2 < 2; c2++) {
          var cx2 = W - 40 + c2 * 0, cy2 = H * 0.5 + (c2 ? 26 : -26);
          x.beginPath(); x.moveTo(cx2 - 16, cy2 - 10); x.lineTo(cx2, cy2); x.lineTo(cx2 - 16, cy2 + 10); x.stroke();
        }
      }
      var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
    }
    // شعار بيبوتك
    function biboticTex() {
      var W = 512, H = 256, cv = makeCanvas(W, H), x = cv.getContext('2d');
      var g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#0a2f6e'); g.addColorStop(1, '#1560c4');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.strokeRect(10, 10, W - 20, H - 20);
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold 96px "Segoe UI",Tahoma,sans-serif';
      x.fillText('بيبوتك', W / 2, H * 0.44);
      x.font = 'bold 34px "Segoe UI",Tahoma,sans-serif';
      x.fillStyle = '#bcd8ff'; x.fillText('B I B O T I C', W / 2, H * 0.78);
      var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
    }
    // ما فيش يافطة جوه مبنى: نقرّبها لحرف الطريق ونبعدها عن أي مبنى
    function signFree(a, w) {
      var half = (w / 2 + 1.2) / R;
      for (var k = 0; k < 9; k++) {
        var ok = true;
        if (bldSlots) {
          for (var i2 = 0; i2 < bldSlots.length; i2++) {
            var d = Math.abs(((a - bldSlots[i2].a + Math.PI * 3) % TAU) - Math.PI);
            if (d < half) { ok = false; break; }
          }
        }
        if (ok) return a;
        a += half * 2.2;
      }
      return null;
    }
    function putSign(a, side, w, h, y, tex) {
      if (a === null) return null;
      var rad = R + side * (ROAD_EDGE + 1.7);   // على الرصيف قدام المبنى مش جواه
      var px = Math.cos(a) * rad, pz = Math.sin(a) * rad;
      var tx = -Math.sin(a), tz = Math.cos(a);
      var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, color: 0xf2f2f2 }));
      mesh.position.set(px, y, pz);
      mesh.lookAt(px - tx * 30, y, pz - tz * 30);
      world.add(mesh);
      var nPole = w > 6 ? 2 : 1;
      for (var pi2 = 0; pi2 < nPole; pi2++) {
        var off = nPole === 2 ? (pi2 ? 1 : -1) * (w / 2 - 0.7) : 0;
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, y - h * 0.2, 8), postMat);
        pole.position.set(px + tx * off, (y - h * 0.2) / 2, pz + tz * off);
        pole.castShadow = true; world.add(pole);
      }
      return mesh;
    }
    // يافطات إرشاد على عمود
    var BIG = [
      ['الطريق الدائري', 'الإسماعيلية  ·  بورسعيد'],
      ['العين السخنة', 'مدينة نصر'],
      ['المعادي', 'مخرج ٢ كم'],
      ['بورسعيد', 'القنطرة']
    ];
    var YA = [
      ['أمامك مطب', 'خد بالك'],
      ['ممنوع الوقوف', 'طوال الطريق']
    ];
    var i, a2;
    // يافطة بيبوتك الكبيرة (شعار الشركة)
    (function bigBrand() {
      var a = signFree(0.30, 9.0);
      putSign(a, -1, 7.6, 3.8, 5.8, biboticTex());
    })();
    for (i = 0; i < BIG.length; i++) {
      a2 = signFree(1.02 + i * 1.02, 8.2);
      putSign(a2, (i % 2) ? 1 : -1, 8.2, 3.3, 5.4,
        guideTex(BIG[i][0], BIG[i][1], { chev: true, fs: 58, h: 260 }));
    }
    for (i = 0; i < YA.length; i++) {
      a2 = signFree(1.55 + i * 1.7, 4.6);
      putSign(a2, (i % 2) ? -1 : 1, 4.6, 3.0, 4.0, guideTex(YA[i][0], YA[i][1], { bg: '#c8102e', fs: 56, h: 300, arrow: false }));
    }
    // لوحة دائرية «صلي على النبي»
    (function praySign() {
      var a = signFree(2.95, 3.4);
      if (a === null) return;
      var S = 256, cv = makeCanvas(S, S), x = cv.getContext('2d');
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, S, S);
      x.fillStyle = '#0a53c8'; x.beginPath(); x.arc(S / 2, S / 2, 118, 0, TAU); x.fill();
      x.strokeStyle = '#ffffff'; x.lineWidth = 7; x.beginPath(); x.arc(S / 2, S / 2, 104, 0, TAU); x.stroke();
      // سهمين دائريين
      x.lineWidth = 15; x.strokeStyle = '#ffffff';
      x.beginPath(); x.arc(S / 2, S / 2, 74, -0.5, 2.1); x.stroke();
      x.beginPath(); x.arc(S / 2, S / 2, 74, 2.7, 5.3); x.stroke();
      [[74, -0.5], [74, 2.7]].forEach(function (h2) {
        var ang = h2[1], hx = S / 2 + Math.cos(ang) * h2[0], hy = S / 2 + Math.sin(ang) * h2[0];
        x.fillStyle = '#ffffff'; x.beginPath();
        x.moveTo(hx - 14, hy - 16); x.lineTo(hx + 16, hy + 2); x.lineTo(hx - 16, hy + 18); x.closePath(); x.fill();
      });
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold 34px "Segoe UI",Tahoma,sans-serif';
      x.fillText('صلي', S / 2, S * 0.42);
      x.fillText('على النبي', S / 2, S * 0.58);
      var tex2 = new THREE.CanvasTexture(cv); tex2.anisotropy = 4;
      var rad = R - (ROAD_EDGE + 0.9);
      var px = Math.cos(a) * rad, pz = Math.sin(a) * rad;
      var mesh = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28),
        new THREE.MeshLambertMaterial({ map: tex2, side: THREE.DoubleSide }));
      mesh.position.set(px, 3.4, pz);
      mesh.lookAt(px + Math.sin(a) * 30, 3.4, pz - Math.cos(a) * 30);
      world.add(mesh);
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.6, 8), postMat);
      pole.position.set(px, 1.3, pz); pole.castShadow = true; world.add(pole);
    })();
    // جسر يافطات بعرض الطريق قبل مدخل طريق الخدمات
    (function signGantry() {
      var a = WSHOP_A - 62 / R;
      var span = ROAD_W + 4.0;
      var steel2 = new THREE.MeshLambertMaterial({ color: 0x6f7a80 });
      var tx2 = -Math.sin(a), tz2 = Math.cos(a);
      var nx = Math.cos(a), nz = Math.sin(a);
      var grp = new THREE.Group();
      // عمودين على الرصيفين
      [-1, 1].forEach(function (sd) {
        var rr2 = R + sd * (ROAD_W / 2 + 1.2);
        var col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.1, 0.55), steel2);
        col.position.set(Math.cos(a) * rr2, 3.55, Math.sin(a) * rr2);
        col.castShadow = true; world.add(col);
        var base2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 1.3), steel2);
        base2.position.set(Math.cos(a) * rr2, 0.25, Math.sin(a) * rr2); world.add(base2);
      });
      // جسر أفقي فوق الحارات
      var beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.62, 0.62), steel2);
      beam.position.set(Math.cos(a) * R, 6.95, Math.sin(a) * R);
      beam.rotation.y = -a; beam.castShadow = true; world.add(beam);
      var beam2 = new THREE.Mesh(new THREE.BoxGeometry(span, 0.42, 0.42), steel2);
      beam2.position.set(Math.cos(a) * R, 6.15, Math.sin(a) * R);
      beam2.rotation.y = -a; world.add(beam2);
      // ٣ لوحات اتجاهات
      var panels = [
        ['السلام', 'مدينة نصر', '#0f6b3a'],
        ['العاصمة الإدارية', 'طريق الخدمات', '#0f6b3a'],
        ['بورسعيد', 'الإسماعيلية', '#0b3d91']
      ];
      for (var pi3 = 0; pi3 < 3; pi3++) {
        var off3 = (pi3 - 1) * (span / 3.4);
        var pt = guideTex(panels[pi3][0], panels[pi3][1], { bg: panels[pi3][2], fs: 52, h: 240, arrow: false });
        var pn = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.6),
          new THREE.MeshLambertMaterial({ map: pt, side: THREE.DoubleSide }));
        pn.position.set(Math.cos(a) * R + tx2 * off3, 5.35, Math.sin(a) * R + tz2 * off3);
        pn.lookAt(Math.cos(a) * R + tx2 * off3 - nx * 30, 5.35, Math.sin(a) * R + tz2 * off3 - nz * 30);
        world.add(pn);
        var hanger = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), steel2);
        hanger.position.set(pn.position.x, 6.4, pn.position.z); world.add(hanger);
      }
    })();
    // كوبري مشاة فوق الطريق
    // خرسانة: تكستشر مسلّح بفواصل صب وتسييل
    function concTex(rx, ry) {
      var S = 256, cv = makeCanvas(S, S), x = cv.getContext('2d');
      x.fillStyle = '#b0aaa1'; x.fillRect(0, 0, S, S);
      for (var i2 = 0; i2 < 3200; i2++) {
        var v = 150 + Math.round(rand(-24, 26));
        x.fillStyle = 'rgba(' + v + ',' + (v - 4) + ',' + (v - 12) + ',0.5)';
        x.fillRect(rand(0, S), rand(0, S), rand(1, 3), rand(1, 3));
      }
      for (var p2 = 0; p2 < 12; p2++) {
        var sx2 = rand(0, S), gr = x.createLinearGradient(sx2, 0, sx2, S);
        gr.addColorStop(0, 'rgba(78,74,66,.22)'); gr.addColorStop(1, 'rgba(78,74,66,0)');
        x.fillStyle = gr; x.fillRect(sx2, rand(0, S * 0.35), rand(2, 8), rand(50, 170));
      }
      x.strokeStyle = 'rgba(70,66,58,.40)'; x.lineWidth = 2;
      x.strokeRect(1, 1, S - 2, S - 2);
      x.beginPath(); x.moveTo(0, S / 2); x.lineTo(S, S / 2); x.stroke();
      var t2 = new THREE.CanvasTexture(cv);
      t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(rx || 4, ry || 1);
      t2.anisotropy = 4;
      return t2;
    }
    // كوبري مشاة خرساني فوق الطريق: بلاطة + حاجز + درابزين + أعمدة + سلالم
    function walkBridge(a) {
      var SPAN = 58, WID = 5.0, DY = 6.5, DT = 0.34;
      var cx = Math.cos(a) * R, cz = Math.sin(a) * R;
      var tx = -Math.sin(a), tz = Math.cos(a);
      var grp = new THREE.Group();
      var deckMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: concTex(9, 2) });
      var beamMat = new THREE.MeshLambertMaterial({ color: 0xf2efe8, map: concTex(5, 1) });
      var pierMat = new THREE.MeshLambertMaterial({ color: 0xe6e2d9, map: concTex(1, 3) });
      var steelMat = new THREE.MeshLambertMaterial({ color: 0x777c80 });
      var parTex = (function () {
        var W = 256, H = 32, cv = makeCanvas(W, H), x = cv.getContext('2d');
        for (var i3 = 0; i3 < 16; i3++) { x.fillStyle = i3 % 2 ? '#f2f2ee' : '#20211f'; x.fillRect(i3 * 16, 0, 16, H); }
        var t3 = new THREE.CanvasTexture(cv); t3.wrapS = t3.wrapT = THREE.RepeatWrapping;
        t3.repeat.set(12, 1); t3.anisotropy = 4; return t3;
      })();
      var parMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: parTex });
      var deck = new THREE.Mesh(new THREE.BoxGeometry(SPAN, DT, WID), deckMat);
      deck.position.y = DY; deck.castShadow = true; deck.receiveShadow = true; grp.add(deck);
      // كمرات طولية ظاهرة من تحت البلاطة
      [-1, 1].forEach(function (bz) {
        var bm2 = new THREE.Mesh(new THREE.BoxGeometry(SPAN - 1.0, 0.52, 0.26), beamMat);
        bm2.position.set(0, DY - 0.40, bz * (WID / 2 - 0.55)); bm2.castShadow = true; grp.add(bm2);
      });
      var postG = new THREE.BoxGeometry(0.07, 0.62, 0.07);
      var posts = new THREE.InstancedMesh(postG, steelMat, 2 * 25);
      var pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), ps = new THREE.Vector3(1, 1, 1);
      var pi = 0;
      [-1, 1].forEach(function (sd) {
        var beam = new THREE.Mesh(new THREE.BoxGeometry(SPAN, 0.60, 0.52), beamMat);
        beam.position.set(0, DY - 0.34, sd * (WID / 2 - 0.26)); beam.castShadow = true; grp.add(beam);
        var par = new THREE.Mesh(new THREE.BoxGeometry(SPAN, 1.05, 0.28), parMat);
        par.position.set(0, DY + 0.76, sd * (WID / 2 - 0.18)); par.castShadow = true; grp.add(par);
        var cop = new THREE.Mesh(new THREE.BoxGeometry(SPAN, 0.13, 0.40), beamMat);
        cop.position.set(0, DY + 1.34, sd * (WID / 2 - 0.18)); cop.castShadow = true; grp.add(cop);
        [1.98, 1.62].forEach(function (ry) {
          var rail = new THREE.Mesh(new THREE.BoxGeometry(SPAN, 0.07, 0.07), steelMat);
          rail.position.set(0, DY + ry, sd * (WID / 2 - 0.18)); grp.add(rail);
        });
        for (var q2 = 0; q2 < 25; q2++) {
          pv.set(-SPAN / 2 + 0.6 + q2 * ((SPAN - 1.2) / 24), DY + 1.66, sd * (WID / 2 - 0.18));
          pm.compose(pv, pq, ps); posts.setMatrixAt(pi++, pm);
        }
      });
      posts.frustumCulled = false; grp.add(posts);
      // أعمدة خرسانية على الرصيف + كاب
      [-1, 1].forEach(function (sd) {
        var pierX = sd * 24.2;
        var cap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.66, 2.0), pierMat);
        cap.position.set(pierX, DY - 1.05, 0); cap.castShadow = true; grp.add(cap);
        [-1, 1].forEach(function (cd) {
          var col = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.76, DY - 1.38, 12), pierMat);
          col.position.set(pierX, (DY - 1.38) / 2, cd * 0.62); col.castShadow = true; grp.add(col);
          var bs = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 1.7), pierMat);
          bs.position.set(pierX, 0.17, cd * 0.62); grp.add(bs);
        });
      });
      // ظل ناعم تحت البلاطة
      var soff = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 0.99, WID * 0.96),
        new THREE.MeshBasicMaterial({ color: 0x241f18, transparent: true, opacity: 0.22, depthWrite: false }));
      soff.rotation.x = Math.PI / 2; soff.position.y = DY - 0.30; grp.add(soff);
      // سلالم على الطرفين بمحاذاة الطريق
      var stepG = new THREE.BoxGeometry(1.9, 0.17, 0.44);
      var steps = new THREE.InstancedMesh(stepG, beamMat, 2 * 19);
      var si2 = 0;
      [-1, 1].forEach(function (sd) {
        var sx3 = sd * (SPAN / 2 - 1.6);
        var land = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 2.6), deckMat);
        land.position.set(sx3, DY - 0.12, 0); land.castShadow = true; grp.add(land);
        for (var st = 0; st < 19; st++) {
          pv.set(sx3, DY - 0.30 - (st + 0.5) * ((DY - 0.45) / 19), (st + 1) * 0.44 + 1.2);
          pm.compose(pv, pq, ps); steps.setMatrixAt(si2++, pm);
        }
        var wall2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 9.4), beamMat);
        wall2.position.set(sx3 + 1.05, DY - 3.3, 4.9); wall2.castShadow = true; grp.add(wall2);
        var hr = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 9.4), steelMat);
        hr.position.set(sx3 + 1.05, DY - 2.05, 4.9); grp.add(hr);
      });
      steps.frustumCulled = false; grp.add(steps);
      grp.position.set(cx, 0, cz);
      grp.rotation.y = Math.atan2(tx, tz);
      world.add(grp);
    }
    walkBridge(2.15);
    walkBridge(5.05);
    window.__furniture = { signs: BIG.length + YA.length, bridges: 2 };
  })();

  // ---------- المقطع الصحراوي حوالين الكارتة ----------
  (function buildDesert() {
    var a0 = TOLL_A, span = 150 / R, sandMat = new THREE.MeshLambertMaterial({ color: 0xc2ad84 });
    var N = 10, segW = 150 / N;
    for (var i = 0; i < N; i++) {
      var aa = a0 - span / 2 + (i + 0.5) * span / N;
      for (var si = 0; si < 2; si++) {
        var sd = si ? 1 : -1;
        var g2 = new THREE.PlaneGeometry(segW * 1.15, 72);
        g2.rotateX(-Math.PI / 2);
        var m2 = new THREE.Mesh(g2, sandMat);
        m2.position.set(Math.cos(aa) * (R + sd * 61), 0.012, Math.sin(aa) * (R + sd * 61));   // تحت النجيل: الأرض تفضل نجيل مش بيضا
        m2.rotation.y = Math.atan2(-Math.cos(aa), -Math.sin(aa));
        world.add(m2);
      }
    }
    // نخيل وطوب صحراوي
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a6a45 });
    var leafMat = new THREE.MeshLambertMaterial({ color: 0x3f7a34 });
    var rockMat = new THREE.MeshLambertMaterial({ color: 0xa89878 });
    for (var k = 0; k < 14; k++) {
      var aa2 = a0 + (Math.random() - 0.5) * span;
      var rad = R + (Math.random() < 0.5 ? 1 : -1) * (20 + Math.random() * 40);
      var px = Math.cos(aa2) * rad, pz = Math.sin(aa2) * rad;
      if (k % 3 === 0) {
        var rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + Math.random() * 1.6, 0), rockMat);
        rock.position.set(px, 0.6, pz);
        rock.scale.y = 0.55;
        rock.rotation.y = Math.random() * TAU;
        rock.castShadow = true;
        world.add(rock);
      } else {
        var gp = new THREE.Group();
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 5.4, 7), trunkMat);
        trunk.position.y = 2.7; gp.add(trunk);
        for (var f = 0; f < 6; f++) {
          var fr = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.0, 5), leafMat);
          var ang = f / 6 * TAU;
          fr.position.set(Math.cos(ang) * 1.0, 5.4, Math.sin(ang) * 1.0);
          fr.rotation.z = -Math.cos(ang) * 1.0;
          fr.rotation.x = Math.sin(ang) * 1.0;
          gp.add(fr);
        }
        gp.position.set(px, 0, pz);
        gp.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
        world.add(gp);
      }
    }
    window.__desert = { a: a0 };
  })();
  PROG.car = (function () {
    var c = localStorage.getItem('atariq.car') || '';
    return c || 'verna_white';
  })();
  PROG.cars = (function () {
    try { var a = JSON.parse(localStorage.getItem('atariq.cars') || '["verna_white"]'); return (a && a.length) ? a : ['verna_white']; } catch (e) { return ['verna_white']; }
  })();
  function saveCars() {
    try { localStorage.setItem('atariq.cars', JSON.stringify(PROG.cars)); localStorage.setItem('atariq.car', PROG.car); } catch (e) {}
  }
  function carArt(k) {
    var ri = carImgRear(k);
    if (ri) return { src: ri.src, aspect: ri.asp };
    var A = window.__TRAFFIC_ART || {};
    var a = A[k];
    if (!a) return null;
    return { src: a.src, aspect: a.aspect || 1.12 };
  }
  function applyCar(k) {
    var a = carArt(k);
    if (!a) return;
    try { refreshCarPerf(); } catch (e) {}
    window.__PLAYER_CAR = a.src;
    window.__PLAYER_CAR_ASPECT = a.aspect;
    playerTex = null;
    if (state === 'play' || state === 'menu') buildPlayer();
  }
  function applyPaint() {
    var p2 = PAINTS[PROG.paint] || PAINTS.silver;
    if (player.mesh && player.mesh.userData.sprite) player.mesh.userData.sprite.material.color.set(p2.c);
    try { localStorage.setItem('atariq.paint', PROG.paint); } catch (e) {}
  }

  var modal = document.getElementById('modal');
  var modalTitle = document.getElementById('modalTitle');
  var modalHint = document.getElementById('modalHint');
  var modalBody = document.getElementById('modalBody');
  function openModal(title, hint, html) {
    if (!modal) return;
    modalTitle.textContent = title;
    modalHint.textContent = hint || '';
    modalBody.innerHTML = html;
    modal.classList.remove('hidden');
  }
  function closeModal() { if (modal) modal.classList.add('hidden'); }
  on('modalClose', closeModal);
  if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });

  function openProfile() {
    var lvl = levelOf(PROG.xp), inLvl = PROG.xp % 2000;
    var best = +(localStorage.getItem('atariq.best') || 0);
    var h = '<div class="m-list">' +
      '<div class="m-item"><span>الليفل<small>' + Math.round(inLvl) + ' من 2000 خبرة</small></span><b>' + lvl + '</b></div>' +
      '<div class="m-item"><span>الرصيد<small>فلوس في جيبك</small></span><b>' + money().toLocaleString('en-US') + ' ج</b></div>' +
      '<div class="m-item"><span>أحسن مشوار<small>أطول مسافة في جولة</small></span><b>' + (best / 1000).toFixed(2) + ' كم</b></div>' +
      '<div class="m-item"><span>عدد الجولات<small>كل جولة بتزود خبرتك</small></span><b>' + PROG.runs + '</b></div>' +
      '<div class="m-item"><span>دهانك الحالي<small>من الجراج</small></span><b>' + (PAINTS[PROG.paint] || PAINTS.silver).n + '</b></div>' +
      '</div><div class="bar"><i style="width:' + Math.min(100, inLvl / 20).toFixed(0) + '%"></i></div>';
    openModal('الملف الشخصي', 'كل ما تسوق أكتر، ليفلك يزيد ورصيدك يكبر.', h);
  }

  var thumbCache = {};
  var bigCache = {};
  var thumbWaiter = {};
  function artSrc(kind) { var A = (window.__TRAFFIC_ART || {})[kind]; return A && A.src ? A.src : ''; }
  // الصورة الأصلية لسه بتحمّل؟ نعرضها على طول بدل ما الكارت يطلع فاضي، وأول ما تحمّل نرسم تاني
  function whenThumbReady(kind, src) {
    if (thumbWaiter[kind]) return;
    thumbWaiter[kind] = 1;
    var im = new Image();
    im.onload = function () {
      thumbWaiter[kind] = 0;
      try {
        var el = document.getElementById('show');
        if (el && !el.classList.contains('hidden')) shRender();
      } catch (e) {}
    };
    im.onerror = function () { thumbWaiter[kind] = 0; };
    im.src = src;
  }
  // ===== رسم مسطح (ستايل مرجع بيبو: خطوط سودا، ألوان قليلة، لوحة مصرية) =====
  // فن بيبو الحقيقي: منظر أمامي للمعرض، منظر خلفي للطريق
  var CAR_FRONT = {
    u9:         { src: 'assets/cars/u9-f.webp', asp: 1.288 },
    tesla:      { src: 'assets/cars/tesla-f.webp', asp: 1.524 },
    cyber:      { src: 'assets/cars/cyber-f.webp', asp: 1.034 },
    tuktuk:     { src: 'assets/cars/tuktuk.webp', asp: 0.594 },
    scooter:    { src: 'assets/cars/scooter.webp', asp: 0.472 },
    moto:       { src: 'assets/cars/moto.webp', asp: 0.502 },
    moto_sport: { src: 'assets/cars/moto-sport-f.webp', asp: 0.496 }
  };
  var CAR_REAR = {
    verna_white: { src: 'assets/cars/verna.webp', asp: 1.061 },
    byd_f3:      { src: 'assets/cars/byd.webp', asp: 1.191 },
    moto2:       { src: 'assets/cars/moto-delivery.webp', asp: 0.493 },
    van_suz:     { src: 'assets/cars/van-suzuki.webp', asp: 0.793 },
    u9:          { src: 'assets/cars/u9-r.webp', asp: 1.543 },
    tesla:       { src: 'assets/cars/tesla-r.webp', asp: 1.815 },
    cyber:       { src: 'assets/cars/cyber-r.webp', asp: 1.185 },
    tuktuk:      { src: 'assets/cars/tuktuk-r.webp', asp: 0.879 },
    scooter:     { src: 'assets/cars/scooter-r.webp', asp: 0.874 },
    moto:        { src: 'assets/cars/moto-r.webp', asp: 0.874 },
    moto_sport:  { src: 'assets/cars/moto-sport-r.webp', asp: 0.874 }
  };
  function carImgFront(k) { return CAR_FRONT[k] || CAR_REAR[k] || null; }
  function carImgRear(k) { return CAR_REAR[k] || CAR_FRONT[k] || null; }
  var flatCache = {};
  var FLAT_C = {
    verna_white:{b:'#eef1f4',d:'#c9d0d6',g:'#33434f'},
    byd_f3:{b:'#e4eaee',d:'#c2cad1',g:'#2f3f4b'},
    fiat128:{b:'#dfe4e8',d:'#bfc7ce',g:'#33434f'},
    scooter:{b:'#2f6fb5',d:'#245a94',g:'#26343d'},
    moto:{b:'#b8332a',d:'#8e231c',g:'#26343d'},
    moto2:{b:'#e0a51c',d:'#b8860f',g:'#26343d'},
    moto_sport:{b:'#2b2e33',d:'#1d2024',g:'#26343d'},
    tuktuk:{b:'#2f6f8f',d:'#245a75',g:'#22303a'},
    van_suz:{b:'#f3f4f1',d:'#d5d8d3',g:'#3b4a55'},
    microbus:{b:'#eef1f3',d:'#ccd3d8',g:'#31404b'},
    truck:{b:'#e6eaec',d:'#c2c9ce',g:'#2f3d47'},
    porsche:{b:'#d6dde2',d:'#b3bcc4',g:'#2b3a45'},
    u9:{b:'#26313a',d:'#18222a',g:'#111a21'},
    byd_f3:{b:'#a9a9a6',d:'#8d8d8a',g:'#c3cdc2'},
    tesla:{b:'#f4f6f8',d:'#d3d9de',g:'#2f3f4b'},
    cyber:{b:'#c8ccd1',d:'#a7acb2',g:'#3a4750'}
  };
  var FLAT_SHAPE = { van_suz:'van', microbus:'van', truck:'truck', tuktuk:'tuktuk',
    moto:'bike', moto2:'bike', moto_sport:'bike', scooter:'bike' };
  function fRound(x, a, b, w, h, r, fill, stroke) {
    x.beginPath();
    x.moveTo(a + r, b);
    x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r);
    x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke !== false) { x.strokeStyle = '#1b1b1b'; x.lineWidth = 7; x.stroke(); }
  }
  function fPoly(x, pts, fill, stroke) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
    x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke !== false) { x.strokeStyle = '#1b1b1b'; x.lineWidth = 7; x.stroke(); }
  }
  function fWheel(x, cx, cy, w, h) {
    fRound(x, cx - w / 2, cy - h / 2, w, h, Math.min(w, h) * 0.3, '#1b1e22');
    fRound(x, cx - w * 0.22, cy + h * 0.02, w * 0.44, h * 0.26, 6, '#5b6167', false);
    x.strokeStyle = '#141414'; x.lineWidth = 4; x.stroke();
    x.strokeStyle = '#3a3f45'; x.lineWidth = 3;
    for (var t2 = -1; t2 <= 1; t2++) {
      x.beginPath(); x.moveTo(cx + t2 * w * 0.22, cy + h * 0.26); x.lineTo(cx + t2 * w * 0.22, cy + h * 0.44); x.stroke();
    }
  }
  function fPlate(x, cx, cy, w, h) {
    fRound(x, cx - w / 2, cy - h / 2, w, h, 6, '#ffffff');
    x.save(); x.beginPath(); x.rect(cx - w / 2 + 4, cy - h / 2 + 4, w - 8, h * 0.3); x.clip();
    x.fillStyle = '#1c6fd0'; x.fillRect(cx - w / 2 + 4, cy - h / 2 + 4, w - 8, h * 0.3); x.restore();
    x.fillStyle = '#ffffff'; x.font = 'bold 15px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('مصر', cx + w * 0.12, cy - h * 0.32);
    x.fillStyle = '#1b1b1b'; x.font = 'bold 26px sans-serif';
    x.fillText('١٣٥٤', cx, cy + h * 0.2);
  }
  function drawFlatCar(kind) {
    var C = FLAT_C[kind] || FLAT_C.verna_white;
    var shape = FLAT_SHAPE[kind] || 'car';
    var cv = makeCanvas(520, 440), x = cv.getContext('2d');
    x.lineJoin = 'round'; x.lineCap = 'round';
    if (kind === 'verna_white') {
      // فيرنا: مرجع بيبو — فوانيس دائرية، استوب أصفر، بادج هيونداي، تعليق خلفي باين
      fWheel(x, 128, 392, 104, 112); fWheel(x, 392, 392, 104, 112);
      x.strokeStyle = '#3a3d40'; x.lineWidth = 8;
      x.beginPath(); x.moveTo(150, 376); x.lineTo(370, 376); x.stroke();
      fRound(x, 226, 356, 68, 40, 12, '#4a4d50');
      x.beginPath();
      x.moveTo(86, 322); x.lineTo(86, 236);
      x.quadraticCurveTo(92, 200, 150, 190);
      x.lineTo(158, 122); x.quadraticCurveTo(162, 106, 182, 106);
      x.lineTo(338, 106); x.quadraticCurveTo(358, 106, 362, 122);
      x.lineTo(370, 190); x.quadraticCurveTo(428, 200, 434, 236);
      x.lineTo(434, 322); x.closePath();
      x.fillStyle = '#dcdfe1'; x.fill(); x.strokeStyle = '#1b1b1b'; x.lineWidth = 7; x.stroke();
      // الزجاج + الكراسي + الستوب العلوي
      fRound(x, 172, 118, 176, 70, 12, '#b9cdc9');
      fRound(x, 200, 138, 42, 32, 8, '#4a5450', false);
      fRound(x, 278, 138, 42, 32, 8, '#4a5450', false);
      fRound(x, 232, 140, 56, 14, 5, '#c0392b', false);
      // فوانيس دائرية
      [[108, 248], [412, 248]].forEach(function (pt) {
        x.beginPath(); x.arc(pt[0], pt[1], 54, 0, 6.3); x.fillStyle = '#c0392b'; x.fill();
        x.strokeStyle = '#1b1b1b'; x.lineWidth = 6; x.stroke();
        x.beginPath(); x.arc(pt[0], pt[1] - 4, 34, 0, 6.3); x.fillStyle = '#d9534f'; x.fill();
        x.strokeStyle = '#8e231c'; x.lineWidth = 3; x.stroke();
        for (var a2 = 0; a2 < 12; a2++) {
          var an = a2 / 12 * 6.283;
          x.beginPath();
          x.moveTo(pt[0] + Math.cos(an) * 12, pt[1] - 4 + Math.sin(an) * 12);
          x.lineTo(pt[0] + Math.cos(an) * 30, pt[1] - 4 + Math.sin(an) * 30);
          x.strokeStyle = '#a82f26'; x.lineWidth = 2; x.stroke();
        }
        fRound(x, pt[0] - 30, pt[1] + 30, 60, 20, 6, '#e9a41c', false);
        x.strokeStyle = '#1b1b1b'; x.lineWidth = 4; x.stroke();
        x.beginPath(); x.arc(pt[0] + (pt[0] < 260 ? 26 : -26), pt[1] + 40, 13, 0, 6.3);
        x.fillStyle = '#f2f2f0'; x.fill(); x.strokeStyle = '#1b1b1b'; x.lineWidth = 4; x.stroke();
      });
      // شنطة + بادج + كتابة
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(120, 196); x.quadraticCurveTo(260, 210, 400, 196); x.stroke();
      x.beginPath(); x.moveTo(126, 316); x.quadraticCurveTo(260, 330, 394, 316); x.stroke();
      x.beginPath(); x.ellipse(260, 236, 26, 15, 0, 0, 6.3); x.fillStyle = '#c9ccce'; x.fill();
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 4; x.stroke();
      x.beginPath(); x.ellipse(260, 236, 13, 9, 0, 0, 6.3); x.stroke();
      x.fillStyle = '#3a3d40'; x.font = 'bold 15px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('HYUNDAI', 160, 240);
      x.font = 'italic bold 17px serif'; x.fillText('Verna', 372, 240);
      fPlate(x, 260, 288, 130, 62);
      // اكصدام + ماسورة شكمان
      fRound(x, 86, 322, 348, 44, 10, '#c7cacd');
      fRound(x, 352, 358, 34, 18, 8, '#3a3d40');
    } else if (shape === 'car') {
      fWheel(x, 148, 386, 92, 104); fWheel(x, 372, 386, 92, 104);
      x.beginPath();
      x.moveTo(92, 330); x.lineTo(92, 232);
      x.quadraticCurveTo(98, 196, 152, 184);
      x.lineTo(160, 118); x.quadraticCurveTo(164, 104, 182, 104);
      x.lineTo(338, 104); x.quadraticCurveTo(356, 104, 360, 118);
      x.lineTo(368, 184); x.quadraticCurveTo(422, 196, 428, 232);
      x.lineTo(428, 330); x.closePath();
      x.fillStyle = C.b; x.fill(); x.strokeStyle = '#1b1b1b'; x.lineWidth = 7; x.stroke();
      fRound(x, 168, 116, 184, 74, 12, C.g);
      fRound(x, 198, 138, 44, 32, 8, '#4a5450', false);
      fRound(x, 278, 138, 44, 32, 8, '#4a5450', false);
      fPoly(x, [[96, 236], [162, 248], [162, 292], [96, 286]], '#c0392b');
      fPoly(x, [[424, 236], [358, 248], [358, 292], [424, 286]], '#c0392b');
      fPoly(x, [[112, 254], [156, 262], [156, 278], [112, 272]], '#f2f2f0', false);
      fPoly(x, [[408, 254], [364, 262], [364, 278], [408, 272]], '#f2f2f0', false);
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(102, 300); x.quadraticCurveTo(260, 314, 418, 300); x.stroke();
      x.beginPath(); x.moveTo(124, 190); x.quadraticCurveTo(260, 206, 396, 190); x.stroke();
      x.fillStyle = '#1b1b1b'; x.font = 'bold 16px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (kind === 'byd_f3') { x.fillText('BYD', 260, 312); x.font = 'bold 14px sans-serif'; x.fillText('F3', 398, 288); }
      else { x.beginPath(); x.arc(260, 310, 11, 0, 6.3); x.strokeStyle = '#1b1b1b'; x.lineWidth = 3; x.stroke(); }
      fRound(x, 92, 330, 336, 40, 10, C.d);
      fPlate(x, 260, 352, 112, 50);
      fRound(x, 104, 342, 42, 12, 5, '#c0392b', false);
      fRound(x, 374, 342, 42, 12, 5, '#c0392b', false);
    } else if (shape === 'van') {
      fWheel(x, 148, 388, 86, 94); fWheel(x, 372, 388, 86, 94);
      fPoly(x, [[60, 336], [60, 152], [96, 104], [424, 104], [460, 152], [460, 336]], C.b);
      fRound(x, 112, 130, 296, 96, 10, C.g);
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 5;
      x.beginPath(); x.moveTo(300, 214); x.lineTo(378, 186); x.stroke();
      fRound(x, 74, 236, 44, 66, 6, '#c8392b');
      fRound(x, 402, 236, 44, 66, 6, '#c8392b');
      fRound(x, 74, 236, 44, 22, 5, '#e9a41c', false);
      fRound(x, 402, 236, 44, 22, 5, '#e9a41c', false);
      fPlate(x, 260, 268, 116, 54);
      fRound(x, 60, 316, 400, 52, 8, '#3a3a3a');
      x.fillStyle = '#1b1b1b'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center';
      x.fillText('SUZUKI', 130, 308); x.fillText('نميية', 392, 308);
    } else if (shape === 'truck') {
      fWheel(x, 138, 352, 80, 100); fWheel(x, 382, 352, 80, 100);
      fRound(x, 62, 96, 396, 232, 10, C.b);
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 5;
      x.beginPath(); x.moveTo(260, 100); x.lineTo(260, 324); x.stroke();
      x.beginPath(); x.moveTo(70, 200); x.lineTo(450, 200); x.stroke();
      fRound(x, 62, 318, 396, 48, 8, '#3a3a3a');
      fRound(x, 196, 120, 128, 62, 6, '#c8ced3');
      fPlate(x, 260, 292, 104, 46);
    } else if (shape === 'tuktuk') {
      fWheel(x, 178, 356, 78, 96); fWheel(x, 342, 356, 78, 96);
      fPoly(x, [[150, 330], [150, 176], [182, 128], [338, 128], [370, 176], [370, 330]], C.b);
      fRound(x, 190, 142, 140, 62, 8, C.g);
      fRound(x, 150, 316, 220, 44, 8, '#3a3a3a');
      fRound(x, 156, 246, 34, 52, 6, '#c8392b');
      fRound(x, 330, 246, 34, 52, 6, '#c8392b');
      fPlate(x, 260, 272, 96, 50);
    } else {
      // راكب على موتوسيكل — منظر خلفي زي مرجع بيبو
      fWheel(x, 260, 350, 92, 120);
      fRound(x, 214, 300, 92, 26, 10, C.b);
      fPoly(x, [[214, 300], [236, 214], [284, 214], [306, 300]], C.b);
      fPoly(x, [[240, 214], [252, 168], [268, 168], [280, 214]], C.d);
      fPlate(x, 260, 276, 92, 44);
      // الراكب: هودي رمادي + راس + دراعات
      var sporty = (kind === 'moto_sport');
      fRound(x, 196, 118, 128, 108, 26, sporty ? '#2f3237' : '#6b7075');
      fRound(x, 236, 84, 48, 46, 16, '#e8b98f');
      x.fillStyle = '#3b2b1d'; x.beginPath(); x.arc(260, 84, 25, Math.PI, 0); x.fill();
      fRound(x, 150, 168, 62, 26, 12, sporty ? '#2f3237' : '#6b7075');
      fRound(x, 308, 168, 62, 26, 12, sporty ? '#2f3237' : '#6b7075');
      fRound(x, 132, 182, 40, 16, 7, '#2a2e33');
      fRound(x, 348, 182, 40, 16, 7, '#2a2e33');
      fPoly(x, [[166, 168], [196, 186], [188, 200], [158, 182]], '#9aa3a9');
      fPoly(x, [[354, 168], [324, 186], [332, 200], [362, 182]], '#9aa3a9');
      fRound(x, 148, 196, 44, 18, 8, '#e9a41c');
      fRound(x, 328, 196, 44, 18, 8, '#e9a41c');
      // رجلين
      fRound(x, 190, 214, 46, 96, 16, '#4a6b8a');
      fRound(x, 284, 214, 46, 96, 16, '#4a6b8a');
      if (sporty) {
        fRound(x, 228, 68, 64, 64, 22, '#3a3f45');
        fRound(x, 236, 96, 48, 28, 10, '#22262b');
      }
      if (kind === 'moto2') {
        // موتوسيكل الطلبات: خوذة + شنطة برتقالي
        fRound(x, 206, 128, 108, 96, 14, '#c0561f');
        x.strokeStyle = '#1b1b1b'; x.lineWidth = 5;
        x.beginPath(); x.moveTo(206, 158); x.lineTo(314, 158); x.stroke();
        x.beginPath(); x.moveTo(236, 130); x.lineTo(236, 222); x.stroke();
        x.beginPath(); x.moveTo(284, 130); x.lineTo(284, 222); x.stroke();
        fRound(x, 228, 70, 64, 62, 22, '#4a4d52');
        fRound(x, 236, 96, 48, 26, 10, '#2b2e33');
      }
    }
    return cv;
  }
  function flatArt(kind) {
    if (flatCache[kind]) return flatCache[kind];
    try { flatCache[kind] = drawFlatCar(kind).toDataURL(); } catch (e) { return ''; }
    return flatCache[kind];
  }

  function carBig(kind) {
    if (bigCache[kind]) return bigCache[kind];
    var fi = carImgFront(kind);
    if (fi) { bigCache[kind] = fi.src; return fi.src; }
    if (!artSrc(kind)) { var fl0 = flatArt(kind); if (fl0) { bigCache[kind] = fl0; return fl0; } }
    var ct = carTexture(kind, 'rear');
    var img = ct && ct.image;
    var raw = artSrc(kind);
    if (!img || img.complete === false || !(img.width || img.naturalWidth)) {
      if (raw) { whenThumbReady(kind, raw); return raw; }
      return '';
    }
    var W = img.width || img.naturalWidth, H = img.height || img.naturalHeight;
    if (!W || !H) { if (raw) { whenThumbReady(kind, raw); return raw; } return ''; }
    var cv = makeCanvas(W, H), x = cv.getContext('2d');
    x.drawImage(img, 0, 0, W, H);
    bigCache[kind] = cv.toDataURL();
    return bigCache[kind];
  }
  function carThumb(kind) {
    if (thumbCache[kind]) return thumbCache[kind];
    var ti = carImgFront(kind);
    if (ti) { thumbCache[kind] = ti.src; return ti.src; }
    if (!artSrc(kind)) try {
      var fc = drawFlatCar(kind), o = makeCanvas(240, 140), ox = o.getContext('2d');
      var scf = Math.min(228 / fc.width, 132 / fc.height);
      ox.drawImage(fc, (240 - fc.width * scf) / 2, (140 - fc.height * scf) / 2, fc.width * scf, fc.height * scf);
      thumbCache[kind] = o.toDataURL(); return thumbCache[kind];
    } catch (e) {}
    var ct = carTexture(kind, 'rear');
    var img = ct && ct.image;
    var raw = artSrc(kind);
    if (!img || img.complete === false || !(img.width || img.naturalWidth)) {
      if (raw) { whenThumbReady(kind, raw); return raw; }
      return '';
    }
    var W = img.width || img.naturalWidth, H = img.height || img.naturalHeight;
    if (!W || !H) { if (raw) { whenThumbReady(kind, raw); return raw; } return ''; }
    var cv = makeCanvas(240, 130), x = cv.getContext('2d');
    var sc = Math.min(240 / W, 130 / H);
    x.drawImage(img, (240 - W * sc) / 2, (130 - H * sc) / 2, W * sc, H * sc);
    thumbCache[kind] = cv.toDataURL();
    return thumbCache[kind];
  }

  // ============================================================
  //  المعرض — شاشة كاملة بخلفية الجراج (تصميم بيبو)
  // ============================================================
  var SH = { cat: 'all', i: 0, paints: false };
  var SH_CATS = [
    { k: 'all', n: 'الكل' }, { k: 'work', n: 'شغل' }, { k: 'mech', n: 'مكن' },
    { k: 'taxi', n: 'أجرة' }, { k: 'lux', n: 'لوكس' }, { k: 'classic', n: 'كلاسيك' }, { k: 'royal', n: 'ملكي' }
  ];
  function shCatName(k) { for (var i2 = 0; i2 < SH_CATS.length; i2++) if (SH_CATS[i2].k === k) return SH_CATS[i2].n; return ''; }
  function shList() { return CARS.filter(function (c) { return SH.cat === 'all' || c.cat === SH.cat; }); }
  function shMoneyUpd() {
    var m = document.getElementById('shMoney');
    if (m) m.textContent = Math.round(PROG.cash).toLocaleString('en-US');
  }
  function shOpen() {
    var el = document.getElementById('show'); if (!el) return;
    var bg = el.querySelector('.sh-bgimg');
    if (!bg) { bg = document.createElement('div'); bg.className = 'sh-bgimg'; el.insertBefore(bg, el.firstChild); }
    // b41: خلفية الجراج بقت CSS (حيطة فاتحة/أرضية/خطوط صفرا) — مش صورة الجراج القديمة
    el.classList.remove('hidden');
    SH.i = 0; SH.paints = false;
    shRender();
  }
  function shClose() { var el = document.getElementById('show'); if (el) el.classList.add('hidden'); }
  function shRender() {
    var list = shList();
    if (!list.length) { SH.cat = 'all'; list = shList(); }
    if (SH.i >= list.length) SH.i = 0;
    if (SH.i < 0) SH.i = list.length - 1;
    var c = list[SH.i] || CARS[0];
    shMoneyUpd();
    var tabs = document.getElementById('shTabs');
    if (tabs) {
      var th = '';
      SH_CATS.forEach(function (t) {
        var arr = CARS.filter(function (x) { return t.k === 'all' || x.cat === t.k; });
        var own2 = arr.filter(function (x) { return PROG.cars.indexOf(x.k) >= 0; }).length;
        th += '<button class="sh-tab' + (SH.cat === t.k ? ' on' : '') + '" data-cat="' + t.k + '">' + t.n +
          ' <i>' + own2 + '/' + arr.length + '</i></button>';
      });
      tabs.innerHTML = th;
    }
    var img = document.getElementById('shCar');
    if (img) {
      var src = '';
      try { src = carBig(c.k); } catch (e) {}
      if (!src) { try { src = carThumb(c.k); } catch (e) {} }
      if (!src) { try { src = carArt(c.k) ? carArt(c.k).src : ''; } catch (e) {} }
      img.src = src || '';
      // b41: مقياس ثابت محسوب من مقاس الشاشة بس — مفيش auto-fit ولا إعادة حساب بعد تحميل الصورة
      var W0 = window.innerWidth || 1280, H0 = window.innerHeight || 720;
      var bh = Math.round(W0 < 520 ? H0 * 0.22 : Math.min(H0 * 0.52, W0 * 0.34));
      var _fi = carImgFront(c.k);
      var bw = Math.round(bh * (_fi ? _fi.asp : 1.18));
      img.style.height = bh + 'px';
      img.style.width = 'auto';
      img.style.maxHeight = bh + 'px';
      img.style.objectFit = 'contain';
      img.style.maxWidth = 'none';
      var K = 100;
      window.__shPpm = K;
      window.__shCarW = bw;
    }
    var own = PROG.cars.indexOf(c.k) >= 0, cur = PROG.car === c.k;
    var nm = document.getElementById('shName'); if (nm) nm.textContent = c.n;
    var ct = document.getElementById('shCat'); if (ct) ct.textContent = shCatName(c.cat);
    var setBar = function (id, idb, v, txt) {
      var b = document.getElementById(id); if (b) b.style.width = Math.max(4, Math.min(100, v)) + '%';
      var t2 = document.getElementById(idb); if (t2) t2.textContent = (txt !== undefined ? txt : v);
    };
    // السرعة الحقيقية بالكيلومتر/ساعة والبار نسبة لأسرع عربية في اللعبة (٢٧٥)
    var SPD_TOP = 275;
    CARS.forEach(function (x) { if (x.spd > SPD_TOP) SPD_TOP = x.spd; });
    setBar('shBarSpd', 'shSpd', Math.round(c.spd / SPD_TOP * 100), c.spd + ' كم/س');
    setBar('shBarStab', 'shStab', c.stab || 50, (c.stab || 50) + '%');
    setBar('shBarDur', 'shDur', c.dur || 50, (c.dur || 50) + '%');
    var cp = document.getElementById('shCap'); if (cp) cp.textContent = (CAP[c.k] || 4);
    var act = document.getElementById('shAction');
    if (act) {
      act.disabled = false;
      if (cur) { act.className = 'sh-act cur'; act.textContent = 'مركوبة دلوقتي'; act.disabled = true; }
      else if (own) { act.className = 'sh-act own'; act.textContent = 'اركبها'; }
      else { act.className = 'sh-act buy'; act.textContent = 'اشتري  ' + c.price.toLocaleString('en-US') + ' ج'; }
    }
    // الدهانات متشالة من المعرض مؤقتًا (طلب بيبو) — الكود لسه موجود للرجوع له بعدين
    var pw = document.getElementById('shPaints');
    if (pw) { pw.className = 'sh-paints hidden'; pw.innerHTML = ''; }
    var st = document.getElementById('shStrip');
    if (st) {
      var h = '';
      list.forEach(function (x, idx) {
        var o2 = PROG.cars.indexOf(x.k) >= 0;
        var th2 = '';
        try { th2 = carThumb(x.k); } catch (e) {}
        h += '<div class="sh-item' + (idx === SH.i ? ' on' : '') + '" data-shi="' + idx + '">' +
          '<img src="' + (th2 || '') + '" alt="">' +
          '<span class="' + (o2 ? 'own' : 'price') + '">' + (o2 ? 'معاك' : x.price.toLocaleString('en-US')) + '</span></div>';
      });
      st.innerHTML = h;
    }
  }
  function openShowroom() { shOpen(); }
  // ===== هدية الطريق: مكافأة يومية ٧ أيام =====
  var GIFT_AMT = [300, 400, 550, 650, 750, 900, 1000];
  PROG.giftDay = +(localStorage.getItem('atariq.giftDay') || 0);
  PROG.giftKey = localStorage.getItem('atariq.giftKey') || '';
  function giftToday() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function giftRender() {
    var row = document.getElementById('giftRow');
    if (!row) return;
    var h = '';
    for (var i = 0; i < 7; i++) {
      var done = i < PROG.giftDay;
      var cur = i === PROG.giftDay && PROG.giftKey !== giftToday();
      var cls = 'g-card' + (done ? ' done' : '') + (cur ? ' cur' : '');
      var body = (i === 6) ? '<i class="g-car"><svg viewBox="0 0 40 24"><path d="M6 16h28v4H6z" fill="#1b3a6b"/><path d="M10 15V9h20v6" fill="#1b3a6b"/><circle cx="12" cy="20" r="3" fill="#1b3a6b"/><circle cx="28" cy="20" r="3" fill="#1b3a6b"/></svg></i><b class="g-n">' + GIFT_AMT[i] + '</b><small>+ عربية</small>'
        : '<b class="g-n">' + GIFT_AMT[i] + '</b>';
      h += '<div class="' + cls + '"><span>يوم ' + (i + 1) + '</span>' + body + (done ? '<em>✓</em>' : '') + '</div>';
    }
    row.innerHTML = h;
    var sub = document.getElementById('giftSub');
    if (sub) {
      var amt = GIFT_AMT[Math.min(PROG.giftDay, 6)];
      sub.innerHTML = (PROG.giftKey === giftToday()
        ? '<span class="ok">بومة وقت بتابعك ✓</span><span class="plus"><bdi>+' + amt + '</bdi> ✓</span><span>تعالي بكرة</span>'
        : '<span class="plus"><bdi>+' + amt + '</bdi>' + (PROG.giftDay === 6 ? ' وعربية' : '') + '</span><span>استلمها دلوقتي</span>');
    }
  }
  function giftOpen() {
    var g = document.getElementById('gift');
    if (!g) return;
    if (PROG.giftKey === giftToday()) return;   // اتاخدت النهارده
    if (PROG.giftDay >= 7) return;              // خلصت السبعة
    giftRender();
    g.classList.remove('hidden');
  }
  function giftClaim() {
    var g = document.getElementById('gift');
    if (PROG.giftKey !== giftToday() && PROG.giftDay < 7) {
      var amt = GIFT_AMT[PROG.giftDay];
      PROG.cash += amt;
      if (PROG.giftDay === 6) {
        var pick = null;
        CARS.forEach(function (c) { if (!pick && PROG.cars.indexOf(c.k) < 0 && c.price > 0) pick = c; });
        if (pick && PROG.cars.indexOf(pick.k) < 0) { PROG.cars.push(pick.k); try { saveCars(); } catch (e) {} }
        try { toast('هدية اليوم السابع: ' + amt + ' ج' + (pick ? ' و' + pick.n : '')); } catch (e) {}
      } else {
        try { toast('هدية الطريق +' + amt + ' ج'); } catch (e) {}
      }
      PROG.giftDay = Math.min(7, PROG.giftDay + 1);
      PROG.giftKey = giftToday();
      try { saveProg(); } catch (e) {}
      try { syncMenu(); } catch (e) {}
      try { Sfx.reach(); } catch (e) {}
    }
    if (g) g.classList.add('hidden');
  }
  try { window.__giftOpen = giftOpen; } catch (e) {}
  (function () {
    var ok = document.getElementById('giftOk');
    if (ok) ok.addEventListener('click', giftClaim);
    var g = document.getElementById('gift');
    if (g) g.addEventListener('click', function (e) { if (e.target === g) giftClaim(); });
  })();

  (function shWire() {
    var el = document.getElementById('show');
    if (!el) return;
    el.addEventListener('click', function (e) {
      var pick = function (attr) {
        var n = e.target;
        while (n && n !== el) {
          if (n.getAttribute) { var v = n.getAttribute(attr); if (v !== null && v !== undefined) return { v: v, n: n }; }
          n = n.parentNode;
        }
        return null;
      };
      var catP = pick('data-cat'), siP = pick('data-shi'), pkP = pick('data-shpaint');
      var t = (catP && catP.n) || (siP && siP.n) || (pkP && pkP.n) || e.target;
      if (!t || t === el) return;
      var cat = catP ? catP.v : null;
      if (cat) { SH.cat = cat; SH.i = 0; shRender(); return; }
      var si = siP ? siP.v : null;
      if (si !== null && si !== undefined && si !== '') { SH.i = +si; shRender(); return; }
      var pk = pkP ? pkP.v : null;
      if (pk) {
        if (owned.indexOf(pk) >= 0) { PROG.paint = pk; applyPaint(); saveProg(); shRender(); }
        else if (PROG.cash >= PAINTS[pk].cost) {
          PROG.cash -= PAINTS[pk].cost; owned.push(pk); PROG.paint = pk;
          saveOwned(); saveProg(); applyPaint(); toast('دهان ' + PAINTS[pk].n + ' اتجاب'); shRender();
        } else toast('مش معاك ' + fmtN(PAINTS[pk].cost) + ' ج');
        return;
      }
      var shi = (t.getAttribute && t.getAttribute('data-shi'));
      if (shi !== null && shi !== undefined && shi !== '') { SH.i = parseInt(shi, 10) || 0; shRender(); return; }
      if (t.id === 'shBack') { shClose(); return; }
      if (t.id === 'shPrev') { SH.i--; shRender(); return; }
      if (t.id === 'shNext') { SH.i++; shRender(); return; }
      if (t.id === 'shPaintBtn') { SH.paints = !SH.paints; shRender(); return; }
      if (t.id === 'shAction') {
        var list = shList(), c = list[SH.i];
        if (!c) return;
        if (PROG.cars.indexOf(c.k) >= 0) {
          PROG.car = c.k; saveCars(); saveProg(); applyCar(c.k);
          try { refreshCarPerf(); } catch (err) {}
          toast('ركبت ' + c.n); shRender();
        } else if (PROG.cash >= c.price) {
          PROG.cash -= c.price; PROG.cars.push(c.k); PROG.car = c.k;
          saveCars(); saveProg(); applyCar(c.k);
          try { refreshCarPerf(); } catch (err) {}
          toast('مبروك! ' + c.n + ' بقت بتاعتك'); try { Sfx.reach(); } catch (err) {}
          shRender();
        } else toast('مش معاك ' + c.price.toLocaleString('en-US') + ' ج');
        return;
      }
    });
  })();

  function openGarage() {
    var h = '<div class="swatches">', k;
    for (k in PAINTS) {
      h += '<div class="sw' + (PROG.paint === k ? ' on' : '') + '" data-paint="' + k + '" style="background:' + PAINTS[k].c + '" title="' + PAINTS[k].n + '"></div>';
    }
    h += '</div><div class="m-list">';
    for (k in PAINTS) {
      var own = owned.indexOf(k) >= 0, cur = PROG.paint === k;
      var poor = !own && PAINTS[k].cost > money();
      h += '<div class="m-item"><span>' + PAINTS[k].n + '<small>' + (own ? 'معاك' : (poor ? 'محتاج ' + (PAINTS[k].cost - money()).toLocaleString('en-US') + ' ج كمان' : 'مش معاك')) + '</small></span>' +
        '<button data-paintbuy="' + k + '"' + (cur || poor ? ' disabled' : '') + '>' +
        (cur ? 'مركّب' : (own ? 'ركّب' : 'اشتري ' + fmtN(PAINTS[k].cost) + ' ج')) + '</button></div>';
    }
    h += '<div class="m-item"><span>المتجر<small>نيترو ودرع أقوى</small></span><button data-open="store">افتح المتجر</button></div>';
    h += '</div>';
    openModal('الجراج', 'رصيدك: ' + fmtN(money()) + ' ج. الدهان بيظهر على عربيتك في اللعب.', h);
  }

  function openWorkshop() {
    var price = 250;
    var hp = Math.round((player && player.hp) || 0);
    var max = 240;
    var h = '<div class="m-list">' +
      '<div class="m-item"><span>مكان الورشة<small>بعد فتحة الجزيرة بـ٧٠ متر، على ناحية الشمال</small></span><b>على الخريطة</b></div>' +
      '<div class="m-item"><span>حالة العربية<small>بترجع كاملة في أول كل مشوار</small></span><b>' + (state === 'play' ? hp + ' / ' + max : max + ' / ' + max) + '</b></div>' +
      '<div class="m-item"><span>تصليح في نص المشوار<small>بتدفع ' + fmtN(price) + ' ج والدرع بيرجع فل</small></span><b>' + fmtN(price) + ' ج</b></div>' +
      '<div class="m-item"><span>ترقيات<small>نيترو ودرع</small></span><button data-open="store">افتح المتجر</button></div>' +
      '</div>';
    openModal('الورشة', 'رصيدك: ' + fmtN(money()) + ' ج. الورشة بتفتح من الشارع: خد فتحة الجزيرة واركن جنبها.', h);
  }

  function openStore() {
    var nitroCost = 800 + PROG.upNitro * 400, armorCost = 700 + PROG.upArmor * 350;
    var h = '<div class="m-list">' +
      '<div class="m-item"><span>نيترو أكبر<small>مستوى ' + PROG.upNitro + ' من 3 · النيترو بيفضل شغال أطول</small></span>' +
      '<button data-up="nitro"' + (PROG.upNitro >= 3 || nitroCost > money() ? ' disabled' : '') + '>' + (PROG.upNitro >= 3 ? 'أقصى حاجة' : 'اشتري ' + fmtN(nitroCost) + ' ج') + '</button></div>' +
      '<div class="m-item"><span>درع أقوى<small>مستوى ' + PROG.upArmor + ' من 3 · العربية بتستحمل خبط أكتر</small></span>' +
      '<button data-up="armor"' + (PROG.upArmor >= 3 || armorCost > money() ? ' disabled' : '') + '>' + (PROG.upArmor >= 3 ? 'أقصى حاجة' : 'اشتري ' + fmtN(armorCost) + ' ج') + '</button></div>' +
      '<div class="m-item"><span>دهانات<small>من الجراج</small></span><button data-open="garage">افتح الجراج</button></div>' +
      '</div>';
    openModal('المتجر', 'رصيدك: ' + fmtN(money()) + ' ج. الترقيات بتتحفظ وبتشتغل في كل جولة.', h);
  }

  function openWeek() {
    if (PROG.weekWeek !== weekId()) { PROG.weekWeek = weekId(); PROG.weekKm = 0; saveProg(); }
    var pct = Math.min(100, PROG.weekKm / WEEK_GOAL * 100);
    var claimed = localStorage.getItem('atariq.weekClaim') === weekId();
    var done = PROG.weekKm >= WEEK_GOAL;
    var h = '<div class="m-list">' +
      '<div class="m-item"><span>تحدي اليوم<small>' + Math.min(DAILY_GOAL, PROG.dailyKm).toFixed(1) + ' / ' + DAILY_GOAL + ' كم' + (PROG.dailyGot ? ' — اكتمل' : '') + '</small></span><b>' + (PROG.dailyGot ? '✓' : '+1000 ج') + '</b></div>' +
      '<div class="m-item"><span>المشوار الأسبوعي<small>' + PROG.weekKm.toFixed(1) + ' / ' + WEEK_GOAL + ' كم</small></span><b>' + pct.toFixed(0) + '%</b></div>' +
      '</div><div class="bar"><i style="width:' + pct.toFixed(0) + '%"></i></div>' +
      '<div class="m-list"><div class="m-item"><span>المكافأة<small>1500 ج لما تخلص الهدف</small></span>' +
      '<button data-week="1"' + (done && !claimed ? '' : ' disabled') + '>' + (claimed ? 'خدتها' : (done ? 'خد 1500 ج' : 'لسه')) + '</button></div></div>' +
      '<p class="hint">التحدي بيبدأ من أول الأسبوع، والمسافة بتتسجل من كل جولة.</p>';
    openModal('تحدي الأسبوع', 'أسبوع ' + weekId(), h);
  }

  function openInvite() {
    var code = localStorage.getItem('atariq.code');
    if (!code) { code = 'ATQ-' + Math.floor(1000 + Math.random() * 9000); try { localStorage.setItem('atariq.code', code); } catch (e) {} }
    var h = '<div class="m-list">' +
      '<div class="m-item"><span>كود العزومة<small>ابعت الكود لصاحبك</small></span><b>' + code + '</b></div>' +
      '<div class="m-item"><span>مكافأة العزومة<small>2000 ج مرة واحدة</small></span>' +
      '<button data-invite="1"' + (PROG.inviteUsed ? ' disabled' : '') + '>' + (PROG.inviteUsed ? 'خدتها' : 'خد 2000 ج') + '</button></div>' +
      '</div>';
    openModal('اعزم صاحبك', 'العزومة بتديك 2000 ج تحطها في الجراج أو المتجر.', h);
  }

  function openAbout() {
    var S = [
      { n: 'صوت الموتور (٣ ليرات)', a: 'qubodup', l: 'CC0 (ملك عام)', u: 'https://opengameart.org/content/racing-car-engine-sound-loops' },
      { n: 'كلاكس عربية', a: 'GGBotNet', l: 'CC0 (ملك عام)', u: 'https://opengameart.org/content/car-sound-effects-pack-low-quality' },
      { n: 'صرير كاوتش (تفحيط)', a: 'qubodup', l: 'CC BY 3.0', u: 'https://opengameart.org/content/car-tire-squeal-skid-loop' }
    ];
    var h = '<p class="hint">الأصوات المسموعة في اللعبة مسجّلة وماخودة من مكتبة OpenGameArt بتراخيص حرة. الحقوق لأصحابها:</p><div class="m-list">';
    S.forEach(function (x) {
      h += '<div class="m-item" style="display:block;text-align:right">' +
        '<div style="font-weight:800">' + x.n + '</div>' +
        '<div style="font-size:12px;opacity:.8;margin-top:4px">المؤلف: ' + x.a + ' · الرخصة: ' + x.l + '</div>' +
        '<div class="crd-url">' + x.u + '</div>' +
        '</div>';
    });
    h += '</div>';
    h += '<div class="m-item" style="display:block;text-align:right"><div style="font-weight:800">ع طريق</div>' +
      '<div style="font-size:12px;opacity:.8;margin-top:4px">لعبة سواقة مصرية — كود وفن من عندنا. الطريق دايمًا قدامك.</div></div>';
    openModal('عن اللعبة', 'الأصوات دي مسجّلة ومجانية الاستخدام، والحقوق لأصحابها. شكرًا لهم.', h);
  }

  function openSettings() {
    var h = '<div class="set-body"><div class="m-list">' +
      '<div class="m-item"><span>الصوت<small>موتور، نقاط، فرامل، خبطة</small></span><button data-set="snd">' + (Sfx.isOn() ? 'شغال' : 'مقفول') + '</button></div>' +
      '<div class="m-item"><span>الموسيقى<small>مستوى منفصل عن صوت الموتور</small></span><button data-set="mus">' + (Sfx.musicOn() ? 'شغالة' : 'مقفولة') + '</button></div>' +
      '<div class="m-item"><span>اهتزاز الكاميرا<small>على السرعات العالية</small></span><button data-set="shake">' + (shakeOn ? 'شغال' : 'مقفول') + '</button></div>' +
      '<div class="m-item"><span>كاميرا السواق<small>من جوه العربية · مفتاح C في اللعب</small></span><button data-set="cabin">' + (cabinOn ? 'شغالة' : 'مقفولة') + '</button></div>' +
      '<div class="m-item"><span>مستوى الصوت <b id="volLbl" style="color:#b8860b">' + Math.round(PROG.vol) + '%</b><small>الموتور والأصوات والموسيقى مع بعض</small></span>' +
      '<input id="volRange" type="range" min="0" max="100" step="5" value="' + Math.round(PROG.vol) + '" style="width:132px;accent-color:#f0b400"></div>' +
      '</div><div class="m-list"><div class="m-item"><span>عن اللعبة<small>مصادر الأصوات وتراخيصها</small></span><button data-set="about">اعرض</button></div></div>' +
      '<p class="hint">الجودة</p><div class="seg" id="segQ2">' +
      ['smooth', 'medium', 'high'].map(function (q) {
        var nm = q === 'smooth' ? 'سلس' : (q === 'medium' ? 'متوسط' : 'عالي');
        return '<button data-q2="' + q + '"' + (quality === q ? ' class="on"' : '') + '>' + nm + '</button>';
      }).join('') + '</div>' +
      '<div class="keys" style="margin-top:14px"><div><kbd>W</kbd> بنزين</div><div><kbd>S</kbd> فرامل</div>' +
      '<div><kbd>A</kbd><kbd>D</kbd> شمال/يمين</div><div><kbd>↑</kbd> نيترو</div><div><kbd>↓</kbd> رجوع</div>' +
      '<div><kbd>Space</kbd> وقوف</div><div><kbd>H</kbd> كلاكس</div><div><kbd>M</kbd> كتم الصوت</div><div><kbd>Esc</kbd> وقف</div></div>' +
      '<p class="hint" style="margin-top:10px">بالماوس: اضغط في نص الشاشة الأيمن/الأيسر تحود، والضغط نفسه بنزين. على الموبايل فيه أزرار تحت.</p></div>';
    openModal('الإعدادات والمظهر', '', h);
  }

  if (modalBody) modalBody.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.id === 'volRange') {
      try { Sfx.setVol((+t.value) / 100); } catch (e2) {}
      var lb = document.getElementById('volLbl');
      if (lb) lb.textContent = Math.round(PROG.vol) + '%';
    }
  });
  if (modalBody) modalBody.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'BUTTON') {
      var sw = t && t.getAttribute && t.getAttribute('data-paint');
      if (sw) { if (owned.indexOf(sw) >= 0) { PROG.paint = sw; applyPaint(); saveProg(); openGarage(); } else { toast('الدهان ده في المتجر'); } }
      return;
    }
    var pb = t.getAttribute('data-paintbuy');
    if (pb) {
      if (owned.indexOf(pb) < 0) {
        var cost = PAINTS[pb].cost;
        if (PROG.cash < cost) { toast('مش معاك ' + fmtN(cost) + ' ج'); return; }
        PROG.cash -= cost; owned.push(pb); saveOwned(); saveProg();
      }
      PROG.paint = pb; applyPaint(); syncMenu(); openGarage();
      toast('دهان ' + PAINTS[pb].n + ' اتركب');
      return;
    }
    var cb = t.getAttribute('data-carbuy');
    if (cb) {
      var car = CAR_BY[cb];
      if (!car) return;
      if (PROG.cash < car.price) { toast('مش معاك ' + car.price + ' ج'); return; }
      PROG.cash -= car.price;
      if (PROG.cars.indexOf(cb) < 0) PROG.cars.push(cb);
      PROG.car = cb; saveCars(); saveProg(); applyCar(cb); syncMenu(); openShowroom();
      toast('اشتريت وركبت ' + car.n);
      return;
    }
    var cu = t.getAttribute('data-caruse');
    if (cu) {
      if (PROG.cars.indexOf(cu) < 0) return;
      PROG.car = cu; saveCars(); saveProg(); applyCar(cu); openShowroom();
      toast('ركبت ' + (CAR_BY[cu] ? CAR_BY[cu].n : cu));
      return;
    }
    var up = t.getAttribute('data-up');
    if (up === 'nitro' || up === 'armor') {
      var lvl = up === 'nitro' ? PROG.upNitro : PROG.upArmor;
      if (lvl >= 3) return;
      var c2 = up === 'nitro' ? 800 + PROG.upNitro * 400 : 700 + PROG.upArmor * 350;
      if (PROG.cash < c2) { toast('مش معاك ' + c2 + ' ج'); return; }
      PROG.cash -= c2;
      if (up === 'nitro') PROG.upNitro++; else PROG.upArmor++;
      saveProg(); syncMenu(); openStore();
      toast(up === 'nitro' ? 'النيترو بقى أقوى' : 'الدرع بقى أقوى');
      return;
    }
    if (t.getAttribute('data-garage')) { closeModal(); toast('الجراج جاهز في الشارع — أول ما توصل صورته هيتظبط'); return; }
    var op = t.getAttribute('data-open');
    if (op === 'garage') { openGarage(); return; }
    if (op === 'store') { openStore(); return; }
    if (t.getAttribute('data-week') === '1') {
      if (PROG.weekKm >= WEEK_GOAL && localStorage.getItem('atariq.weekClaim') !== weekId()) {
        PROG.cash += 1500; try { localStorage.setItem('atariq.weekClaim', weekId()); } catch (er) {}
        saveProg(); syncMenu(); openWeek(); toast('+1500 ج من تحدي الأسبوع');
      }
      return;
    }
    if (t.getAttribute('data-invite') === '1') {
      if (!PROG.inviteUsed) { PROG.inviteUsed = true; PROG.cash += 2000; saveProg(); syncMenu(); openInvite(); toast('+2000 ج'); }
      return;
    }
    var set = t.getAttribute('data-set');
    if (set === 'about') { openAbout(); return; }
    if (set === 'snd') { var on2 = Sfx.toggle(); if (!on2) Sfx.engineStop(); syncSnd(); openSettings(); return; }
    if (set === 'mus') { Sfx.musicSet(!Sfx.musicOn()); openSettings(); return; }
    if (set === 'shake') { shakeOn = !shakeOn; try { localStorage.setItem('atariq.shake', shakeOn ? '1' : '0'); } catch (er) {} openSettings(); return; }
    if (set === 'cabin') { setCabin(!cabinOn); openSettings(); return; }
    var q3 = t.getAttribute('data-q2');
    if (q3) { applyQuality(q3); openSettings(); return; }
  });

  on('btnProfile', openProfile);
  on('btnGarage', openShowroom);
  on('btnPaint', openGarage);
  on('btnStore', openStore);
  on('btnWeek', openWeek);
  on('btnInvite', openInvite);

  // ============================================================
  //  الأطوار: اختيار + HUD
  // ============================================================
  function syncHud() {
    if (el.hudMode) el.hudMode.textContent = M().name;
    if (el.hudLevel) el.hudLevel.textContent = 'ليفل ' + levelOf(PROG.xp);
  }
  function syncMenu() {
    if (el.hudLevel) el.hudLevel.textContent = 'ليفل ' + levelOf(PROG.xp);
    var mc = document.getElementById('mCoins'); if (mc) mc.textContent = money().toLocaleString('en-US');
    var ml = document.getElementById('mLevel'); if (ml) ml.textContent = levelOf(PROG.xp);
    var nm = document.querySelector('.m-name b'); if (nm) nm.textContent = levelOf(PROG.xp);
    var xf = document.getElementById('mXpFill'); if (xf) xf.style.width = Math.min(100, (PROG.xp % 2000) / 20).toFixed(0) + '%';
    var bn = document.getElementById('mBanner'), bs = document.getElementById('mBannerSub');
    if (bn) bn.textContent = M().name;
    if (bs) bs.textContent = M().sub;
    var cards = document.querySelectorAll('[data-mode]');
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('on', cards[i].getAttribute('data-mode') === mode);
    var sc = document.getElementById('mScore'); if (sc) sc.textContent = Math.round(PROG.xp).toLocaleString('en-US');
    var lb = document.getElementById('mLevelBar'); if (lb) lb.style.width = Math.min(100, (PROG.xp % 2000) / 20).toFixed(0) + '%';
    var rn = document.getElementById('mRouteName'), rd = document.getElementById('mRouteDist');
    if (rn) rn.textContent = 'مسار ' + (document.getElementById('missName') ? document.getElementById('missName').textContent : 'الوراق');
    if (rd) rd.textContent = (document.getElementById('missDist') ? document.getElementById('missDist').textContent : '24') + ' كم';
    var pb = document.getElementById('btnPlay');
    if (pb && !pb.disabled) pb.innerHTML = '<span class="mp-ic"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>يلا';
  }
  function setMode(k) {
    if (!MODES[k]) return;
    mode = k;
    try { localStorage.setItem('atariq.mode', k); } catch (e) {}
    syncMenu(); syncHud();
    toast('الطور: ' + M().name);
  }
  (function () {
    var cards = document.querySelectorAll('[data-mode]');
    for (var i = 0; i < cards.length; i++) {
      (function (b) {
        b.addEventListener('click', function (e) { e.preventDefault(); setMode(b.getAttribute('data-mode')); });
      })(cards[i]);
    }
    var bn = document.getElementById('mBanner');
    if (bn) bn.addEventListener('click', function () { setMode('sprint'); });
  })();

  // ============================================================
  //  الصوت: زرار سريع
  // ============================================================
  var shakeOn = localStorage.getItem('atariq.shake') !== '0';
  var sndBtn = document.getElementById('sndBtn');
  var sndSyncT = 0;
  function syncSnd() {
    if (!sndBtn) return;
    var st = Sfx.state(), on2 = Sfx.isOn(), run = (st === 'running');
    sndBtn.textContent = (!on2 || !run) ? '🔇' : '🔊';
    if (!on2) { sndBtn.classList.add('sndoff'); sndBtn.title = 'الصوت مقفول — دوس تشغّله (M)'; }
    else if (!run) { sndBtn.classList.add('sndoff'); sndBtn.title = 'المتصفح واقف الصوت — دوس على الشاشة'; }
    else { sndBtn.classList.remove('sndoff'); sndBtn.title = 'الصوت شغال (M)'; }
  }
  function sndTick() {
    var t = performance.now ? performance.now() : Date.now();
    if (t - sndSyncT < 600) return;
    sndSyncT = t; syncSnd();
  }
  on('sndBtn', function () {
    var on2 = Sfx.toggle();
    if (!on2) Sfx.engineStop(); else if (state === 'play') { Sfx.engineStart(); Sfx.engineUpdate(player.speed); }
    syncSnd();
    toast(on2 ? 'الصوت شغال' : 'الصوت مقفول');
  });

  // ============================================================
  //  تحكم الماوس واللمس
  // ============================================================
  (function controls() {
    try {
      var _bt = document.getElementById('buildtag');
      if (!_bt) { _bt = document.createElement('div'); _bt.id = 'buildtag'; _bt.className = 'buildtag'; document.body.appendChild(_bt); }
      _bt.textContent = 'build ' + BUILD_ID;
      window.__BUILD = BUILD_ID;
      var _cr = document.querySelector('.ld-cr'); if (_cr) _cr.textContent = 'Bebo Tech · build ' + BUILD_ID;
    } catch (e) {}
    if (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0) document.body.classList.add('touch');
    var pad = document.querySelectorAll('#touch button');
    for (var i = 0; i < pad.length; i++) {
      (function (b) {
        var k = b.getAttribute('data-k');
        var dn = function (e) { e.preventDefault(); keys[k] = true; b.classList.add('on'); };
        var up = function (e) { e.preventDefault(); keys[k] = false; b.classList.remove('on'); };
        b.addEventListener('pointerdown', dn);
        b.addEventListener('pointerup', up);
        b.addEventListener('pointercancel', up);
        b.addEventListener('pointerleave', up);
      })(pad[i]);
    }
    var down = false;
    function steerAt(x) {
      var r = canvas.getBoundingClientRect();
      var c = r.left + r.width / 2;
      keys['ArrowLeft'] = x < c - 30;
      keys['ArrowRight'] = x > c + 30;
    }
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      if (state !== 'play') return;
      down = true; keys['w'] = true; steerAt(e.clientX);
    });
    canvas.addEventListener('pointermove', function (e) { if (down) steerAt(e.clientX); });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false; keys['w'] = false; keys['ArrowLeft'] = false; keys['ArrowRight'] = false;
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  })();

  on('btnFinish', function () {
    if (state === 'play') endGame(false, 'quit');
    else if (state === 'pause') { el.pause.classList.add('hidden'); state = 'play'; endGame(false, 'quit'); }
  });
  on('btnAgain', startGame);
  on('btnRestart', startGame);
  on('btnResume', function () { togglePause(); });
  function hideToast() { var tt = document.getElementById('toast'); if (tt) tt.classList.remove('on'); }
  on('btnMenu', function () { state = 'menu'; hideToast(); el.pause.classList.add('hidden'); el.hud.classList.add('hidden'); el.menu.classList.remove('hidden'); });
  on('btnOverMenu', function () { state = 'menu'; hideToast(); el.over.classList.add('hidden'); el.menu.classList.remove('hidden'); });

  // ============================================================
  //  الجودة
  // ============================================================
  function applyQuality(q) {
    if (!QUALITY[q]) return;
    quality = q; localStorage.setItem('atariq.q', q);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[q].pr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.far = QUALITY[q].far; camera.updateProjectionMatrix();
    scene.fog.near = QUALITY[q].fogN; scene.fog.far = QUALITY[q].fogF;
    sun.castShadow = (q === 'high');
    for (var ci = 0; ci < cityMeshes.length; ci++) cityMeshes[ci].castShadow = (q === 'high');
    var btns = document.querySelectorAll('#segQ [data-q]');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-q') === q);
    if (state === 'play' || state === 'menu') initTraffic(trafficCount());
  }
  (function () {
    var btns = document.querySelectorAll('#segQ [data-q]');
    for (var i = 0; i < btns.length; i++) {
      (function (b) {
        b.classList.toggle('on', b.getAttribute('data-q') === quality);
        b.addEventListener('click', function () { applyQuality(b.getAttribute('data-q')); });
      })(btns[i]);
    }
  })();

  // ============================================================
  //  تحميل الموديلات
  // ============================================================
  function afterAll() {
    if (loadWrap) loadWrap.style.display = 'none';
    var b = document.getElementById('btnPlay');
    if (b) {
      b.classList.add('ready'); b.disabled = false;
      b.innerHTML = '<span class="mp-ic"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>يلا';
    }
    buildPlayer();
    // مشهد المنيو: كاميرا حوالين العربية
    initTraffic(Math.max(8, Math.round(QUALITY[quality].traffic * gsn('trafficCountMul', 1))));
    state = 'menu';
    el.menu.classList.remove('hidden');
    var best = +(localStorage.getItem('atariq.best') || 0);
    if (el.bestLine) el.bestLine.textContent = best > 0 ? 'أحسن مشوار: ' + (best / 1000).toFixed(2) + ' كم' : 'لسه مفيش مشوار';
    syncMenu(); syncHud(); syncSnd(); applyPaint();
    
  }

  if (loadBar) loadBar.style.width = '100%';
  setTimeout(afterAll, 40);

  // ============================================================
  //  خطاف الاختبار
  // ============================================================
  window.__game = {
    scene: scene, camera: camera, renderer: renderer, road: road, ground: ground,
    pos: function () { var p = playerPose(); return [p.x, p.z, player.lat, player.a]; },
    state: function () { return state; },
    mode: function (k) { if (k) setMode(k); return mode; },
    cabin: function (v) { return v === undefined ? cabinOn : setCabin(v); },
    panel: function (n) {
      if (n === 'profile') openProfile(); else if (n === 'garage') openGarage();
      else if (n === 'store') openStore(); else if (n === 'week') openWeek();
      else if (n === 'invite') openInvite(); else if (n === 'settings') openSettings();
      else if (n === 'about') openAbout();
      else closeModal();
      return modal ? !modal.classList.contains('hidden') : false;
    },
    prog: function () { return { cash: Math.round(PROG.cash), xp: Math.round(PROG.xp), level: levelOf(PROG.xp), runs: PROG.runs, paint: PROG.paint, week: +PROG.weekKm.toFixed(2) }; },
    run: function () { return { mode: mode, timeLeft: +timeLeft.toFixed(1), fares: fares, score: runScore(), cash: player.cash, hp: Math.round(player.hp), hpMax: player.hpMax }; },
    models: function () { return Object.keys(MODELS); },
    start: function () { startGame(); return state; },
    end: function () { endGame(); return state; },
    setQuality: applyQuality,
    tod: setTimeOfDay,
    freeze: function () { frozen = true; },
    sfx: function () { return Sfx.dbg ? Sfx.dbg() : null; },
    resume: function () { frozen = false; },
    speed: function (v) { player.speed = v; },
    tp: function (a) { player.a = a; player.dist = a * R; },
    stops: function () { return stopSpots.map(function (s2) { return [s2.a, s2.rad]; }); },
    sfxState: function () { return Sfx.state(); },
    audio: function () { return { state: Sfx.state(), on: Sfx.isOn(), running: Sfx.engineRunning(), level: Sfx.level(), unlocked: !!window.__audioUnlocked }; },
    musicReady: function () { return Sfx.musicReady(); },
    musicOn: function () { return Sfx.musicOn(); },
    shop: function () { return { near: shopNear, cost: repairCost(), hp: Math.round(player.hp), max: player.hpMax, spot: repairSpot ? { a: repairSpot.a, lat: repairSpot.lat } : null }; },
    playerSprite: function () { var sp = playerMesh && playerMesh.userData && playerMesh.userData.sprite; if (!sp) return null; var im = sp.material.map && sp.material.map.image; return { w: +sp.scale.x.toFixed(2), h: +sp.scale.y.toFixed(2), asp: im && im.width ? +(im.width / im.height).toFixed(2) : null, spriteAsp: +(sp.scale.x / sp.scale.y).toFixed(2), car: PROG.car }; },
    trafficCheck: function () {
      var bad = 0, n = 0, oncoming = 0;
      for (var i = 0; i < traffic.length; i++) {
        var t = traffic[i]; if (!t.mesh) continue;
        n++;
        if (t.dir > 0 ? (t.lat > -2.6) : (t.lat < 2.6)) bad++;
        if (t.dir < 0 && t.lat < 0) oncoming++;
      }
      return { n: n, bad: bad, oncoming: oncoming };
    },
    carPerf: function () { return { car: PROG.car, kmh: Math.round(MAXSPD * 3.6), acc: CAR_ACC, nitroKmh: Math.round(NITROSPD * 3.6), cap: carCap() }; },
    econ: function () { return { cash: Math.round(PROG.cash + player.cash), dist: Math.round(player.dist), km: +(player.dist / 1000).toFixed(3) }; },
    traffic: function () { var o = {}; for (var i = 0; i < traffic.length; i++) { var t = traffic[i]; o[t.kind ? t.kind.n : (t.k || '?')] = +((t.baseSpd || 0) * 3.6).toFixed(0); } return o; },
    hornHeld: function () { return !!btnHeld; },
    hornDbg: function () { return { st: state, clock: +clock.toFixed(2), last: +lastBeep.toFixed(2), beeps: window.__beeps || 0, held: btnHeld }; },
    sfxNodes: function () { return Sfx.nodes(); },
    sfxEngine: function () { return Sfx.engineRunning(); },
    sfxDbg: function () { return Sfx.dbg(); },
    dbg: function () { return { st: state, fr: frozen, sp: +player.speed.toFixed(1), lat: +player.lat.toFixed(2), a: +player.a.toFixed(4), pax: player.pax, cap: carCap(), stops: stopSpots.length }; },
    hornProf: function () { return hornProfile(); },
    exhausts: function () { return exhaustPts().length; },
    stopsLeft: function () { var n = 0; for (var i = 0; i < stopSpots.length; i++) if (!stopSpots[i].done) n++; return n; },
    hurt: function (n) { crash(n || 20); return player.hp; },
    hpSet: function (n) { player.hp = Math.max(1, Math.min(player.hpMax, n)); return player.hp; },
    lat: function (v) { player.lat = v; },
    spawn: function (kind, gapM, dlat, dirWanted) {
      if (window.__spawnIdx === undefined) window.__spawnIdx = 0;
      var t = traffic[(window.__spawnIdx++) % traffic.length];
      if (!t) return false;
      window.__forceKind = kind;
      t.dirHint = dirWanted || 1;
      spawnTraffic(t, 0);
      window.__forceKind = null;
      t.fixed = true; t.spd = 0; t.baseSpd = 0;
      t.a = (player.a + gapM / R + TAU) % TAU;
      t.lat = player.lat + (dlat || 0); t.lane = t.lat;
      return t.kindName;
    },
    job: function (k) { if (k) { PROG.car = k; applyCar(k); } var J = jobOf(); return { car: PROG.car, k: J.k, label: J.label, taxiFares: taxiFares }; },
    arrive: function () { mission.next = player.dist - 0.5; return true; },
    nextStop: function () {
      if (M().key === 'shift' && player.pax > 0 && tripDest >= 0 && stopSpots[tripDest]) {
        var s3 = stopSpots[tripDest]; return { a: s3.a, lat: s3.rad - R, i: tripDest };
      }
      for (var i = 0; i < stopSpots.length; i++) { var s2 = stopSpots[i]; if (!s2.done) return { a: s2.a, lat: s2.rad - R, i: i }; }
      return null;
    },
    stopInfo: function () { return stopSpots.map(function (s2, i) { return { i: i, a: +s2.a.toFixed(3), lat: +stopLat(s2).toFixed(1), done: !!s2.done, cool: Math.round((s2.cool || 0) - clock) }; }); },
    trip: function () { return { dest: tripDest, from: tripFrom, pax: player.pax, fares: fares, fwd: tripDest >= 0 ? Math.round(stopFwd(stopSpots[tripDest])) : -1 }; },
    tick: function (sec, spd) {
      if (state !== 'play') return 'not playing';
      var n = Math.min(2000, Math.round((sec || 1) / 0.05));
      if (spd != null) player.speed = spd;
      for (var i = 0; i < n; i++) update(0.05);
      return { dist: Math.round(player.dist), top: Math.round(player.top * 3.6), speed: Math.round(player.speed * 3.6), hp: Math.round(player.hp) };
    },
    push: function (m) { player.dist += m; player.a = (player.a + m / R) % TAU; return true; },
    tp: function (ang, lat) { if (!isFinite(ang)) return false; player.a = ang; if (lat !== undefined) player.lat = lat; player.speed = 0; return true; },
    toastText: function () { return el.toast ? el.toast.textContent : ''; },
    bldStats: function () {
      var S = bldSlots || [], o = 0, i2 = 0, fo = [1e9, -1e9], fi = [1e9, -1e9], ymin = 1e9;
      for (var k = 0; k < S.length; k++) {
        var q = S[k];
        if (q.outer) { o++; fo[0] = Math.min(fo[0], q.frad); fo[1] = Math.max(fo[1], q.frad); }
        else { i2++; fi[0] = Math.min(fi[0], q.frad); fi[1] = Math.max(fi[1], q.frad); }
        ymin = Math.min(ymin, q.h);
      }
      var vis = 0, tot = 0;
      world.traverse(function (o3) { if (o3.isInstancedMesh) { tot++; if (!o3.frustumCulled) vis++; } });
      return { total: S.length, outer: o, inner: i2, outerRad: [Math.round(fo[0]), Math.round(fo[1])], innerRad: [Math.round(fi[0]), Math.round(fi[1])], R: R, instMeshes: tot, notCulled: vis };
    },
    dbg: function () {
      var pa = player.a;
      var px = Math.cos(pa) * (R + player.lat), pz = Math.sin(pa) * (R + player.lat);
      var fwd = { x: -Math.sin(pa), z: Math.cos(pa) }, side = { x: Math.cos(pa), z: Math.sin(pa) };
      var out = [];
      for (var i = 0; i < traffic.length; i++) {
        var t = traffic[i];
        if (!t.mesh) continue;
        var tx = Math.cos(t.a) * (R + t.lat), tz = Math.sin(t.a) * (R + t.lat);
        var dx = tx - px, dz = tz - pz;
        var df = dx * fwd.x + dz * fwd.z, ds = dx * side.x + dz * side.z;
        out.push({ k: t.kindName, a: +(t.a || 0).toFixed(4), lat: +(t.lat || 0).toFixed(2), dir: t.dir, len: t.len, wid: t.wid, spd: +(t.spd || 0).toFixed(1), fixed: !!t.fixed, df: +df.toFixed(2), ds: +ds.toFixed(2) });
        if (out.length > 5) break;
      }
      return { playerLat: +player.lat.toFixed(2), a: +pa.toFixed(4), hp: Math.round(player.hp), spd: +player.speed.toFixed(1), cars: out };
    },
    near: function (kind, gapM, dlat) {
      for (var i = 0; i < traffic.length; i++) {
        var t = traffic[i];
        if (t.kindName !== kind || !t.mesh) continue;
        var pp = playerPose();
        t.dir = 1; t.fixed = true; t.spd = 0; t.baseSpd = 0;
        t.a = (player.a + gapM / R + TAU) % TAU;
        t.lat = player.lat + (dlat || 0); t.lane = t.lat;
        return true;
      }
      return false;
    },
    overlaps: function () {
      var bad = [], i, j, t, o;
      for (i = 0; i < traffic.length; i++) {
        t = traffic[i]; if (!t.mesh) continue;
        for (j = i + 1; j < traffic.length; j++) {
          o = traffic[j]; if (!o.mesh || o.dir !== t.dir) continue;
          if (Math.abs(o.lat - t.lat) > 1.85) continue;
          var dd = ((o.a - t.a + Math.PI * 3) % TAU) - Math.PI;
          var gap = Math.abs(dd * R);
          var need = (t.len + o.len) / 2;
          if (gap < need) bad.push({ a: t.kindName, b: o.kindName, gap: +gap.toFixed(1), need: +need.toFixed(1) });
        }
      }
      return bad;
    },
    info: function () {
      return {
        state: state, kmh: Math.round(player.speed * 3.6), dist: Math.round(player.dist),
        coins: player.coins, cash: player.cash, hp: Math.round(player.hp),
        traffic: traffic.length, models: Object.keys(MODELS).length,
        calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
        clock: +(clock || 0).toFixed(1), tut: tutStep, threads: player.threads || 0
      };
    }
  };

  setTimeout(function () { try { dailyCheck(); } catch (e) {} }, 1200);
  last = performance.now();
  requestAnimationFrame(frame);
})();
