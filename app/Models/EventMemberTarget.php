<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class EventMemberTarget extends Model
{
    protected $fillable = ['event_id', 'memberable_id', 'memberable_type'];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function memberable(): MorphTo
    {
        return $this->morphTo();
    }
}
