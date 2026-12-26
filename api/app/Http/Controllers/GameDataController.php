<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Game;
use App\Telemetry\JobComputation;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GameDataController extends Controller
{
    private const JOB_COLUMNS = ['id', 'kind', 'status', 'game_time', 'src_company', 'src_city', 'dst_company', 'dst_city', 'cargo', 'xp', 'revenue', 'km', 'truck', 'truck_name', 'mass', 'units', 'car', 'telemetry', 'imported_at'];

    // The plugin records a photo within a second or two, a new start of the game takes longer than this.
    private const PHOTO_DELAY_S = 10;

    public function show(Request $request, Game $game): JsonResponse
    {
        $user = $this->user($request);
        $rows = fn (string $table) => DB::table($table)->where('user_id', $user->id)->where('game', $game->value);

        // SDK does not tell a car or a bus from a truck, a vehicle that drove a bus job is a bus.
        [$kind, $vehicles] = $game === Game::Ats
            ? ['car', JobComputation::namesFile($game, 'cars')]
            : ['bus', $rows('game_jobs')->where('kind', 'bus')->whereNotNull('truck')->distinct()->pluck('truck')->all()];
        // The web shows only the drives of buses in ETS2 and cars in ATS.
        $drives = $rows('drives')->whereIn('truck', $vehicles)->orderByDesc('id')->get(['id', 'truck', 'truck_name', 'status', 'km', 'telemetry'])->map(fn (object $d) => [
            ...(array) $d,
            'telemetry' => self::decoded($d->telemetry),
        ])->all();
        if ($game === Game::Ats) {
            $drives = self::withPlaces($drives, $rows);
        }

        return response()->json([
            'jobs' => $rows('game_jobs')->orderByDesc('game_time')->orderBy('id')->get(self::JOB_COLUMNS)->map(fn (object $j) => [
                ...(array) $j,
                'car' => self::decoded($j->car),
                'telemetry' => self::decoded($j->telemetry),
                'imported_at' => is_string($j->imported_at) ? CarbonImmutable::parse($j->imported_at, 'UTC')->toIso8601ZuluString() : null,
            ]),
            'drives' => $drives,
            'depots' => $rows('depots')->orderBy('city')->orderBy('company')->get(['city', 'company']),
            'cancellations' => $rows('cancellations')->orderBy('job_id')->pluck('job_id'),
            // An object even when empty, the web reads it by challenge id.
            'challenges' => (object) $rows('challenges')->get(['challenge', 'accepted_at', 'level', 'home'])->keyBy('challenge')->map(fn (object $c) => [
                'accepted_at' => CarbonImmutable::parse(is_string($c->accepted_at) ? $c->accepted_at : '', 'UTC')->toIso8601ZuluString(),
                'level' => is_numeric($c->level) ? (int) $c->level : 1,
                'home' => $c->home,
            ])->all(),
            'bus_distance_challenges' => $game === Game::Eut2
                ? DB::table('bus_distance_challenges')->where('user_id', $user->id)->orderByDesc('accepted_at')->orderBy('id')
                    ->get(['id', 'name', 'bus', 'level_targets', 'ride_types', 'level', 'accepted_at'])->map(fn (object $c) => [
                        ...((array) $c),
                        'level_targets' => self::decoded($c->level_targets),
                        'ride_types' => self::decoded($c->ride_types),
                        'level' => is_numeric($c->level) ? (int) $c->level : 1,
                        'accepted_at' => is_string($c->accepted_at) ? CarbonImmutable::parse($c->accepted_at, 'UTC')->toIso8601ZuluString() : null,
                    ])
                : [],
            'refuels' => $rows('refuels')->orderByDesc('wall')->get(['wall', 'game_time', 'truck', 'litres', 'country', 'garage', 'price'])->map(fn (object $r) => [
                ...(array) $r,
                'wall' => CarbonImmutable::parse(is_string($r->wall) ? $r->wall : '', 'UTC')->toIso8601ZuluString(),
                'garage' => (bool) $r->garage,
                'kind' => in_array($r->truck, $vehicles, true) ? $kind : 'truck',
            ]),
        ]);
    }

    public function position(Request $request, Game $game): JsonResponse
    {
        $data = DB::table('trace_points')->where('user_id', $this->user($request)->id)->where('game', $game->value)->orderByDesc('seq')->value('data');

        return response()->json(['point' => self::decoded($data)]);
    }

    /**
     * @param  array<mixed>  $drives  the latest first
     * @param  \Closure(string): Builder  $rows
     * @return list<array<string, mixed>>
     */
    private static function withPlaces(array $drives, \Closure $rows): array
    {
        /** @var list<array{telemetry: array{start: int, end: int}}> $drives */
        /** @var array<string, array{id: string, name: string, x?: int, y?: int}> $atlas */
        $atlas = JobComputation::namesFile(Game::Ats, 'atlas');
        $visits = [];
        foreach ($rows('game_events')->whereIn('type', ['atlas_visit', 'atlas_photo'])->orderBy('seq')->pluck('data', 'seq') as $seq => $data) {
            /** @var array{wall: int, type: string, id?: mixed, photo_wall?: mixed} $event */
            $event = self::decoded($data);
            $photo = $event['type'] === 'atlas_photo';
            $id = is_string($event['id'] ?? null) ? $event['id'] : '';
            $key = $photo ? "landmarks.{$id}" : $id;
            $wall = $photo ? $event['photo_wall'] ?? null : $event['wall'];
            if (isset($atlas[$key]) && is_int($wall) && $wall <= $event['wall']) {
                // Nothing says whether an older photo was taken in the same game after the last point, the plugin may have been missing then.
                $visits[] = ['wall' => $wall, 'seq' => $photo && $event['wall'] - $wall > self::PHOTO_DELAY_S ? null : $seq, 'key' => $key];
            }
        }
        usort($visits, fn (array $a, array $b) => $a['wall'] <=> $b['wall']);
        $places = [];
        $until = [];
        foreach ($visits as $visit) {
            $drive = collect($drives)->search(fn (array $d) => $d['telemetry']['start'] <= $visit['wall']);
            if ($drive === false) {
                continue;
            }
            $end = $drives[$drive]['telemetry']['end'];
            if ($visit['wall'] > $end) {
                if ($visit['seq'] === null) {
                    continue;
                }
                $until[$drive] ??= self::lastsUntil($end, $rows);
                if (gmdate('Y-m-d H:i:s', $visit['wall']) >= $until[$drive]['wall'] || $visit['seq'] > $until[$drive]['seq']) {
                    continue;
                }
            }
            // Loading an older save lets the player visit a place again.
            $places[$drive][$visit['key']] = [...$atlas[$visit['key']], 'visits' => [...$places[$drive][$visit['key']]['visits'] ?? [], $visit['wall']]];
        }

        return array_map(fn (array $d, int $i) => [...$d, 'places' => array_values($places[$i] ?? [])], $drives, array_keys($drives));
    }

    /**
     * The trace has a point every 5 s and none in a pause, so a drive lasts until the next point or change of the vehicle or job.
     *
     * @param  \Closure(string): Builder  $rows
     * @return array{wall: string, seq: int} the time of the point and the sequence of the change
     */
    private static function lastsUntil(int $end, \Closure $rows): array
    {
        $after = gmdate('Y-m-d H:i:s', $end);
        $wall = $rows('trace_points')->where('wall', '>', $after)->min('wall');
        $seq = $rows('game_events')->where('wall', '>', $after)->whereIn('type', ['start', 'truck', 'job', 'car_job', 'bus_job'])->min('seq');

        return ['wall' => is_string($wall) ? $wall : '9999', 'seq' => is_numeric($seq) ? (int) $seq : PHP_INT_MAX];
    }

    private static function decoded(mixed $value): mixed
    {
        return is_string($value) ? json_decode($value, true, flags: JSON_THROW_ON_ERROR) : null;
    }
}
