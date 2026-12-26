<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\DataFile;
use App\Enums\Game;
use App\Ingest\RawData;
use App\Models\User;
use App\Telemetry\JobComputation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class GameDataTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @param  array<string, mixed>  $columns
     */
    public static function job(User $user, string $id, int $gameTime, array $columns = []): void
    {
        DB::table('game_jobs')->insert(['user_id' => $user->id, 'game' => 'eut2', 'id' => $id, 'source' => 'plugin', 'kind' => 'truck', 'status' => 'delivered', 'game_time' => $gameTime, ...$columns]);
    }

    public function test_guest_cannot_read(): void
    {
        $this->getJson('/api/games/eut2')->assertUnauthorized();
        $this->getJson('/api/games/eut2/position')->assertUnauthorized();
    }

    public function test_returns_own_data_of_the_game(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        self::job($user, '1', 100, ['telemetry' => '{"start":1,"market":"external_contracts"}', 'truck' => 'daf.2021', 'truck_name' => 'DAF NGD']);
        self::job($user, 'save-car-200', 200, ['source' => 'save', 'kind' => 'car', 'car' => '{"rating":4}']);
        self::job($other, '3', 300);
        DB::table('game_jobs')->insert(['user_id' => $user->id, 'game' => 'ats', 'id' => '4', 'source' => 'plugin', 'kind' => 'truck', 'status' => 'delivered', 'game_time' => 400]);
        DB::table('depots')->insert([['user_id' => $user->id, 'game' => 'eut2', 'city' => 'praha', 'company' => 'tradeaux'], ['user_id' => $other->id, 'game' => 'eut2', 'city' => 'brno', 'company' => 'posped']]);
        DB::table('cancellations')->insert(['user_id' => $user->id, 'game' => 'eut2', 'job_id' => '1']);
        self::job($user, '5', 50, ['kind' => 'bus', 'truck' => 'volvo.9700_23']);
        DB::table('drives')->insert([
            ['user_id' => $user->id, 'game' => 'eut2', 'id' => '40', 'truck' => 'daf.2021', 'truck_name' => 'DAF NGD', 'status' => 'finished', 'km' => 2.0, 'telemetry' => '{"start":40}'],
            ['user_id' => $user->id, 'game' => 'eut2', 'id' => '50', 'truck' => 'volvo.9700_23', 'truck_name' => 'Volvo 9700', 'status' => 'finished', 'km' => 12.5, 'telemetry' => '{"start":50}'],
            ['user_id' => $other->id, 'game' => 'eut2', 'id' => '60', 'truck' => null, 'truck_name' => null, 'status' => 'running', 'km' => 3.0, 'telemetry' => '{"start":60}'],
        ]);
        DB::table('refuels')->insert(['user_id' => $user->id, 'game' => 'eut2', 'wall' => '2026-11-16 20:38:32', 'last_wall' => '2026-11-16 20:38:42', 'game_time' => 150, 'truck' => 'daf.2021', 'litres' => 361.5, 'country' => 'czech', 'garage' => true, 'price' => 1.76]);

        $response = $this->actingAs($user)->getJson('/api/games/eut2')->assertOk();

        $response->assertJsonPath('jobs.*.id', ['save-car-200', '1', '5'])
            ->assertJsonPath('jobs.0.car', ['rating' => 4])
            ->assertJsonPath('jobs.0.telemetry', null)
            ->assertJsonPath('jobs.1.telemetry', ['start' => 1, 'market' => 'external_contracts'])
            ->assertJsonPath('jobs.1.truck_name', 'DAF NGD')
            ->assertJsonPath('drives', [['id' => '50', 'truck' => 'volvo.9700_23', 'truck_name' => 'Volvo 9700', 'status' => 'finished', 'km' => 12.5, 'telemetry' => ['start' => 50]]])
            ->assertJsonPath('depots', [['city' => 'praha', 'company' => 'tradeaux']])
            ->assertJsonPath('cancellations', ['1'])
            ->assertJsonPath('refuels', [['wall' => '2026-11-16T20:38:32Z', 'game_time' => 150, 'truck' => 'daf.2021', 'litres' => 361.5, 'country' => 'czech', 'garage' => true, 'price' => 1.76, 'kind' => 'truck']]);
    }

    public function test_drives_of_cars_are_returned_only_in_ats(): void
    {
        $user = User::factory()->create();
        foreach (['ats', 'eut2'] as $game) {
            foreach (['10' => 'ford.f150_23', '20' => 'volvo.vnl2025', '30' => null] as $id => $truck) {
                DB::table('drives')->insert(['user_id' => $user->id, 'game' => $game, 'id' => $id, 'truck' => $truck, 'status' => 'finished', 'km' => 2.0, 'telemetry' => '{}']);
            }
        }
        DB::table('drives')->insert(['user_id' => User::factory()->create()->id, 'game' => 'ats', 'id' => '40', 'truck' => 'ford.f150_23', 'status' => 'finished', 'km' => 2.0, 'telemetry' => '{}']);
        DB::table('game_jobs')->insert(['user_id' => $user->id, 'game' => 'ats', 'id' => '1', 'source' => 'plugin', 'kind' => 'bus', 'status' => 'delivered', 'game_time' => 1, 'truck' => 'volvo.vnl2025']);

        $this->actingAs($user)->getJson('/api/games/ats')->assertOk()->assertJsonPath('drives.*.id', ['10']);
        $this->getJson('/api/games/eut2')->assertOk()->assertJsonPath('drives', []);
    }

    public function test_refuels_tell_cars_in_ats_and_buses_in_ets2_from_trucks(): void
    {
        $user = User::factory()->create();
        foreach (['ats', 'eut2'] as $game) {
            foreach (['ford.f150_23', 'volvo.9700_23', 'volvo.vnl2025', null] as $minute => $truck) {
                DB::table('refuels')->insert(['user_id' => $user->id, 'game' => $game, 'wall' => "2026-11-16 20:0{$minute}:00", 'last_wall' => "2026-11-16 20:0{$minute}:00", 'truck' => $truck, 'litres' => 10, 'country' => 'utah', 'garage' => false, 'price' => 1]);
            }
        }
        self::job($user, '1', 1, ['kind' => 'bus', 'truck' => 'volvo.9700_23']);
        self::job(User::factory()->create(), '2', 1, ['kind' => 'bus', 'truck' => 'volvo.vnl2025']);

        // The latest first.
        $this->actingAs($user)->getJson('/api/games/ats')->assertOk()->assertJsonPath('refuels.*.kind', ['truck', 'truck', 'truck', 'car']);
        $this->getJson('/api/games/eut2')->assertOk()->assertJsonPath('refuels.*.kind', ['truck', 'truck', 'bus', 'truck']);
    }

    /**
     * @return array<string, array{list<array{int, mixed}>, list<string>, list<string>, 3?: list<array{int, string}>, 4?: list<int>}> visits, places of the later and of the earlier drive, events and trace points before the visits
     */
    public static function atlasVisits(): array
    {
        $ouachita = '66779A4B9D0B0000';
        $name = 'Řeka Ouachita';

        return [
            'first point' => [[[1000, $ouachita]], [], [$name]],
            'between points of the trace' => [[[1503, $ouachita]], [], [$name]],
            'in a pause after the last point' => [[[3900, $ouachita]], [$name], []],
            'after the last point, before the next drive' => [[[2003, $ouachita]], [], [$name]],
            'next drive right after the previous one' => [[[2004, $ouachita]], [$name], []],
            'before the first drive' => [[[999, $ouachita]], [], []],
            'on a drive in another vehicle' => [[[3010, $ouachita]], [], [], [], [3008]],
            'after a change of the vehicle' => [[[3003, $ouachita]], [], [], [[3002, 'truck']]],
            'on a job' => [[[3003, $ouachita]], [], [], [[3002, 'job']]],
            'on a car job' => [[[3003, $ouachita]], [], [], [[3002, 'car_job']]],
            'after a restart of the game' => [[[3003, $ouachita]], [], [], [[3002, 'start']]],
            'after a fine' => [[[3003, $ouachita]], [$name], [], [[3002, 'gameplay']]],
            'in the order of visits' => [[[1100, '666D6376B10B0001'], [1200, $ouachita]], [], ['Cross Timbers', $name]],
            'twice on a drive' => [[[1100, $ouachita], [1200, $ouachita]], [], [$name]],
            'again on a later drive' => [[[1100, $ouachita], [2004, $ouachita]], [$name], [$name]],
            'more places after the last point' => [[[3003, $ouachita], [3009, '666D6376B10B0001']], [$name], [], [], [3008]],
            'unknown place' => [[[1100, 'FFFFFFFFFFFFFFFF'], [1200, null], [1300, ['x']]], [], []],
        ];
    }

    /**
     * @param  list<array{int, mixed}>  $visits
     * @param  list<string>  $later
     * @param  list<string>  $earlier
     * @param  list<array{int, string}>  $events
     * @param  list<int>  $points
     */
    #[DataProvider('atlasVisits')]
    public function test_place_of_the_atlas_belongs_to_the_drive_on_which_it_was_visited(array $visits, array $later, array $earlier, array $events = [], array $points = []): void
    {
        $user = User::factory()->create();
        foreach (['ats', 'eut2'] as $game) {
            foreach (['1000' => [1000, 2000], '2004' => [2004, 3000]] as $id => [$start, $end]) {
                DB::table('drives')->insert(['user_id' => $user->id, 'game' => $game, 'id' => $id, 'truck' => 'ford.f150_23', 'status' => 'finished', 'km' => 2.0, 'telemetry' => json_encode(['start' => $start, 'end' => $end])]);
            }
        }
        $visit = fn (array $v) => ['wall' => $v[0], 'game_time' => null, 'type' => 'atlas_visit', 'id' => $v[1]];
        $store = fn (User $user, DataFile $file, array $lines) => $lines === [] ? 0 : app(RawData::class)->store($user, Game::Ats, $file, 1, $lines);
        $store($user, DataFile::Events, [...array_map(fn (array $e) => ['wall' => $e[0], 'type' => $e[1]], $events), ...array_map($visit, $visits)]);
        $store($user, DataFile::Trace, array_map(fn (int $wall) => ['wall' => $wall], [2000, 3000, ...$points]));
        $other = User::factory()->create();
        $store($other, DataFile::Events, [['wall' => 2002, 'type' => 'truck'], ['wall' => 3002, 'type' => 'truck'], $visit([1100, '66778FDAEE8B0000'])]);
        $store($other, DataFile::Trace, [['wall' => 2002], ['wall' => 3002]]);

        $this->actingAs($user)->getJson('/api/games/ats')->assertOk()
            ->assertJsonPath('drives.0.places.*.name', $later)
            ->assertJsonPath('drives.1.places.*.name', $earlier);
        $this->getJson('/api/games/eut2')->assertOk()->assertJsonMissingPath('drives.0.places');
    }

    /**
     * @return array<string, array{list<array{0: mixed, 1: mixed, 2?: int}>, list<string>, list<string>, 3?: list<array{int, string}>}> photos with the time of the event when it differs, places of the later and of the earlier drive, events before the photos
     */
    public static function atlasPhotos(): array
    {
        $name = 'Muzeum Červené řeky';

        return [
            'between points of the trace' => [[[1503, 'ok_redriver']], [], [$name]],
            'recorded long after the photo' => [[[1503, 'ok_redriver', 9000]], [], [$name]],
            'in a pause after the last point' => [[[2003, 'ok_redriver']], [], [$name]],
            'after the last drive' => [[[3003, 'ok_redriver', 3005]], [$name], []],
            'after the last drive, recorded later' => [[[3003, 'ok_redriver', 3014]], [], []],
            'between drives, recorded later' => [[[2003, 'ok_redriver', 9000]], [], []],
            'after a change of the vehicle' => [[[3003, 'ok_redriver']], [], [], [[3002, 'truck']]],
            'on a drive in another vehicle' => [[[3009, 'ok_redriver']], [], []],
            'before the first drive' => [[[999, 'ok_redriver']], [], []],
            'later than its record' => [[[1503, 'ok_redriver', 1502]], [], []],
            'again on a later drive' => [[[2500, 'ok_redriver'], [1503, 'ok_redriver']], [$name], [$name]],
            'without a position' => [[[1503, 'ne_montera']], [], ['Prodejna sportovních potřeb v Sidney']],
            'in the order of photos and visits' => [[[1700, 'ok_redriver'], [1400, 'ok_3sticks']], [], ['Památník Three Sticks', 'Řeka Ouachita', $name], [[1500, 'atlas_visit']]],
            'unknown landmark or time' => [[[1503, 'nowhere'], [1503, null], [null, 'ok_redriver', 1503], ['1503', 'ok_redriver', 1503]], [], []],
        ];
    }

    /**
     * @param  list<array{0: mixed, 1: mixed, 2?: int}>  $photos
     * @param  list<string>  $later
     * @param  list<string>  $earlier
     * @param  list<array{int, string}>  $events
     */
    #[DataProvider('atlasPhotos')]
    public function test_photographed_landmark_belongs_to_the_drive_on_which_the_photo_was_taken(array $photos, array $later, array $earlier, array $events = []): void
    {
        $user = User::factory()->create();
        foreach (['1000' => [1000, 2000], '2004' => [2004, 3000]] as $id => [$start, $end]) {
            DB::table('drives')->insert(['user_id' => $user->id, 'game' => 'ats', 'id' => $id, 'truck' => 'ford.f150_23', 'status' => 'finished', 'km' => 2.0, 'telemetry' => json_encode(['start' => $start, 'end' => $end])]);
        }
        app(RawData::class)->store($user, Game::Ats, DataFile::Events, 1, [
            ...array_map(fn (array $e) => ['wall' => $e[0], 'type' => $e[1], 'id' => '66779A4B9D0B0000'], $events),
            ...array_map(fn (array $p) => ['wall' => $p[2] ?? $p[0], 'game_time' => null, 'type' => 'atlas_photo', 'id' => $p[1], 'photo' => 'ats_19700101_000000_00.png', 'photo_wall' => $p[0]], $photos),
        ]);
        app(RawData::class)->store($user, Game::Ats, DataFile::Trace, 1, [['wall' => 2000], ['wall' => 3000], ['wall' => 3008]]);

        $this->actingAs($user)->getJson('/api/games/ats')->assertOk()
            ->assertJsonPath('drives.0.places.*.name', $later)
            ->assertJsonPath('drives.1.places.*.name', $earlier);
    }

    public function test_every_place_of_a_board_visited_on_a_drive_is_returned(): void
    {
        $user = User::factory()->create();
        DB::table('drives')->insert(['user_id' => $user->id, 'game' => 'ats', 'id' => '1000', 'truck' => 'ford.f150_23', 'status' => 'finished', 'km' => 2.0, 'telemetry' => json_encode(['start' => 1000, 'end' => 2000])]);
        /** @var array<string, array{id: string}> $atlas */
        $atlas = JobComputation::namesFile(Game::Ats, 'atlas');
        $boards = array_keys(array_filter($atlas, fn (array $p) => $p['id'] === 'touristbs.r66'));
        $this->assertCount(8, $boards);
        app(RawData::class)->store($user, Game::Ats, DataFile::Events, 1, array_map(fn (int|string $uid) => ['wall' => 1100, 'type' => 'atlas_visit', 'id' => (string) $uid], $boards));

        $this->actingAs($user)->getJson('/api/games/ats')->assertOk()->assertJsonCount(8, 'drives.0.places');
    }

    public function test_place_has_the_times_of_all_its_visits_on_the_drive(): void
    {
        $user = User::factory()->create();
        DB::table('drives')->insert(['user_id' => $user->id, 'game' => 'ats', 'id' => '1000', 'truck' => 'ford.f150_23', 'status' => 'finished', 'km' => 2.0, 'telemetry' => json_encode(['start' => 1000, 'end' => 2000])]);
        app(RawData::class)->store($user, Game::Ats, DataFile::Events, 1, [
            ['wall' => 1100, 'type' => 'atlas_visit', 'id' => '6660B9CCD98B0000'],
            ['wall' => 1200, 'type' => 'atlas_visit', 'id' => '66611FEAE28B0000'],
            ['wall' => 1300, 'type' => 'atlas_visit', 'id' => '6660B9CCD98B0000'],
            ['wall' => 1500, 'type' => 'atlas_photo', 'id' => 'ok_redriver', 'photo' => 'ats_19700101_000000_00.png', 'photo_wall' => 1400],
        ]);

        $this->actingAs($user)->getJson('/api/games/ats')->assertOk()
            ->assertJsonPath('drives.0.places.*.id', ['pointsoi.poi_r66_01', 'pointsoi.poi_r66_02', 'landmarks.ok_redriver'])
            ->assertJsonPath('drives.0.places.*.visits', [[1100, 1300], [1200], [1400]]);
    }

    public function test_number_of_queries_does_not_grow_with_visits_after_a_drive(): void
    {
        $user = User::factory()->create();
        DB::table('drives')->insert(['user_id' => $user->id, 'game' => 'ats', 'id' => '1000', 'truck' => 'ford.f150_23', 'status' => 'finished', 'km' => 2.0, 'telemetry' => json_encode(['start' => 1000, 'end' => 2000])]);
        $visit = fn (int $wall, string $uid) => ['wall' => $wall, 'type' => 'atlas_visit', 'id' => $uid];
        app(RawData::class)->store($user, Game::Ats, DataFile::Events, 1, [$visit(2001, '66779A4B9D0B0000')]);
        $queries = function () use ($user): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->actingAs($user)->getJson('/api/games/ats')->assertOk();

            return count(DB::getQueryLog());
        };
        $one = $queries();
        app(RawData::class)->store($user, Game::Ats, DataFile::Events, 2, [$visit(2002, '666D6376B10B0001'), $visit(2003, '666D6CA1E68B0001')]);

        $this->assertSame($one, $queries());
    }

    public function test_position_is_the_latest_own_trace_point(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->getJson('/api/games/eut2/position')->assertOk()->assertExactJson(['point' => null]);

        foreach ([[$user, 1, 10.5], [$user, 2, 20.5], [User::factory()->create(), 3, 30.5]] as [$owner, $seq, $x]) {
            DB::table('trace_points')->insert(['user_id' => $owner->id, 'game' => 'eut2', 'seq' => $seq, 'wall' => '2026-11-16 20:38:32', 'data' => json_encode(['wall' => 1, 'x' => $x, 'z' => 1])]);
        }

        $this->getJson('/api/games/eut2/position')->assertOk()->assertExactJson(['point' => ['wall' => 1, 'x' => 20.5, 'z' => 1]]);
    }
}
