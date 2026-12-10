// Runs inside headless Chrome (see export-design-kit.mjs). Draws each asset with the game's own functions.
(function () {
  'use strict';
  try {
    var A = window.__art, S = 2, HZ = A.HZ, GROUND = A.GROUND;
    var made = [];            // elements for the contact sheet

    function canvas(w, h) { var c = document.createElement('canvas'); c.width = w * S; c.height = h * S; return c; }
    function make(w, h, fn) {
      var c = canvas(w, h), x = c.getContext('2d'); x.scale(S, S);
      A.setCtx(x); A.setCam(0); fn(x); return c;
    }
    function out(path, c) {
      var i = document.createElement('img'); i.setAttribute('data-path', path); i.src = c.toDataURL('image/png'); document.body.appendChild(i);
    }
    function save(path, w, h, fn, sheet) { var c = make(w, h, fn); out(path, c); if (sheet !== false) { made.push({ path: path, c: c, w: w, h: h }); } return c; }

    /* ---- 01 fond : sky, sun, cloud, sea and the three scrolling layers ---- */
    save('01-fond/ciel.png', 800, 236, function () { A.sky(); });
    save('01-fond/soleil.png', 180, 160, function (x) { x.translate(-10, 0); A.sun(100); });
    save('01-fond/nuage.png', 90, 60, function () { A.cloud(20, 28); });
    save('01-fond/mer.png', 800, 66, function (x) { x.translate(0, -HZ); A.sea(); });
    save('01-fond/reflets-mer.png', 160, 40, function (x) { x.translate(0, -(HZ + 8)); A.sparkles(0); });
    save('01-fond/calque-loin_1500x360.png', 1500, 360, function (x) { x.globalAlpha = 0.85; A.far(0); }, false);
    save('01-fond/calque-bateaux_900x360.png', 900, 360, function () { A.boats(0); }, false);
    save('01-fond/calque-proche_1400x360.png', 1400, 360, function () { A.near(0); }, false);

    /* ---- 02 decor : the landmarks one by one, ground, shop, box ---- */
    save('02-decor/goree.png', 184, 34, function (x) { x.translate(-8, -(HZ - 32)); A.goree(100); });
    save('02-decor/mamelles-phare-monument.png', 282, 180, function (x) { x.translate(0, -(HZ - 140)); A.mamelles(142); });
    save('02-decor/pirogue-jaune.png', 54, 36, function () { A.pirogue(27, 27, '#f2b24a', '#592b89'); });
    save('02-decor/pirogue-blanche.png', 54, 36, function () { A.pirogue(27, 27, '#e8f3f2', '#c4533a'); });
    save('02-decor/pirogue-rouge.png', 54, 36, function () { A.pirogue(27, 27, '#c4533a', '#fff'); });
    save('02-decor/mosquee-divinite.png', 128, 100, function () { A.mosque(64, 98); });
    save('02-decor/baobab.png', 80, 102, function () { A.baobab(40, 100, 1); });
    save('02-decor/palmier.png', 100, 102, function () { A.palm(40, 100, 1); });
    save('02-decor/sol_240x60.png', 240, 60, function (x) { x.translate(0, -GROUND); A.ground(); });
    save('02-decor/boite-patisserie.png', 54, 50, function (x) { x.translate(2, 2); A.boxBody(0, 0, 50, 46); });
    var world = A.getWorld();
    save('02-decor/boutique-danis.png', 220, 190, function (x) { x.translate(0, -(GROUND - 190)); A.setWorld(210); A.shop(); A.setWorld(world); });

    /* ---- 03 personnage : the chef, one image per pose + a spritesheet ---- */
    var poses = [['idle', 0, true], ['marche1', Math.PI / 2, true], ['marche2', 3 * Math.PI / 2, true], ['saut', 0, false]];
    var frames = poses.map(function (p) {
      return save('03-personnage/chef-' + p[0] + '.png', 48, 64, function () {
        A.setPlayer({ x: 9, y: 14, w: 30, h: 44, vx: 0, vy: 0, ground: p[2], face: 1, step: p[1] });
        A.chef();
      });
    });
    var sheet = canvas(48 * poses.length, 64), sx = sheet.getContext('2d');
    frames.forEach(function (c, i) { sx.drawImage(c, i * 48 * S, 0); });
    out('03-personnage/chef_planche.png', sheet);
    var atlas = document.createElement('pre'); atlas.id = 'atlas';
    atlas.textContent = JSON.stringify({
      image: 'chef_planche.png', scale: 2, frame: { w: 48, h: 64 },
      frames: { idle: 0, marche1: 1, marche2: 2, saut: 3 }, anchor_pieds: { x: 24, y: 58 },
      note: 'Personnage dessiné tourné vers la droite ; la version vers la gauche est obtenue en miroir. Tailles en pixels logiques, le PNG est en x2.'
    }); document.body.appendChild(atlas);

    /* ---- 04 patisseries : pastry icons shown on the boxes (currently system emoji) ---- */
    window.Danis.products.forEach(function (p) {
      save('04-patisseries/' + p.id + '.png', 64, 64, function (x) {
        x.font = '50px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(p.emoji, 32, 35);
      });
    });

    /* ---- 05 interface : small in-canvas pieces ---- */
    save('05-interface/etiquette-prix.png', 130, 24, function () { A.pill('Croissant · 700', 65, 16, 12); });
    save('05-interface/badge-compteur.png', 26, 26, function (x) {
      x.fillStyle = '#592b89'; x.beginPath(); x.arc(13, 13, 11, 0, 6.3); x.fill();
      x.fillStyle = '#fff'; x.font = '700 12px system-ui'; x.textAlign = 'center'; x.fillText('3', 13, 17);
    });

    /* ---- apercu : full scenes as the game really shows them ---- */
    var player = function (x) { return { x: x, y: GROUND - 44, w: 30, h: 44, vx: 0, vy: 0, ground: true, face: 1, step: 0 }; };
    [['debut', 80, 0], ['milieu', 1700, 1440], ['fin', 3200, 2700]].forEach(function (s) {
      save('apercu/scene-' + s[0] + '_800x360.png', 800, 360, function () { A.setPlayer(player(s[1])); A.setCam(s[2]); A.draw(); }, false);
    });

    /* ---- apercu : contact sheet of every element on a checkerboard (shows transparency) ---- */
    var SW = 1100, pad = 18, label = 14, x0 = pad, y0 = pad, rowH = 0, cells = [];
    made.forEach(function (m) {
      if (x0 + m.w + pad > SW) { x0 = pad; y0 += rowH + pad + label; rowH = 0; }
      cells.push({ m: m, x: x0, y: y0 }); x0 += Math.max(m.w, 110) + pad; rowH = Math.max(rowH, m.h);
    });
    var SH = y0 + rowH + pad + label + 10, sc = canvas(SW, SH), cx = sc.getContext('2d'); cx.scale(S, S);
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, SW, SH);
    cells.forEach(function (c) {
      for (var yy = 0; yy < c.m.h; yy += 8) { for (var xx = 0; xx < c.m.w; xx += 8) { cx.fillStyle = ((xx + yy) / 8) % 2 ? '#e6e6e6' : '#f6f6f6'; cx.fillRect(c.x + xx, c.y + yy, Math.min(8, c.m.w - xx), Math.min(8, c.m.h - yy)); } }
      cx.drawImage(c.m.c, c.x, c.y, c.m.w, c.m.h);
      cx.fillStyle = '#333'; cx.font = '11px system-ui'; cx.textAlign = 'left';
      cx.fillText(c.m.path.replace(/^.*\//, '') + '  ' + c.m.w + '×' + c.m.h, c.x, c.y + c.m.h + 12);
    });
    out('apercu/planche-contact.png', sc);
  } catch (e) {
    var pre = document.createElement('pre'); pre.id = 'error'; pre.textContent = String(e && e.stack || e); document.body.appendChild(pre);
  }
})();
