<?php

declare(strict_types=1);

namespace App\Save;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use RuntimeException;

class SaveFile
{
    /** Text of a game.sii: decrypt_truck decrypts it and converts the binary format (g_save_format "0"), a text file it returns as is. */
    public static function text(string $path): string
    {
        $out = tempnam(sys_get_temp_dir(), 'sii');
        if ($out === false) {
            throw new RuntimeException('No temporary file for the save.');
        }
        try {
            $result = Process::timeout(120)->run([config()->string('virtualtruck.decrypt_truck'), $path, $out]);
            $text = (string) file_get_contents($out);
        } finally {
            @unlink($out);
        }
        // It exits with 0 also when it rejects the file, 101 is a panic on a malformed one; anything else is the tool, not the file.
        if (! in_array($result->exitCode(), [0, 101], true)) {
            throw new RuntimeException("decrypt_truck exited with {$result->exitCode()}: ".trim($result->errorOutput()));
        }
        if (! str_starts_with($text, 'SiiNunit')) {
            Log::warning('decrypt_truck did not return a save', ['stderr' => trim($result->errorOutput())]);
            throw new InvalidSaveException('Ze souboru se nepodařilo získat save hry (game.sii).');
        }

        return $text;
    }
}
