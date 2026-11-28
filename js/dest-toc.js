/* Snail Travel — rozcestník (sticky kotevní navigace) na detailu destinace.
   Vykreslený seznam odkazů (src/components/Rozcestnik.astro) sestavuje na
   serveru [slug].astro z toho, co destinace v obsahu má. Tenhle skript:

   1) doladí seznam za běhu — odstraní odkaz na sekci "Reference", pokud se
      sama skryla (js/dest-references.js nastaví section.hidden, když pro
      danou destinaci nejsou žádné citace);
   2) změří skutečnou výšku pevné hlavičky a nastaví CSS proměnné --header-h
      a --dest-scroll-offset (ta jde do scroll-margin-top sekcí, aby nadpis
      po kliknutí na kotvu neskončil schovaný pod hlavičkou + rozcestníkem);
   3) zvýrazňuje aktivní sekci podle polohy scrollu (scrollspy) přes
      IntersectionObserver — bez scroll listeneru.

   Musí běžet AŽ PO js/dest-references.js (pořadí <script> tagů v
   layouts/Base.astro), jinak by ještě neviděl případné section.hidden. */
(function () {
  'use strict';

  var toc = document.getElementById('destToc');
  if (!toc) return;

  var header = document.getElementById('header');

  function headerHeight() {
    return header ? header.offsetHeight : 84;
  }

  // Spodní hrana rozcestníku při přilepení: hlavička + mezera nad kapslí
  // (CSS --dest-toc-gap, viz destinace-detail.css) + výška kapsle.
  function tocBottom() {
    var gap = parseFloat(getComputedStyle(toc).getPropertyValue('--dest-toc-gap')) || 0;
    return headerHeight() + gap + toc.offsetHeight;
  }

  function updateOffsets() {
    document.documentElement.style.setProperty('--header-h', headerHeight() + 'px');
    var offset = tocBottom() + 16;
    document.documentElement.style.setProperty('--dest-scroll-offset', offset + 'px');
  }

  // 1) Odeber odkazy na sekce, které na stránce chybí nebo se za běhu skryly.
  // Klik neřešíme jako běžnou navigaci na `#id` — layout má <base href> kvůli
  // GitHub Pages podadresáři (viz Base.astro/astro.config.mjs) a s ním se
  // "holý" fragment odkaz vždy přepočítá vůči base URL (kořeni webu), ne
  // vůči aktuální stránce. Bez preventDefault by tak klik na rozcestník
  // odkud­koli mimo homepage skočil na homepage, ne na sekci téhle stránky.
  var links = Array.prototype.slice.call(toc.querySelectorAll('[data-toc-link]'));
  var activeLinks = [];
  links.forEach(function (link) {
    var id = link.dataset.target;
    var section = id ? document.getElementById(id) : null;
    if (!section || section.hidden) {
      link.remove();
    } else {
      activeLinks.push(link);
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var top = section.getBoundingClientRect().top + window.scrollY - (tocBottom() + 16);
        window.scrollTo({ top: top, behavior: 'smooth' });
        // Nikdy jen "#" + id — <base href> (viz komentář výš) by ten
        // relativní fragment přepočítal vůči kořeni webu a URL by v adresním
        // řádku ukázala "/#id" místo skutečné cesty téhle stránky.
        if (history.pushState) history.pushState(null, '', location.pathname + location.search + '#' + id);
      });
    }
  });

  // Rozcestník s jednou položkou (nebo žádnou) nemá smysl zobrazovat.
  if (activeLinks.length < 2) {
    toc.hidden = true;
    return;
  }

  updateOffsets();
  window.addEventListener('resize', updateOffsets);
  window.addEventListener('load', updateOffsets);
  // Hlavička může ještě chvíli po prvním výpočtu změnit výšku (načtení
  // webfontů, layout shift) — ResizeObserver na header i na samotný
  // rozcestník to doladí bez nutnosti resize okna.
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(updateOffsets);
    if (header) ro.observe(header);
    ro.observe(toc);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateOffsets);
  }

  // 2) Scrollspy — zvýrazní odkaz sekce, která právě prochází pásem těsně
  // pod hlavičkou + rozcestníkem. Observer se znovu sestaví, kdykoli se
  // změří jiná výška hlavičky (viz updateOffsets/ResizeObserver výše), aby
  // pásmo zůstalo přesné i po dozvednutí webfontů.
  var spy = null;
  function rebuildSpy() {
    if (!('IntersectionObserver' in window)) return;
    if (spy) spy.disconnect();
    var topMargin = tocBottom() + 10;
    spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          activeLinks.forEach(function (link) {
            link.classList.toggle('is-active', link.dataset.target === id);
          });
          syncHash(id);
        });
      },
      { rootMargin: '-' + topMargin + 'px 0px -65% 0px', threshold: 0 }
    );
    activeLinks.forEach(function (link) {
      var section = document.getElementById(link.dataset.target);
      if (section) spy.observe(section);
    });
  }

  // 3) Sekce Zájezdy má vlastní adresu: při doscrollování na ni se do URL
  // doplní #zajezdy (a při odjetí jinam zase zmizí), aby šla zkopírovat a
  // poslat v mailingu — Krystof, 28. 11. 2026. replaceState, ne pushState:
  // scrollování nemá plnit historii tlačítka Zpět.
  var HASH_SEKCE = ['zajezdy'];
  var drzet = false; // true během dorovnávání po příchodu z odkazu s kotvou (bod 4)
  // Kotvu mažeme až poté, co člověk sám pohne stránkou — jinak by ji
  // smazalo dorovnávání při načítání (a odkaz z mailu by o ni přišel).
  var interakce = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
    window.addEventListener(ev, function () { interakce = true; drzet = false; }, { once: true, passive: true });
  });
  function syncHash(id) {
    if (!history.replaceState || drzet) return;
    var want = HASH_SEKCE.indexOf(id) !== -1 ? '#' + id : '';
    var cur = location.hash;
    if (want === cur) return;
    // Jinou kotvu (např. z kliknutí na rozcestník) neruš — mažeme jen tu svou.
    if (!want && (!interakce || HASH_SEKCE.indexOf(cur.slice(1)) === -1)) return;
    history.replaceState(null, '', location.pathname + location.search + want);
  }

  // 4) Příchod z odkazu s kotvou (např. mail → …/madeira/#zajezdy): prohlížeč
  // skočí na sekci hned, ale pak se stránka ještě dorovná (webfonty, obrázky,
  // výška hlavičky) a sekce by uhnula. Proto po načtení dorovnat ještě jednou.
  var cil = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (cil && !cil.hidden) {
    var naCil = function () {
      var top = cil.getBoundingClientRect().top + window.scrollY - (tocBottom() + 16);
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    };
    // Stránka nad sekcí ještě roste (líně načítané obrázky, reference,
    // počasí…), takže sekci držíme na místě, dokud se výška dokumentu mění —
    // do 2,5 s po načtení a jen dokud uživatel sám nezačne scrollovat/klikat.
    drzet = true;
    window.addEventListener('load', function () { setTimeout(function () { drzet = false; }, 2500); });
    var hlidej = function () { if (drzet) naCil(); };
    naCil();
    window.addEventListener('load', hlidej);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(hlidej);
    if ('ResizeObserver' in window) new ResizeObserver(hlidej).observe(document.body);
  }

  rebuildSpy();
  window.addEventListener('resize', rebuildSpy);
  if ('ResizeObserver' in window) {
    var roSpy = new ResizeObserver(rebuildSpy);
    if (header) roSpy.observe(header);
  }
})();
