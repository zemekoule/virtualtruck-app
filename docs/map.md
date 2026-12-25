# Mapa

## TruckSim Maps (`tools/trucksim-maps`)

- Submodul s klonem [truckermudgeon/maps](https://github.com/truckermudgeon/maps) (GPL-3.0). Je posunutý na verzi s podporou DLC Island – starší projekce kreslila Island jako část Británie nad mořem.
- Lokální oprava `tools/trucksim-maps.patch`:
  - parser padal na rychlostních limitech Idaha (ATS 1.61) a v ETS2 1.61 na `def/world/model.stable.sii` a ikoně `weigh_ico` (neznámý formát obrázku), patch je přeskočí,
  - volba `--external` přečte samostatnou mapu akce (Winterland) místo hlavní,
  - import `maplibre-gl` (viz README) upstream mezitím opravil sám, při příštím posunu submodulu tuhle část patche smaž.
- Po aktualizaci knihovny nebo novém DLC ověř, že nové DLC v seznamu je. Po aktualizaci hry může parser selhat znovu – nejdřív zkus novější verzi repa.
- Po posunu submodulu restartuj kontejner `web` (`docker compose restart web`): Vite si změn pod submodulem nevšimne a posílá starý kód. Pak znovu `make tiles` a nové dlaždice na server.

## Souřadnice

- Souřadnice parseru `x, y` = herní `x, z` ze stopy pluginu, bez přepočtu (ověřeno: kamion při doručení 26–89 m od depa z mapových dat).
- Herní svět je vůči ujetým vzdálenostem zmenšený a měřítko se mění (viz „Scale“ a kanál `local.scale` v SDK `readme.txt`; Grand Island → Sioux City: 390 km jízdy, ~11 km vzdušně v herních souřadnicích). Vzdálenost z herních souřadnic tedy neodpovídá ujetým km.
- Winterland z vánoční akce 2026 leží v obou hrách mimo mapu (x kolem −160 000, z kolem 124 000). Hra tam kamion přenese mezi dvěma body stopy, tachometr se nezmění (ověřeno na zakázkách v ETS2 i ATS).
- Mapu vesnice mají hry zvlášť v `base_map.scs`, složku určuje `map/<mapa>.external.sii` (`map/event2023`). Parser ji čte jen s `--external` z našeho patche, aby se vánoční firmy nedostaly do dlaždic, skladů a parkovišť běžné mapy.
