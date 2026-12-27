<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $cutoverAt = now();

        DB::table('events')
            ->whereNull('attendance_report_sent_at')
            ->where('end_date', '<=', $cutoverAt)
            ->whereExists(function (Builder $query): void {
                $query->selectRaw('1')
                    ->from('attendances')
                    ->whereColumn('attendances.event_id', 'events.id')
                    ->whereIn('source', ['qr-code', 'kiosk']);
            })
            ->update(['attendance_report_sent_at' => $cutoverAt]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // The cutover marker cannot be safely distinguished from a real send.
    }
};
