<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class SongMemberTarget extends Model
{
    protected $fillable = ['song_id', 'memberable_id', 'memberable_type'];

    public function song(): BelongsTo
    {
        return $this->belongsTo(Song::class);
    }

    public function memberable(): MorphTo
    {
        return $this->morphTo();
    }
}
