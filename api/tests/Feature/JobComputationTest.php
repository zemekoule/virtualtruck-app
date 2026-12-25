<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\DataFile;
use App\Enums\Game;
use App\Ingest\RawData;
use App\Models\User;
use App\Telemetry\JobComputation;
use App\Telemetry\Trace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class JobComputationTest extends TestCase
{
    use RefreshDatabase;

    // After FUEL_COST_SINCE, so jobs get a fuel cost.
    private const T = 1794900000;

    private User $user;

    private string $namesDir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->namesDir = sys_get_temp_dir().'/names-'.uniqid();
        mkdir("{$this->namesDir}/eut2", recursive: true);
        file_put_contents("{$this->namesDir}/eut2/fuel_places.json", json_encode([[1000, 0, 'czech', false], [5000, 0, 'czech', true]]));
        file_put_contents("{$this->namesDir}/eut2/fuel_prices.json", json_encode([['id' => 'czech', 'name' => 'Česko', 'price' => 2.0]]));
        file_put_contents("{$this->namesDir}/eut2/city_places.json", json_encode([[0, 0, 'praha'], [6000, 0, 'brno'], [20000, 0, 'ostrava']]));
        config(['virtualtruck.names_dir' => $this->namesDir]);
    }

    protected function tearDown(): void
    {
        foreach (glob("{$this->namesDir}/*") ?: [] as $dir) {
            array_map('unlink', glob("{$dir}/*") ?: []);
            rmdir($dir);
        }
        rmdir($this->namesDir);

        parent::tearDown();
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     */
    private function send(DataFile $file, array $lines, Game $game = Game::Eut2): void
    {
        $data = app(RawData::class);
        $data->store($this->user, $game, $file, $data->lastSeq($this->user, $game, $file) + 1, $lines);
    }

    private function compute(Game $game = Game::Eut2): void
    {
        app(JobComputation::class)->run($this->user, $game);
    }

    /**
     * @return array<string, mixed>
     */
    private function point(int $second, float $x, float $fuel, float $odometer, int $gameTime): array
    {
        return [
            'wall' => self::T + $second, 'game_time' => $gameTime, 'type' => 'trace', 'x' => $x, 'y' => 0.0, 'z' => 0.0, 'speed' => 20.0,
            'fuel' => $fuel, 'fuel_consumption' => 0.3, 'odometer' => $odometer, 'speed_limit' => 25.0, 'rest_stop' => 600, 'mandatory_break' => 600,
            'trailer_connected' => true,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function jobAttrs(): array
    {
        return [
            'cargo.id' => 'petrol', 'cargo' => 'Benzín', 'cargo.mass' => 21750, 'cargo.unit.count' => 30,
            'source.company.id' => 'ns_oil', 'source.company' => 'NS Oil', 'destination.company.id' => 'rosmark', 'destination.company' => 'Rosmark',
            'source.city.id' => 'praha', 'source.city' => 'Praha', 'destination.city.id' => 'brno', 'destination.city' => 'Brno',
            'delivery.time' => 4294967295, 'planned_distance.km' => 200, 'cargo.loaded' => true, 'job.market' => 'external_contracts',
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function takeJob(): array
    {
        return [
            ['wall' => self::T, 'game_time' => null, 'type' => 'truck', 'attrs' => ['brand_id' => 'man', 'brand' => 'MAN', 'id' => 'vehicle.man.tgx', 'name' => 'TGX', 'license.plate' => ' 9A5698']],
            ['wall' => self::T + 10, 'game_time' => 1002, 'type' => 'job', 'job_id' => '100', 'attrs' => $this->jobAttrs()],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function delivered(int $second): array
    {
        return [
            'wall' => self::T + $second, 'game_time' => 1100, 'type' => 'gameplay', 'id' => 'job.delivered', 'job_id' => '100', 'job' => $this->jobAttrs(),
            'attrs' => ['revenue' => 5000, 'earned.xp' => 300, 'distance.km' => 201.5, 'cargo.damage' => 0, 'auto.park.used' => false, 'auto.load.used' => true],
            'truck' => ['brand_id' => 'man', 'brand' => 'MAN', 'id' => 'vehicle.man.tgx', 'name' => 'TGX', 'license.plate' => ' 9A5698'],
        ];
    }

    /**
     * Drive from x=0 to the pump at x=1000 burning 10 l, refuel 100 l, take the job (T + 10) and drive on burning 30 l.
     *
     * @return list<array<string, mixed>>
     */
    private function trace(): array
    {
        return [
            $this->point(0, 0, 200, 0, 1000),
            $this->point(5, 990, 190, 1, 1001),
            $this->point(10, 995, 290, 1.2, 1002),
            $this->point(15, 3000, 270, 3, 1003),
            $this->point(20, 6000, 260, 6, 1004),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function job(): array
    {
        $job = DB::table('game_jobs')->where('id', '100')->first();
        $this->assertNotNull($job);

        /** @var array<string, mixed> */
        return (array) $job;
    }

    /**
     * @return array{end: int, plate: string|null, incidents: list<mixed>, trace: array<string, mixed>, timeline: list<array<string, mixed>>}
     */
    private function telemetry(): array
    {
        $telemetry = $this->job()['telemetry'];
        $this->assertIsString($telemetry);

        /** @var array{end: int, plate: string|null, incidents: list<mixed>, trace: array<string, mixed>, timeline: list<array<string, mixed>>} */
        return json_decode($telemetry, true);
    }

    public function test_delivered_job_with_fuel_cost(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();

        $job = $this->job();
        $this->assertSame(['delivered', 5000, 300, 202, 'man.tgx', 'praha', 'brno'], [$job['status'], $job['revenue'], $job['xp'], $job['km'], $job['truck'], $job['src_city'], $job['dst_city']]);
        $telemetry = $this->telemetry();
        // The fuel from the start and the refuel both cost 2.0: 30 l × 2.0.
        $this->assertSame(['driven_km' => 4.8, 'fuel_used' => 30.0, 'fuel_cost' => 60], array_intersect_key($telemetry['trace'], array_flip(['driven_km', 'fuel_used', 'fuel_cost'])));
        $this->assertSame(['start', 'delivered'], array_column($telemetry['timeline'], 'type'));

        $refuel = DB::table('refuels')->first();
        $this->assertNotNull($refuel);
        $this->assertSame([100.0, 'czech', 2.0, 'man.tgx'], [$refuel->litres, $refuel->country, $refuel->price, $refuel->truck]);
        $this->assertSame('MAN TGX', $job['truck_name']);
        $this->assertSame('9A5698', $telemetry['plate']);
    }

    /**
     * @return array<string, array{string, string, array<string, int>, string, int}>
     */
    public static function endEvents(): array
    {
        return [
            'job delivered' => ['job', 'job.delivered', ['revenue' => 5000], 'delivered', 5000],
            'job cancelled' => ['job', 'job.cancelled', ['cancel.penalty' => 700], 'cancelled', -700],
            'car job delivered' => ['car_job', 'car_job.delivered', ['revenue' => 5000], 'delivered', 5000],
            'car job cancelled' => ['car_job', 'car_job.cancelled', ['cancel.penalty' => 700], 'cancelled', -700],
            'bus job completed' => ['bus_job', 'bus_job.completed', ['revenue' => 5000], 'delivered', 5000],
            'bus job cancelled' => ['bus_job', 'bus_job.cancelled', ['cancel.penalty' => 700], 'cancelled', -700],
        ];
    }

    /**
     * @param  array<string, int>  $attrs
     */
    #[DataProvider('endEvents')]
    public function test_end_event_finishes_the_job(string $config, string $event, array $attrs, string $status, int $revenue): void
    {
        $this->send(DataFile::Events, [
            ['wall' => self::T + 10, 'game_time' => 1002, 'type' => $config, "{$config}_id" => '100', 'attrs' => $this->jobAttrs()],
            ['wall' => self::T + 20, 'game_time' => 1100, 'type' => 'gameplay', 'id' => $event, "{$config}_id" => '100', $config => $this->jobAttrs(), 'attrs' => $attrs],
        ]);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();

        $job = $this->job();
        $this->assertSame([$status, $revenue], [$job['status'], $job['revenue']]);
        // Delivered without distance.km falls back to the planned distance (200), cancelled has none.
        $this->assertSame($status === 'delivered' ? 200 : null, $job['km']);
    }

    public function test_job_stays_incomplete_until_its_trace_arrives(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, array_slice($this->trace(), 0, 3));
        $this->compute();
        $this->assertSame(0, $this->telemetry()['trace']['driven_km']);

        $this->send(DataFile::Trace, array_slice($this->trace(), 3));
        $this->compute();

        $this->assertSame(4.8, $this->telemetry()['trace']['driven_km']);
    }

    public function test_complete_job_is_not_computed_again(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();
        DB::table('game_jobs')->where('id', '100')->update(['revenue' => 1]);

        $this->send(DataFile::Trace, [$this->point(25, 7000, 255, 7, 1005)]);
        $this->compute();

        $this->assertSame(1, $this->job()['revenue']);
    }

    public function test_running_job_follows_the_trace(): void
    {
        $this->send(DataFile::Events, $this->takeJob());
        $this->send(DataFile::Trace, array_slice($this->trace(), 0, 3));
        $this->compute();
        $this->assertSame(['running', null, self::T + 10], [$this->job()['status'], $this->job()['revenue'], $this->telemetry()['end']]);

        $this->send(DataFile::Trace, array_slice($this->trace(), 3));
        $this->compute();

        $this->assertSame(self::T + 20, $this->telemetry()['end']);
    }

    /**
     * @return array<string, mixed>
     */
    private function otherJob(int $second): array
    {
        return ['wall' => self::T + $second, 'game_time' => 1003, 'type' => 'job', 'job_id' => '200', 'attrs' => [...$this->jobAttrs(), 'destination.city.id' => 'ostrava']];
    }

    public function test_events_ahead_of_their_trace_give_the_same_jobs(): void
    {
        $events = [...$this->takeJob(), $this->otherJob(17)];
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, array_slice($this->trace(), 0, 2));
        $this->compute();
        $this->send(DataFile::Trace, array_slice($this->trace(), 2));
        $this->compute();
        $inBatches = DB::table('game_jobs')->orderBy('id')->get(['id', 'status', 'telemetry'])->all();

        DB::table('game_jobs')->delete();
        $this->user = User::factory()->create();
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();

        $this->assertEquals(DB::table('game_jobs')->orderBy('id')->get(['id', 'status', 'telemetry'])->all(), $inBatches);
        $this->assertSame('suspended', $this->job()['status']);
    }

    public function test_suspended_job_is_computed_again_only_when_resumed(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->otherJob(17)]);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();
        DB::table('game_jobs')->where('id', '100')->update(['revenue' => 1]);

        $this->send(DataFile::Trace, [$this->point(25, 7000, 255, 7, 1005)]);
        $this->compute();
        $this->assertSame(['suspended', 1], [$this->job()['status'], $this->job()['revenue']]);

        $this->send(DataFile::Events, [['wall' => self::T + 30, 'game_time' => 1006, 'type' => 'job', 'job_id' => '100', 'attrs' => $this->jobAttrs()]]);
        $this->send(DataFile::Trace, [$this->point(30, 7500, 250, 7.5, 1006)]);
        $this->compute();

        $this->assertSame(['running', null], [$this->job()['status'], $this->job()['revenue']]);
    }

    public function test_computation_running_elsewhere_is_not_waited_for(): void
    {
        $this->send(DataFile::Events, $this->takeJob());
        $lock = Cache::lock("job-computation:{$this->user->id}:eut2", 600);
        $this->assertTrue($lock->get());

        $this->compute();
        $this->assertSame(0, DB::table('game_jobs')->count());

        $lock->release();
        $this->compute();
        $this->assertSame(1, DB::table('game_jobs')->count());
    }

    public function test_refuel_split_over_two_batches_is_one_refuel(): void
    {
        $this->send(DataFile::Events, $this->takeJob());
        $trace = $this->trace();
        $this->send(DataFile::Trace, array_slice($trace, 0, 3));
        $this->compute();
        // The fuel gauge fills up over two trace points.
        $this->send(DataFile::Trace, [$this->point(11, 995, 300, 1.2, 1002)]);
        $this->compute();

        $refuels = DB::table('refuels')->get();
        $this->assertCount(1, $refuels);
        $this->assertSame([110.0], $refuels->pluck('litres')->all());
    }

    /**
     * @param  list<array{int, int, string, bool}>  $fuelPlaces
     */
    private function atsNames(array $fuelPlaces = [[1000, 0, 'nevada', false]]): void
    {
        mkdir("{$this->namesDir}/ats");
        foreach ([
            'cars' => ['ford.f150_23'],
            'city_places' => [[0, 0, 'reno']],
            'fuel_places' => $fuelPlaces,
            'fuel_prices' => [['id' => 'utah', 'name' => 'Utah', 'price' => 2.0, 'petrol_price' => 1.0], ['id' => 'nevada', 'name' => 'Nevada', 'price' => 3.0, 'petrol_price' => 1.5]],
            'route66' => [['id' => 'chenoa', 'x' => 12000, 'y' => 0], ['id' => 'galena', 'x' => 15000, 'y' => 0]],
        ] as $name => $content) {
            file_put_contents("{$this->namesDir}/ats/{$name}.json", json_encode($content));
        }
    }

    /**
     * @return array<string, array{string, string, list<array{int, int, string, bool}>, array{string, bool, float}|null, int}>
     */
    public static function atsRefuels(): array
    {
        $garage = [1000, 0, 'utah', true];
        $pump = [1300, 0, 'nevada', false];

        return [
            'truck in a garage' => ['volvo.vnl2025', 'job', [$garage, $pump], ['utah', true, 1.7], 51],
            'truck at a pump' => ['volvo.vnl2025', 'job', [$pump], ['nevada', false, 3.0], 90],
            'car at a pump near a garage' => ['ford.f150_23', 'car_job', [$garage, $pump], ['nevada', false, 1.5], 45],
            'car in a garage far from a pump' => ['ford.f150_23', 'car_job', [$garage, [9000, 0, 'nevada', false]], null, 45],
        ];
    }

    /**
     * @param  list<array{int, int, string, bool}>  $places
     * @param  array{string, bool, float}|null  $refuel
     */
    #[DataProvider('atsRefuels')]
    public function test_car_in_ats_runs_on_petrol_and_does_not_refuel_in_a_garage(string $vehicle, string $config, array $places, ?array $refuel, int $fuelCost): void
    {
        $this->atsNames($places);
        $this->send(DataFile::Events, [
            ['wall' => self::T, 'game_time' => null, 'type' => 'truck', 'attrs' => ['id' => "vehicle.{$vehicle}", 'license.plate' => 'A1']],
            ['wall' => self::T + 10, 'game_time' => 1002, 'type' => $config, "{$config}_id" => '100', 'attrs' => $this->jobAttrs()],
            ['wall' => self::T + 20, 'game_time' => 1100, 'type' => 'gameplay', 'id' => "{$config}.delivered", "{$config}_id" => '100', $config => $this->jobAttrs(), 'attrs' => ['revenue' => 5000]],
        ], Game::Ats);
        // All the fuel is bought at the same place, the tank starts empty.
        $this->send(DataFile::Trace, [$this->point(5, 990, 0, 1, 1001), ...array_slice($this->trace(), 2)], Game::Ats);
        $this->compute(Game::Ats);

        $this->assertEquals(
            $refuel === null ? [] : [['country' => $refuel[0], 'garage' => (int) $refuel[1], 'price' => $refuel[2]]],
            DB::table('refuels')->get(['country', 'garage', 'price'])->map(fn (object $r) => (array) $r)->all(),
        );
        $this->assertSame(['fuel_used' => 30.0, 'fuel_cost' => $fuelCost], array_intersect_key($this->telemetry()['trace'], array_flip(['fuel_used', 'fuel_cost'])));
    }

    public function test_fuel_before_the_first_refuel_costs_the_price_where_the_vehicle_first_drives(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, [$this->point(10, 0, 200, 0, 1002), $this->point(15, 3000, 190, 3, 1003), $this->point(20, 6000, 170, 6, 1004)]);
        $this->compute();

        $this->assertSame(['fuel_used' => 30.0, 'fuel_cost' => 60], array_intersect_key($this->telemetry()['trace'], array_flip(['fuel_used', 'fuel_cost'])));
        $this->assertSame(0, DB::table('refuels')->count());
    }

    public function test_refuel_in_a_country_without_fuel_price_stops_the_computation(): void
    {
        file_put_contents("{$this->namesDir}/eut2/fuel_prices.json", json_encode([]));
        $this->send(DataFile::Events, $this->takeJob());
        $this->send(DataFile::Trace, $this->trace());

        $this->expectExceptionMessage('No fuel price for czech');
        $this->compute();
    }

    public function test_missing_fuel_places_stop_the_computation(): void
    {
        unlink("{$this->namesDir}/eut2/fuel_places.json");
        $this->send(DataFile::Events, $this->takeJob());

        $this->expectExceptionMessage('fuel_places.json');
        $this->compute();
    }

    public function test_event_without_expected_keys_is_skipped(): void
    {
        $this->send(DataFile::Events, [['wall' => self::T, 'game_time' => null, 'type' => 'trailer'], ['wall' => self::T, 'game_time' => null, 'type' => 'gameplay'], ...$this->takeJob()]);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();

        $this->assertSame('running', $this->job()['status']);
    }

    public function test_received_lines_start_the_computation(): void
    {
        $this->withoutDefer();
        $this->withToken($this->user->createToken('plugin')->plainTextToken);

        $this->postJson('/api/ingest/eut2/events', ['seq' => 1, 'lines' => [...$this->takeJob(), $this->delivered(20)]])->assertOk();
        $this->postJson('/api/ingest/eut2/trace', ['seq' => 1, 'lines' => $this->trace()])->assertOk();

        $this->assertSame([5000, 4.8], [$this->job()['revenue'], $this->telemetry()['trace']['driven_km']]);
    }

    public function test_fresh_computation_forgets_the_jobs_and_fuel_prices_computed_before(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, $this->trace());
        $this->compute();
        DB::table('game_jobs')->update(['revenue' => 1]);
        DB::table('refuels')->update(['price' => 9]);
        DB::table('trace_points')->update(['tank_price' => null]);
        DB::table('game_jobs')->insert(['user_id' => $this->user->id, 'game' => 'eut2', 'id' => 'gone', 'source' => 'plugin', 'kind' => 'truck', 'status' => 'running', 'game_time' => 0]);
        DB::table('drives')->insert(['user_id' => $this->user->id, 'game' => 'eut2', 'id' => '1', 'status' => 'running', 'km' => 5, 'telemetry' => '{}']);

        $this->assertSame(0, Artisan::call('jobs:compute', ['--fresh' => true]));

        $this->assertSame(['100'], DB::table('game_jobs')->pluck('id')->all());
        $this->assertSame([(string) self::T], DB::table('drives')->pluck('id')->all());
        $this->assertSame(5000, $this->job()['revenue']);
        $this->assertSame([2.0], DB::table('refuels')->pluck('price')->all());
        $this->assertSame(0, DB::table('trace_points')->whereNull('tank_price')->count());
    }

    /**
     * @return list<array{id: string, truck: string|null, truck_name: string|null, status: string, km: float, telemetry: array{src_city: string, dst_city: string, fuel_capacity: float|int|null, plate: string|null, incidents: list<mixed>, trace: array<string, mixed>, timeline: list<array<string, mixed>>, stops?: list<array{place: string, from: int, to: int}>}}>
     */
    private function drives(): array
    {
        /** @var list<array{id: string, truck: string|null, truck_name: string|null, status: string, km: float, telemetry: array{src_city: string, dst_city: string, fuel_capacity: float|int|null, plate: string|null, incidents: list<mixed>, trace: array<string, mixed>, timeline: list<array<string, mixed>>, stops?: list<array{place: string, from: int, to: int}>}}> */
        return DB::table('drives')->orderBy('id')->get()->map(fn (object $d) => [
            ...(array) $d,
            'telemetry' => json_decode(is_string($d->telemetry) ? $d->telemetry : '', true),
        ])->values()->all();
    }

    /**
     * After the job delivered at T + 20: a fine at T + 22 and a drive from Brno (x 6000) towards Ostrava.
     *
     * @return array{events: list<array<string, mixed>>, trace: list<array<string, mixed>>}
     */
    private function driveAfterJob(): array
    {
        return [
            'events' => [
                ...$this->takeJob(), $this->delivered(20),
                // Before the first trace point of the drive.
                ['wall' => self::T + 22, 'game_time' => 1007, 'type' => 'gameplay', 'id' => 'player.fined', 'attrs' => ['fine.offence' => 'red_signal', 'fine.amount' => 360], 'job' => null],
            ],
            'trace' => [...$this->trace(), $this->point(25, 6000, 255, 6.5, 1005), $this->point(30, 9000, 250, 9.5, 1006), $this->point(35, 18000, 240, 18.5, 1008)],
        ];
    }

    public function test_drives_outside_jobs_with_their_fines(): void
    {
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $trace);
        $this->compute();

        $drives = $this->drives();
        // To the job, then from Brno on, still running.
        $this->assertSame([(string) self::T, (string) (self::T + 25)], array_column($drives, 'id'));
        $this->assertSame([['finished', 1.0, 'praha', 'praha'], ['running', 12.0, 'brno', 'ostrava']], array_map(fn ($d) => [$d['status'], $d['km'], $d['telemetry']['src_city'], $d['telemetry']['dst_city']], $drives));
        $this->assertSame(['man.tgx', 'MAN TGX', '9A5698'], [$drives[1]['truck'], $drives[1]['truck_name'], $drives[1]['telemetry']['plate']]);
        $this->assertSame([['id' => 'player.fined', 'attrs' => ['fine.offence' => 'red_signal', 'fine.amount' => 360]]], $drives[1]['telemetry']['incidents']);
        $this->assertSame(['begin', 'incident', 'running'], array_column($drives[1]['telemetry']['timeline'], 'type'));
        $this->assertSame([], $this->telemetry()['incidents']);
    }

    /**
     * @return array<string, array{list<array{float, float}>, list<array{place: string, from: int, to: int}>}> x and speed every 5 s from T + 40, the places are at 12000 and 15000
     */
    public static function stopsNearPlaces(): array
    {
        $stop = fn (string $place, int $from, int $to) => ['place' => $place, 'from' => self::T + $from, 'to' => self::T + $to];

        return [
            'standing for two points' => [[[11850, 0], [11850, 0], [15000, 20]], [$stop('chenoa', 40, 45)]],
            'not quite still' => [[[12150, -0.1], [15000, 20]], [$stop('chenoa', 40, 40)]],
            'driving past' => [[[12000, 20], [15000, 0.5]], []],
            'too far' => [[[11849, 0], [12151, 0]], []],
            'both places' => [[[12000, 0], [15000, 0]], [$stop('chenoa', 40, 40), $stop('galena', 45, 45)]],
            'the same place again' => [[[12000, 0], [12500, 20], [12000, 0]], [$stop('chenoa', 40, 40), $stop('chenoa', 50, 50)]],
        ];
    }

    /**
     * @param  list<array{float, float}>  $points
     * @param  list<array{place: string, from: int, to: int}>  $stops
     */
    #[DataProvider('stopsNearPlaces')]
    public function test_drives_in_ats_keep_the_stops_near_places(array $points, array $stops): void
    {
        $this->atsNames();
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $this->send(DataFile::Events, $events, Game::Ats);
        $this->send(DataFile::Trace, array_slice($trace, 0, -1), Game::Ats);
        // Each point comes in its own batch, a stop goes on in the next one.
        foreach ($points as $i => [$x, $speed]) {
            $this->send(DataFile::Trace, [[...$this->point(40 + 5 * $i, $x, 240, $x / 1000 + 0.5, 1009 + $i), 'speed' => $speed]], Game::Ats);
            $this->compute(Game::Ats);
        }

        $this->assertSame([[], $stops], array_map(fn ($d) => $d['telemetry']['stops'] ?? null, $this->drives()));
    }

    public function test_stop_undone_by_a_loaded_save_is_left_out(): void
    {
        $this->atsNames();
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $this->send(DataFile::Events, $events, Game::Ats);
        $this->send(DataFile::Trace, [
            ...array_slice($trace, 0, -1),
            [...$this->point(40, 12000, 245, 12.5, 1009), 'speed' => 0.0],
            // The save is from before the stop.
            $this->point(100, 9000, 250, 9.5, 1006),
            [...$this->point(105, 15000, 240, 15.5, 1012), 'speed' => 0.0],
        ], Game::Ats);
        $this->compute(Game::Ats);

        $this->assertSame([[], [['place' => 'galena', 'from' => self::T + 105, 'to' => self::T + 105]]], array_map(fn ($d) => $d['telemetry']['stops'] ?? null, $this->drives()));
    }

    public function test_stop_during_a_job_does_not_belong_to_a_drive(): void
    {
        $this->atsNames();
        $this->send(DataFile::Events, $this->takeJob(), Game::Ats);
        $this->send(DataFile::Trace, [...array_slice($this->trace(), 0, -1), [...$this->point(20, 12000, 260, 12.5, 1005), 'speed' => 0.0]], Game::Ats);
        $this->compute(Game::Ats);

        $this->assertSame([[]], array_map(fn ($d) => $d['telemetry']['stops'] ?? null, $this->drives()));
    }

    public function test_drives_in_ets2_have_no_stops(): void
    {
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $trace);
        $this->compute();

        $this->assertArrayNotHasKey('stops', $this->drives()[0]['telemetry']);
    }

    public function test_drives_in_batches_are_the_same_as_at_once(): void
    {
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $trace = [...$trace, $this->point(3000, 18000, 240, 18.5, 1100), $this->point(3005, 20000, 235, 20.5, 1101)];
        $this->send(DataFile::Events, $events);
        foreach (array_chunk($trace, 2) as $chunk) {
            $this->send(DataFile::Trace, $chunk);
            $this->compute();
        }
        $inBatches = $this->drives();

        DB::table('drives')->delete();
        $this->user = User::factory()->create();
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $trace);
        $this->compute();

        $this->assertEquals(array_map(fn ($d) => [...$d, 'user_id' => 0], $inBatches), array_map(fn ($d) => [...$d, 'user_id' => 0], $this->drives()));
    }

    public function test_drive_ends_with_a_changed_tank(): void
    {
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $events[] = ['wall' => self::T + 40, 'game_time' => null, 'type' => 'truck', 'attrs' => ['brand_id' => 'man', 'brand' => 'MAN', 'id' => 'vehicle.man.tgx', 'name' => 'TGX', 'license.plate' => ' 9A5698', 'fuel.capacity' => 800]];
        $trace = [...$trace, $this->point(45, 18000, 240, 18.5, 1010), $this->point(50, 20000, 239.5, 20.5, 1012)];
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $trace);
        $this->compute();

        $drives = $this->drives();
        $this->assertSame([(string) self::T, (string) (self::T + 25), (string) (self::T + 45)], array_column($drives, 'id'));
        $this->assertSame([null, null, 800], array_column(array_column($drives, 'telemetry'), 'fuel_capacity'));
        $this->assertSame(0.5, $drives[2]['telemetry']['trace']['fuel_used']);
    }

    public function test_drive_ends_with_a_pause_and_a_vehicle_change(): void
    {
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $bus = ['brand_id' => 'volvo', 'brand' => 'Volvo', 'id' => 'vehicle.volvo.9700_23', 'name' => '9700', 'license.plate' => '2AE 8321', 'fuel.capacity' => 820];
        $events[] = ['wall' => self::T + 4000, 'game_time' => null, 'type' => 'truck', 'attrs' => $bus];
        // After a pause longer than 30 min, then in another vehicle.
        $trace = [...$trace, $this->point(2000, 18000, 240, 18.5, 1100), $this->point(2005, 20000, 235, 20.5, 1101), $this->point(4005, 20000, 500, 100, 1200), $this->point(4010, 23000, 495, 103, 1201)];
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $trace);
        $this->compute();

        $drives = $this->drives();
        $this->assertSame([(string) self::T, (string) (self::T + 25), (string) (self::T + 2000), (string) (self::T + 4005)], array_column($drives, 'id'));
        $this->assertSame([null, null, null, 820], array_column(array_column($drives, 'telemetry'), 'fuel_capacity'));
        $this->assertSame(['finished', 'finished', 'finished', 'running'], array_column($drives, 'status'));
        $this->assertSame(['man.tgx', 'man.tgx', 'man.tgx', 'volvo.9700_23'], array_column($drives, 'truck'));
    }

    public function test_visits_of_the_atlas_do_not_change_jobs_and_drives(): void
    {
        ['events' => $events, 'trace' => $trace] = $this->driveAfterJob();
        $visit = fn (int $offset) => ['wall' => self::T + $offset, 'game_time' => 1001, 'type' => 'atlas_visit', 'id' => '66779A4B9D0B0000'];
        $computed = fn () => [DB::table('game_jobs')->orderBy('id')->get()->toArray(), $this->drives()];
        $this->send(DataFile::Events, $events);
        $this->send(DataFile::Trace, $trace);
        $this->compute();
        $before = $computed();
        $this->assertNotSame([], $before[1]);

        $photo = ['wall' => self::T + 9001, 'game_time' => 1001, 'type' => 'atlas_photo', 'id' => 'ok_redriver', 'photo' => 'ats_20261222_202647_00.png', 'photo_wall' => self::T + 1];
        $this->send(DataFile::Events, [$visit(1), $visit(26), $visit(9000), $photo]);
        $this->compute();

        $this->assertEquals($before, $computed());
    }

    public function test_running_drive_gone_with_a_job_taken_later_is_removed(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, [...$this->trace(), $this->point(25, 6000, 255, 6.5, 1005), $this->point(30, 9000, 250, 9.5, 1006)]);
        $this->compute();
        $this->assertSame(['finished', 'running'], DB::table('drives')->orderBy('id')->pluck('status')->all());

        // The job was taken right after the delivery, its event arrives after the trace.
        $this->send(DataFile::Events, [['wall' => self::T + 21, 'game_time' => 1100, 'type' => 'job', 'job_id' => '200', 'attrs' => $this->jobAttrs()]]);
        $this->compute();

        $this->assertSame([(string) self::T], DB::table('drives')->pluck('id')->all());
    }

    /**
     * @return array<string, array{float, float}>
     */
    public static function carJobEnds(): array
    {
        return ['long enough for a drive' => [20000, 20.5], 'shorter than a km' => [18400, 18.9]];
    }

    #[DataProvider('carJobEnds')]
    public function test_drive_that_was_a_car_job_without_a_logged_start_is_left_out(float $x, float $odometer): void
    {
        $pause = 3000;
        $this->send(DataFile::Events, [['wall' => self::T + $pause + 10, 'game_time' => 1102, 'type' => 'gameplay', 'id' => 'car_job.delivered', 'attrs' => ['revenue' => 900], 'job' => null]]);
        $this->send(DataFile::Trace, [
            ...$this->trace(),
            $this->point($pause, 18000, 240, 18.5, 1100), $this->point($pause + 10, $x, 235, $odometer, 1102),
            $this->point($pause + 15, $x, 235, $odometer, 1103), $this->point($pause + 20, 24000, 230, 24.5, 1104),
        ]);
        $this->compute();

        $this->assertSame([(string) self::T, (string) (self::T + $pause + 15)], array_column($this->drives(), 'id'));
        $this->assertSame(0, DB::table('game_jobs')->count());
    }

    public function test_drive_shorter_than_a_km_is_left_out(): void
    {
        $this->send(DataFile::Events, [...$this->takeJob(), $this->delivered(20)]);
        $this->send(DataFile::Trace, [...$this->trace(), $this->point(25, 6500, 255, 6.5, 1005)]);
        $this->compute();

        $this->assertSame([(string) self::T], DB::table('drives')->pluck('id')->all());
    }

    public function test_trace_ends_at_the_priced_points(): void
    {
        $this->send(DataFile::Trace, $this->trace());

        $this->assertSame(self::T + 10, (new Trace($this->user->id, Game::Eut2, 3))->last()['wall'] ?? null);
        $this->assertSame([self::T, self::T + 5, self::T + 10], array_column((new Trace($this->user->id, Game::Eut2, 3))->between(self::T, self::T + 20), 'wall'));
    }
}
