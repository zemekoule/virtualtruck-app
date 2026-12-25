# Jména a ceny paliva z archivů hry

Co o jménech a cenách víme nad rámec `tools/extract_names.py`.

## Jména

- Firmy hra ukazuje jen logem, textový název je jen v definici (ruské firmy azbukou) – necháváme ho.
- 13 měst ATS (`miami`, `orlando`, `baltimore`, `portland_me`…) je nejspíš z dosud neoznámených DLC. Zůstávají jako kódy.
- Vánoční akce 2026 (kódy `x_…`, město Winterland) má v obou hrách názvy jen anglicky, česky je nemá ani hra. Po Halloweenu 2026 hra názvy akce z archivů odstranila. Když při další extrakci zmizí i vánoční, vrať je z Gitu, jinak staré zakázky ukážou kódy.
- 9 těžkých nákladů (`cat627`, `terex3160`, `komatsu155`…) nemá název v žádném jazyce ani archivu.
- 5 firem (`wal_whs`, `wal_food_whs`, `wal_food_mkt`, `du_farm`, `vm_car_whs`) nejsou v archivech ani mezi depy v savu, jen v deníku zakázek ze začátku profilu. Proč, z dat nevíme.

## Ceny paliva

- Úpravu ceny pro jednotlivé stanice jsme v definicích nenašli, platí cena země nebo státu (`fuel_price`).
- ATS má ke každému státu i cenu benzínu (`petrol_price`), o 22 až 34 % nižší. Všech 8 osobních aut má v definici motoru `type: petrol`, tankují tedy za ni. ETS2 `petrol_price` nemá, kamiony i autobusy jezdí za `fuel_price`.
- Osobní auto (ATS) nejde natankovat ve vlastní garáži, sleva platí jen pro naftu (pozorování ze hry, prosinec 2026).
- Ověřeno v ETS2 (Francie, Ajaccio): stanice 2,36 € = `fuel_price` 2,356, vlastní garáž 2,00 € = 2,356 × 0,85 (`fuel_discount_in_garage`).
