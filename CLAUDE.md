# Snail Travel — web (Astro)

Exkluzivní česká luxusní cestovní agentura. **Aktivní web je Astro projekt v `web/`.**
Root repa navíc obsahuje starý statický prototyp (`index.html`, `destinace.html`,
`reference.html`, `o-nas.html`, `css/`, `js/`, `assets/`) — ten se **od srpna 2026
dál nevyvíjí**, jede se výhradně v Astru. Prototyp zůstává v repu jako designová
reference (vizuál a CSS proměnné se do Astra přenesly 1:1) a jako zdroj, ze kterého
se część obsahu migrovala do content kolekce. Neopravovat bugy ve statickém webu,
pokud o to uživatel výslovně nepožádá — každá běžná úprava jde do `web/`.

## Stack & spuštění

- **Astro** (`web/`), obsahové kolekce v Markdownu, žádný server na produkci —
  build je čistá statika (`web/dist/`).
- Poprvé: `cd web && npm install`. Pokud `npm install` spadne na
  `EACCES`/`EEXIST` v `~/.npm/_cacache` (poškozená globální cache, stávalo se),
  obejít přes `npm install --cache /tmp/npm-cache-<neco>`.
- Dev server: `cd web && npm run dev` → http://localhost:4321 (port 4321 je
  Astro default, ne 4137 jako u starého statického webu).
- Produkční build: `cd web && npm run build` → `web/dist/`. `npm run preview`
  pro lokální náhled buildu.
- **Nasazení**: GitHub Pages, branch `gh-pages`, `source.path = /` (ověřeno přes
  `gh api repos/KrystofPiknerCodes/snail-travel-/pages`), živé na
  `https://krystofpiknercodes.github.io/snail-travel-/`. `astro.config.mjs` čte
  `SITE_BASE` z env (prázdné = `/` pro dev/lokální build; při GH Pages podadresáři
  se nastaví na `/snail-travel-/`), aby Vite/Astro správně prefixovaly assety (např.
  dynamické importy Leafletu v `MapaMista.astro`).
  **Postup ručního nasazení** (ověřeno 30.8.2026, žádný skript v repu zatím není):
  1. `cd web && MSYS_NO_PATHCONV=1 SITE_BASE=/snail-travel-/ npm run build` — v
     Git Bash na Windows **je nutné** `MSYS_NO_PATHCONV=1`, jinak MSYS automaticky
     přepíše `/snail-travel-/` na Windows cestu (`/C:/Program Files/Git/snail-travel-/`)
     a `<base href>` v buildu vyjde rozbité — ověřit `grep '<base' web/dist/index.html`
     ukazuje čistě `/snail-travel-/`, než se nasadí dál.
  2. `git worktree add ../snail-travel-ghp origin/gh-pages && cd ../snail-travel-ghp
     && git checkout -B gh-pages origin/gh-pages` (samostatný worktree, ať se
     nekříží s prací na `main`).
  3. Smazat vše kromě `.git` ve worktree, zkopírovat tam čerstvý `web/dist/`.
     **`.nojekyll` NENÍ součástí Astro buildu** (v `web/public/` neexistuje) —
     ověřeno 12.9.2026, dřívější poznámka že "build ho už obsahuje" byla
     mylná. Po zkopírování `dist/` je potřeba `touch .nojekyll` ve worktree
     ručně, jinak GitHub Pages přežene Jekyllem a ignoruje složky se
     podtržítkem (`_astro/`) — assety pak na živém webu chybí.
  4. `git add -A && git commit -m "Deploy: sync gh-pages s aktuálním Astro buildem
     (main @ <sha)" && git push origin gh-pages`.
  5. Uklidit worktree (`git worktree remove ../snail-travel-ghp`) — na Windows se
     někdy trefí do `Permission denied`/`Device or resource busy` (soubor krátce
     drženej AV/indexerem), stačí to za pár vteřin zopakovat.
  6. GH Pages rebuild trvá řádově sekundy až nižší desítky sekund — ověřit
     `curl -s https://krystofpiknercodes.github.io/snail-travel-/ | grep ...`
     na něco, co se právě změnilo.
