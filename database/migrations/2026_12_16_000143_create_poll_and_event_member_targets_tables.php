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
        Schema::create('poll_member_targets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('poll_id')->constrained()->cascadeOnDelete();
            $table->string('memberable_type');
            $table->string('memberable_id');
            $table->timestamps();
            $table->unique(['poll_id', 'memberable_type', 'memberable_id'], 'poll_member_targets_unique');
        });

        Schema::create('event_member_targets', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('event_id');
            $table->foreign('event_id')->references('id')->on('events')->cascadeOnDelete();
            $table->string('memberable_type');
            $table->string('memberable_id');
            $table->timestamps();
            $table->unique(['event_id', 'memberable_type', 'memberable_id'], 'event_member_targets_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('event_member_targets');
        Schema::dropIfExists('poll_member_targets');
    }
};
