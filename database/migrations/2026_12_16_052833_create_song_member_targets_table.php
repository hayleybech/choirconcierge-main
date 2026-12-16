<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('song_member_targets', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('song_id');
            $table->foreign('song_id')->references('id')->on('songs')->cascadeOnDelete();
            $table->string('memberable_type');
            $table->string('memberable_id');
            $table->timestamps();
            $table->unique(['song_id', 'memberable_type', 'memberable_id'], 'song_member_targets_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('song_member_targets');
    }
};
