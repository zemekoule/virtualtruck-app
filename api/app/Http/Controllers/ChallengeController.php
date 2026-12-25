<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Game;
use App\Telemetry\JobComputation;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ChallengeController extends Controller
{
    /** Challenge id → number of its levels. */
    private const CHALLENGES = [
        'eut2' => ['pas-autobus' => 1, 'pas-kamion' => 1, 'zastavky-autobus' => 1, 'cestujici-autobus' => 6, 'hlavni-mesta-autobus' => 1],
        'ats' => ['sklady-kamion' => 1, 'route66-auto' => 1],
    ];

    /** Challenges counted from the capital of the home country, kept as it was at acceptance. */
    private const FROM_HOME_CAPITAL = ['hlavni-mesta-autobus'];

    public function store(Request $request, Game $game, string $challenge): Response
    {
        $levels = self::CHALLENGES[$game->value][$challenge] ?? null;
        abort_if($levels === null, 404);
        $request->validate(['level' => ['sometimes', 'integer', 'min:1', "max:{$levels}"]]);
        $level = $request->integer('level', 1);
        $user = $this->user($request);
        $key = ['user_id' => $user->id, 'game' => $game->value, 'challenge' => $challenge];

        if ($level === 1) {
            $home = null;
            if (in_array($challenge, self::FROM_HOME_CAPITAL, true) && ! DB::table('challenges')->where($key)->exists()) {
                $home = self::capitals($game)[$user->home_country ?? ''] ?? null;
                abort_if($home === null, 422, 'Nejdřív v Nastavení vyber domovskou zemi, jejíž hlavní město je ve hře.');
            }
            // Accepting again keeps the first time, the challenge counts from it.
            DB::table('challenges')->insertOrIgnore([...$key, 'accepted_at' => now(), 'home' => $home]);
        } else {
            // Only the next level, so a repeated request does not skip one; whether the previous one is done only the web knows.
            DB::table('challenges')->where($key)->where('level', $level - 1)->update(['level' => $level]);
            abort_unless(DB::table('challenges')->where($key)->where('level', $level)->exists(), 409, 'Tuhle úroveň teď přijmout nejde, obnov stránku.');
        }

        return response()->noContent();
    }

    /** @return array<string, string> country → city */
    private static function capitals(Game $game): array
    {
        /** @var list<array{id: string, city: string}> $capitals */
        $capitals = JobComputation::namesFile($game, 'capitals');

        return array_column($capitals, 'city', 'id');
    }
}
