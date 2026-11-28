<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Game;
use App\Telemetry\JobComputation;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class HomeCountryController extends Controller
{
    public function update(Request $request): Response
    {
        $request->validate(['home_country' => ['present', 'nullable', 'string', Rule::in(self::countries())]]);
        $user = $this->user($request);
        $user->home_country = $request->string('home_country')->toString() ?: null;
        $user->save();

        return response()->noContent();
    }

    /** @return list<string> */
    private static function countries(): array
    {
        /** @var list<array{id: string}> $countries */
        $countries = JobComputation::namesFile(Game::Eut2, 'fuel_prices');

        return array_column($countries, 'id');
    }
}
