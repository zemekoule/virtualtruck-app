<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class HomeCountryTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{?string, ?string}> */
    public static function validCountries(): array
    {
        return [
            'country of ETS2' => ['czech', 'czech'],
            'cleared' => [null, null],
            'empty clears' => ['', null],
        ];
    }

    #[DataProvider('validCountries')]
    public function test_saves_home_country(?string $sent, ?string $saved): void
    {
        $user = User::factory()->create(['home_country' => 'poland']);

        $this->actingAs($user)->putJson('/api/user/home-country', ['home_country' => $sent])->assertNoContent();

        $this->assertSame($saved, $user->fresh()?->home_country);
        $this->getJson('/api/user')->assertJsonPath('home_country', $saved);
    }

    /** @return array<string, array{array<string, mixed>}> */
    public static function invalidPayloads(): array
    {
        return [
            'unknown country' => [['home_country' => 'narnia']],
            'state of ATS' => [['home_country' => 'texas']],
            'missing' => [[]],
        ];
    }

    /** @param array<string, mixed> $payload */
    #[DataProvider('invalidPayloads')]
    public function test_rejects_invalid_home_country(array $payload): void
    {
        $user = User::factory()->create(['home_country' => 'poland']);

        $this->actingAs($user)->putJson('/api/user/home-country', $payload)->assertUnprocessable();

        $this->assertSame('poland', $user->fresh()?->home_country);
    }

    public function test_guest_cannot_set_home_country(): void
    {
        $this->putJson('/api/user/home-country', ['home_country' => 'czech'])->assertUnauthorized();
    }
}
