# Jména a ceny paliva z archivů hry

`tools/extract_names.py` bere jména přímo z instalace hry a zapisuje je do `names/<hra>/`.

## Jména

- SDK posílá u měst `city_name` z definice (ruská města azbukou: `Калининград`), hra ale zobrazuje `city_name_localized` přeložený (latinkou). `extract_names.py` proto bere český překlad `city_name_localized`.
- Firmy hra ukazuje jen logem, textový název je jen v definici (ruské firmy azbukou) – necháváme ho.
- 13 měst ATS (`miami`, `orlando`, `baltimore`, `portland_me`…) je nejspíš z dosud neoznámených DLC. Zůstávají jako kódy.
- 9 těžkých nákladů (`cat627`, `terex3160`, `komatsu155`…) nemá název v žádném jazyce ani archivu.
- 5 firem (`wal_whs`, `wal_food_whs`, `wal_food_mkt`, `du_farm`, `vm_car_whs`) nejsou v archivech ani mezi depy v savu, jen v deníku zakázek ze začátku profilu. Proč, z dat nevíme.
- Ruční mapování v `MISSING_CARGO_KEYS` se použije, jen když hra náklad sama nedefinuje.

## Ceny paliva

- `fuel_prices.json` (stránka Palivo) je z definic zemí a států (`fuel_price`, za litr), ne ze SDK. Úpravu ceny pro jednotlivé stanice jsme v definicích nenašli.
- Ověřeno v ETS2 (Francie, Ajaccio): stanice 2,36 € = `fuel_price` 2,356, vlastní garáž 2,00 € = 2,356 × 0,85 (`fuel_discount_in_garage`).
- Jak se z cen počítá palivo v zakázce: [telemetry-jobs.md](telemetry-jobs.md).
