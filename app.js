/* Danis: shop face, shared cart, checkout and language. The game (game.js) uses the same cart through
 * window.Danis, so an order made by playing and one made from the catalog are identical.
 * Orders are posted to /api/orders (stored and notified by the server); the browser keeps a local copy only when offline. */
(function () {
  'use strict';

  var CONFIG = { deliveryFee: 1000, shopContact: 'shop@danis.example' };

  // Placeholder catalog: names, prices (FCFA) and colours to be replaced with the shop's own.
  var PRODUCTS = [
    { id: 'croissant', art: 'croissant', emoji: '🥐', color: '#fde7c2', price: 700,   fr: 'Croissant',          en: 'Croissant',        dfr: 'Pur beurre, feuilleté et doré.',          den: 'Butter, flaky and golden.' },
    { id: 'beignet',   art: 'beignet', emoji: '🍩', color: '#fdd9e2', price: 600,   fr: 'Beignet glacé',      en: 'Glazed doughnut',  dfr: 'Moelleux, glaçage au choix.',             den: 'Soft, glaze of your choice.' },
    { id: 'cupcake',   art: 'cupcake', emoji: '🧁', color: '#e9defa', price: 1500,  fr: 'Cupcake',            en: 'Cupcake',          dfr: 'Vanille ou chocolat, crème légère.',      den: 'Vanilla or chocolate, light cream.' },
    { id: 'part',      art: 'part', emoji: '🍰', color: '#ffe0d6', price: 2500,  fr: 'Part de gâteau',     en: 'Slice of cake',    dfr: 'Fraise, chocolat ou citron.',             den: 'Strawberry, chocolate or lemon.' },
    { id: 'cookie',    art: 'cookie', emoji: '🍪', color: '#f3e0c8', price: 500,   fr: 'Cookie',             en: 'Cookie',           dfr: 'Pépites de chocolat, cœur tendre.',       den: 'Chocolate chips, soft centre.' },
    { id: 'tarte',     art: 'tarte', emoji: '🥧', color: '#fbe8b8', price: 3000,  fr: 'Tarte aux fruits',   en: 'Fruit tart',       dfr: 'Fruits de saison sur crème pâtissière.',  den: 'Seasonal fruit on custard.' },
    { id: 'flan',      art: 'flan', emoji: '🍮', color: '#fff0c4', price: 1200,  fr: 'Flan pâtissier',     en: 'Custard flan',     dfr: 'Crème vanille sur pâte croustillante.',   den: 'Vanilla custard on crisp pastry.' },
    { id: 'gateau',    art: 'gateau', emoji: '🎂', color: '#fcd5e5', price: 15000, fr: "Gâteau d'anniversaire", en: 'Birthday cake', dfr: 'Sur commande, 8 à 10 parts.',             den: 'Made to order, 8 to 10 slices.' }
  ];

  var TEXT = window.DANIS_TEXT;

  var $ = function (id) { return document.getElementById(id); };
  var lang = 'fr';
  try { lang = localStorage.getItem('danis.lang') || 'fr'; } catch (e) { /* storage blocked */ }
  var t = function (k) { return TEXT[lang][k]; };
  var cart = {};
  // Crabs stomped in the game since the last order: ids of the dead ones. The tiers come from the server.
  var promo = { points: 100, tiers: [{ crabs: 3, pct: 5 }, { crabs: 6, pct: 10 }] };
  var crabs = [];
  try { crabs = JSON.parse(localStorage.getItem('danis.crabs') || '[]'); } catch (e) { crabs = []; }
  try { cart = JSON.parse(localStorage.getItem('danis.cart') || '{}'); } catch (e) { cart = {}; }
  var listeners = [], productListeners = [];
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function money(n) { return n.toLocaleString('fr-FR').replace(/ | /g, ' ') + ' FCFA'; }
  function product(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function dropUnknown() { Object.keys(cart).forEach(function (id) { if (!product(id)) { delete cart[id]; } }); }
  // Pastry picture: the owner's uploaded photo, else the built-in game image, else the emoji.
  function picHtml(p) {
    if (p.photo) { return '<img class="ph" src="' + esc(p.photo) + '" alt="" loading="lazy">'; }
    if (p.art) { return '<img class="ic" src="assets/game/p-' + esc(p.art) + '.webp" alt="" loading="lazy">'; }
    return esc(p.emoji);
  }
  function pname(p) { return lang === 'fr' ? p.fr : p.en; }

  /* ---------- game reward ---------- */
  function saveCrabs() { try { localStorage.setItem('danis.crabs', JSON.stringify(crabs)); } catch (e) { /* ignore */ } }
  function rebatePct() { return promo.tiers.reduce(function (best, x) { return crabs.length >= x.crabs && x.pct > best ? x.pct : best; }, 0); }
  function discount() { return Math.floor(subtotal() * rebatePct() / 500) * 5; } // same rounding as the server
  function stomp(id) {
    if (crabs.indexOf(id) >= 0) { return; }
    crabs.push(id); saveCrabs(); renderCart(); listeners.forEach(function (fn) { fn(); });
  }

  /* ---------- cart ---------- */
  function persist() { try { localStorage.setItem('danis.cart', JSON.stringify(cart)); } catch (e) { /* ignore */ } }
  function known() { return Object.keys(cart).filter(product); }
  function count() { return known().reduce(function (n, id) { return n + cart[id]; }, 0); }
  function subtotal() { return known().reduce(function (s, id) { return s + cart[id] * product(id).price; }, 0); }
  function change(id, delta) {
    var q = (cart[id] || 0) + delta;
    if (q <= 0) { delete cart[id]; } else { cart[id] = Math.min(q, 99); }
    persist(); renderCart(); listeners.forEach(function (fn) { fn(); });
  }

  function renderCart() {
    $('cart-count').textContent = count();
    var ids = known(), ul = $('lines');
    ul.innerHTML = '';
    ids.forEach(function (id) {
      var p = product(id), li = document.createElement('li');
      li.innerHTML = '<span class="e">' + picHtml(p) + '</span><span class="n">' + esc(pname(p)) + '<small>' + money(p.price) + '</small></span>' +
        '<span class="qty"><button type="button" aria-label="-">−</button><b>' + cart[id] + '</b><button type="button" aria-label="+">+</button></span>';
      var b = li.querySelectorAll('button');
      b[0].addEventListener('click', function () { change(id, -1); });
      b[1].addEventListener('click', function () { change(id, 1); });
      ul.appendChild(li);
    });
    $('cart-empty').hidden = ids.length > 0 || !$('done').hidden;
    $('checkout').hidden = ids.length === 0;
    renderTotals();
  }

  function deliveryFee() { return document.querySelector('input[name="mode"]:checked').value === 'delivery' ? CONFIG.deliveryFee : 0; }
  function renderTotals() {
    var sub = subtotal(), del = count() ? deliveryFee() : 0;
    $('t-sub').textContent = money(sub);
    $('t-del').textContent = del ? money(del) : (count() ? t('free') : '—');
    var off = discount();
    $('t-off').textContent = '-' + money(off);
    $('t-off').hidden = $('t-off-label').hidden = !off;
    $('t-off-label').textContent = t('t_discount') + ' (' + rebatePct() + ' %)';
    $('t-total').textContent = money(sub - off + del);
    var pay = document.querySelector('input[name="pay"]:checked').value;
    $('pay-hint').textContent = pay === 'cash' ? t('hint_cash') : t('hint_online')(money(sub - off + del));
  }

  /* ---------- drawer ---------- */
  function openCart() {
    $('done').hidden = true;
    $('drawer').classList.add('open'); $('drawer').setAttribute('aria-hidden', 'false'); $('scrim').hidden = false;
    renderCart();
  }
  function closeCart() {
    $('drawer').classList.remove('open'); $('drawer').setAttribute('aria-hidden', 'true'); $('scrim').hidden = true;
  }

  /* ---------- checkout ---------- */
  function fail(msg) { var e = $('error'); e.textContent = msg; e.hidden = false; }
  function submit(ev) {
    ev.preventDefault();
    $('error').hidden = true;
    var name = $('name').value.trim(), phone = $('phone').value.trim();
    var mode = document.querySelector('input[name="mode"]:checked').value;
    if (!count()) { return fail(t('err_empty')); }
    if (!name) { return fail(t('err_name')); }
    if (phone.replace(/\D/g, '').length < 8) { return fail(t('err_phone')); }
    if (mode === 'delivery' && !$('addr').value.trim()) { return fail(t('err_addr')); }

    var sub = subtotal(), del = deliveryFee();
    var order = {
      id: 'DN-' + Date.now().toString(36).toUpperCase().slice(-6), name: name, phone: phone, mode: mode,
      addr: $('addr').value.trim(), when: $('when').value, note: $('note').value.trim(),
      pay: document.querySelector('input[name="pay"]:checked').value, items: known().reduce(function (o, id) { o[id] = cart[id]; return o; }, {}),
      subtotal: sub, discount: discount(), delivery: del, total: sub - discount() + del, status: 'pending', created: new Date().toISOString()
    };

    var btn = $('checkout').querySelector('button[type=submit]'); btn.disabled = true;
    fetch('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name, phone: phone, mode: mode, addr: order.addr, when: order.when, note: order.note, pay: order.pay, items: order.items, crabs: crabs.length }) })
      .then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.json(); })
      .then(function (res) { order.id = res.id; order.total = res.total; finish(order, false); })
      .catch(function () {
        // Fallback when no server is reachable (static preview): keep the order in localStorage only.
        try { var all = JSON.parse(localStorage.getItem('danis.orders') || '[]'); all.push(order); localStorage.setItem('danis.orders', JSON.stringify(all)); } catch (e) { /* ignore */ }
        finish(order, true);
      })
      .then(function () { btn.disabled = false; });
  }

  function finish(order, offline) {
    var mode = order.mode, name = order.name, phone = order.phone;
    var lines = Object.keys(order.items).map(function (id) { var p = product(id); return ' - ' + order.items[id] + ' x ' + p.fr + ' (' + money(p.price) + ')'; });
    $('done-msg').textContent = 'To: ' + CONFIG.shopContact + '\nNew order ' + order.id + '\n\n' + lines.join('\n') + (order.discount ? '\nRemise jeu: -' + money(order.discount) : '') + '\n\nTotal: ' + money(order.total) +
      '\n' + TEXT.fr.modeName[mode] + (order.addr ? ': ' + order.addr : '') + (order.when ? '\nFor: ' + order.when : '') +
      '\nClient: ' + name + ' ' + phone + '\nPayment: ' + TEXT.fr.payName[order.pay] + (order.note ? '\nMessage: ' + order.note : '') +
      '\n\n[Confirm]  [Refuse]   (links in the real version)';
    $('done-text').textContent = t('done_text')(order.id);
    cart = {}; persist(); crabs = []; saveCrabs(); productListeners.forEach(function (fn) { fn(); }); listeners.forEach(function (fn) { fn(); });
    $('checkout').hidden = true; $('lines').innerHTML = ''; $('cart-empty').hidden = true; $('done').hidden = false;
    $('cart-count').textContent = '0'; $('checkout').reset();
  }

  /* ---------- catalog and text ---------- */
  function renderGrid() {
    var g = $('grid'); g.innerHTML = '';
    PRODUCTS.forEach(function (p) {
      var el = document.createElement('article'); el.className = 'item';
      el.innerHTML = '<div class="pic" style="background:' + esc(p.color) + '">' + picHtml(p) + '</div><div class="body"><h3>' + esc(pname(p)) + '</h3><p>' +
        esc(lang === 'fr' ? p.dfr : p.den) + '</p><div class="row"><span class="price">' + money(p.price) + '</span><button class="add" type="button">+ ' + t('add') + '</button></div></div>';
      el.querySelector('.add').addEventListener('click', function () { change(p.id, 1); });
      g.appendChild(el);
    });
  }

  function applyText() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (typeof v === 'string') { el.textContent = v; }
    });
    $('lang').textContent = lang === 'fr' ? 'EN' : 'FR';
    $('year').textContent = new Date().getFullYear();
    renderGrid(); renderCart();
  }

  /* ---------- faces ---------- */
  function showFace(face) {
    $('shop').hidden = face !== 'shop'; $('game').hidden = face !== 'game';
    $('tab-shop').classList.toggle('on', face === 'shop'); $('tab-game').classList.toggle('on', face === 'game');
    $('tab-shop').setAttribute('aria-selected', face === 'shop'); $('tab-game').setAttribute('aria-selected', face === 'game');
    window.scrollTo(0, 0);
    try { history.replaceState(null, '', face === 'game' ? '#game' : '#'); } catch (e) { /* ignore */ }
    listeners.forEach(function (fn) { fn(face); });
  }

  /* ---------- wiring ---------- */
  $('lang').addEventListener('click', function () {
    lang = lang === 'fr' ? 'en' : 'fr';
    try { localStorage.setItem('danis.lang', lang); } catch (e) { /* ignore */ }
    applyText(); listeners.forEach(function (fn) { fn(); });
  });
  document.querySelectorAll('.face').forEach(function (b) { b.addEventListener('click', function () { showFace(b.getAttribute('data-face')); }); });
  document.querySelectorAll('[data-go-game]').forEach(function (b) { b.addEventListener('click', function () { showFace('game'); }); });
  document.querySelectorAll('[data-go-shop]').forEach(function (b) { b.addEventListener('click', function () { showFace('shop'); }); });
  $('logo').addEventListener('click', function (e) { e.preventDefault(); showFace('shop'); });
  $('open-cart').addEventListener('click', openCart);
  $('game-order').addEventListener('click', openCart);
  $('close-cart').addEventListener('click', closeCart);
  $('scrim').addEventListener('click', closeCart);
  $('done-close').addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeCart(); } });
  document.querySelectorAll('input[name="mode"]').forEach(function (r) {
    r.addEventListener('change', function () { $('addr-field').hidden = r.value !== 'delivery' || !r.checked; renderTotals(); });
  });
  document.querySelectorAll('input[name="pay"]').forEach(function (r) { r.addEventListener('change', renderTotals); });
  $('when').min = new Date().toISOString().slice(0, 10);
  $('checkout').addEventListener('submit', submit);

  window.Danis = {
    products: PRODUCTS, add: function (id) { change(id, 1); }, count: count, subtotal: subtotal, money: money,
    openCart: openCart, text: t, stomp: stomp, rebatePct: rebatePct, crabs: function () { return crabs; }, promo: function () { return promo; }, pname: pname, onChange: function (fn) { listeners.push(fn); },
    onProducts: function (fn) { productListeners.push(fn); }
  };

  // Owner edits (texts, phone, WhatsApp, cook photo) override the built-in defaults.
  function applySite(d) {
    var ov = d.texts || {};
    ['fr', 'en'].forEach(function (l) { Object.keys(ov[l] || {}).forEach(function (k) { if (typeof TEXT[l][k] === 'string' && ov[l][k]) { TEXT[l][k] = ov[l][k]; } }); });
    var site = d.site || {};
    if (site.phone) { var p = $('ct-phone'); p.textContent = site.phone; p.href = 'tel:' + site.phone.replace(/[^\d+]/g, ''); }
    if (site.whatsapp) { $('ct-wa').href = 'https://wa.me/' + site.whatsapp.replace(/\D/g, ''); }
    if (site.cookPhoto) { var c = $('cook-photo'); c.innerHTML = ''; var im = document.createElement('img'); im.src = site.cookPhoto; im.alt = ''; c.appendChild(im); }
  }

  // The catalog and delivery fee come from the server (edited in /admin). The built-in list is the offline fallback.
  function loadProducts() {
    fetch('/api/products').then(function (r) { if (!r.ok) { throw new Error('http'); } return r.json(); }).then(function (d) {
      if (!d.products || !d.products.length) { return; }
      PRODUCTS.length = 0; d.products.forEach(function (p) { PRODUCTS.push(p); });
      CONFIG.deliveryFee = d.deliveryFee;
      if (d.promo) { promo = d.promo; }
      applySite(d);
      dropUnknown(); persist(); applyText();
      productListeners.forEach(function (fn) { fn(); }); listeners.forEach(function (fn) { fn(); });
    }).catch(function () { /* no server: keep built-in catalog */ });
  }

  applyText(); loadProducts();
  if (location.hash === '#game') { showFace('game'); }
})();
