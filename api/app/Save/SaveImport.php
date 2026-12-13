<?php

declare(strict_types=1);

namespace App\Save;

use App\Enums\Game;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Jobs the plugin did not record and the depots, from the text of a game.sii (ported from page/import_save.py). */
class SaveImport
{
    /**
     * @return array{imported: int, imported_before: int, plugin_not_in_save: int, depots: int}
     */
    public static function run(User $user, Game $game, string $sii): array
    {
        $rows = fn (string $table) => DB::table($table)->where('user_id', $user->id)->where('game', $game->value);
        $imported = $rows('game_jobs')->where('source', 'save')->pluck('id')->flip();
        // Delivery times of the jobs the plugin recorded, by route, cargo and revenue.
        $recorded = [];
        foreach ($rows('game_jobs')->where('source', 'plugin')->where('status', 'delivered')->get(['kind', 'src_company', 'src_city', 'dst_company', 'dst_city', 'cargo', 'revenue', 'game_time']) as $job) {
            /** @var array<string, mixed> $row */
            $row = (array) $job;
            $recorded[self::key($row)][] = is_numeric($row['game_time']) ? (int) $row['game_time'] : 0;
        }
        $truckNames = $rows('game_jobs')->whereNotNull('truck_name')->pluck('truck_name', 'truck')
            ->union($rows('drives')->whereNotNull('truck_name')->pluck('truck_name', 'truck'));

        $sii = str_replace("\r\n", "\n", $sii);
        $jobs = [...self::jobs($sii), ...self::carJobs($sii)];
        $depots = self::depots($sii);
        self::checkGame($game, [...array_column($depots, 'city'), ...array_column($jobs, 'src_city'), ...array_column($jobs, 'dst_city')]);
        $candidates = [];
        foreach ($jobs as $job) {
            // Two jobs of one kind are never delivered in the same game minute.
            $id = "save-{$job['kind']}-{$job['game_time']}";
            // An imported job must not use up the match of an equal job the plugin recorded later.
            if (! $imported->has($id)) {
                $candidates[self::key($job)][$id] = $job;
            }
        }
        $matched = 0;
        $new = [];
        foreach ($candidates as $key => $jobs) {
            // A job the plugin recorded is the equal job of the save delivered closest to it.
            foreach ($recorded[$key] ?? [] as $time) {
                $closest = null;
                foreach ($jobs as $id => $job) {
                    if ($closest === null || abs($job['game_time'] - $time) < abs($jobs[$closest]['game_time'] - $time)) {
                        $closest = $id;
                    }
                }
                if ($closest !== null) {
                    unset($jobs[$closest]);
                    $matched++;
                }
            }
            foreach ($jobs as $id => $job) {
                $new[$id] = [
                    ...$job,
                    'user_id' => $user->id, 'game' => $game->value, 'id' => $id, 'source' => 'save',
                    'truck_name' => $truckNames[$job['truck']] ?? null,
                    'car' => $job['car'] === null ? null : json_encode($job['car'], JSON_THROW_ON_ERROR),
                ];
            }
        }
        $depots = array_map(fn (array $d) => ['user_id' => $user->id, 'game' => $game->value, ...$d], $depots);

        // A concurrent import may have added some of them already.
        $added = DB::transaction(function () use ($new, $depots) {
            $added = 0;
            foreach (array_chunk(array_values($new), 500) as $chunk) {
                $added += DB::table('game_jobs')->insertOrIgnore($chunk);
            }
            foreach (array_chunk($depots, 500) as $chunk) {
                DB::table('depots')->insertOrIgnore($chunk);
            }

            return $added;
        });

        return ['imported' => $added, 'imported_before' => $imported->count(), 'plugin_not_in_save' => array_sum(array_map('count', $recorded)) - $matched, 'depots' => count($depots)];
    }

    /**
     * A save of the other game would end up in this one for good; mods add only a few cities.
     *
     * @param  list<string>  $cities  of the depots and jobs in the save
     */
    private static function checkGame(Game $game, array $cities): void
    {
        $path = config()->string('virtualtruck.names_dir')."/{$game->value}/cities.json";
        $known = json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        $cities = array_unique(array_filter($cities, fn (string $c) => $c !== ''));
        $unknown = is_array($known) ? count(array_filter($cities, fn (string $c) => ! array_key_exists($c, $known))) : count($cities);
        if ($unknown * 2 > count($cities)) {
            $name = $game === Game::Eut2 ? 'Euro Truck Simulator 2' : 'American Truck Simulator';
            throw new InvalidSaveException("Většinu měst v savu ({$unknown} z ".count($cities).") hra {$name} nezná. Je to save správné hry?");
        }
    }

    /**
     * @param  array<string, mixed>  $job
     */
    private static function key(array $job): string
    {
        // Car jobs without cargo (e.g. driving a car to a dealer) may differ in the cargo id between save and telemetry.
        $cargo = $job['kind'] === 'truck' ? $job['cargo'] : null;

        return json_encode([$job['kind'], $job['src_company'], $job['src_city'], $job['dst_company'], $job['dst_city'], $cargo, is_numeric($job['revenue']) ? (int) $job['revenue'] : 0], JSON_THROW_ON_ERROR);
    }