- **Cache-busting** stejným principem jako dřív u statiky — query `?v=` na
  `<link>`/`<script>` v `web/src/layouts/Base.astro` (`style.css`, `main.js`,
  `search-index.js`, `header-search.js`, `popup.js`, `ref-quotes.js`,
  `dest-references.js`, `dest-toc.js`) a navíc ve `web/src/pages/destinace/index.astro`
  (`ref-counts.js`, `dest-refs.js`, `destinations.js`, `globe.js`). **Při změně
  souboru v `web/public/css` nebo `web/public/js` zvýšit jeho `?v=` na místě, kde
  se importuje** — Astro `public/` se servíruje beze změny, prohlížeč jinak drží cache.
  Zvyšovat verzi až PO úpravě obsahu souboru, ne dopředu.
- Externí knihovny: D3 v7 + topojson-client v3 + `world-atlas@2/countries-110m.json`
  z CDN (jen na `/destinace`, glóbus), Leaflet z npm (`MapaMista.astro`, mapa
  polohy na detailu destinace/oblasti/hotelu — vědomě ne Google Maps/CDN, kvůli
  klíči/ceně/cookies).

## Architektura Astro webu

- **`web/src/layouts/Base.astro`** — jediná sdílená hlavička/patička/`<head>` pro
  všechny stránky (na rozdíl od statického prototypu, kde se `.nav`/`.mobile-nav`/
  `.footer-nav` kopírovaly do každého HTML ručně). Nav má teď 6 položek včetně
  **Golf** — externí odkaz na `https://www.snailtravelgolf.cz/` (samostatný web,
  cílevědomě neslučovat, viz `PLAN.md`).
- **Stránky** (`web/src/pages/`): `index.astro` (homepage), `o-nas.astro`,
  `reference.astro`, `filozofie.astro` („Proč Snail Travel?“ — text 1:1 ze
  starého webu snailtravel.cz/proc-snail-travel, tlačítko z O nás + odkaz v patičce),
  `destinace/index.astro` (přehled + glóbus + mřížka zemí),
  `destinace/[...slug].astro` (JEDNA šablona pro celý strom Destinace/Oblast/Hotel,
  libovolně hluboké URL přes `getStaticPaths`).
- **Obsahové kolekce** (`web/src/content.config.ts`, Zod schéma — čti komentáře
  přímo v souboru, jsou obsáhlé a aktuální):
  - `destinace` (`web/src/content/destinace/*.md`) — `typ: 'destinace' | 'oblast'`
    řídí, kterou variantu šablony `[...slug].astro` vykreslí. Hierarchie kontinent
    → země → oblast (např. Destinace/Evropa/Madeira/Funchal) jde přes pole
    `nadrazena` (slug rodiče), procházené `web/src/lib/hierarchie.ts` do libovolné
    hloubky. `nadrazena` může být i jen volný text bez vazby (např. Madeira →
    "Portugalsko", žádný `portugalsko.md` neexistuje) — pak routing/breadcrumb
    na něm zastaví, to je záměr, ne mezera.
  - `hotel` (`web/src/content/hotel/*.md`) — vlastní kolekce (ne pole uvnitř
    destinace), vazba na rodiče stejným polem `nadrazena` (slug oblasti, nebo
    přímo destinace, když oblast neexistuje).
  - `vybrana: boolean` na destinaci = přenesené `li.is-featured` ze starého
    `destinace.html`. Řídí JEN prioritu ve výpisu na `/destinace` (viz níže),
    žádný jiný vliv na obsah stránky destinace samotné.
  - Chybějící/needitovaný obsah se neschovává — nepovinná pole bez hodnoty
    ukážou v šabloně placeholder „⚠ Doplnit od klienta"; pole `chybi` na
    destinaci je explicitní seznam toho, co ještě dodat.
- **Sdílené komponenty**: `Rozcestnik.astro` (sticky kotevní nav na detailu
  destinace, sestavená ze sekcí, co daná destinace reálně má), `MapaMista.astro`
  (Leaflet mapa s jedním špendlíkem — poloha TOHO KONKRÉTNÍHO místa, ne shluk
  hotelů v okolí; použitá na destinaci, oblasti i hotelu, vykreslí se jen když
  má dané místo vyplněné souřadnice — `mapa` u destinace/oblasti, `poloha` u
  hotelu). Nahradila starší `MapaOblasti.astro` (zobrazovala všechny hotely
  destinace najednou) — rozhodnutí Krystof, září 2026. `HotelCard.astro`
  (karta hotelu — stejná komponenta pro výpis pod oblastí/destinací i pro
  novou sekci "Hotely v okolí" na kartě hotelu, listopad 2026).
