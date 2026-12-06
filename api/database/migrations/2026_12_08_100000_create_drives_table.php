<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('drives', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('game', 8);
            // Wall time of the first trace point.
            $table->string('id', 16);
            $table->string('truck', 64)->nullable();
            $table->string('truck_name')->nullable();
            $table->string('status', 16);
            $table->double('km');
            $table->json('telemetry');
            $table->primary(['user_id', 'game', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('drives');
    }
};
