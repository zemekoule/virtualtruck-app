<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\Game;
use App\Save\InvalidSaveException;
use App\Save\SaveFile;
use App\Save\SaveImport;
use App\Telemetry\JobComputation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;

class SaveImportController extends Controller
{
    public function store(Request $request, Game $game, JobComputation $computation): JsonResponse
    {
        // A save is 2–3 MB, decrypted text up to ~25 MB.
        $request->validate(['save' => ['required', 'file', 'max:20480']]);
        /** @var UploadedFile $file */
        $file = $request->file('save');
        $user = $this->user($request);
        // Plugin jobs still waiting for the computation would not match their job in the save and end up twice.
        $computation->run($user, $game, wait: true);
        try {
            return response()->json(SaveImport::run($user, $game, SaveFile::text($file->getRealPath() ?: '')));
        } catch (InvalidSaveException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}