- **"Hotely v okolí" a "Poptat hotel"** (karta hotelu, listopad 2026,
  `[...slug].astro` + `web/src/lib/hierarchie.ts`): `hotelyVOkoli()` najde
  nejbližší hotely podle GPS (`poloha`, haversine) **napříč celou kolekcí**
  hotelů, ne jen v rámci stejné destinace/oblasti — Krystofovo zadání
  "ber podle gps lokace tech ostatních hotelu a dáš ty co jsou blízko".
  Golfová hřiště v okolí (z Calheta Beach PDF) záměrně NEřešeno zde — podle
  Krystofa patří spíš na `snailtravelgolf.cz`. Tlačítko "Poptat hotel" otevře e-mail Báře s předmětem
  (hotel + místo) a osnovou poptávky, vedle je "Zavolat Báře". **Kontaktní
  formulář byl 28. 11. 2026 zrušen** (klientka: chodily poptávky „jen tak“,
  chce osobní kontakt se skutečným člověkem) — sekce `#kontakt` na homepage
  má místo něj fotky týmu + Zavolat / Napsat e-mail. Formulář nevracet.
- **Styly**: `web/public/css/style.css` (design system — CSS proměnné, hlavička/
  patička, `.country-grid`, atd. — historicky 1:1 kopie root `css/style.css`, dnes
  už se vyvíjí nezávisle, root kopii needitovat) + `web/public/css/destinace-detail.css`
  (jen komponenty specifické pro detail destinace — galerie, karty hotelů, počasí).
- **JS** (`web/public/js/`): stejný princip jako dřív u statiky — vanilla JS,
  žádný framework na klientu. Nové oproti statice: `dest-hero-slider.js` (crossfade
  fotogalerie na detailu), `dest-hotel-scroller.js` (horizontální scroller karet
  oblastí/hotelů, Black Tomato styl, stejný princip jako `#destSlider` na
  homepage), `dest-toc.js` (doladí rozcestník za běhu — skryje odkaz na sekci,
  co se sama schovala, např. Reference bez citací).

## Design

- Směr: světlý editorial + cinematic video hero (reference Rolex + Reschio). Jazyk: **čeština**.
- Brand zlatá z loga: `--gold: #BD9A45`, `--gold-deep: #927233`, `--gold-soft: #D8BE7E`.
- Fonty: Playfair Display (nadpisy), Cormorant Garamond (lead), Inter (text),
  Cinzel jen na třech místech (`.brand-name` v hlavičce, `.hero-title`, citát `.quote` na homepage — Krystof 28. 11. 2026) — jinam ho
  nešířit ([Cinzel decision paměť](../../../.claude/projects/-Users-krystof-Desktop-Claude-Code/memory/typography-cinzel-decision.md) obsahuje odůvodnění).
- Logo: `web/public/assets/logo-mark.png` (ulita, hlavička), `logo-full.png`
  (ulita + nápis, patička). Zdroj klientův GIF, pokud dorazí vektor, nahradit.
- **Výběr fotek** (rozhodnutí Krystof, září 2026): napříč webem preferovat
  **světlé** fotky, ideálně výhledy na moře a krajinu — ne tmavé snímky.
  Fotky konkrétních hotelů (interiér, bazén, pokoj u karty hotelu) jsou
  výjimka, tam dává smysl hotelový záběr — jinde (hero destinace, galerie
  destinace/oblasti) se hotelovým pohledům radši vyhnout ve prospěch
  přírody/pobřeží.
- **Inspirace** (Krystof, listopad 2026): `docs/inspirace/design-md/` je sbírka
  84 DESIGN.md rozborů známých webů (awesome-design-md) — při navrhování nových
  sekcí/komponent do ní nahlédnout pro nápady (doporučený výběr v
  `docs/inspirace/README.md`), ale přebírat jen principy, ne barvy/fonty/identitu
  cizí značky. Pravidla v téhle sekci mají vždy přednost.
