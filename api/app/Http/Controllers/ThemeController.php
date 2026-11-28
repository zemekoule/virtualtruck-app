<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Theme;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class ThemeController extends Controller
{
    public function update(Request $request): Response
    {
        $request->validate(['theme' => ['present', 'nullable', 'string', Rule::enum(Theme::class)]]);
        $user = $this->user($request);
        $user->theme = $request->string('theme')->toString() ?: null;
        $user->save();

        return response()->noContent();
    }
}
