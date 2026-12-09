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
        Schema::table('forum_reactions', function (Blueprint $table) {
            $table->string('emoji', 32)->collation('utf8mb4_bin')->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('forum_reactions', function (Blueprint $table) {
            $table->string('emoji', 32)->collation('utf8mb4_unicode_ci')->change();
        });
    }
};