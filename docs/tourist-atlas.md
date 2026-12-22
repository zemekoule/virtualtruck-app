# Turistický atlas v ATS

Atlas je v ATS součástí road tripu osobním autem. SDK o něm nic neposílá.
Objevená místa posílá plugin od verze 3.2.0 událostí `atlas_visit`, čte je
z logu hry.

## Přiřazení k jízdě

Místo patří jízdě, během které událost přišla. Po posledním bodu stopy jízda
trvá do dalšího bodu, změny vozu, převzetí zakázky nebo nového startu hry. Nic se neodhaduje: místo
objevené před pluginem 3.2.0, při zakázce nebo v kamionu se neukáže.
`id` události je `uid` místa na mapě a klíč v `names/ats/atlas.json`.
Po načtení staršího savu jde místo objevit znovu.

## Proč ne ze savu

Blok `economy` v `game.sii` má deník `tourist_atlas_log_units[i]`, ale jen
v pořadí návštěv, bez času. Jízdu z něj jednoznačně určit nejde.

## Definice a poloha

- Místa jsou v `def.scs` (`tourist_board_item`, `photo_album_item`): `touristbs`
  (tabule), `pointsoi` (zajímavá místa) a `viewpoints` (vyhlídky). Tabule,
  které ve hře ještě nejsou, jsou tam zakomentované (`#`). České názvy jsou
  v `locale.scs`.
- Polohu dává `objects_uid`, stejné `uid` má `usa-cutscenes.json` z parseru
  TruckSim Maps. Tabule Route 66 stojí na osmi místech.
