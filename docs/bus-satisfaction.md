# Spokojenost cestujících a hodnosti řidiče autobusu (ETS2)

Vytaženo z definic hry (`def.scs`, `locale.scs`, ETS2 1.61), ne ze SDK. Jména jsou z české lokalizace. Dvojice `(a, b)` v definicích jsou nejspíš rozsah, ze kterého hra náhodně vybírá; soubor to nikde neříká.

## Spokojenost cestujících

Hra ji počítá průběžně. Na zastávce ukazuje „Celkovou spokojenost“ a „Individuální spokojenost“, v přehledu zakázky „Průběžnou spokojenost“ (podle popisu v lokalizaci je to průměr z dokončených úseků). SDK posílá jen výslednou hodnotu v `bus_job.completed` (`passenger.satisfaction`).

| kritérium (hláška ve hře) | podmínka | změna |
|---|---|---|
| nový cestující | – | začíná na 0,45–0,8 |
| Autobus v perfektním stavu / Poškozený autobus | opotřebení při nástupu pod / nad 20 % | +0,02–0,04 / −0,04–0,08 |
| Nadměrné přetížení | zrychlení nad (6, 6, 6), sleduje se 3 s | −0,09–0,18 |
| Nadměrné přetížení | třetí složka zrychlení nad 11 | −0,6–0,9 |
| Kolize | náraz nad 6 km/h | −0,05–0,1 |
| Rychlá jízda | nad 130 km/h déle než 5 s | −0,09–0,18 |
| Poškození autobusu | poškození o 1 % / 5 % | −0,10–0,28 / −0,22–0,46 |
| Pozdní příjezd | zpoždění nad 15 min | −0,05–0,13 |
| Dopravní přestupek | – | −0,10–0,20 |
| Bezpečná a plynulá jízda | 30 km bez penalizace | +0,06–0,12 |
| (bez hlášky) | úsek bez penalizace | +0,06–0,12 |
| Včasný příjezd | – | +0,06–0,18 |

- Mezi penalizacemi je pauza 5 s (`satisfaction_penalty_cooldown_time_s`).
- Hra má hlášky „Nastupující“ a „Vystupující“, tedy spokojenost se na zastávce mění i výměnou cestujících. Jak, z definic nevyčteme.
- Zakázka selže při zrychlení, jehož třetí složka je nad 22 (`failure_acceleration_limit`). Co znamenají jednotlivé složky (osy, jednotky), nevíme.
- **Opotřebení (`core_wear`)**: hláška zní „Poškození autobusu“. Které díly hra do „core“ počítá (jestli i pneumatiky), z definic ani lokalizace nevyčteme. Pojmenování naznačuje jen hlavní části vozu, ale ověřené to není.

### Hodnocení zakázky (medaile)

| výsledná spokojenost | hodnocení |
|---|---|
| ≥ 0,86 | Bezchybné |
| ≥ 0,72 | Skvělé |
| ≥ 0,58 | Spolehlivé |
| ≥ 0,43 | Průměrné |
| ≥ 0,29 | Podprůměrné |
| ≥ 0,15 | Špatné |
| ≥ 0 | Neprofesionální |

## Úrovně řidiče autobusu (`bus_economy.data.xp_levels`)

Hodnost podle úrovně:

| od úrovně | hodnost |
|---|---|
| 0 | Autobusový nováček |
| 5 | Stážista v depu |
| 10 | Linkový řidič |
| 15 | Vedoucí trasy |
| 20 | Veterán flotily |
| 25 | Instruktor řízení |
| 30 | Elitní řidič |
| 40 | Mistr dálnic |
| 50 | Legendární autobusák |
| 100 | Božský řidič |

XP na další úroveň (`level_xp[0..29]`): 200, 500, 700, 900, 1000, 1100, 1300, 1600, 1700, 2100, 2300, 2600, 2700, 2900, 3000, 3100, 3400, 3700, 4000, 4300, 4600, 4700, 4900, 5200, 5700, 5900, 6000, 6200, 6600, 6800. Kolik XP potřebují úrovně nad 30, definice neříká.

