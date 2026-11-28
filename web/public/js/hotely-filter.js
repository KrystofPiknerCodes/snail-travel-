/* Filtr hotelů — /hotely, destinace (sekce Zájezdy) i oblast (seznam hotelů).
   Formulář vykresluje components/HotelFiltr.astro, karty nesou data-* z
   lib/hotelFiltr.ts. Bez JS jsou vidět všechny karty (server-side render).
   Stav filtru se zrcadlí do URL (?zeme=a,b&hvezdy=5&strava=polopenze…),
   kotva (#zajezdy) zůstává — filtrovaný pohled jde poslat v mailingu. */
(function () {
  var form = document.getElementById('hfForm');
  var grid = document.getElementById('hfGrid');
  if (!form || !grid) return;

  var naHotelech = form.dataset.kontext === 'hotely';
  var cards = Array.prototype.slice.call(grid.children);
  var q = document.getElementById('hfQ');           // jen /hotely
  var sort = document.getElementById('hfSort');     // jen /hotely
  var count = document.getElementById('hfCount');
  var empty = document.getElementById('hfEmpty');
  var bar = document.getElementById('hfBar');
  var panel = document.getElementById('hfPanel');
  var openBtn = document.getElementById('hfOpen');  // destinace/oblast: tlačítko „Filtr"
  var openN = document.getElementById('hfOpenN');
  var notes = document.getElementById('hfNotes');
  var dds = Array.prototype.slice.call(form.querySelectorAll('.hf-dd'));
  var chips = Array.prototype.slice.call(form.querySelectorAll('.hf-chip'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SKUPINY = ['zeme', 'oblast', 'retezec', 'hvezdy', 'cena', 'strava', 'odznaky'];

  document.documentElement.classList.add('hf-ready');

  function norm(s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  // Hledání ignoruje i apostrofy/pomlčky/mezery ("reids" najde "Reid's").
  function loose(s) { return s.replace(/[^a-z0-9]/g, ''); }
  function plural(n) { return n + ' ' + (n === 1 ? 'hotel' : n >= 2 && n <= 4 ? 'hotely' : 'hotelů'); }
  function pressed(c) { return c.getAttribute('aria-pressed') === 'true'; }
  function selected(group) {
    return chips.filter(function (c) { return c.dataset.group === group && pressed(c); })
      .map(function (c) { return c.dataset.value; });
  }

  function sortCards() {
    var mode = sort ? sort.value : 'destinace';
    var num = function (v) { return v === '' ? Infinity : parseFloat(v); };
    var cmp = {
      destinace: function (a, b) { return a.dataset.poradi - b.dataset.poradi; },
      nazev: function (a, b) { return a.dataset.nazev.localeCompare(b.dataset.nazev, 'cs'); },
      hvezdy: function (a, b) { return (b.dataset.hvezdy || 0) - (a.dataset.hvezdy || 0) || a.dataset.poradi - b.dataset.poradi; },
      cena: function (a, b) {
        var x = num(a.dataset.cenaod), y = num(b.dataset.cenaod);
        return x === y ? a.dataset.poradi - b.dataset.poradi : (x < y ? -1 : 1);
      }
    }[mode];
    if (!cmp) return;
    cards.slice().sort(cmp).forEach(function (li) { grid.appendChild(li); });
  }

  function apply(updateUrl) {
    var text = q ? norm(q.value) : '';
    var s = {};
    SKUPINY.forEach(function (g) { s[g] = selected(g); });
    var shown = 0;

    cards.forEach(function (li) {
      var d = li.dataset;
      var ok = true;
      if (text && loose(d.nazev).indexOf(loose(text)) === -1) ok = false;
      if (ok && s.zeme.length && s.zeme.indexOf(d.zeme) === -1) ok = false;
      if (ok && s.oblast.length && s.oblast.indexOf(d.oblast) === -1) ok = false;
      if (ok && s.retezec.length) ok = s.retezec.some(function (x) { return x === '_nezavisle' ? d.retezec === '' : d.retezec === x; });
      if (ok && s.hvezdy.length && s.hvezdy.indexOf(d.hvezdy) === -1) ok = false;
      if (ok && s.cena.length && s.cena.indexOf(d.cena) === -1) ok = false;
      // Strava: hotel projde, když NABÍZÍ aspoň jednu z vybraných možností.
      if (ok && s.strava.length) {
        var nabizi = (d.strava || '').split(' ');
        ok = s.strava.some(function (x) { return nabizi.indexOf(x) !== -1; });
      }
      // Odznáčky (typ dovolené, adults only, rodiny…): musí mít všechny vybrané.
      if (ok && s.odznaky.length) {
        var have = (d.odznaky || '').split(' ');
        ok = s.odznaky.every(function (o) { return have.indexOf(o) !== -1; });
      }
      li.hidden = !ok;
      if (ok) shown++;
    });

    sortCards();
    var vis = cards.filter(function (li) { return !li.hidden; }).map(function (li) { return li.dataset.id; });
    document.dispatchEvent(new CustomEvent('hotely:filtr', { detail: { visible: vis } }));

    var nPanel = SKUPINY.reduce(function (n, g) { return n + s[g].length; }, 0);
    var aktivni = nPanel > 0 || !!text;
    count.textContent = 'Nalezeno ' + plural(shown);
    form.classList.toggle('has-filters', aktivni);
    // Na destinaci je část hotelů sbalená za „Zobrazit všechny" — při filtrování
    // je odkryjeme (stejně jako .is-filtering u hledání na /destinace).
    grid.classList.toggle('is-filtering', aktivni);
    if (bar && !naHotelech) bar.hidden = !aktivni && (!panel || panel.hidden);
    if (q) {
      var box = q.closest('.dest-search');
      if (box) box.classList.toggle('has-value', q.value.length > 0);
    }
    if (openN) openN.textContent = nPanel ? '(' + nPanel + ')' : '';
    if (openBtn) openBtn.classList.toggle('is-active', nPanel > 0);
    updateDds();
    updateNotes();
    empty.hidden = shown !== 0;
    grid.hidden = shown === 0;

    if (updateUrl) {
      var p = new URLSearchParams(location.search);
      ['q', 'razeni'].concat(SKUPINY).forEach(function (k) { p.delete(k); });
      if (q && q.value.trim()) p.set('q', q.value.trim());
      SKUPINY.forEach(function (g) { if (s[g].length) p.set(g, s[g].join(',')); });
      if (sort && sort.value !== 'destinace') p.set('razeni', sort.value);
      var qs = p.toString();
      try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } catch (e) {}
    }
  }

  // Upozornění destinace (pole filtr_poznamky) k vybraným možnostem — nad výsledky.
  function updateNotes() {
    if (!notes) return;
    var texty = [];
    chips.forEach(function (c) {
      if (pressed(c) && c.dataset.note && texty.indexOf(c.dataset.note) === -1) texty.push(c.dataset.note);
    });
    notes.innerHTML = '';
    texty.forEach(function (t) {
      var p = document.createElement('p');
      p.textContent = t;
      notes.appendChild(p);
    });
    notes.hidden = texty.length === 0;
  }

  function setChips(group, values) {
    chips.forEach(function (c) {
      if (c.dataset.group === group) c.setAttribute('aria-pressed', values.indexOf(c.dataset.value) !== -1 && !c.disabled ? 'true' : 'false');
    });
  }

  function readUrl() {
    var p = new URLSearchParams(location.search);
    if (q) q.value = p.get('q') || '';
    if (sort) {
      sort.value = p.get('razeni') || 'destinace';
      if (sort.value !== (p.get('razeni') || 'destinace')) sort.value = 'destinace';
    }
    SKUPINY.forEach(function (g) {
      var v = p.get(g);
      setChips(g, v ? v.split(',') : []);
    });
  }

  function reset() {
    form.reset();
    if (q) q.value = '';
    chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
    apply(true);
  }

  // Tlačítko „Filtr" (destinace/oblast): filtry se ukážou až po kliknutí.
  function setOpen(open) {
    if (!openBtn || !panel) return;
    panel.hidden = !open;
    openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    form.classList.toggle('is-open', open);
    if (bar) bar.hidden = !open && !form.classList.contains('has-filters');
  }
  if (openBtn) openBtn.addEventListener('click', function () { setOpen(panel.hidden); });

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      if (c.disabled) return;
      c.setAttribute('aria-pressed', pressed(c) ? 'false' : 'true');
      apply(true);
    });
  });
  if (sort) sort.addEventListener('change', function () { apply(true); });
  if (q) q.addEventListener('input', function () { apply(true); });
  // Křížek v poli hledání (stejné .dest-search jako na /destinace, /reference).
  var qClear = document.getElementById('hfQClear');
  if (qClear) qClear.addEventListener('click', function () { q.value = ''; apply(true); q.focus(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('reset', function (e) { e.preventDefault(); reset(); });
  document.getElementById('hfEmptyReset').addEventListener('click', function () {
    reset();
    try { form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); } catch (e) {}
  });

  // Rozbalovací tlačítka filtrů (<details>): popisek ukazuje výběr
  // (nic = název filtru, jedna volba = ta volba, víc = "Hvězdy (2)").
  // Počítá jen volby UVNITŘ okénka (kapsle pod ním mají stejnou skupinu odznaky).
  function updateDds() {
    dds.forEach(function (dd) {
      var on = Array.prototype.slice.call(dd.querySelectorAll('.hf-chip')).filter(pressed);
      var t = dd.querySelector('.hf-dd-text');
      t.textContent = on.length === 0 ? dd.dataset.label
        : on.length === 1 ? on[0].dataset.short
        : dd.dataset.label + ' (' + on.length + ')';
      dd.classList.toggle('is-active', on.length > 0);
    });
  }
  dds.forEach(function (dd) {
    dd.addEventListener('toggle', function () {
      if (dd.open) dds.forEach(function (o) { if (o !== dd) o.open = false; });
    });
  });
  document.addEventListener('click', function (e) {
    dds.forEach(function (dd) { if (dd.open && !dd.contains(e.target)) dd.open = false; });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    dds.forEach(function (dd) {
      if (dd.open) { dd.open = false; dd.querySelector('summary').focus(); }
    });
  });

  readUrl();
  apply(false);
  // Odkaz s filtrem (např. z mailingu) → filtry rovnou otevřené.
  if (openBtn && form.classList.contains('has-filters')) setOpen(true);
})();
