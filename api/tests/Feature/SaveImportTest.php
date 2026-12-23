<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\Game;
use App\Models\User;
use App\Telemetry\JobComputation;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class SaveImportTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = '2a5fcb1791d22fb60245b3d8369ed0b2c27371563fbf1f3c9edf6b11825a5d0a';

    private const SAVE = <<<'SII'
        SiiNunit
        {
        company : company.volatile.tradeaux.prague {
         permanent_data: company.permanent.tradeaux
        }
        company : company.volatile.posped.brno {
         permanent_data: company.permanent.posped
        }
        delivery_log_entry : _nameless.1 {
         params: 24
         params[0]: 100
         params[1]: "company.volatile.tradeaux.prague"
         params[2]: "company.volatile.posped.brno"
         params[3]: cargo.apples
         params[4]: 300
         params[5]: 5000
         params[6]: 205
         params[16]: vehicle.daf.2021
         params[22]: 12.5
         params[23]: 3
        }
        delivery_log_entry : _nameless.2 {
         params: 24
         params[0]: 200
         params[1]: "company.volatile.posped.brno"
         params[2]: "company.volatile.tradeaux.prague"
         params[3]: cargo.milk
         params[4]: 310
         params[5]: 6000
         params[6]: 206
         params[16]: vehicle.daf.2021
         params[22]: 20
         params[23]: 1
        }
        delivery_log_entry : _nameless.3 {
         params: 24
         params[0]: 250
         params[1]: ""
        }
        car_job_log_entry : _nameless.4 {
         type: finished_job
         job_type: driving
         source: "company.volatile.tradeaux.prague"
         destination: "company.volatile.posped.brno"
         cargo: ""
         end_time: 300
         reward: 900
         provisional_reward: 950
         fines: 0
         travelled_distance: 210
         assigned_car: vehicle.skoda.superb
         rating_lvl: 4
         cargo_satisfaction: 1
         time_satisfaction: 2
         car_satisfaction: 1
         customer_prio_cargo_handling: false
         customer_prio_time: true
         customer_prio_vehicle_appearance: false
        }
        }

        SII;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    public function test_guest_cannot_import(): void
    {
        $this->app['auth']->forgetGuards();
        $this->upload(self::SAVE)->assertUnauthorized();
    }

    public function test_imports_jobs_the_plugin_did_not_record_and_depots(): void
    {
        // The plugin recorded the first job (same route, cargo and revenue) and knows the name of the truck.
        GameDataTest::job($this->user, '1794897126', 101, ['src_company' => 'tradeaux', 'src_city' => 'prague', 'dst_company' => 'posped', 'dst_city' => 'brno', 'cargo' => 'apples', 'revenue' => 5000, 'truck' => 'daf.2021', 'truck_name' => 'DAF NGD']);

        $this->upload(self::SAVE)->assertOk()->assertExactJson(['imported' => 2, 'imported_before' => 0, 'plugin_not_in_save' => 0, 'depots' => 2]);

        $jobs = DB::table('game_jobs')->where('source', 'save')->orderBy('id')->get()->keyBy('id');
        $this->assertSame(['save-car-300', 'save-truck-200'], $jobs->keys()->all());
        $truck = $jobs['save-truck-200'];
        $this->assertEquals(
            ['user_id' => $this->user->id, 'game' => 'eut2', 'kind' => 'truck', 'status' => 'delivered', 'game_time' => 200, 'src_company' => 'posped', 'src_city' => 'brno', 'dst_company' => 'tradeaux', 'dst_city' => 'prague', 'cargo' => 'milk', 'xp' => 310, 'revenue' => 6000, 'km' => 206, 'truck' => 'daf.2021', 'truck_name' => 'DAF NGD', 'mass' => 20.0, 'units' => 1, 'car' => null],
            array_intersect_key((array) $truck, array_flip(['user_id', 'game', 'kind', 'status', 'game_time', 'src_company', 'src_city', 'dst_company', 'dst_city', 'cargo', 'xp', 'revenue', 'km', 'truck', 'truck_name', 'mass', 'units', 'car'])),
        );
        $car = $jobs->get('save-car-300');
        $this->assertNotNull($car);
        $this->assertSame(['delivered', null, 900, 'skoda.superb'], [$car->status, $car->cargo, $car->revenue, $car->truck]);
        $this->assertSame(['rating' => 4, 'satisfaction' => ['cargo' => 1, 'time' => 2, 'car' => 1], 'priority' => ['cargo' => false, 'time' => true, 'car' => false], 'job_type' => 'driving', 'provisional_reward' => 950, 'fines' => 0], json_decode(is_string($car->car) ? $car->car : '', true));
        $this->assertEquals([['city' => 'brno', 'company' => 'posped'], ['city' => 'prague', 'company' => 'tradeaux']], DB::table('depots')->orderBy('city')->get(['city', 'company'])->map(fn (object $d) => (array) $d)->all());

        // Again: nothing new.
        $this->upload(self::SAVE)->assertOk()->assertExactJson(['imported' => 0, 'imported_before' => 2, 'plugin_not_in_save' => 0, 'depots' => 2]);
        $this->assertSame(3, DB::table('game_jobs')->count());
    }

    public function test_keeps_when_a_job_was_first_imported(): void
    {
        GameDataTest::job($this->user, '1794897126', 401);
        $this->travelTo(CarbonImmutable::parse('2026-12-23 10:00:00', 'UTC'));
        $this->upload(self::SAVE)->assertOk()->assertJsonPath('imported', 3);
        $this->travelTo(CarbonImmutable::parse('2026-12-24 10:00:00', 'UTC'));
        $later = str_replace('params[0]: 200', 'params[0]: 201', self::SAVE);
        $this->upload($later)->assertOk()->assertJsonPath('imported', 1);

        $imported = $this->getJson('/api/games/eut2')->assertOk()->collect('jobs')->pluck('imported_at', 'id')->sortKeys()->all();
        $this->assertSame([
            '1794897126' => null,
            'save-car-300' => '2026-12-23T10:00:00Z',
            'save-truck-100' => '2026-12-23T10:00:00Z',
            'save-truck-200' => '2026-12-23T10:00:00Z',
            'save-truck-201' => '2026-12-24T10:00:00Z',
        ], $imported);
    }

    public function test_an_imported_job_does_not_use_up_the_match_of_a_later_plugin_job(): void
    {
        $this->upload(self::SAVE)->assertOk()->assertJsonPath('imported', 3);
        // The plugin recorded an equal job (route, cargo, revenue) delivered later, also in the save.
        GameDataTest::job($this->user, '1794897126', 401, ['src_company' => 'tradeaux', 'src_city' => 'prague', 'dst_company' => 'posped', 'dst_city' => 'brno', 'cargo' => 'apples', 'revenue' => 5000]);
        $later = str_replace("}\n}\n", "}\ndelivery_log_entry : _nameless.5 {\n params: 24\n params[0]: 400\n params[1]: \"company.volatile.tradeaux.prague\"\n params[2]: \"company.volatile.posped.brno\"\n params[3]: cargo.apples\n params[5]: 5000\n}\n}\n", self::SAVE);

        $this->upload($later)->assertOk()->assertJsonPath('imported', 0);
        $this->assertSame(['save-car-300', 'save-truck-100', 'save-truck-200'], DB::table('game_jobs')->where('source', 'save')->orderBy('id')->pluck('id')->all());
    }

    public function test_a_plugin_job_matches_the_equal_job_of_the_save_delivered_closest_to_it(): void
    {
        // The plugin recorded only the later of two equal jobs (route, cargo, revenue).
        GameDataTest::job($this->user, '1794897126', 401, ['src_company' => 'tradeaux', 'src_city' => 'prague', 'dst_company' => 'posped', 'dst_city' => 'brno', 'cargo' => 'apples', 'revenue' => 5000]);
        $later = str_replace("}\n}\n", "}\ndelivery_log_entry : _nameless.5 {\n params: 24\n params[0]: 400\n params[1]: \"company.volatile.tradeaux.prague\"\n params[2]: \"company.volatile.posped.brno\"\n params[3]: cargo.apples\n params[5]: 5000\n}\n}\n", self::SAVE);

        $this->upload($later)->assertOk()->assertJsonPath('imported', 3)->assertJsonPath('plugin_not_in_save', 0);
        $this->assertSame(['save-car-300', 'save-truck-100', 'save-truck-200'], DB::table('game_jobs')->where('source', 'save')->orderBy('id')->pluck('id')->all());
    }

    public function test_reads_windows_line_endings(): void
    {
        $this->upload(str_replace("\n", "\r\n", self::SAVE))->assertOk()->assertJsonPath('imported', 3)->assertJsonPath('depots', 2);
    }

    public function test_waits_for_the_job_computation_before_matching(): void
    {
        $this->mock(JobComputation::class)->shouldReceive('run')->once()
            ->withArgs(fn (User $user, Game $game, bool $wait) => $user->is($this->user) && $game === Game::Eut2 && $wait);

        $this->upload(self::SAVE)->assertOk();
    }

    public function test_rejects_a_save_of_the_other_game(): void
    {
        $this->upload(self::SAVE, 'ats')->assertUnprocessable()
            ->assertJsonPath('message', 'Většinu měst v savu (2 z 2) hra American Truck Simulator nezná. Je to save správné hry?');

        $this->assertSame(0, DB::table('game_jobs')->count());
        $this->assertSame(0, DB::table('depots')->count());
    }

    public function test_rejects_jobs_of_the_other_game_in_a_save_without_depots(): void
    {
        $jobsOnly = preg_replace('/^company : .*?^}\n/ms', '', self::SAVE);
        $this->assertStringNotContainsString('company : ', (string) $jobsOnly);

        $this->upload((string) $jobsOnly, 'ats')->assertUnprocessable();
        $this->assertSame(0, DB::table('game_jobs')->count());
    }

    #[DataProvider('incompleteJobs')]
    public function test_rejects_a_save_with_an_incomplete_job(string $line, string $unit): void
    {
        $incomplete = str_replace($line."\n", '', self::SAVE);
        $this->assertNotSame(self::SAVE, $incomplete);

        $this->upload($incomplete)->assertUnprocessable()
            ->assertJsonPath('message', "V savu je neúplná zakázka ({$unit} bez času, trasy, nákladu nebo výdělku), save se neimportoval.");
        $this->assertSame(0, DB::table('game_jobs')->count());
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function incompleteJobs(): array
    {
        return [
            'source' => [' params[1]: "company.volatile.tradeaux.prague"', 'delivery_log_entry'],
            'time' => [' params[0]: 100', 'delivery_log_entry'],
            'destination' => [' params[2]: "company.volatile.posped.brno"', 'delivery_log_entry'],
            'cargo' => [' params[3]: cargo.apples', 'delivery_log_entry'],
            'revenue' => [' params[5]: 5000', 'delivery_log_entry'],
            'car time' => [' end_time: 300', 'car_job_log_entry'],
            'car destination' => [' destination: "company.volatile.posped.brno"', 'car_job_log_entry'],
            'car reward' => [' reward: 900', 'car_job_log_entry'],
            'car type' => [' type: finished_job', 'car_job_log_entry'],
        ];
    }

    public function test_a_failing_tool_is_not_reported_as_a_bad_save(): void
    {
        config(['virtualtruck.decrypt_truck' => 'decrypt_truck_missing']);
        $this->withoutExceptionHandling();

        $this->expectExceptionMessage('decrypt_truck exited with 127');
        $this->upload(self::SAVE);
    }

    public function test_reads_an_encrypted_save(): void
    {
        $iv = random_bytes(16);
        $body = openssl_encrypt((string) gzcompress(self::SAVE), 'aes-256-cbc', (string) hex2bin(self::KEY), OPENSSL_RAW_DATA, $iv);
        $encrypted = 'ScsC'.str_repeat("\0", 32).$iv.pack('V', strlen(self::SAVE)).$body;

        $this->upload($encrypted)->assertOk()->assertJsonPath('imported', 3);
    }

    public function test_reads_a_binary_save(): void
    {
        // `company : company.volatile.tradeaux.prague {}` would need encoded ids; a nameless unit shows the conversion itself.
        $string = fn (string $s) => pack('V', strlen($s)).$s;
        $binary = 'BSII'.pack('V', 3)
            .pack('V', 0)."\x01".pack('V', 1).$string('economy').pack('V', 0x27).$string('game_time').pack('V', 0)
            .pack('V', 1)."\xFF".pack('P', 0x12345678).pack('V', 100)
            .pack('V', 0)."\x00";

        $this->upload($binary)->assertOk()->assertExactJson(['imported' => 0, 'imported_before' => 0, 'plugin_not_in_save' => 0, 'depots' => 0]);
    }

    public function test_rejects_a_file_that_is_not_a_save(): void
    {
        $this->upload('hello')->assertUnprocessable()->assertJsonPath('message', 'Ze souboru se nepodařilo získat save hry (game.sii).');
        $this->upload('BSII....')->assertUnprocessable();
        $this->postJson('/api/games/eut2/save')->assertUnprocessable()->assertJsonValidationErrors('save');
    }

    /**
     * @return TestResponse<JsonResponse>
     */
    private function upload(string $content, string $game = 'eut2'): TestResponse
    {
        return $this->post("/api/games/{$game}/save", ['save' => UploadedFile::fake()->createWithContent('game.sii', $content)], ['Accept' => 'application/json']);
    }
}
