# Výzva „Všechny sklady“ v ATS

## Co se počítá

Nakládka i vykládka doručené zakázky kamionem. Započítají se všechny doručené
do přijetí, ze savu i z pluginu, i když je plugin odešle později. Potom už jen
zakázky z pluginu od 300 mil (skutečná vzdálenost `km`, zaokrouhlená jako na
stránce). Čas doručení je z hodin hráčova počítače, proto má jako u ostatních
výzev toleranci jedné minuty. Zakázky ze savu nahraného po přijetí se
nepočítají, proto má `game_jobs` sloupec `imported_at`.
Řádky importované před jeho zavedením ho mají prázdný a počítají se.

## Seznam skladů

- Bez nahraného savu se ukazují všechny sklady na mapě hry
  (`names/ats/depots.json`). Se savem jen ty, které jsou i v něm (tabulka
  `depots`). Import savu je nepovinný.
- Samotné savy nestačí. Z importovaných savů jednoho profilu bylo 2 353 skladů,
  167 z nich ale není na mapě ani v definicích ATS 1.62.3.2 (třeba všechny
  v San Rafaelu a Carlsbadu v Kalifornii). Na mapě je jich 2 186.
- Save hráče bez některého DLC jeho sklady neobsahuje. Ověřeno 2026-12-25 na
  veřejném savu ATS ze září 2026 (`Gonzalox/full-profile-ets2-ats`), který má
  z mapových DLC jen Nevadu a Arizonu: je v něm všech 356 skladů Kalifornie,
  Nevady a Arizony z mapy a žádný z 1 830 v ostatních státech.
- Neověřili jsme ani, že každý sklad opravdu nabízí nebo přijímá náklad.
- Některé firmy mají ve městě víc skladů. Jméno i logo mají stejné, liší se jen
  kódem a polohou, proto mají na stránce čísla.

## Obrysy států

`names/ats/state_shapes.json` vytváří `tools/extract-state-shapes.py`. Hranice
bere ze submodulu, pobřeží a hranice s Kanadou a Mexikem jsou ve skriptu
zakreslené ručně. Nový stát hry je potřeba do skriptu doplnit. Než v něm bude,
na mapě chybí, v seznamu států ale je.
