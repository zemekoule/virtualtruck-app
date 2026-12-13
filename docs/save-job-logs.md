# Deníky zakázek v savu

Co čte import savu (`api/app/Save/SaveImport.php`). Šifrování a formát souboru popisuje [save-format.md v planneru](https://github.com/zemekoule/virtualtruck-planner/blob/main/docs/save-format.md).

## Nákladní zakázky (`delivery_log_entry`)

- `params[18]` (typ zakázky) ↔ telemetrie `job.market`, ověřeno na 6 zakázkách:
  - `on_compn` = `external_contracts` i `external_market` (WoT, s návěsem firmy i vlastním),
  - `compn` = `freight_market` i `cargo_market` (interní zakázka, i s vlastním návěsem),
  - `quick` = `quick_job`.
- `params[4]` = XP, `params[5]` = `revenue`, `params[6]` = km (ověřeno podle hry). `params[6]` je skutečná vzdálenost (`distance.km` z `job.delivered`), ne plánovaná.
- `params[16]` = kód kamionu (`vehicle.` + kód = `id` kamionu v telemetrii).
- Pozdní doručení (ověřeno na 1 zakázce, 283 min po termínu):
  - `params[8]` = termín (`delivery.time` z konfigurace) − čas doručení (tedy −283),
  - `params[13]` = `income` z konfigurace (13 438; `revenue` po zpoždění 12 118),
  - `params[15]` = herní čas převzetí (u pozastavené a obnovené WoT zakázky ale = čas doručení, význam tedy nejistý),
  - `params[17]` = `planned_distance.km`.
- Kladné `params[8]` u ostatních zakázek (i WoT bez termínu) zatím neověřené. Ostatní indexy v `SaveImport.php` sedí s hodnotami ze hry.
- Záznamy s prázdnou trasou: `freerm` – hra je do počtu zakázek nepočítá, význam neznámý; import je přeskakuje. `spec_oversize` se počítají (zakázky s trasou + `spec_oversize` = počet zakázek v `profile.sii`, `user_data[5]`).

## Osobní doprava (`car_job_log_entry`, jen ATS)

- Vlastní deník, v `delivery_log` není. Počet záznamů = počet ve statistice hry.
- Jen tady jsou `rating_lvl` (počet hvězdiček z 5) a `cargo/time/car_satisfaction` (stupnice neověřená, zatím viděno 1–2).
- Párování s telemetrií je bez nákladu (u `driving` zakázek je `cargo` prázdné), `reward` = `revenue` z `car_job.delivered` (ověřeno na 2 zakázkách).

## Autobusy (`bus_job_log_entry`, ETS2)

- Pole: `type`, `assigned_bus`, `source_bus_stop_name` / `target_bus_stop_name` (`city.<město>`), `stage_count`, `exp_delta`, `reward`, `travelled_distance`, `start_time` / `end_time` (herní čas), `total_passengers`, `satisfaction` (float v hex, `&3f7ff773` = 0,99987).
- Ověřeno na lince o 8 úsecích, proti `bus_job.completed`:
  - `reward` = `revenue`, `travelled_distance` = `distance.km`, `exp_delta` = `earned.xp`, `satisfaction` = `passenger.satisfaction`,
  - `start_time` = plánovaný odjezd z první zastávky, `end_time` = skutečný příjezd do poslední,
  - `total_passengers` = součet `entering_passengers.planned` všech úseků.
- Import ho zatím nečte.

## Ostatní

- Save má i `police_offence_log` a `ferry_log`, zatím nevyužité.
- Statistiky profilu „zásobováno N firem / M skladů“ se z dat napočítat nepodařilo (z deníku vychází víc cílových firem a méně cílových dep), hra je nikam neukládá.
- Depa: `company.volatile.<firma>.<město>`.