- **Piktogramy** (Krystof, listopad 2026): vlastní sada tenkých linkových ikon
  s animací při najetí — `web/src/ikony/linka.js` (mřížka 24×24, linka 1.5 se
  stejnou tloušťkou v každé velikosti díky `.ki-line`, jemná výplň 14 % currentColor,
  barva = currentColor z CSS). Krystof chtěl „jemné tenké jako původní, ale s animacemi“;
  plné vrstvené ikony Kubai Icons zkoušel a byly mu moc těžké. Pohyb pohání runtime
  z npm `kubai-icons` (animate/bindTrigger), proto mají ikony jeho formát
  `{ name, markup, target, draw }`. V Astru `<Ikona name="…" size={…} />`
  (`src/components/Ikona.astro`, SSR), v JS z `public/` zástupce
  `<i data-kubai="…" data-size="…">`, který nahradí `src/scripts/ikony.ts`. Hover
  spouští nejbližší předek s `data-kubai-trigger` (karta, tlačítko). Nová ikona =
  nakreslit ji do `linka.js` stejným stylem. Nemíchat s jinými SVG ikonami.
- **`.country-grid` (mřížka zemí na `/destinace` a v seznamu oblastí/hotelů)**:
  dlaždice mají jednotnou velikost (`minmax(200px,1fr)`, `aspect-ratio: 4/5`).
  `li.is-featured` dřív dostávalo `grid-column: span 2` (dvojnásobná šířka) —
  to se **zrušilo** (srpen 2026), protože s proměnlivým počtem featured karet na
  kontinent dělalo nesymetrický poslední řádek. Featured teď mají jen trvalý
  jemný zlatý rámeček (`box-shadow`), stejnou velikost jako ostatní. Nepřidávat
  zpátky rozšiřování šířky bez přepočtu, kolik featured karet na kontinent smí
  být, aby řádky vycházely rovně.
- **Sbalování dlouhých seznamů zemí** (`/destinace`, `web/src/pages/destinace/index.astro`):
  na kontinent se rovnou ukáže jen `VIDITELNYCH = 6` destinací (řazeno `vybrana`
  první, pak abecedně), zbytek za tlačítkem „Zobrazit všechny destinace v/ve
  <kontinent> (N)" (`.country-grid-toggle`, logika v `web/public/js/destinations.js`).
  Aktivní hledání (`.is-filtering`) odkryje i sbalené položky, ať je najde fulltext.

## Co web reálně prodává (z dat, ne z dojmu)

Rozbor 221 reálných klientských referencí (2011–2026, `docs/analyza-klienti.md` a
`web/public/js/references-data.js`) říká něco jiného, než co web historicky vypichoval:

- **Madeira 57 · Turecko 25 · Azory 14 · Maledivy 14 · Mauritius 13 · Itálie 12 · Portugalsko 11.**
  Naopak Seychely 4, Bali 3 — takže vlajkové destinace homepage slideru byly
  fakticky okrajový byznys. Madeira dostala svou plnou content-kolekci
  (destinace → Funchal atd. → hotely) přesně proto, že tam je jádro byznysu.
- 30 % referencí zmiňuje průvodce/doprovod, 26 % skupinový zájezd, 15 % golf
  (nejvíc Turecko, Mauritius, Kanáry).
- Reference jsou samovýběr (skupinový zájezd vygeneruje víc ohlasů než jedna
  individuální cesta) — poměr 57:4 (Madeira:Seychely) tím ale vysvětlit nejde.

Viz i [snailtravel-real-business-mix.md paměť] a [snailtravel-web-je-vizitka.md
paměť] — Krystofovo rozhodnutí: web má budovat důvěru, ne konvertovat, nenavrhovat
booking/SEO mechaniky bez vyžádání.

## Firma — fakta pro `o-nas`

Založena **1998**, butiková CK, „kvalita před kvantitou". Snail Travel International
a.s., Veleslavínova 6, 110 00 Praha 1. Tým (5 lidí, bez rolí — klient je zatím
neuvedl), na webu abecedně: Bára Blaschke, Jitka Weiss, Kristina Králová, Marcela
Hynštová, Pavla Piknerová. Kontaktní karta na webu (`popup.js`) je Bára Blaschke
(interní e-mail/login `barbora@snailtravel.cz` zůstává beze změny — **jde jen o
zobrazované jméno**, klient si přeje familiární tón „Bára" místo „Barbora"),
`+420 602 552 624` — reálné údaje, na rozdíl od placeholderů v patičce/kontaktu
(`cesty@snailtravel.cz`, `+420 000 000 000`). Citáty v `references-data.js`/
`ref-quotes.js` jsou reálné citace klientů a psali "Barbora" — needitovat je.

