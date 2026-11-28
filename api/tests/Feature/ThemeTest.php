<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ThemeTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{?string, ?string}> */
    public static function validThemes(): array
    {
        return [
            'journal' => ['journal', 'journal'],
            'classic' => ['classic', 'classic'],
            'cleared' => [null, null],
            'empty clears' => ['', null],
        ];
    }

    #[DataProvider('validThemes')]
    public function test_saves_theme(?string $sent, ?string $saved): void
    {
        $user = User::factory()->create(['theme' => 'classic']);

        $this->actingAs($user)->putJson('/api/user/theme', ['theme' => $sent])->assertNoContent();

        $this->assertSame($saved, $user->fresh()?->theme);
        $this->getJson('/api/user')->assertJsonPath('theme', $saved);
    }

    /** @return array<string, array{array<string, mixed>}> */
    public static function invalidPayloads(): array
    {
        return [
            'unknown theme' => [['theme' => 'neon']],
            'not a string' => [['theme' => ['journal']]],
            'missing' => [[]],
        ];
    }

    /** @param array<string, mixed> $payload */
    #[DataProvider('invalidPayloads')]
    public function test_rejects_invalid_theme(array $payload): void
    {
        $user = User::factory()->create(['theme' => 'journal']);

        $this->actingAs($user)->putJson('/api/user/theme', $payload)->assertUnprocessable();

        $this->assertSame('journal', $user->fresh()?->theme);
    }

    public function test_guest_cannot_set_theme(): void
    {
        $this->putJson('/api/user/theme', ['theme' => 'journal'])->assertUnauthorized();
    }
}
