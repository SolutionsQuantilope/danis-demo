/* Danis mini-game: a little chef runs through the bakery street and jumps under pastry boxes to order them.
 * Every hit adds the pastry to the shared cart (window.Danis), and the shop door at the end opens the checkout.
 * Art: small WebP sprites in assets/game/ (see tools/process-game-art.py). Each element keeps its original shape drawing as a
 * fallback, used until its image has loaded. Nothing is copied from another game. */
(function () {
  'use strict';
  var D = window.Danis;
  var canvas = document.getElementById('canvas'), ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  var GROUND = 300, WORLD = 3500;
  var HINT = { fr: 'Saute sous une boîte !', en: 'Jump under a box!' };
  var DOOR = { fr: 'Entrez pour commander →', en: 'Walk in to order →' };

  // Boxes in a row, one per pastry, spaced so each needs its own run and jump.
  var boxes = [];
  function buildBoxes() {
    boxes.length = 0;
    D.products.forEach(function (p, i) { boxes.push({ p: p, x: 330 + i * 345, y: GROUND - 175, w: 50, h: 50, bump: 0, cool: 0, count: 0 }); });
    var n = Math.max(D.promo().tiers[D.promo().tiers.length - 1].crabs + 2, D.products.length); // enough crabs to reach the top tier
    WORLD = 330 + n * 345 + 410;
    crabs.length = 0;
    for (var i = 0; i < n; i++) { if (D.crabs().indexOf(i) < 0) { crabs.push({ id: i, home: 520 + i * 345, x: 520 + i * 345, w: 36, h: 24 }); } }
  }
  var crabs = [];
  buildBoxes();
  var player, keys, popups, camX, running = false, last = 0, hinted = true, doorOpened = false, raf = 0;

  /* ---------- sprites: loaded on first use, null until ready (callers then draw the shape version) ---------- */
  // Walk cycle, two steps: contact, weight down, passing, knee up, then the same with the other leg.
  var WALK = [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return 'chef-marche' + n; });
  // Standing still: breathe and blink. Each entry is [sprite, seconds].
  var IDLE = [['chef-idle', 1.6], ['chef-idle2', 0.35], ['chef-idle3', 0.15], ['chef-idle4', 0.35], ['chef-idle', 0.9]];
  function idlePose(t) {
    var total = IDLE.reduce(function (s, f) { return s + f[1]; }, 0), i = 0;
    for (t %= total; t >= IDLE[i][1]; i++) { t -= IDLE[i][1]; }
    return IDLE[i][0];
  }
  var ART = {};
  function art(name) {
    var im = ART[name];
    if (!im) {
      im = ART[name] = new Image();
      im.onload = function () { if (!running) { draw(); } };
      var url = name === 'logo' ? 'assets/logo.png' : name.indexOf('/') >= 0 ? name : 'assets/game/' + name + '.webp'; // a name with "/" is a URL (owner photo)
      // A failed load (network drop, deploy in progress) is retried, so the placeholder shape does not stay until a reload.
      var tries = 0;
      im.onerror = function () {
        if (++tries > 5) { return; }
        setTimeout(function () { im.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'retry=' + tries; }, tries * 1000);
      };
      im.src = url;
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  ['chef-saut', 'chef-chute', 'boite', 'mosquee', 'cote-debut', 'cote'].concat(IDLE.map(function (f) { return f[0]; }), WALK).forEach(art); // preload what is needed the moment play starts, so no placeholder flashes
  // Draw sprite `name` with height h, horizontally centred on cx, standing on `bottom`. Returns false while it is not loaded.
  function put(name, cx, bottom, h, flip) {
    var im = art(name); if (!im) { return false; }
    var w = im.naturalWidth * h / im.naturalHeight;
    if (flip) { ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, bottom - h, w, h); ctx.restore(); }
    else { ctx.drawImage(im, cx - w / 2, bottom - h, w, h); }
    return true;
  }

  function reset() {
    player = { x: 80, y: GROUND - 60, w: 30, h: 60, vx: 0, vy: 0, ground: true, face: 1, step: 0 };
    keys = { left: false, right: false, jump: false };
    popups = []; camX = 0; hinted = false; doorOpened = false;
  }
  reset();

  /* ---------- input ---------- */
  var MAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump' };
  window.addEventListener('keydown', function (e) {
    if (!running || !MAP[e.key]) { return; }
    keys[MAP[e.key]] = true; e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { if (MAP[e.key]) { keys[MAP[e.key]] = false; } });
  document.querySelectorAll('#pad button').forEach(function (b) {
    var k = b.getAttribute('data-key');
    function down(e) { e.preventDefault(); keys[k] = true; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
    function up() { keys[k] = false; b.classList.remove('down'); }
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  /* ---------- update ---------- */
  function update(dt) {
    var p = player, SPEED = 240, GRAV = 1800, JUMP = -640;
    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    p.vx = dir * SPEED;
    if (dir) { p.face = dir; p.step += dt * 12; } else { p.step = 0; }
    p.rest = !dir && p.ground ? (p.rest || 0) + dt : 0; // time spent standing, drives the idle animation
    // A jump needs a fresh press: holding the button down must not keep re-ordering the same box.
    if (keys.jump && !p.jumpHeld && p.ground) { p.vy = JUMP; p.ground = false; }
    p.jumpHeld = keys.jump;
    p.vy += GRAV * dt;
    var prevTop = p.y;
    p.x = Math.max(0, Math.min(WORLD - p.w, p.x + p.vx * dt));
    p.y += p.vy * dt;
    if (p.y >= GROUND - p.h) { p.y = GROUND - p.h; p.vy = 0; p.ground = true; }

    boxes.forEach(function (b) {
      b.bump = Math.max(0, b.bump - dt); b.cool = Math.max(0, b.cool - dt);
      var overlapX = p.x + p.w > b.x + 6 && p.x < b.x + b.w - 6;
      var bottom = b.y + b.h;
      if (overlapX && p.vy < 0 && prevTop >= bottom - 2 && p.y < bottom) {
        p.y = bottom; p.vy = 160;                       // bump the head and drop back down
        if (b.cool === 0) { hit(b); }
      }
    });

    // Crabs: landing on one scores it, walking into one only pushes the chef back.
    p.hurt = Math.max(0, (p.hurt || 0) - dt);
    for (var i = crabs.length - 1; i >= 0; i--) {
      var c = crabs[i], top = GROUND - c.h, prevBottom = prevTop + p.h;
      c.x = c.home + Math.sin(clock * 1.3 + c.id * 2) * 60;
      if (p.hurt || p.x + p.w <= c.x || p.x >= c.x + c.w || p.y + p.h <= top) { continue; }
      if (prevBottom <= top + 6 && p.y + p.h > prevBottom) {
        crabs.splice(i, 1); p.vy = -420; p.ground = false; D.stomp(c.id);
        popups.push({ x: c.x + c.w / 2, y: top - 8, text: '+' + D.promo().points, life: 0.9 });
      } else {
        p.hurt = 0.6; p.vy = -260; p.ground = false;
        p.x = Math.max(0, p.x + (p.x + p.w / 2 < c.x + c.w / 2 ? -44 : 44));
      }
    }

    // The shop door at the end of the street opens the checkout once.
    var atDoor = p.x > WORLD - 190;
    if (atDoor && !doorOpened) { doorOpened = true; D.openCart(); }
    if (!atDoor) { doorOpened = false; }

    popups.forEach(function (q) { q.life -= dt; q.y -= 50 * dt; });
    clock += dt;
    popups = popups.filter(function (q) { return q.life > 0; });
    camX = Math.max(0, Math.min(WORLD - W, p.x - 260));
  }

  function hit(b) {
    b.cool = 0.3; b.bump = 0.18; b.count++; hinted = true;
    D.add(b.p.id);
    popups.push({ x: b.x + b.w / 2, y: b.y - 8, text: b.p.emoji + ' +1', life: 0.9 });
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function pill(text, cx, y, size) {
    ctx.font = '700 ' + size + 'px system-ui,sans-serif'; ctx.textAlign = 'center';
    var w = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(cx - w / 2, y - size, w, size + 8, 8); ctx.fill();
    ctx.fillStyle = '#3f1d66'; ctx.fillText(text, cx, y);
  }

  /* ---------- Dakar backdrop: original, simplified drawings of local landmarks, in parallax layers ---------- */
  var HZ = 190; // sea horizon
  function layer(par, cycle, fn, speed) { // speed: own drift in px per second, negative = leftwards
    var off = ((camX * par - clock * (speed || 0)) % cycle + cycle) % cycle;
    for (var k = -1; k * cycle - off < W + 60; k++) { fn(k * cycle - off); }
  }
  function dome(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.fill(); }
  function minaret(x, base, h, w, body, cap) {
    ctx.fillStyle = body; ctx.fillRect(x - w / 2, base - h, w, h);
    ctx.fillStyle = cap; ctx.beginPath(); ctx.moveTo(x - w / 2 - 2, base - h); ctx.lineTo(x, base - h - w * 1.6); ctx.lineTo(x + w / 2 + 2, base - h); ctx.fill();
    ctx.fillStyle = body; ctx.fillRect(x - w / 2 - 2, base - h * 0.62, w + 4, 3);
  }
  function baobab(x, b, s) {
    ctx.fillStyle = '#8a6a4b';
    ctx.beginPath(); ctx.moveTo(x - 16 * s, b); ctx.quadraticCurveTo(x - 7 * s, b - 34 * s, x - 9 * s, b - 52 * s);
    ctx.lineTo(x + 9 * s, b - 52 * s); ctx.quadraticCurveTo(x + 7 * s, b - 34 * s, x + 16 * s, b); ctx.fill();
    ctx.strokeStyle = '#8a6a4b'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 6 * s, b - 50 * s); ctx.lineTo(x - 22 * s, b - 66 * s); ctx.moveTo(x + 6 * s, b - 50 * s); ctx.lineTo(x + 22 * s, b - 68 * s); ctx.moveTo(x, b - 52 * s); ctx.lineTo(x, b - 72 * s); ctx.stroke();
    ctx.fillStyle = '#5f9f5f';
    [[-24, -70, 13], [-8, -78, 15], [10, -76, 14], [24, -70, 12], [0, -66, 12]].forEach(function (c) { ctx.beginPath(); ctx.arc(x + c[0] * s, b + c[1] * s, c[2] * s, 0, 6.3); ctx.fill(); });
  }
  function palm(x, b, s) {
    ctx.strokeStyle = '#9a7650'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, b); ctx.quadraticCurveTo(x + 10 * s, b - 45 * s, x + 4 * s, b - 86 * s); ctx.stroke();
    ctx.strokeStyle = '#4f9a5a'; ctx.lineWidth = 4 * s;
    [-70, -35, 0, 35, 70].forEach(function (a) {
      var r = a * Math.PI / 180; ctx.beginPath(); ctx.moveTo(x + 4 * s, b - 86 * s);
      ctx.quadraticCurveTo(x + 4 * s + Math.sin(r) * 22 * s, b - 86 * s - 22 * s + Math.abs(a) * 0.15 * s, x + 4 * s + Math.sin(r) * 40 * s, b - 86 * s - 4 * s + Math.abs(a) * 0.35 * s); ctx.stroke();
    });
  }
  function pirogue(x, y, col, band) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 26, y - 8); ctx.quadraticCurveTo(x, y + 6, x + 26, y - 8); ctx.lineTo(x + 22, y - 3); ctx.quadraticCurveTo(x, y + 8, x - 22, y - 3); ctx.fill();
    ctx.fillStyle = band; ctx.fillRect(x - 17, y - 5, 34, 2.5);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 2, y - 7); ctx.lineTo(x - 2, y - 26); ctx.lineTo(x + 12, y - 7); ctx.fill();
  }
  function goree(x) { // Goree island: low ochre island with red-roofed houses
    ctx.fillStyle = '#c99a6b'; ctx.beginPath(); ctx.ellipse(x, HZ, 90, 16, 0, Math.PI, 0); ctx.fill();
    [[-55, 14], [-34, 18], [-10, 22], [14, 16], [36, 20], [58, 12]].forEach(function (h) {
      ctx.fillStyle = '#f2d7b3'; ctx.fillRect(x + h[0], HZ - h[1], 16, h[1]);
      ctx.fillStyle = '#c4533a'; ctx.beginPath(); ctx.moveTo(x + h[0] - 2, HZ - h[1]); ctx.lineTo(x + h[0] + 8, HZ - h[1] - 7); ctx.lineTo(x + h[0] + 18, HZ - h[1]); ctx.fill();
    });
  }
  function mamelles(x) { // Les Mamelles: two hills, the lighthouse on one and the African Renaissance Monument on the other
    ctx.fillStyle = '#9cc79a'; ctx.beginPath(); ctx.arc(x - 70, HZ + 30, 70, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8bbb8b'; ctx.beginPath(); ctx.arc(x + 60, HZ + 36, 78, Math.PI, 0); ctx.fill();
    var lx = x - 70, ly = HZ - 40; // lighthouse (left hill)
    ctx.fillStyle = '#fff'; ctx.fillRect(lx - 5, ly - 38, 10, 38);
    ctx.fillStyle = '#3f1d66'; ctx.fillRect(lx - 5, ly - 24, 10, 6);
    ctx.fillStyle = '#592b89'; ctx.fillRect(lx - 7, ly - 44, 14, 6);
    ctx.fillStyle = '#f2b24a'; ctx.beginPath(); ctx.arc(lx, ly - 47, 4, 0, 6.3); ctx.fill();
    var mx = x + 60, my = HZ - 42; // African Renaissance Monument (right hill): tall bronze figure group
    ctx.save(); ctx.translate(mx, my); ctx.scale(1.45, 1.45); ctx.translate(-mx, -my);
    ctx.fillStyle = '#a8764a';
    ctx.beginPath(); ctx.moveTo(mx - 10, my); ctx.lineTo(mx - 5, my - 52); ctx.lineTo(mx + 5, my - 52); ctx.lineTo(mx + 10, my); ctx.fill();
    ctx.beginPath(); ctx.arc(mx, my - 58, 5, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#a8764a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx + 3, my - 46); ctx.lineTo(mx + 26, my - 62); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx + 14, my - 50, 3.5, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(mx - 14, my - 14); ctx.lineTo(mx - 26, my - 30); ctx.lineTo(mx - 8, my - 24); ctx.fill();
    ctx.restore();
  }
  function mosque(x, b) { // Mosquee de la Divinite (Ouakam): white mosque with two minarets on the shore
    ctx.fillStyle = '#f7f2ea'; ctx.fillRect(x - 42, b - 38, 84, 38);
    dome(x, b - 38, 24, '#e8f3f2'); ctx.fillStyle = '#40bdbd'; ctx.fillRect(x - 1.5, b - 70, 3, 10);
    minaret(x - 54, b, 78, 11, '#f7f2ea', '#40bdbd'); minaret(x + 54, b, 78, 11, '#f7f2ea', '#40bdbd');
    ctx.fillStyle = '#40bdbd';
    for (var i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 14, b - 12, 5, Math.PI, 0); ctx.fill(); ctx.fillRect(x + i * 14 - 5, b - 12, 10, 12); }
  }

  // Layout, back to front, after the Dakar corniche: sky, sun, clouds -> Goree and the Mamelles on the horizon -> sea with pirogues
  // -> beach -> coast road with cars -> red wall, lamps, palms and landmarks along the promenade (they scroll with the ground)
  // -> pink promenade, the chef's path. Every piece draws its image when loaded, else the shape version below it.
  var SEA_END = 232, ROAD_TOP = 244, ROAD_END = 278, WALL_H = 22;

  // A horizontal band tiled with every other tile mirrored, so tiles never show a seam. par = scroll speed against the camera.
  function strip(name, y, h, tw, par, speed) {
    var im = art(name); if (!im) { return false; }
    var shift = speed ? camX * par - clock * speed : Math.floor(camX * par), t0 = Math.floor(shift / tw), xs = -(shift - t0 * tw);
    for (var i = 0; xs + i * tw < W; i++) {
      var x = xs + i * tw;
      if ((t0 + i) & 1) { ctx.save(); ctx.translate(x + tw, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, y, tw + 1, h); ctx.restore(); }
      else { ctx.drawImage(im, x, y, tw + 1, h); }
    }
    return true;
  }

  function drawSky() {
    var sky = art('ciel');
    if (sky) { ctx.drawImage(sky, 0, 0, W, HZ + 2); return; }
    var g = ctx.createLinearGradient(0, 0, 0, HZ);
    g.addColorStop(0, '#7db8e2'); g.addColorStop(0.6, '#f3c5a8'); g.addColorStop(1, '#ffdca3');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function drawSun(sx) { // low golden-hour sun just above the horizon
    var sy = HZ - 34, sun = art('soleil');
    if (sun) { ctx.drawImage(sun, sx - 70, sy - 70, 140, 140); return; }
    var sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
    sg.addColorStop(0, 'rgba(255,244,200,1)'); sg.addColorStop(0.25, 'rgba(255,214,130,.85)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - 140, sy - 140, 280, 280);
  }
  function drawCloud(cx, cy, n) {
    var im = art(n ? 'nuage-2' : 'nuage-1');
    if (im) { var w = n ? 130 : 104; ctx.globalAlpha = 0.95; ctx.drawImage(im, cx - w / 2, cy - w * im.naturalHeight / im.naturalWidth / 2, w, w * im.naturalHeight / im.naturalWidth); ctx.globalAlpha = 1; return; }
    ctx.fillStyle = 'rgba(255,240,230,.85)';
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, 6.3); ctx.arc(cx + 22, cy + 4, 24, 0, 6.3); ctx.arc(cx + 48, cy, 16, 0, 6.3); ctx.fill();
  }
  function drawCloudCycle(x0) { // the cycle holds BOTH clouds (high one, low one): a shorter one would swap them on every wrap
    drawCloud(x0 + 90, 36, 0); drawCloud(x0 + 390, 70, 1);
  }
  function drawSea() {
    if (strip('mer', HZ, SEA_END - HZ, 600, 0.12, -9)) { return; }
    var sea = ctx.createLinearGradient(0, HZ, 0, SEA_END); sea.addColorStop(0, '#a6d9d3'); sea.addColorStop(1, '#3fb0b6');
    ctx.fillStyle = sea; ctx.fillRect(0, HZ, W, SEA_END - HZ);
  }
  function drawGlitter(sx) { // golden reflection of the sun on the water
    ctx.fillStyle = 'rgba(255,240,190,.7)';
    for (var i = 0; i < 7; i++) { var w = 10 + (i * 7) % 22; ctx.fillRect(sx - w / 2 + ((i * 13) % 9) - 4, HZ + 3 + i * 5.5, w, 2); }
  }
  function drawSparkles(x0) { // one 160px cycle of light glints on the water
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    for (var i = 0; i < 3; i++) {
      var t = Math.sin(clock * 2.4 + i * 2.1), w = 14 + 10 * t; // each glint swells and fades
      ctx.fillRect(x0 + 31 + i * 50 - w / 2, HZ + 10 + i * 10 + t, w, 2);
    }
  }
  function drawFoam() { // surf rolling in and out where the sea meets the beach
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (var x = -((camX * 0.5) % 16) - 16; x < W; x += 16) {
      var wave = Math.sin((x + camX * 0.5) / 38 - clock * 2);
      ctx.fillRect(x, SEA_END + wave * 1.8, 16, 1.6);
    }
  }
  function drawShore() { // beach between the sea and the road
    if (strip('plage', SEA_END, ROAD_TOP - SEA_END, 400, 0.5)) { return; }
    ctx.fillStyle = '#e6b783'; ctx.fillRect(0, SEA_END, W, ROAD_TOP - SEA_END);
    ctx.fillStyle = '#f4d3a4'; ctx.fillRect(0, SEA_END + 5, W, ROAD_TOP - SEA_END - 5);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(0, SEA_END, W, 2);
  }
  function drawRoad() {
    if (strip('route', ROAD_TOP, ROAD_END - ROAD_TOP, 400, 0.8)) { return; }
    ctx.fillStyle = '#5b4d66'; ctx.fillRect(0, ROAD_TOP, W, ROAD_END - ROAD_TOP);
    ctx.fillStyle = '#efe6d8'; ctx.fillRect(0, ROAD_TOP, W, 2);
  }
  function drawRoadDashes(x0) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x0, 261, 28, 2); }
  function car(x, base, col) { // small side-view car (shape fallback)
    ctx.fillStyle = col; rr(x, base - 11, 40, 9, 3); ctx.fill(); rr(x + 9, base - 17, 22, 8, 3); ctx.fill();
    ctx.fillStyle = 'rgba(210,235,245,.9)'; ctx.fillRect(x + 12, base - 15, 7, 4); ctx.fillRect(x + 21, base - 15, 7, 4);
    ctx.fillStyle = '#26202e'; ctx.beginPath(); ctx.arc(x + 9, base - 2, 3.4, 0, 6.3); ctx.arc(x + 31, base - 2, 3.4, 0, 6.3); ctx.fill();
  }
  // Traffic drives on the right, as in Senegal: the far lane goes left, the near lane goes right. Both move on their own.
  var clock = 0; // seconds of play, drives the traffic
  var FAR_LANE = [['car-red', 90, 19, '#f08a2b'], ['car-white', 470, 20, '#f4f4f4'], ['car-taxi', 640, 18, '#40bdbd']];
  var NEAR_LANE = [['car-white', 40, 23, '#2d2a35'], ['car-taxi', 260, 22, '#d9384f'], ['car-red', 570, 22, '#40bdbd']];
  function drawLane(cars, base, speed) { // 760px cycle, parallax 0.8
    layer(0.8, 760, function (x0) {
      cars.forEach(function (c) {
        if (!put(c[0], x0 + c[1], base, c[2], speed < 0)) { car(x0 + c[1] - 20, base, c[3]); }
      });
    }, speed);
  }
  function drawCars() { drawLane(FAR_LANE, 259, -45); drawLane(NEAR_LANE, 275, 60); } // back lane first, smaller
  function drawWall() { // low red wall between the road and the promenade
    if (strip('mur', GROUND - WALL_H, WALL_H, 140, 1)) { return; }
    ctx.fillStyle = '#b6405a'; ctx.fillRect(0, GROUND - 14, W, 14);
    ctx.fillStyle = '#e56f86'; ctx.fillRect(0, GROUND - 14, W, 3);
    ctx.fillStyle = '#8f2f47'; for (var x = -(Math.floor(camX) % 30); x < W; x += 30) { ctx.fillRect(x, GROUND - 11, 3, 11); }
  }
  function lamp(x) {
    if (put('lampadaire', x, GROUND + 4, 92)) { return; }
    ctx.fillStyle = '#5d4a70'; ctx.fillRect(x - 1.5, GROUND - 86, 3, 86);
    ctx.fillRect(x - 1.5, GROUND - 88, 16, 3); ctx.fillStyle = '#ffe9a8'; rr(x + 10, GROUND - 87, 9, 4, 2); ctx.fill();
  }
  function drawFarCycle(x0) {                                                              // 1500px cycle, parallax 0.18
    if (!put('goree', x0 + 260, HZ + 9, 78)) { goree(x0 + 260); }
  }
  // A rocky coast from the beach up to the two hills, then running on to the end of the street, behind the shop.
  // Drawn once, at the far layer's parallax; its right end always reaches past the screen.
  function drawCoast(x0) { // painted version: left end under the hills, then the middle part, mirrored every other time (no seams)
    var cap = art('cote-debut'), mid = art('cote'), foot = SEA_END + 6;
    if (!cap || !mid) { return false; }
    var cw = cap.naturalWidth / 2, ch = cap.naturalHeight / 2, mw = mid.naturalWidth / 2, mh = mid.naturalHeight / 2;
    var start = x0 + 840, end = Math.max(x0 + 1700, W + 60);
    for (var i = 0, x = start + cw - 14; x < end; i++, x += mw - 1) { // tucked under the end of the first part
      if (x > W || x + mw < 0) { continue; }
      if (i & 1) { ctx.save(); ctx.translate(x + mw, 0); ctx.scale(-1, 1); ctx.drawImage(mid, 0, foot - mh, mw, mh); ctx.restore(); }
      else { ctx.drawImage(mid, x, foot - mh, mw, mh); }
    }
    ctx.drawImage(cap, start, foot - ch, cw, ch);
    return true;
  }
  function drawHeadland() {
    var x0 = -camX * 0.18, top = HZ + 7, foot = SEA_END + 5, end = Math.max(x0 + 1700, W + 60);
    if (!art('phare') || !art('monument')) { mamelles(x0 + 980); return; }
    if (x0 + 815 > W) { return; }
    if (!drawCoast(x0)) { drawRocks(x0, top, foot, end); }
    put('phare', x0 + 930, HZ + 14, 70); put('monument', x0 + 1060, HZ + 20, 104);
  }
  function drawRocks(x0, top, foot, end) { // shape fallback until the painted coast has loaded
    function shape(grow) {
      ctx.beginPath();
      ctx.moveTo(x0 + 815 - grow, foot);
      ctx.bezierCurveTo(x0 + 885 - grow, foot - 8, x0 + 850 - grow, top + 6, x0 + 900, top - grow);
      ctx.quadraticCurveTo(x0 + 960, top + 5 - grow, x0 + 1000, top + 1 - grow);
      ctx.quadraticCurveTo(x0 + 1070, top - 3 - grow, x0 + 1110, top + 3 - grow);
      // jagged crest, sliding gently down towards the beach, then level
      for (var x = 1140, i = 0; x0 + x < end + 40; x += 30, i++) {
        ctx.lineTo(x0 + x, top + Math.min(20, 3 + (x - 1110) * 0.04) + [0, 4, -1, 3, 1][i % 5] - grow);
      }
      ctx.lineTo(end + 60, foot);
      ctx.closePath();
    }
    ctx.fillStyle = 'rgba(255,255,255,.7)'; shape(2); ctx.fill();       // surf around the rocks
    ctx.fillStyle = '#8d6248'; shape(0); ctx.fill();
    ctx.save(); shape(0); ctx.clip();
    function patch(col, x, y, rx) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x0 + x, HZ + y, rx, rx > 25 ? 5 : 4, 0, 0, 6.3); ctx.fill(); }
    [[905, 14], [1040, 17], [955, 30], [1095, 33], [870, 40], [1015, 42]].forEach(function (r) { patch('#b4835a', r[0], r[1], 34); }); // lit ledges
    [[935, 11], [1000, 16], [1085, 13], [900, 27], [980, 36], [1060, 27], [1140, 43], [860, 45]].forEach(function (g) { patch('#718a45', g[0], g[1], 20); }); // scrub
    for (var x = 1150; x0 + x < end; x += 120) {
      patch('#b4835a', x + 20, 30, 34); patch('#b4835a', x + 85, 42, 34);
      patch('#718a45', x, 27, 20); patch('#718a45', x + 62, 36, 22); patch('#718a45', x + 100, 25, 16);
    }
    ctx.restore();
  }
  function boat(cx, y, h, flip) { // pirogue floating in the sea: its hull is cut flat at the waterline, a thin wave line hides the join
    var im = art('pirogue'); if (!im) { return false; }
    var w = im.naturalWidth * h / im.naturalHeight;
    y += Math.sin(clock * 1.6 + h) * 1.3; // bob on the swell, each boat out of step
    put('pirogue', cx, y, h, flip);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(cx - w / 2, y - 1, w, 1.5);
    ctx.fillStyle = 'rgba(40,150,160,.55)'; ctx.fillRect(cx - w / 2 - 3, y + 0.5, w + 6, 2);
    return true;
  }
  function drawBoatsCycle(x0) {                                                            // 900px cycle, parallax 0.35; smaller = further out
    if (art('pirogue')) { boat(x0 + 140, HZ + 24, 18); boat(x0 + 520, HZ + 38, 24, true); boat(x0 + 760, HZ + 15, 13); return; }
    pirogue(x0 + 140, HZ + 30, '#f2b24a', '#592b89'); pirogue(x0 + 520, HZ + 44, '#e8f3f2', '#c4533a'); pirogue(x0 + 760, HZ + 26, '#c4533a', '#fff');
  }
  var PALMS = [30, 150, 250, 430, 550, 820, 940, 1050];
  function sway(base, amount, phase, draw) {
    var k = Math.sin(clock * 1.3 + phase) * amount;
    ctx.save(); ctx.transform(1, 0, k, 1, -k * base, 0); draw(); ctx.restore();
  }
  function drawNearCycle(x0) {                                                             // 1100px cycle, scrolls with the ground
    var ok = art('palmier');
    [90, 380, 620, 880, 1000].forEach(function (lx) { lamp(x0 + lx); });
    if (!ok) { PALMS.forEach(function (px) { palm(x0 + px, GROUND, 1); }); return; }
    PALMS.forEach(function (px) { sway(GROUND + 4, 0.035, px / 90, function () { put('palmier', x0 + px, GROUND + 4, 120); }); });
  }

  function drawMosque() { // a single one, on the shore behind the road, mid-level and before the two hills (parallax 0.5)
    var x = 400 + (WORLD - W) * 0.25 - camX * 0.5; // centre of the screen when the camera is half way
    if (x < -120 || x > W + 120) { return; }
    if (!put('mosquee', x, ROAD_TOP + 2, 160)) { mosque(x, ROAD_TOP); }
  }

  function drawBackground() {
    var sx = 640 - (camX * 0.03) % 900;
    drawSky(); drawSun(sx);
    layer(0.1, 600, drawCloudCycle, -7);
    ctx.globalAlpha = 0.9; // far layer, slightly hazy
    layer(0.18, 1500, drawFarCycle);
    ctx.globalAlpha = 1;
    drawSea(); drawGlitter(sx);
    layer(0.3, 160, drawSparkles, 14);
    layer(0.35, 900, drawBoatsCycle, 4);
    drawShore(); drawFoam(); drawHeadland(); drawMosque(); drawRoad(); if (!art('route')) { layer(0.8, 56, drawRoadDashes); } drawCars();
  }

  function drawGround() { // pink promenade, like the corniche's cycle path
    if (strip('promenade', GROUND, H - GROUND, 360, 1)) { return; }
    var g = ctx.createLinearGradient(0, GROUND, 0, H); g.addColorStop(0, '#ec93a3'); g.addColorStop(1, '#c9617b');
    ctx.fillStyle = g; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#f8bcc7'; ctx.fillRect(0, GROUND, W, 3);
    ctx.fillStyle = 'rgba(120,40,70,.22)';
    ctx.fillRect(0, GROUND + 24, W, 2); ctx.fillRect(0, GROUND + 46, W, 2);
    for (var x = -(Math.floor(camX) % 64); x < W; x += 64) { ctx.fillRect(x, GROUND + 3, 2, 21); ctx.fillRect(x + 32, GROUND + 26, 2, 20); ctx.fillRect(x, GROUND + 48, 2, 12); }
  }

  function drawBoxBody(x, y, w, h) {
    ctx.fillStyle = '#c98a55'; rr(x, y, w, h, 6); ctx.fill();
    ctx.fillStyle = '#e8b887'; rr(x + 3, y + 3, w - 6, h - 6, 5); ctx.fill();
    ctx.strokeStyle = '#a56a3a'; ctx.lineWidth = 2; rr(x, y, w, h, 6); ctx.stroke();
  }

  function drawBox(b) {
    var x = b.x - camX, y = b.y - (b.bump > 0 ? Math.sin(b.bump / 0.18 * Math.PI) * 10 : 0);
    if (x > W + 60 || x < -120) { return; }
    var cx = x + b.w / 2, cy = y + b.h / 2, boxArt = art('boite');
    var photo = b.p.photo ? art(b.p.photo) : null, icon = photo || (b.p.art ? art('p-' + b.p.art) : null); // owner photo, else built-in image, else emoji
    if (boxArt) { ctx.drawImage(boxArt, x - 1, y - 1, b.w + 2, b.h + 2); } else { drawBoxBody(x, y, b.w, b.h); }
    if (boxArt && photo) { // owner photo: round, filling the glowing panel
      var r = 15, sq = Math.min(photo.naturalWidth, photo.naturalHeight);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.clip();
      ctx.drawImage(photo, (photo.naturalWidth - sq) / 2, (photo.naturalHeight - sq) / 2, sq, sq, cx - r, cy - r, r * 2, r * 2); ctx.restore();
    } else if (boxArt && icon) { // built-in pastry sits in the glowing round panel of the box
      var k = Math.min(30 / icon.naturalWidth, 30 / icon.naturalHeight);
      ctx.drawImage(icon, cx - icon.naturalWidth * k / 2, cy - icon.naturalHeight * k / 2, icon.naturalWidth * k, icon.naturalHeight * k);
    } else { ctx.font = '26px serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(b.p.emoji, cx, cy + 9); }
    pill(D.pname(b.p) + ' · ' + b.p.price, x + b.w / 2, y - 12, 12);
    if (b.count) { ctx.fillStyle = '#592b89'; ctx.beginPath(); ctx.arc(x + b.w - 2, y + 2, 11, 0, 6.3); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 12px system-ui'; ctx.fillText(b.count, x + b.w - 2, y + 6); }
  }

  function drawShop() {
    var x = WORLD - 190 - camX;
    if (x > W + 20) { return; }
    var shop = art('boutique');
    if (shop) {
      var sh = 200, sw = shop.naturalWidth * sh / shop.naturalHeight, sx = x + 95 - sw / 2, sy = GROUND + 2 - sh;
      ctx.drawImage(shop, sx, sy, sw, sh);
      var logo = art('logo'); // the real logo goes on the empty sign
      if (logo) { var lh = sh * 0.14, lw = logo.naturalWidth * lh / logo.naturalHeight; ctx.drawImage(logo, sx + sw * 0.503 - lw / 2, sy + sh * 0.09 - lh / 2, lw, lh); }
      pill(DOOR[document.documentElement.lang] || DOOR.fr, x + 95, sy - 8, 13);
      return;
    }
    ctx.fillStyle = '#fbe2c8'; ctx.fillRect(x - 10, GROUND - 170, 200, 170);
    ctx.fillStyle = '#592b89'; ctx.fillRect(x - 20, GROUND - 190, 220, 30);
    for (var i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#592b89'; ctx.fillRect(x - 20 + i * 36.6, GROUND - 160, 36.6, 14); }
    ctx.fillStyle = '#fff'; ctx.font = '800 22px system-ui'; ctx.textAlign = 'center'; ctx.fillText('DANIS', x + 90, GROUND - 168);
    ctx.fillStyle = '#7a4a2c'; rr(x + 60, GROUND - 90, 60, 90, 6); ctx.fill();
    ctx.fillStyle = '#f2b24a'; ctx.beginPath(); ctx.arc(x + 108, GROUND - 45, 4, 0, 6.3); ctx.fill();
    pill(DOOR[document.documentElement.lang] || DOOR.fr, x + 90, GROUND - 205, 13);
  }

  function drawCrab(c) {
    var x = c.x - camX + c.w / 2, y = GROUND;
    if (x < -40 || x > W + 40) { return; }
    var step = Math.sin(clock * 12 + c.id) * 2;
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    ctx.strokeStyle = '#7d1f14'; ctx.lineWidth = 3;
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(s * 10, -9); ctx.lineTo(s * (17 + i * 2), -8 + i * 2); ctx.lineTo(s * (18 + i * 3), -1 - (i % 2 ? step : -step) / 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(s * 12, -13); ctx.lineTo(s * 19, -19); ctx.stroke();
      ctx.fillStyle = '#e8503a'; ctx.beginPath(); ctx.arc(s * 21, -23 + step / 2, 6, -1.1, 4.4); ctx.lineTo(s * 21, -23 + step / 2); ctx.fill(); ctx.stroke();
    });
    ctx.fillStyle = '#e8503a'; ctx.beginPath(); ctx.ellipse(0, -11, 16, 10, 0, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2;
    [-5, 5].forEach(function (e) {
      ctx.beginPath(); ctx.moveTo(e, -18); ctx.lineTo(e, -24); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e, -25, 3.5, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#2a1840'; ctx.beginPath(); ctx.arc(e, -25, 1.6, 0, 6.3); ctx.fill();
    });
    ctx.restore();
  }

  function drawChef() {
    var p = player, x = p.x - camX, y = p.y, f = p.face;
    var pose = !p.ground ? (p.vy < 0 ? 'chef-saut' : 'chef-chute') // rising, then falling
      : p.step ? WALK[Math.floor(p.step) % WALK.length] : idlePose(p.rest || 0); // walk: 12 frames per second
    if (art(pose)) { put(pose, x + p.w / 2, y + p.h + 1, p.h + 6, f < 0); return; }
    var swing = Math.sin(player.step) * 6, air = !p.ground;
    ctx.save(); ctx.translate(x + p.w / 2, y);
    // legs
    ctx.fillStyle = '#2a1840';
    ctx.fillRect(-9, 34, 7, 10 + (air ? -3 : swing * 0.5)); ctx.fillRect(2, 34, 7, 10 + (air ? -3 : -swing * 0.5));
    // apron body
    ctx.fillStyle = '#592b89'; rr(-13, 16, 26, 22, 6); ctx.fill();
    ctx.fillStyle = '#fff'; rr(-8, 22, 16, 14, 4); ctx.fill();
    // arms
    ctx.fillStyle = '#f5c9a0'; ctx.fillRect(-17, 20 + (air ? -6 : 0), 5, 12); ctx.fillRect(12, 20 + (air ? -6 : 0), 5, 12);
    // head
    ctx.beginPath(); ctx.arc(0, 11, 11, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2a1840'; ctx.beginPath(); ctx.arc(f * 4, 10, 1.8, 0, 6.3); ctx.arc(f * 4 + 1, 10, 0, 0, 6.3); ctx.fill();
    ctx.fillRect(f * 2 - 2, 15, 6, 1.5);
    // hat
    ctx.fillStyle = '#fff'; rr(-11, 0, 22, 6, 3); ctx.fill(); ctx.beginPath(); ctx.arc(-6, -2, 7, 0, 6.3); ctx.arc(6, -2, 7, 0, 6.3); ctx.arc(0, -6, 8, 0, 6.3); ctx.fill();
    ctx.restore();
  }

  function draw() {
    drawBackground(); drawWall(); layer(1, 1100, drawNearCycle); drawGround(); drawShop(); boxes.forEach(drawBox); crabs.forEach(drawCrab); drawChef();
    popups.forEach(function (q) {
      ctx.globalAlpha = Math.min(1, q.life * 2); ctx.font = '700 20px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#3f1d66';
      ctx.fillText(q.text, q.x - camX, q.y); ctx.globalAlpha = 1;
    });
    if (!hinted) { pill(HINT[document.documentElement.lang] || HINT.fr, boxes[0].x - camX + 25, boxes[0].y - 46, 15); }
  }

  /* ---------- loop and hooks ---------- */
  function frame(now) {
    if (!running) { return; }
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running) { return; } running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); keys.left = keys.right = keys.jump = false; }

  function hud() {
    document.getElementById('hud-items').textContent = D.count();
    document.getElementById('hud-total').textContent = D.money(D.subtotal());
    var pct = D.rebatePct();
    document.getElementById('hud-points').textContent = D.crabs().length * D.promo().points + ' pts' + (pct ? ' · -' + pct + ' %' : '');
  }

  D.onProducts(function () { buildBoxes(); reset(); });
  D.onChange(function (face) {
    if (face === 'game') { start(); } else if (face === 'shop') { stop(); }
    hud();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stop(); } else if (!document.getElementById('game').hidden) { start(); }
  });
  hud();
  draw();
  if (!document.getElementById('game').hidden) { start(); }

  // Exposed for the quick self-test in the browser console.
  window.DanisGame = {
    player: function () { return player; }, boxes: boxes, crabs: crabs, hit: hit,keys: function () { return keys; },
    step: function (dt) { update(dt); draw(); }
  };
})();
