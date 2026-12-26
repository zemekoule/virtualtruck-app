# Výzva „Route 66“ v ATS

## Co se počítá

Objevení v [atlasu](tourist-atlas.md) nebo zastavení osobním autem mimo zakázky
u 14 míst popořadě z Chicaga do Santa Moniky, od přijetí výzvy (s tolerancí
jedné minuty kvůli hodinám hráčova počítače jako u ostatních výzev). Místo mimo
pořadí se nepočítá.

Objevení dává jízdě API v `places[].visits` (časy událostí `atlas_visit`),
potřebuje tedy plugin 3.2.0. Platí i po načtení staršího savu, stejně jako
v road tripu.

Zastavení poznává `JobBuilder::stops` ze stopy: auto stojí (do 0,5 m/s)
nejvýš 150 m od místa, v souřadnicích herního světa. Plugin zapisuje bod každých
5 s a v pauze hry žádný, proto je potřeba chvíli postát. Jízda má v
`telemetry.stops` místo a čas prvního a posledního bodu stání. Jízdy spočítané
před zavedením výzvy pole nemají. Jízdy pod 1 km aplikace nevede, ani zastavení
v nich se tedy nezapočítá. Totéž platí pro zastavení, které hráč zahodí načtením
staršího savu během jízdy. Pořadí a postup počítá web
(`web/src/route66/progress.ts`).

## Proč obojí

Hra ohlásí objevené místo jen jednou, bez načtení staršího savu by už objevená
místa splnit nešlo. Samotné zastavení by zase nepočítalo místo, které road trip
ukazuje jako objevené.

## Místa

- `names/ats/route66.json` má místa v pořadí cesty, id, název a polohu
  z `names/ats/atlas.json`. Že sedí, hlídá `ChallengeTest`. Pořadí se od čísel
  ve hře liší: Seligman (11) je před Caverns (10) a Ludlow (13) před Barstow (12).
- Vzdálenost 150 m vychází ze sedmi míst atlasu objevených 2026-12-22, auto
  od nich bylo 26 až 98 m. Z míst Route 66 ji ve hře
  potvrdilo zatím jen zastavení na začátku v Chicagu (2026-12-26).

## Obrázky

Odznaky ve `web/src/route66/emblems/` jsou hotová SVG. Vznikly kreslicí sadou
`illustration-vintage-emblem` z [MengTo/Skills](https://github.com/MengTo/Skills)
(MIT, © 2026 Meng To), z ní je i tvar písma v nápisech.

Motivy jsou v `tools/route66-emblems/draw.mjs`. Po úpravě přepiš všechna SVG
příkazem `node tools/route66-emblems/draw.mjs`, žádné závislosti nepotřebuje.
`emblem-kit.mjs` a `wordmark.mjs` jsou beze změny z commitu `e822e1e`
tamního repozitáře, licence je vedle nich.

## 3D jízda

Splněnou část trasy ukazuje scéna v Three.js (`web/src/route66/scene/`), která se
stáhne až na stránce výzvy. Bez WebGL a dokud není splněná žádná zastávka, je na
jejím místě mapa.

- Trasa je zjednodušená: zastávky jsou po 140 m rovnoměrně za sebou, polohy ze
  hry ukazuje jen mapa. Modely i povrchy vznikají v kódu, žádné soubory
  s modely ani texturami nejsou.
- Hodina, počasí a krajina patří k zastávce, ne ke skutečnému času zastavení.
- Karoserie jsou čtyři. Auta, která vlastní nemají, dostanou nejpodobnější, barvu
  auta hra neposílá (`CARS` v `Route66Ride.tsx`).
- Na dotykových a úzkých displejích je méně rostlin, menší rozlišení stínů
  a žádné stíny v koutech.