    /**
     * @return list<array{kind: string, status: string, game_time: int, src_company: string, src_city: string, dst_company: string, dst_city: string, cargo: string, xp: int, revenue: int, km: int, truck: string, mass: float, units: int, car: null}>
     */
    private static function jobs(string $sii): array
    {
        $jobs = [];
        foreach (self::blocks($sii, 'delivery_log_entry') as $body) {
            preg_match_all('/^ params\[(\d+)\]: (.*)$/m', $body, $m, PREG_SET_ORDER);
            $p = [];
            foreach ($m as [, $i, $value]) {
                $p[(int) $i] = trim($value, '"');
            }
            // Entries with an empty route (freerm) are not jobs; a missing one is an incomplete entry.
            self::requireComplete(array_key_exists(1, $p), 'delivery_log_entry');
            if ($p[1] === '') {
                continue;
            }
            // Stored once under its id, an incomplete job would stay even after importing a good save; the matching needs cargo and revenue too.
            self::requireComplete(is_numeric($p[0] ?? null) && ($p[2] ?? '') !== '' && ($p[3] ?? '') !== '' && is_numeric($p[5] ?? null), 'delivery_log_entry');
            [$srcCompany, $srcCity] = self::place($p[1]);
            [$dstCompany, $dstCity] = self::place($p[2] ?? '');
            $jobs[] = [
                'kind' => 'truck', 'status' => 'delivered',
                'game_time' => (int) ($p[0] ?? 0),
                'src_company' => $srcCompany, 'src_city' => $srcCity,
                'dst_company' => $dstCompany, 'dst_city' => $dstCity,
                'cargo' => self::without('cargo.', $p[3] ?? ''),
                'xp' => (int) ($p[4] ?? 0), 'revenue' => (int) ($p[5] ?? 0), 'km' => (int) ($p[6] ?? 0),
                'truck' => self::without('vehicle.', $p[16] ?? ''),
                'mass' => (float) ($p[22] ?? 0), 'units' => (int) ($p[23] ?? 0),
                'car' => null,
            ];
        }

        return $jobs;
    }

    /**
     * @return list<array{kind: string, status: string, game_time: int, src_company: string, src_city: string, dst_company: string, dst_city: string, cargo: ?string, xp: int, revenue: int, km: int, truck: string, mass: null, units: null, car: array<string, mixed>}>
     */
    private static function carJobs(string $sii): array
    {
        $jobs = [];
        foreach (self::blocks($sii, 'car_job_log_entry') as $body) {
            preg_match_all('/^ (\w+): (.*)$/m', $body, $m, PREG_SET_ORDER);
            $p = [];
            foreach ($m as [, $name, $value]) {
                $p[$name] = trim($value, '"');
            }
            $v = fn (string $name) => $p[$name] ?? '';
            self::requireComplete(is_numeric($v('end_time')) && $v('source') !== '' && $v('destination') !== '' && is_numeric($v('reward')) && $v('type') !== '', 'car_job_log_entry');
            [$srcCompany, $srcCity] = self::place($v('source'));
            [$dstCompany, $dstCity] = self::place($v('destination'));
            $jobs[] = [
                'kind' => 'car',
                'status' => $v('type') === 'finished_job' ? 'delivered' : $v('type'),
                'game_time' => (int) $v('end_time'),
                'src_company' => $srcCompany, 'src_city' => $srcCity,
                'dst_company' => $dstCompany, 'dst_city' => $dstCity,
                'cargo' => $v('cargo') === '' ? null : $v('cargo'),
                'xp' => 0, 'revenue' => (int) $v('reward'), 'km' => (int) $v('travelled_distance'),
                'truck' => self::without('vehicle.', $v('assigned_car')),
                'mass' => null, 'units' => null,
                'car' => [
                    'rating' => (int) $v('rating_lvl'),
                    'satisfaction' => ['cargo' => (int) $v('cargo_satisfaction'), 'time' => (int) $v('time_satisfaction'), 'car' => (int) $v('car_satisfaction')],
                    'priority' => ['cargo' => $v('customer_prio_cargo_handling') === 'true', 'time' => $v('customer_prio_time') === 'true', 'car' => $v('customer_prio_vehicle_appearance') === 'true'],
                    'job_type' => $v('job_type'),
                    'provisional_reward' => (int) $v('provisional_reward'),
                    'fines' => (int) $v('fines'),
                ],
            ];
        }

        return $jobs;
    }

    /**
     * All depots of the game economy, including those never delivered from or to.
     *
     * @return list<array{city: string, company: string}>
     */
    private static function depots(string $sii): array
    {
        preg_match_all('/^company : company\.volatile\.(\w+)\.(\w+) \{/m', $sii, $m, PREG_SET_ORDER);

        return array_map(fn (array $d) => ['city' => $d[2], 'company' => $d[1]], $m);
    }

    private static function requireComplete(bool $complete, string $unit): void
    {
        if (! $complete) {
            throw new InvalidSaveException("V savu je neúplná zakázka ({$unit} bez času, trasy, nákladu nebo výdělku), save se neimportoval.");
        }
    }

    /**
     * @return list<string>
     */
    private static function blocks(string $sii, string $unit): array
    {
        preg_match_all('/^'.$unit.' : \S+ \{\n(.*?)^\}/ms', $sii, $m);

        return $m[1];
    }

    /**
     * Company and city from `company.volatile.<company>.<city>`.
     *
     * @return array{string, string}
     */
    private static function place(string $id): array
    {
        $parts = explode('.', $id);

        return [$parts[count($parts) - 2] ?? '', $parts[count($parts) - 1]];
    }

    private static function without(string $prefix, string $value): string
    {
        return str_starts_with($value, $prefix) ? substr($value, strlen($prefix)) : $value;
    }
}
