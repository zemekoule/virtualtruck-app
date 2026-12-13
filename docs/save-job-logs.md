# Deníky zakázek v savu

Co o denících v `game.sii` víme nad rámec toho, co čte import (`api/app/Save/SaveImport.php`). Šifrování a formát souboru popisuje [save-format.md v planneru](https://github.com/zemekoule/virtualtruck-planner/blob/main/docs/save-format.md).

## Nákladní zakázky (`delivery_log_entry`)

- Indexy, které import čte, sedí s hodnotami ve hře. `params[6]` je skutečná vzdálenost (`distance.km` z `job.delivered`), ne plánovaná.
- `params[18]` (typ zakázky) ↔ telemetrie `job.market`, ověřeno na 6 zakázkách:
  - `on_compn` = `external_contracts` i `external_market` (WoT, s návěsem firmy i vlastním),
  - `compn` = `freight_market` i `cargo_market` (interní zakázka, i s vlastním návěsem),
  - `quick` = `quick_job`.
- Pozdní doručení (ověřeno na 1 zakázce, 283 min po termínu):
  - `params[8]` = termín (`delivery.time` z konfigurace) − čas doručení (tedy −283),
  - `params[13]` = `income` z konfigurace (`revenue` po zpoždění je nižší),
  - `params[15]` = herní čas převzetí (u pozastavené a obnovené WoT zakázky ale = čas doručení, význam tedy nejistý),
  - `params[17]` = `planned_distance.km`.
- Kladné `params[8]` u ostatních zakázek (i WoT bez termínu) zatím neověřené.
- `freerm` (prázdná trasa): hra je do počtu zakázek nepočítá, význam neznámý. `spec_oversize` se počítají (zakázky s trasou + `spec_oversize` = počet zakázek v `profile.sii`, `user_data[5]`).

## Osobní doprava (`car_job_log_entry`, jen ATS)

- Vlastní deník, v `delivery_log` není. Počet záznamů = počet ve statistice hry.
- `rating_lvl` = počet hvězdiček z 5. Stupnice `cargo/time/car_satisfaction` neověřená (zatím viděno 1–2).
- `reward` = `revenue` z `car_job.delivered` (ověřeno na 2 zakázkách).

## Autobusy (`bus_job_log_entry`, ETS2)

Import ho zatím nečte.

- Pole: `type`, `assigned_bus`, `source_bus_stop_name` / `target_bus_stop_name` (`city.<město>`), `stage_count`, `exp_delta`, `reward`, `travelled_distance`, `start_time` / `end_time` (herní čas), `total_passengers`, `satisfaction` (float v hex, `&3f7ff773` = 0,99987).
- Ověřeno na lince o 8 úsecích, proti `bus_job.completed`:
  - `reward` = `revenue`, `travelled_distance` = `distance.km`, `exp_delta` = `earned.xp`, `satisfaction` = `passenger.satisfaction`,
  - `start_time` = plánovaný odjezd z první zastávky, `end_time` = skutečný příjezd do poslední,
  - `total_passengers` = součet `entering_passengers.planned` všech úseků.

## Ostatní

- Save má i `police_offence_log` a `ferry_log`, zatím nevyužité.
- Statistiky profilu „zásobováno N firem / M skladů“ se z dat napočítat nepodařilo (z deníku vychází víc cílových firem a méně cílových dep), hra je nikam neukládá.
