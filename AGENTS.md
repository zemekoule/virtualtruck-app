<!-- AGENTS-GENERATED-START -->

# VirtualTruck App

Web a API pro jízdy v Euro Truck Simulator 2 (ETS2) a American Truck Simulator
(ATS). [README](README.md) popisuje instalaci, HTTP rozhraní a vydání.
Tento repozitář lze otevřít samostatně. Producentem telemetrie je
[VirtualTruck Plugin](https://github.com/zemekoule/virtualtruck-plugin).
Při změně kontraktu uveď požadavky na plugin, i když jeho klon nemáš k dispozici.

## Orientace podle úkolu

| Úkol | Kde začít |
| --- | --- |
| Přihlášení, účty, dvoufázové ověření | [Cesty API](api/routes/api.php), `api/app/Actions/Fortify/`, `api/app/Http/Controllers/` |
| Příjem pluginu a sekvence | [IngestController](api/app/Http/Controllers/IngestController.php), [RawData](api/app/Ingest/RawData.php) |
| Zakázky, jízdy, tankování | [JobComputation](api/app/Telemetry/JobComputation.php), [JobBuilder](api/app/Telemetry/JobBuilder.php), [TankPrices](api/app/Telemetry/TankPrices.php) |
| Import savu | [SaveImportController](api/app/Http/Controllers/SaveImportController.php), `api/app/Save/`, [deníky](docs/save-job-logs.md) |
| Výstup API a typy webu | [GameDataController](api/app/Http/Controllers/GameDataController.php), [api.ts](web/src/api.ts), [types.ts](web/src/types.ts) |
| UI a trasy | [main.tsx](web/src/main.tsx), [App.tsx](web/src/App.tsx), [navigace](web/src/nav.ts), `web/src/pages/` |
| Číselníky a mapa | [Jména](docs/names.md), [mapa](docs/map.md), `names/`, `tools/` |
| Schéma, kontroly a nasazení | `api/database/migrations/`, `api/tests/Feature/`, `.github/workflows/` |

## Vývoj a rychlá kontrola

Používej Docker Compose z kořene repozitáře. [Compose](compose.yaml)
spouští PHP 8.5 s Laravel 13, MariaDB 11.4 a web v Node 24.
Závislosti určují `api/composer.lock` a `web/package-lock.json`.
Při prvním nastavení dodrž pořadí v části „Lokální vývoj“ v README.
Nejdřív ověř submodul a patch, místní konfiguraci a cílovou databázi.
Nečti ani nezveřejňuj tajné hodnoty. Nepřepisuj existující konfiguraci.

| Příkaz z kořene aplikace | Kdy jej použít |
| --- | --- |
| `docker compose run --rm api composer install` | Připravené lokální prostředí, instalace PHP závislostí |
| `docker compose run --rm web npm ci` | Při prvním vývoji a po změně lockfilu v kontejneru webu |
| `docker compose up -d` | Spuštění připravené sestavy |
| `docker compose run --rm api php artisan test` | PHPUnit, pro testy importu je v obrazu CLI `decrypt_truck` |
| `docker compose run --rm api vendor/bin/pint --test` | Formát PHP bez oprav |
| `docker compose run --rm api vendor/bin/phpstan analyse --memory-limit=1G` | Larastan na úrovni max |
| `docker compose run --rm api composer audit` | Síťová kontrola PHP závislostí |
| `docker compose run --rm web npx tsc` | Typy webu po instalaci lokálních závislostí |
| `docker compose run --rm web npm run build` | TypeScript a Vite s připraveným mapovým submodulem |

Pro session otevři `http://localhost:5180`. Vite posílá `/api` na službu API.
Samostatné API je na portu 8100. Build ověř v kontejneru `web`, který má
vlastní závislosti pro Linux. Hostitelská verze MapLibre se může lišit.

[CI](.github/workflows/ci.yml) na PR, na `main` a každý týden testuje API
na MariaDB. [PHPUnit](api/phpunit.xml) lokálně přednastavuje SQLite v paměti.
Při změně SQL ověř MariaDB. CI webu používá `npm ci`, `npm audit --omit=dev --audit-level=high`,
`npx tsc`, aplikaci patche a `npx vite build` v `web/`. Samostatný testovací
ani lint skript webu v [package.json](web/package.json) není. U změn UI
doplň kontrolu dotčených obrazovek v obou hrách.

## API a databáze

- Dodrž `declare(strict_types=1)`, [Pint](api/pint.json) a [PHPStan](api/phpstan.neon).
  Vstupy ověř v Laravelu. Pro hru používej [Game](api/app/Enums/Game.php)
  a pro druh souboru [DataFile](api/app/Enums/DataFile.php).
- Sanctum s oprávněním `ingest` slouží pluginu. Čtení dat, správa tokenů
  a import savu vyžadují session `auth:web`. Zachovej oddělení oprávnění,
  ochranu CSRF a filtr uživatele i hry včetně dílčích dotazů.
- `GET /api/ingest/{game}/{file}` vrací `last_seq`. POST přijímá JSON
  s `seq` prvního řádku od jedničky a seznamem `lines` o nejvýše 1 000 položkách.
  Pořadí je samostatné pro uživatele, hru a každý ze souborů `events` a `trace`.
- `wall` je celé číslo v sekundách. Událost vyžaduje `type`. Validace v `RawData`
  připouští chybějící klíč `game_time` i hodnotu `null`. `JobBuilder` a `TankPrices`
  ale čtou klíč přímo z uloženého JSON. Při testování výpočtů ověř oba případy
  zvlášť. Zachovej výjimky pro prázdné řetězce a mezery
  v [bootstrapu](api/bootstrap/app.php). Validace obálky neověřuje veškeré atributy SDK.
- Shodný překryv se přeskočí. Mezera nebo rozdílný řádek pod stejným číslem
  vrací 409 a `last_seq`. Ověř opakování po ztrátě odpovědi. Neopravuj
  nesoulad mazáním historie. Ruční `ingest:import` načítá úplné řádky od
  poslední sekvence, výpočet zakázek má samostatný příkaz `jobs:compute`.
- Do `game_events` a `trace_points` se ukládají data podle
  `(user_id, game, seq)`. U `game_jobs` a `drives` je klíčem `(user_id, game, id)`.
  Nezaměňuj ID za globálně unikátní údaj. ID pluginu může vycházet ze sekundy zahájení.

## Výpočet jízdy a času

Po uložení dávky odloží `IngestController` výpočet až za odpověď.
`JobComputation::run` zamyká uživatele a hru a zpracovává přírůstky.
Zachovej návaznost `job_state`, `tank_state` a sekvencí v `job_computations`.
Události předbíhající stopu se znovu zpracují. Porovnej výsledek po dávkách
s výpočtem nad celým syntetickým vstupem. `jobs:compute --fresh` odstraňuje
a přepočítává odvozená data všech uživatelů a her. Nespouštěj jej při průzkumu.

- `JobBuilder::jobs` spojuje konfigurace a koncové události. Zachovej
  podporu starších záznamů bez ID, přerušení WoT, rozjeté jízdy i jízdy
  mimo zakázky.
- Pro stav `delivered` počítá `computeJob` zaokrouhlené `km` z `distance.km`.
  Jen když tento klíč chybí, použije `planned_distance.km`. Pokud chybí oba
  klíče nebo má `distance.km` hodnotu `null`, výsledkem je nula.
  U ostatních stavů je `km` vždy `null`. Ujetou vzdálenost
  `telemetry.trace.driven_km` počítá `JobBuilder` zvlášť z rozdílů hodnot
  `odometer` mezi body stopy. `withKm` vynechá body během pozastavení
  i rozdíl přes pauzu zakázky. Při návratu herního času po načtení savu
  odstraní pozdější body a vrátí součet k poslednímu ponechanému bodu.
  Výměnu vozu během zakázky výpočet zvlášť neošetřuje. Bez bodů je
  celé `telemetry.trace` rovno `null`.
- Telemetrická pole podkládej SDK. Nedoplňuj údaje založené na neověřených
  předpokladech, třeba den v týdnu z `game.time`. Odvozené metriky dokumentuj
  jako výpočty. `wall` ukládej v UTC, `game_time` jsou herní minuty.
  Význam `delivery.time` závisí na události, druhu zakázky a WoT.
- `TankPrices::add` odhaduje tankování z nárůstu paliva, tachometru, času
  a polohy vůči čerpadlu. Ověř rozdělení tankování mezi dávky, ceny v garáži,
  chybějící definice a skok času po načtení savu.
- Pro autobus pochází konečná spokojenost z `bus_job.completed` →
  `passenger.satisfaction` → `telemetry.bus.satisfaction`. Kanál průběžného
  průměru v SDK 1.17 plugin 3.1.0 neodebírá. [Pravidla spokojenosti](docs/bus-satisfaction.md)
  jsou z definic hry. Neodhaduj z nich chybějící telemetrii.
- Od pluginu 3.1.0 existuje `bus_job.cancelled`. Ruční zrušení platí
  pro rozpracované či pozastavené autobusy a WoT, včetně starších dat.
  Ověř `CancellationController` a `canCancelByHand` společně.

## Import savu přes Nastavení

`POST /api/games/{game}/save` přijímá soubor `save` do 20 MiB. Controller
čeká na výpočet telemetrie. [SaveFile](api/app/Save/SaveFile.php) volá
`decrypt_truck` a kontroluje `SiiNunit`. Odliš chybu nástroje od neplatného
souboru (422). Při změně dekodéru porovnej verze v CI a obou Dockerfile
a kompatibilitu s knihovnou v [plánovači](https://github.com/zemekoule/virtualtruck-planner).

- [SaveImport](api/app/Save/SaveImport.php) čte `delivery_log_entry`,
  `car_job_log_entry` a depa. Autobusový deník zatím vynechává.
  `checkGame` odmítne většinu neznámých měst. Prázdný seznam ani shoda
  přesně poloviny jednoznačně hru nepotvrzují.
- Pro párování s dokončenou zakázkou použij druh, firmy, města, výdělek,
  náklad u kamionu a nejbližší herní čas. Importované ID obsahuje druh a čas.
  Zachovej dříve importované řádky a otestuj i pozdější příchod telemetrie.
- Spárovanou zakázku import přeskočí. U osobní dopravy v ATS se proto
  hodnocení a spokojenost zákazníka ze savu ke spárované zakázce z pluginu
  nepřenesou, přestože je text v `Jobs.tsx` slibuje. Seznam v `Jobs.tsx`
  a detail vyžadují telemetrii. Přehled počítá i doručené zakázky pouze ze savu.

## Rozdíly her a web

| Vlastnost | ETS2 | ATS |
| --- | --- | --- |
| API, URL a `names/` | `eut2` | `ats` |
| Parser a styl mapy | `europe` a `ets2` | `usa` a `ats` |
| Jednotky v UI | km, km/h, l, l/100 km, € | míle, mph, US gal, mpg, $ |
| Specializace navigace | autobusy, pasy a výzvy | osobní doprava |

- Obě hry mají nákladní zakázky, WoT, tankování a mapy. Při změně příjmu
  prověř i ATS samostatně. Úspěch převodu jednoho syntetického BSII
  neprokazuje kompatibilitu všech verzí savu v obou hrách.
- Kontroluj menu, přímé URL i API. Sdílený parser může přijmout více druhů
  zakázek, než nabízí menu. Výzvy mají omezení v controllerech.
  `bus_distance_challenges` nemá sloupec `game` a spoléhá na omezení na ETS2.
- Používej TypeScript strict, komponenty v Reactu, stávající kontexty a klienta
  `loadGame`. Zachovej dělení cache podle hry a ochranu před opožděnou odpovědí
  po přepnutí hry. [Formátování](web/src/format.ts) převádí jednotky při zobrazení.
  V souhrnu server převádí rychlost z m/s na km/h.
- České UI ověř v obou [tématech](web/src/themes/index.ts). Výchozí `classic`
  i světlý `journal` nyní používají `ClassicShell`. Volba je v `users.theme`,
  CSS omez pomocí `data-theme`.
- Hráče mají bavit hlavně ocenění a sbírky. Přehledy jízd jsou jen nástroj.
  Ocenění navrhuj hravě v duchu ilustrovaného pasu s razítky. Vyhni se u nich
  tabulkám a technickým grafům. Každé další ocenění i nová sbírka vyžadují
  samostatné rozhodnutí uživatele. Nepřidávej je do zásoby.

## Herní data a mapa

- [Extrakce jmen](tools/extract_names.py) pro `ats` a `eut2` čte `def.scs`,
  `locale.scs` a DLC. Při schválené aktualizaci dat použij z kořene
  `python3 tools/extract_names.py eut2` nebo `python3 tools/extract_names.py ats`.
  Přepisují příslušné JSON. Kontroluj překlady společných ID, ceny paliva,
  `cargo_defs` a u ETS2 země, DLC, zastávky a hlavní města. Zastávky a hlavní
  města mají vlastní seznamy mimo tento generátor.
- `tools/trucksim-maps` je cizí GPL-3.0 submodul. Ověř revizi a porovnej
  lokální změny s [patchem](tools/trucksim-maps.patch). Nezahazuj změny,
  neaplikuj patch dvakrát a negeneruj v submodulu instrukce. Ověř i úpravy
  parseru. [Vite](web/vite.config.ts) používá aliasy a deduplikaci knihoven.
  [Typové deklarace](web/src/trucksim-maps.d.ts) pokrývají používané rozhraní.
  TypeScript webu nekontroluje celý zdroj submodulu. Při kontrole přímo
  v klonu submodulu by nenašel závislosti instalované ve `web/node_modules`.
- `make tiles` spouští [generování pro obě hry](tools/make-tiles.sh).
  Vyžaduje nvm s Node 24, tippecanoe, lokální parser, generátor a instalace her.
  Neměň výchozí Node. Nepoužívej `npx generator`, může stáhnout jiný balík.
  Ověř dlaždice a parkoviště mimo Git i změny `fuel_places` a `city_places`.
- [GameMap](web/src/GameMap.tsx) promítá herní `x,z` podle hry. Parser je
  značí `x,y`. Měřítko světa se mění. Z mapových jednotek neodvozuj ujeté km.
  Na stránce [Živě](web/src/pages/Live.tsx) ověř poslední bod a parkoviště
  pro správnou hru. Po posunu submodulu restartuj vývojový web.

## Před předáním a vydáním

Pro příjem zkontroluj `IngestTest` a `GameDataTest`, pro výpočty
`JobComputationTest` a `CancellationTest`, pro import `SaveImportTest`.
Ověř dva uživatele, stejné ID v obou hrách, stará pole, null, opakování
dávky a pozdní stopu. U savu přidej text, BSII, poškozený vstup a záměnu hry.

Vydání vyžaduje samostatný pokyn. [Deploy](.github/workflows/deploy.yml)
reaguje na značku `v*` na commitu z `main`. Po kontrolách sestaví
[obraz](Dockerfile.prod), nasadí jej a sám vytvoří GitHub Release.
Nevytvářej Release ručně. [Produkce](deploy/compose.yaml) obsluhuje web
a API jedním obrazem a dlaždice připojuje zvlášť pouze pro čtení.
[Start kontejneru](docker/prod/entrypoint.sh) spouští migrace.
Návrat k předchozímu obrazu nevrací databázi. Zajisti kompatibilitu nového
schématu i s předchozí verzí aplikace, rušení sloupců rozděl do více vydání.

## Postup při změně

- Před významnou změnou navrhni plán. Zjisti, kdo data vytváří a kdo je čte.
  Zachovej kompatibilitu se staršími daty, případné výjimky prober předem.
- U společného kódu ověř ETS2 i ATS. U specializované funkce prověř i to,
  co se stane při použití s druhou hrou. Neodvozuj podporu z názvu souboru.
- Rozliš implementaci, pozorování ve hře a hypotézu. Ověřená pozorování
  zaznamenej s hrou, verzí a rozsahem ověření do příslušné dokumentace.
- Měň jen soubory úkolu. Bez výslovného zadání neupravuj další repozitáře.
  Chybí-li související projekt, uveď, co v něm zbývá zkontrolovat.
- Proveď relevantní kontroly a aktualizuj dotčenou dokumentaci. V závěru
  odděl provedené testy od doporučených a shrň dopady na obě hry i další projekty.

## Git a pull requesty

Tento postup platí i pro změny dokumentace.

1. Před prvním zápisem ověř kořen a stav repozitáře, příslušnost souborů,
   cílovou větev `main` a aktuální vzdálenou revizi. Zachovej cizí změny.
   Vytvoř samostatnou pracovní větev z aktuálního `main` nebo ověř existující
   větev téhož úkolu. Pokud to bezpečně nejde, v tomto repozitáři nezapisuj.
2. Nikdy nezapisuj přímo do cílové větve. Chráněná `main` vyžaduje PR i pro
   správce a při 0 požadovaných schváleních. Neobcházej ani nevypínej ochranu.
   Přímý push do `main`, smazání `main`, force push a přepis historie jsou zakázané.
3. Každý dotčený repozitář má vlastní větev, commity a PR. Po kontrolách
   projdi rozdíl včetně nových souborů a přidej jmenovitě jen schválené cesty.
   Vynech vnořené repozitáře, lokální data a tajné údaje. Ověř identitu autora.
   Commity i název PR piš anglicky podle Conventional Commits.
4. Nejdřív commit, potom samostatně kontrola změn a bezpečnosti. Před každým
   PR použij `/code-review` a `/security-review`, jsou-li dostupné. Jinak proveď
   obě kontroly ručně a uveď omezení. Ověř nálezy a ukaž je s opravami a návrhem PR.
5. Ověř vzdálený repozitář. Push, otevření i aktualizaci PR proveď jen
   s výslovným souhlasem uživatele pro danou akci, repozitář a větev.
   Odešli jen pracovní větev. Pokud už pro úkol existuje PR do `main`,
   aktualizuj ho. Jinak otevři nový PR do `main`. Při neúspěchu
   zachovej práci a popiš přesný stav. Ověř obě větve, seznam souborů a kontroly.
6. Tělo PR piš česky. Shrň účel, změny, provedené i vynechané kontroly,
   dopady na ETS2, ATS a další projekty a případné pořadí souvisejících PR.
   Do veřejných PR nevkládej soukromé odkazy ani interní údaje.
7. Připrav předání pro nezávislý audit před sloučením. Nezapínej automatické
   sloučení. Samotné schválení práce ani nulový počet recenzí neopravňují ke sloučení.
   Teprve na výslovný pokyn ke konkrétnímu PR znovu ověř cíl a kontroly
   a použij výhradně **Squash and merge**. GitHub po sloučení automaticky
   smaže vzdálenou pracovní větev. Lokální větev bez pokynu nemaž.

<!-- AGENTS-GENERATED-END -->
