<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class BusDistanceChallengeTest extends TestCase
{
    use RefreshDatabase;

    private const ID = 'd40af357-f930-4dfb-9a9c-bfd8b84bbca1';

    private const URL = '/api/games/eut2/bus-distance-challenges/'.self::ID;

    private const RULES = ['name' => 'Kilometry se Scanií', 'bus' => 'scania.coach', 'level_targets' => [1000], 'ride_types' => ['line', 'tour']];

    public function test_drafts_are_editable_until_the_first_acceptance(): void
    {
        $driver = User::factory()->create();
        $this->recordVehicle($driver, self::RULES['bus'], 'bus');
        $this->putJson(self::URL, self::RULES)->assertUnauthorized();
        $this->putJson(self::URL.'/accept')->assertUnauthorized();

        $this->actingAs($driver);
        $this->putJson(self::URL, [...self::RULES, 'name' => 'První návrh', 'level_targets' => [80]])->assertNoContent();
        $this->getJson('/api/games/eut2')
            ->assertJsonPath('bus_distance_challenges.0.accepted_at', null)
            ->assertJsonPath('bus_distance_challenges.0.name', 'První návrh');
        $this->putJson(self::URL, self::RULES)->assertNoContent();
        $this->putJson(self::URL, self::RULES)->assertNoContent();
        $this->travelTo(CarbonImmutable::parse('2026-12-11 11:00:00', 'UTC'));
        $this->putJson(self::URL.'/accept')->assertNoContent();
        $this->travelTo(CarbonImmutable::parse('2026-12-11 12:00:00', 'UTC'));
        $this->putJson(self::URL.'/accept')->assertNoContent();
        $this->putJson(self::URL, self::RULES)->assertConflict();
        $this->putJson(self::URL, [...self::RULES, 'level_targets' => [2000]])->assertConflict();
        $this->getJson('/api/games/eut2')->assertJsonPath('bus_distance_challenges', [[
            'id' => self::ID,
            ...self::RULES,
            'level' => 1,
            'accepted_at' => '2026-12-11T11:00:00Z',
        ]]);
        $this->putJson('/api/games/ats/bus-distance-challenges/'.self::ID, self::RULES)->assertNotFound();
        $this->getJson('/api/games/ats')->assertJsonPath('bus_distance_challenges', []);

        $this->actingAs(User::factory()->create());
        $this->getJson('/api/games/eut2')->assertJsonPath('bus_distance_challenges', []);
        $this->putJson(self::URL.'/accept')->assertNotFound();
        $this->putJson(self::URL, self::RULES)->assertUnprocessable()->assertJsonValidationErrors('bus');
    }

    /** @return array<string, array{array<string, mixed>, string}> */
    public static function invalidRules(): array
    {
        return [
            'blank name' => [['name' => '   '], 'name'],
            'long name' => [['name' => str_repeat('ž', 81)], 'name'],
            'truck' => [['bus' => 'scania.truck'], 'bus'],
            'no levels' => [['level_targets' => []], 'level_targets'],
            'too many levels' => [['level_targets' => range(1, 11)], 'level_targets'],
            'zero km' => [['level_targets' => [0]], 'level_targets.0'],
            'fractional km' => [['level_targets' => [2.5]], 'level_targets.0'],
            'same target' => [['level_targets' => [100, 100]], 'level_targets'],
            'lower target' => [['level_targets' => [100, 80]], 'level_targets'],
            'no ride types' => [['ride_types' => []], 'ride_types'],
            'unknown ride type' => [['ride_types' => ['drive', 'unknown']], 'ride_types.1'],
            'repeated ride type' => [['ride_types' => ['line', 'line']], 'ride_types.0'],
        ];
    }

    /** @param array<string, mixed> $rules */
    #[DataProvider('invalidRules')]
    public function test_invalid_rules_are_rejected(array $rules, string $error): void
    {
        $driver = User::factory()->create();
        $this->recordVehicle($driver, self::RULES['bus'], 'bus');
        $this->recordVehicle($driver, 'scania.truck', 'truck');
        $this->actingAs($driver)->putJson(self::URL, [...self::RULES, ...$rules])->assertUnprocessable()->assertJsonValidationErrors($error);
        $this->assertDatabaseCount('bus_distance_challenges', 0);
    }

    public function test_a_challenge_can_include_all_buses(): void
    {
        $this->actingAs(User::factory()->create());
        $this->putJson(self::URL, ['name' => '  Zimní kilometry  ', 'level_targets' => [800], 'ride_types' => ['drive', 'tour']])->assertNoContent();
        $this->getJson('/api/games/eut2')
            ->assertJsonPath('bus_distance_challenges.0.name', 'Zimní kilometry')
            ->assertJsonPath('bus_distance_challenges.0.bus', null)
            ->assertJsonPath('bus_distance_challenges.0.ride_types', ['tour', 'drive']);
    }

    public function test_levels_can_only_be_accepted_in_order(): void
    {
        $this->actingAs(User::factory()->create());
        $this->putJson(self::URL, ['name' => 'Kilometry po úrovních', 'level_targets' => [100, 300, 500], 'ride_types' => ['line']])->assertNoContent();
        $this->putJson(self::URL.'/level', ['level' => 2])->assertConflict()->assertJsonPath('message', 'Nejdřív přijmi výzvu.');
        $this->putJson(self::URL.'/accept')->assertNoContent();
        $this->putJson(self::URL.'/level', ['level' => 3])->assertConflict();
        $this->putJson(self::URL.'/level', ['level' => 2])->assertNoContent();
        $this->putJson(self::URL.'/level', ['level' => 2])->assertNoContent();
        $this->putJson(self::URL.'/level', ['level' => 3])->assertNoContent();
        $this->putJson(self::URL.'/level', ['level' => 4])->assertConflict();
        $this->getJson('/api/games/eut2')->assertJsonPath('bus_distance_challenges.0.level', 3);

        $this->actingAs(User::factory()->create());
        $this->putJson(self::URL.'/level', ['level' => 2])->assertNotFound();
    }

    private function recordVehicle(User $driver, string $model, string $kind): void
    {
        DB::table('game_jobs')->insert([
            'user_id' => $driver->id,
            'game' => 'eut2',
            'id' => $model,
            'source' => 'sdk',
            'kind' => $kind,
            'status' => 'delivered',
            'game_time' => 1,
            'truck' => $model,
        ]);
    }
}
