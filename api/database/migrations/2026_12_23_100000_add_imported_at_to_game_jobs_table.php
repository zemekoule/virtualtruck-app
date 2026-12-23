<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_jobs', function (Blueprint $table) {
            // Only jobs from a save, empty for those imported before this column.
            $table->timestamp('imported_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('game_jobs', function (Blueprint $table) {
            $table->dropColumn('imported_at');
        });
    }
};
