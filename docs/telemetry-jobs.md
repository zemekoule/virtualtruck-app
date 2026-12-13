# Zakázky z dat pluginu

Jak `api/app/Telemetry/JobBuilder.php` a `TankPrices.php` skládají zakázky z událostí a stopy pluginu. Co hra a SDK posílají, popisuje [sdk-behaviour.md v pluginu](https://github.com/zemekoule/virtualtruck-plugin/blob/main/docs/sdk-behaviour.md).

## Průběh zakázky

- **Načtení savu uprostřed zakázky:** hra nepošle znovu konfiguraci ani žádnou událost, jen herní čas, tachometr, palivo a pozice ve stopě skočí zpátky na stav savu. `JobBuilder` body od uloženého okamžiku do načtení (herní čas vyšší než po načtení) zahodí. Události v zahozeném úseku zatím neřeší, v datech žádné nebyly.
- **Cesta k návěsu:** `distance.km` z `job.delivered` ji zahrnuje (WoT San Diego → Price: ~11 km k návěsu, tachometr od převzetí 750 mil, `distance.km` 751 mil), rozdíl tachometr − `distance.km` ji tedy neukáže. Proto plugin od 1.4.0 posílá `trailer.connected`; detail ukazuje „K návěsu“ / „S nákladem“, mapa cestu k návěsu čárkovaně.
- **Vlastní návěs:** `trailer.connected` je `true` už od převzetí, cestu bez nákladu ukáže změna `cargo.loaded` false → true v konfiguraci zakázky (jediný změněný atribut). Hned po ní hra posune herní čas o dobu nakládky (~36 min); `JobBuilder` ho nepočítá jako přestávku.
- **Nadrozměrné zakázky** podle SDK nemají atributy firem, `JobBuilder` je proto čte přes `get()`.
- **Identifikátor zakázky** přiděluje plugin při převzetí (od 1.5.0), drží přes nakládku i restart hry uprostřed zakázky. Zakázky ze starších verzí dostanou v `JobBuilder` stejný tvar (čas převzetí).
- **Poškození:** opotřebení jízdou roste nejvýš ~0,002 % za 5 s (kola), hluboko pod prahem `DAMAGE_EVENT_MIN` (0,1 %). Náraz práh zachytí (ověřeno: kabina +1,2 %, podvozek +1,5 %, náklad +0,12 % během 5 s, pokuta nepřišla).
- **Data verzí < 1.2.0:** `game_time: 0` u řádků `job`/`truck` po startu hry a pole `job` u událostí po doručení obsahuje doručenou zakázku. Incidenty se přiřazují podle času, takže to nevadí.

## Autobusy (ETS2, plugin od 1.7.0)

- `kind: 'bus'`, úseky a spokojenost v `telemetry.bus`, záložka „Autobusy“.
- Hra přeskakuje čekání na odjezd; `JobBuilder` ho dává do časové osy jako `wait`, ne `break`.
- Zakázka z pluginu 1.6.0 (bez konfigurace `bus_job`) se nezobrazí.
- Zrušení hlásí `bus_job.cancelled` (plugin od 3.1.0), výdělek je pak −`cancel.penalty`. Dřívější zakázky se dál označují ručně na stránce jako u WoT (`cancellations`).

## Palivo a zisk

- Cena paliva v zakázce (`fuel_cost`): průměrná nákupní cena paliva v nádrži, zvlášť pro každé vozidlo. Jen u zakázek převzatých od 2026-11-16 (`FUEL_COST_SINCE`), starší jen naplní hodnotu paliva v nádrži.
- Tankování = nárůst paliva ve stopě na místě do 500 m od pumpy z mapy (`names/<hra>/fuel_places.json` z `tools/extract-fuel-places.py`, generuje `make-tiles.sh`).
- Pumpa v garáži je v mapě obyčejná `gas_ico` z prefabu `garage_player` (ETS2 238 = počet garáží, ATS 124), bod garáže (`garage_large_ico`) je od ní ~35 m. Tankovat jde jen ve vlastní garáži, proto u ní cena se slevou (`fuel_discount_in_garage`).
- Palivo, se kterým vůz začíná (nový vůz má plnou nádrž), má cenu pumpy v zemi, kde vůz poprvé jede (země podle nejbližší pumpy z mapy, bez slevy garáže).
- Zisk = výdělek − palivo − pokuty − mýtné − trajekt/vlak. Opravy SDK nezná.
- Herní čas a časová pásma: [game-time.md v planneru](https://github.com/zemekoule/virtualtruck-planner/blob/main/docs/game-time.md). Den v týdnu server nepoužívá – ověřený je jen jedním údajem.