## Generovaná data — POZOR, teď rozjeté jen na root, ne na `web/`

`tools/gen-refs.py` a `tools/gen-search-index.py` pořád píšou výstup do root
`js/` (`js/ref-counts.js`, `js/ref-quotes.js`, `js/search-index.js`), NE do
`web/public/js/`. `web/public/js/ref-counts.js` atd. jsou dnes ručně zkopírované
snapshoty. Než se skripty přepíšou, aby uměly psát rovnou do `web/public/js/`
(nebo se dvojice cest sjednotí), **po spuštění generátoru ručně zkopírovat výstup
do `web/public/js/` a zvýšit `?v=` v `Base.astro`/`destinace/index.astro`.**
`tools/gen-search-index.py` navíc pořád parsuje stará root HTML (`destinace.html`,
`index.html`) jako zdroj pravdy — to už neodpovídá obsahu v `web/src/content/`
(nové země/oblasti/hotely přidané jen do content kolekce se do indexu nedostanou).
Migrace `tools/gen-destinace-md.py` a `tools/gen-seychely-md.py` už cílí na `web/`
správně — je to jen `gen-refs.py`/`gen-search-index.py`, co zůstaly pozadu.

## Stav / TODO

- [ ] Přepsat `tools/gen-refs.py` a `tools/gen-search-index.py`, ať píšou (i)
      čtou přímo `web/` — viz sekce výše.
- [x] Role/pozice členů týmu na `o-nas.astro` doplněny.
- [x] Skupinová fotka týmu v sekci O nás (Kristýnin požadavek 27.8.2026 — chce
      ukázat „normální lidi", zvýšit důvěryhodnost) — fotka od klienta dodána
      26.11.2026 (`assets/team/team-group.jpg`, tým na golfovém turnaji).
- [ ] Nahradit stockové fotky destinací fotkami z vlastních zájezdů klienta.
- [ ] Sehnat fotku do dlaždice Formule 1 v sekci Zážitky s poměrem stran
      blízkým 3:2 — `assets/zaz-f1.jpg` (1600×877) na to nesedí, dočasně má
      `data-fit="cover"` v `index.astro` (mírné oříznutí místo celé fotky) —
      po výměně ten atribut odstranit. `assets/zaz-golf.jpg`, `zaz-poznavani.jpg`,
      `zaz-svatby.jpg` a `zaz-wellness.jpg` jsou dnes reálné klientovy fotky
      (25.11.2026) místo stocku — žádná z nich není přesně 3:2, všechny čtyři
      proto mají `data-fit="cover"` v `index.astro` (Krystofovo zadání
      "roztáhni, ať nejsou prázdné okraje") — neodstraňovat bez nové fotky
      přesně 3:2.
- [ ] Doplnit tvrdé signály existence (pojištění proti úpadku, IČO, počet
      klientů) na `o-nas.astro`.
- [ ] Rozšířit content kolekci o další destinace/oblasti/hotely — vzor hotový
      u Madeiry (Destinace → Funchal/Encumeada/Calheta/Santo da Serra → hotely)
      a Seychel (ostrovy jako `oblast`) a Botswany (golf pole). Zbytek zemí
      z migrace (viz `tools/gen-destinace-md.py`) má zatím jen základní záznam
      bez hlubší hierarchie/hotelů.
- [x] Kontaktní formulář zrušen (28. 11. 2026), nahrazen osobním kontaktem.
- [ ] Finální hero video od klienta → přepsat `web/public/assets/hero.mp4`
      (a zvýšit `?v=`). Zvážit kompresi.
- [ ] Naskriptovat nasazení na `gh-pages` branch (postup zdokumentovaný výše
      v sekci Nasazení, 30.8.2026, ale pořád se dělá ručně krok za krokem).
- [ ] Golf web (`snailtravelgolf.cz`) je live a odkazovaný z hlavičky/patičky —
      ověřit, jestli má/potřebuje vlastní systém obsahu, nebo je to zatím
      samostatný statický web mimo tohle repo.

## Poznámky

- Vše respektuje `prefers-reduced-motion`.
- Root statický prototyp (`index.html` atd.) se needituje kvůli běžným úpravám;
  pokud v něm přece jen bude potřeba něco změnit (např. má sloužit jako referenční
  archiv živého webu), řešit to explicitně a odděleně od práce na `web/`.
