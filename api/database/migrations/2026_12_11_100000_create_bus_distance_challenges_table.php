<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bus_distance_challenges', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->uuid('id');
            $table->string('name', 80);
            $table->string('bus', 64)->nullable();
            $table->json('level_targets');
            $table->json('ride_types');
            $table->unsignedTinyInteger('level')->default(1);
            $table->timestamp('accepted_at')->nullable();
            $table->primary(['user_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bus_distance_challenges');
    }
};
