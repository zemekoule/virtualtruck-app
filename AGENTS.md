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

## Vývoj a bezpečné testování

Postup instalace a příkazy jsou v [README](README.md), kontroly PR
v [CI](.github/workflows/ci.yml). Příkazy Compose spouštěj z kořene aplikace.

- [PHPUnit](api/phpunit.xml) lokálně přednastavuje SQLite v paměti
  (`:memory:`). Před testy ověř skutečné připojení. **Nikdy netestuj nad
  vývojovou databází `virtualtruck`.** `RefreshDatabase` může smazat data
  z pluginu. MariaDB ověřuje CI na PR v samostatné databázi.
- Typy i build webu ověř v kontejneru `web`. [Compose](compose.yaml)
  používá svazek `web_node_modules`. Na hostiteli se mohou verze závislostí
  včetně MapLibre lišit. Před buildem ověř submodul a patch.
- Při průzkumu nespouštěj `jobs:compute --fresh`. Odstraňuje a přepočítává
  odvozená data všech uživatelů a her.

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
- Pro události i stopu otestuj chybějící `game_time` a explicitní `null`
  zvlášť. Zachovej výjimky pro prázdné řetězce a mezery
  v [bootstrapu](api/bootstrap/app.php).
- Shodný překryv se přeskočí. Mezera nebo rozdílný řádek pod stejným číslem
  vrací 409 a `last_seq`. Ověř opakování po ztrátě odpovědi. Neopravuj
  nesoulad mazáním historie. Ruční `ingest:import` načítá úplné řádky od
  poslední sekvence, výpočet zakázek má samostatný příkaz `jobs:compute`.
- Do `game_events` a `trace_points` se ukládají data podle
  `(user_id, game, seq)`. U `game_jobs` a `drives` je klíčem `(user_id, game, id)`.
  Nezaměňuj ID za globálně unikátní údaj. ID pluginu může vycházet ze sekundy zahájení.

## Výpočet jízdy a času

- Při změně `JobComputation::run` zachovej zámek pro uživatele a hru,
  návaznost sekvencí, `job_state` a `tank_state`. Porovnej výpočet po dávkách
  s celým syntetickým vstupem, včetně pozdní stopy a starších řádků bez ID.
- V `JobBuilder::computeJob` a `withKm` rozliš `km` zakázky od
  `telemetry.trace.driven_km`. V [JobComputationTest](api/tests/Feature/JobComputationTest.php)
  ověř chybějící vzdálenost, pozastavení WoT, návrat času i jízdu mimo zakázku.
- Telemetrická pole podkládej SDK. Nedoplňuj údaje založené na neověřených
  předpokladech, třeba den v týdnu z `game.time`. Odvozené metriky dokumentuj
  jako výpočty. `wall` ukládej v UTC, `game_time` jsou herní minuty.
  Význam `delivery.time` závisí na události, druhu zakázky a WoT.
- `TankPrices::add` odhaduje tankování z nárůstu paliva, tachometru, času
  a polohy vůči čerpadlu. Osobní auta v ATS počítá za benzín a bez garáží.
  Ověř rozdělení tankování mezi dávky, ceny v garáži, chybějící definice
  a skok času po načtení savu.
