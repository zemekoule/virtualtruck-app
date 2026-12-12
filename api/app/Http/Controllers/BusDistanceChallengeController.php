<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Game;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BusDistanceChallengeController extends Controller
{
    private const RIDE_TYPES = ['line', 'tour', 'drive'];

    private const MAX_LEVELS = 10;

    public function store(Request $request, Game $game, string $id): Response
    {
        abort_unless($game === Game::Eut2, 404);
        $user = $this->user($request);
        $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'bus' => ['nullable', 'string', 'max:64', Rule::exists('game_jobs', 'truck')
                ->where(fn (Builder $query) => $query->where('user_id', $user->id)->where('game', $game->value)->where('kind', 'bus'))],
            'level_targets' => ['required', 'array', 'list', 'min:1', 'max:'.self::MAX_LEVELS],
            'level_targets.*' => ['required', 'integer', 'min:1', 'max:2147483647'],
            'ride_types' => ['required', 'array', 'list', 'min:1', 'max:3'],
            'ride_types.*' => ['bail', 'required', 'string', 'distinct', Rule::in(self::RIDE_TYPES)],
        ], [
            'name.*' => 'Zadej název výzvy o délce nejvýše 80 znaků.',
            'bus.*' => 'Vyber model autobusu z nabídky.',
            'level_targets.*' => 'Výzva musí mít 1 až '.self::MAX_LEVELS.' úrovní.',
            'level_targets.*.*' => 'Pro každou úroveň zadej kladný celý počet kilometrů do 2 147 483 647.',
            'ride_types.*' => 'Vyber alespoň jeden platný typ jízdy.',
            'ride_types.*.*' => 'Vyber platné typy jízd bez opakování.',
        ]);

        $targets = array_map(fn (mixed $target) => is_numeric($target) ? (int) $target : 0, $request->array('level_targets'));
        foreach ($targets as $index => $target) {
            if ($index > 0 && $target <= $targets[$index - 1]) {
                throw ValidationException::withMessages(['level_targets' => 'Každá další úroveň musí mít vyšší cíl než předchozí.']);
            }
        }
        $requestedTypes = $request->array('ride_types');
        $rules = [
            'name' => $request->string('name')->toString(),
            'bus' => $request->filled('bus') ? $request->string('bus')->toString() : null,
            'level_targets' => json_encode($targets, JSON_THROW_ON_ERROR),
            'ride_types' => json_encode(array_values(array_filter(self::RIDE_TYPES, fn (string $type) => in_array($type, $requestedTypes, true))), JSON_THROW_ON_ERROR),
        ];
        $key = ['user_id' => $user->id, 'id' => strtolower($id)];

        if (DB::table('bus_distance_challenges')->insertOrIgnore([...$key, ...$rules]) === 0) {
            DB::table('bus_distance_challenges')->where($key)->whereNull('accepted_at')->update($rules);
            abort_if(DB::table('bus_distance_challenges')->where($key)->whereNotNull('accepted_at')->exists(), 409, 'Přijatou výzvu už nelze upravit.');
        }

        return response()->noContent();
    }

    public function accept(Request $request, Game $game, string $id): Response
    {
        abort_unless($game === Game::Eut2, 404);
        $challenge = DB::table('bus_distance_challenges')->where('user_id', $this->user($request)->id)->where('id', strtolower($id));
        $updated = (clone $challenge)->whereNull('accepted_at')->update(['accepted_at' => now()]);
        abort_unless($updated > 0 || $challenge->whereNotNull('accepted_at')->exists(), 404);

        return response()->noContent();
    }

    public function advance(Request $request, Game $game, string $id): Response
    {
        abort_unless($game === Game::Eut2, 404);
        $request->validate(['level' => ['required', 'integer', 'min:2', 'max:'.self::MAX_LEVELS]]);
        $level = $request->integer('level');
        $challenge = DB::table('bus_distance_challenges')->where('user_id', $this->user($request)->id)->where('id', strtolower($id));
        $row = $challenge->first();
        abort_if($row === null, 404);
        abort_unless(is_string($row->accepted_at), 409, 'Nejdřív přijmi výzvu.');
        $targets = is_string($row->level_targets) ? json_decode($row->level_targets, true, flags: JSON_THROW_ON_ERROR) : [];
        abort_unless(is_array($targets) && $level <= count($targets), 409, 'Tuhle úroveň teď přijmout nejde.');

        // Only the next level, so a repeated request does not skip one; whether the previous one is done only the web knows.
        (clone $challenge)->where('level', $level - 1)->update(['level' => $level]);
        abort_unless($challenge->where('level', $level)->exists(), 409, 'Tuhle úroveň teď přijmout nejde, obnov stránku.');

        return response()->noContent();
    }
}
