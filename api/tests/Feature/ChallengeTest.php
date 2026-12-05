<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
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

        $this->getJson('/api/games/eut2')->assertJsonPath('challenges', ['pas-autobus' => '2026-11-28T10:00:00Z', 'pas-kamion' => '2026-11-29T10:00:00Z', 'zastavky-autobus' => '2026-11-29T10:00:00Z']);
        $this->getJson('/api/games/ats')->assertJsonPath('challenges', []);
    }

    /** @return array<string, array{string, string}> */
    public static function unknownChallenges(): array
    {
        return [
            'unknown id' => ['eut2', 'narnia'],
            'passport in ATS' => ['ats', 'pas-kamion'],
            'bus stops in ATS' => ['ats', 'zastavky-autobus'],
        ];
    }

    #[DataProvider('unknownChallenges')]
    public function test_cannot_accept_an_unknown_challenge(string $game, string $challenge): void
    {
        $this->actingAs(User::factory()->create())->putJson("/api/games/{$game}/challenges/{$challenge}")->assertNotFound();

        $this->assertSame(0, DB::table('challenges')->count());
    }
}
