# Mapa

## TruckSim Maps (`tools/trucksim-maps`)

- Submodul s klonem [truckermudgeon/maps](https://github.com/truckermudgeon/maps) (GPL-3.0), commit b22a84d (podpora DLC Island – starší projekce kreslila Island jako část Británie nad mořem). Jižní Dakotu má upstream od b22a84d sám.
- Lokální oprava `tools/trucksim-maps.patch`:
  - parser padal na rychlostních limitech Idaha (ATS 1.61) a v ETS2 1.61 na `def/world/model.stable.sii` a ikoně `weigh_ico` (neznámý formát obrázku), patch je přeskočí,
  - v `packages/libs/ui/pmtiles.ts` mění výchozí import `maplibre-gl` na `import * as` (`maplibre-gl` 6 výchozí export nemá); bez toho mapa ve `web/` nefunguje. Upstream to po b22a84d opravil sám, při příštím posunu submodulu tuhle část patche smaž.
- Po aktualizaci knihovny nebo novém DLC ověř, že nové DLC v seznamu je. Po aktualizaci hry může parser selhat znovu – nejdřív zkus novější verzi repa.
- Po posunu submodulu restartuj kontejner `web` (`docker compose restart web`): Vite si změn pod submodulem nevšimne a posílá starý kód. Pak znovu `make tiles` a nové dlaždice na server.
- Parser potřebuje Node ≥ 24.

## Souřadnice

- Souřadnice parseru `x, y` = herní `x, z` ze stopy pluginu, bez přepočtu (ověřeno: kamion při doručení 26–89 m od depa z mapových dat).
- Herní svět je vůči ujetým vzdálenostem zmenšený a měřítko se mění (viz „Scale“ a kanál `local.scale` v SDK `readme.txt`; Grand Island → Sioux City: 390 km jízdy, ~11 km vzdušně v herních souřadnicích). Vzdálenost z herních souřadnic tedy neodpovídá ujetým km.
