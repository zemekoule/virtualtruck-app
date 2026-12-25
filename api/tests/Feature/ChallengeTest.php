<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\Game;
use App\Models\User;
use App\Telemetry\JobComputation;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ChallengeTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_accept(): void
    {
        $this->putJson('/api/games/eut2/challenges/pas-autobus')->assertUnauthorized();
    }

    public function test_accepting_again_keeps_the_first_time(): void
    {
        $this->actingAs(User::factory()->create());
        $this->assertStringContainsString('"challenges":{}', (string) $this->getJson('/api/games/eut2')->getContent());

        $this->travelTo(CarbonImmutable::parse('2026-11-28 10:00:00', 'UTC'));
        $this->putJson('/api/games/eut2/challenges/pas-autobus')->assertNoContent();
        $this->travelTo(CarbonImmutable::parse('2026-11-29 10:00:00', 'UTC'));
        $this->putJson('/api/games/eut2/challenges/pas-autobus')->assertNoContent();

        $this->putJson('/api/games/eut2/challenges/pas-kamion')->assertNoContent();
        $this->putJson('/api/games/eut2/challenges/zastavky-autobus')->assertNoContent();

        $this->getJson('/api/games/eut2')->assertJsonPath('challenges', [
            'pas-autobus' => ['accepted_at' => '2026-11-28T10:00:00Z', 'level' => 1, 'home' => null],
            'pas-kamion' => ['accepted_at' => '2026-11-29T10:00:00Z', 'level' => 1, 'home' => null],
            'zastavky-autobus' => ['accepted_at' => '2026-11-29T10:00:00Z', 'level' => 1, 'home' => null],
        ]);
        $this->getJson('/api/games/ats')->assertJsonPath('challenges', []);
    }

    /** @return array<string, array{string}> */
    public static function atsChallenges(): array
    {
        return ['depots' => ['sklady-kamion'], 'route 66' => ['route66-auto']];
    }

    #[DataProvider('atsChallenges')]
    public function test_accepts_the_challenges_of_ats_there_only(string $challenge): void
    {
        $this->actingAs(User::factory()->create());
        $this->travelTo(CarbonImmutable::parse('2026-12-23 10:00:00', 'UTC'));
        $this->putJson("/api/games/ats/challenges/{$challenge}")->assertNoContent();
        $this->putJson("/api/games/eut2/challenges/{$challenge}")->assertNotFound();

        $this->getJson('/api/games/ats')->assertJsonPath('challenges', [$challenge => ['accepted_at' => '2026-12-23T10:00:00Z', 'level' => 1, 'home' => null]]);
        $this->getJson('/api/games/eut2')->assertJsonPath('challenges', []);
    }

    public function test_places_of_route_66_are_where_the_atlas_has_them(): void
    {
        /** @var list<array{id: string, name: string, x: int, y: int}> $places */
        $places = JobComputation::namesFile(Game::Ats, 'route66');
        $atlas = collect(JobComputation::namesFile(Game::Ats, 'atlas'))->keyBy('id');

        $this->assertCount(14, $places);
        foreach ($places as ['id' => $id, 'name' => $name, 'x' => $x, 'y' => $y]) {
            $this->assertEquals(['id' => $id, 'name' => $name, 'x' => $x, 'y' => $y], $atlas[$id]);
        }
    }

    public function test_accepts_the_next_level_and_keeps_the_first_time(): void
    {
        $this->actingAs(User::factory()->create());
        $this->putJson('/api/games/eut2/challenges/cestujici-autobus', ['level' => 2])->assertConflict()->assertJsonPath('message', 'Tuhle úroveň teď přijmout nejde, obnov stránku.');

        $this->travelTo(CarbonImmutable::parse('2026-12-01 10:00:00', 'UTC'));
        $this->putJson('/api/games/eut2/challenges/cestujici-autobus')->assertNoContent();
        $this->travelTo(CarbonImmutable::parse('2026-12-04 10:00:00', 'UTC'));
        $this->putJson('/api/games/eut2/challenges/cestujici-autobus', ['level' => 2])->assertNoContent();
        $this->putJson('/api/games/eut2/challenges/cestujici-autobus', ['level' => 2])->assertNoContent();

        $this->getJson('/api/games/eut2')->assertJsonPath('challenges', ['cestujici-autobus' => ['accepted_at' => '2026-12-01T10:00:00Z', 'level' => 2, 'home' => null]]);
    }

    public function test_capitals_keep_the_home_capital_from_acceptance(): void
    {
        $user = User::factory()->create(['home_country' => 'czech']);
        $this->actingAs($user)->putJson('/api/games/eut2/challenges/hlavni-mesta-autobus')->assertNoContent();
        $user->update(['home_country' => 'austria']);
        $this->putJson('/api/games/eut2/challenges/hlavni-mesta-autobus')->assertNoContent();
        $user->update(['home_country' => null]);
        $this->putJson('/api/games/eut2/challenges/hlavni-mesta-autobus')->assertNoContent();

        $this->getJson('/api/games/eut2')->assertJsonPath('challenges.hlavni-mesta-autobus.home', 'prague');
    }

    /** @return array<string, array{string|null}> */
    public static function homesWithoutCapital(): array
    {
        return [
            'no home country' => [null],
            'United Kingdom' => ['uk'],
            'capital not in the game' => ['russia'],
        ];
    }

    #[DataProvider('homesWithoutCapital')]
    public function test_capitals_need_a_home_capital_in_the_game(?string $home): void
    {
        $this->actingAs(User::factory()->create(['home_country' => $home]))
            ->putJson('/api/games/eut2/challenges/hlavni-mesta-autobus')
            ->assertUnprocessable()->assertJsonPath('message', 'Nejdřív v Nastavení vyber domovskou zemi, jejíž hlavní město je ve hře.');

        $this->assertSame(0, DB::table('challenges')->count());
    }

    /** @return array<string, array{string, mixed, int}> */
    public static function rejectedLevels(): array
    {
        return [
            'skips a level' => ['cestujici-autobus', 3, 409],
            'above the last one' => ['cestujici-autobus', 7, 422],
            'not a number' => ['cestujici-autobus', 'dva', 422],
            'challenge without levels' => ['pas-autobus', 2, 422],
        ];
    }

    #[DataProvider('rejectedLevels')]
    public function test_rejects_a_level_that_is_not_the_next_one(string $challenge, mixed $level, int $status): void
    {
        $this->actingAs(User::factory()->create());
        $this->putJson("/api/games/eut2/challenges/{$challenge}")->assertNoContent();

        $this->putJson("/api/games/eut2/challenges/{$challenge}", ['level' => $level])->assertStatus($status);

        $this->assertSame([1], DB::table('challenges')->pluck('level')->map(fn (mixed $l) => is_numeric($l) ? (int) $l : $l)->all());
    }

    /** @return array<string, array{string, string}> */
    public static function unknownChallenges(): array
    {
        return [
            'unknown id' => ['eut2', 'narnia'],
            'passport in ATS' => ['ats', 'pas-kamion'],
            'bus stops in ATS' => ['ats', 'zastavky-autobus'],
            'passengers in ATS' => ['ats', 'cestujici-autobus'],
            'capitals in ATS' => ['ats', 'hlavni-mesta-autobus'],
            'depots in ETS2' => ['eut2', 'sklady-kamion'],
        ];
    }

    #[DataProvider('unknownChallenges')]
    public function test_cannot_accept_an_unknown_challenge(string $game, string $challenge): void
    {
        $this->actingAs(User::factory()->create())->putJson("/api/games/{$game}/challenges/{$challenge}")->assertNotFound();

        $this->assertSame(0, DB::table('challenges')->count());
    }
}
