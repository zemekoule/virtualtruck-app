<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Game;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ChallengeController extends Controller
{
    private const CHALLENGES = ['eut2' => ['pas-autobus', 'pas-kamion', 'zastavky-autobus']];

    public function store(Request $request, Game $game, string $challenge): Response
    {
        abort_unless(in_array($challenge, self::CHALLENGES[$game->value] ?? [], true), 404);
        // Accepting again keeps the first time, the challenge counts from it.
        DB::table('challenges')->insertOrIgnore(['user_id' => $this->user($request)->id, 'game' => $game->value, 'challenge' => $challenge, 'accepted_at' => now()]);

        return response()->noContent();
    }
}