- Průběžnou spokojenost cestujících plugin zatím neposílá.
  Ověř [SDK pluginu](https://github.com/zemekoule/virtualtruck-plugin/blob/main/SDK.md)
  a [pravidla spokojenosti](docs/bus-satisfaction.md). Chybějící údaje neodhaduj.
- Ruční zrušení autobusové zakázky a WoT ověř v `CancellationController`
  a `canCancelByHand`, včetně starších dat a `bus_job.cancelled`.

## Import savu přes Nastavení

`POST /api/games/{game}/save` přijímá soubor `save` do 20 MiB. Controller
čeká na výpočet telemetrie. [SaveFile](api/app/Save/SaveFile.php) volá
`decrypt_truck` a kontroluje `SiiNunit`. Odliš chybu nástroje od neplatného
souboru (422). Při změně dekodéru porovnej verze v CI a obou Dockerfile
a kompatibilitu s knihovnou v [plánovači](https://github.com/zemekoule/virtualtruck-planner).

Při změně [SaveImport](api/app/Save/SaveImport.php) ověř `key` a `checkGame`
v [SaveImportTest](api/tests/Feature/SaveImportTest.php). Zahrň opakovaný import,
obě pořadí příchodu savu a telemetrie, podobné zakázky a hodnocení aut v ATS.
Zachovej dříve importované řádky. Porovnej seznam, detail a přehled zakázek.

## Rozdíly her a web

| Vlastnost | ETS2 | ATS |
| --- | --- | --- |
| API, URL a `names/` | `eut2` | `ats` |
| Parser a styl mapy | `europe` a `ets2` | `usa` a `ats` |
| Jednotky v UI | km, km/h, l, l/100 km, € | míle, mph, US gal, mpg, $ |
| Specializace navigace | autobusy, pasy | osobní doprava |

- Obě hry mají nákladní zakázky, WoT, tankování a mapy. Při změně příjmu
  prověř i ATS samostatně. Úspěch převodu jednoho syntetického BSII
  neprokazuje kompatibilitu všech verzí savu v obou hrách.
- Kontroluj menu, přímé URL i API. Sdílený parser může přijmout více druhů
  zakázek, než nabízí menu. Každá hra má vlastní výzvy, omezení jsou v controllerech.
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
  tabulkám a technickým grafům. Každé další ocenění vyžaduje samostatné
  rozhodnutí uživatele. Nepřidávej ocenění do zásoby.

## Herní data a mapa

- [Extrakce jmen](tools/extract_names.py) pro `ats` a `eut2` čte `def.scs`,
  `locale.scs` a DLC. Při schválené aktualizaci dat použij z kořene
  `python3 tools/extract_names.py eut2` nebo `python3 tools/extract_names.py ats`.
  Přepisují příslušné JSON. Kontroluj překlady společných ID, ceny paliva,
  `cargo_defs`, u ATS seznam aut (`cars`) a u ETS2 země, DLC, zastávky a hlavní města. Zastávky a hlavní
  města mají vlastní seznamy mimo tento generátor.
- `tools/trucksim-maps` je cizí GPL-3.0 submodul. Ověř revizi a porovnej
  lokální změny s [patchem](tools/trucksim-maps.patch). Nezahazuj změny,
  neaplikuj patch dvakrát a submodul bez pokynu neupravuj. Ověř i úpravy
  parseru. [Vite](web/vite.config.ts) používá aliasy a deduplikaci knihoven.
  [Typové deklarace](web/src/trucksim-maps.d.ts) pokrývají používané rozhraní.
  TypeScript webu nekontroluje celý zdroj submodulu. Při kontrole přímo
  v klonu submodulu by nenašel závislosti instalované ve `web/node_modules`.
- `make tiles` spouští [generování pro obě hry](tools/make-tiles.sh).
  Vyžaduje nvm s Node 24, tippecanoe, lokální parser, generátor a instalace her.
  Neměň výchozí Node. Nepoužívej `npx generator`, může stáhnout jiný balík.
  Ověř dlaždice a parkoviště mimo Git i změny `fuel_places`, `city_places`,
  `names/ats/atlas.json` ([atlas](docs/tourist-atlas.md)) a `names/ats/depots.json`
  ([sklady](docs/depots-challenge.md)). Když se v atlasu změní místa Route 66,
  uprav ručně i `names/ats/route66.json` ([Route 66](docs/route66-challenge.md)).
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

## Git a pull requesty

- Ověř stav a aktuální `main`. Pracuj na samostatné větvi. Do chráněné
  `main` patří změny včetně dokumentace jen přes PR, i pro správce.
  Neobcházej ochranu, nepoužívej force push, nepřepisuj historii a nemaž `main`.
- Commity a název PR piš anglicky podle Conventional Commits, tělo PR česky.
  Zahrň jen soubory úkolu. Chraň místní data a soukromé údaje.
- Push pracovní větve, otevření či aktualizaci PR, sloučení a vytvoření
  značky proveď jen na výslovný pokyn pro danou akci a cíl. Nezapínej
  automatické sloučení. Před sloučením ověř cíl a kontroly konkrétního PR.
  Použij jen **Squash and merge**.
