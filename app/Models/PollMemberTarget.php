<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class PollMemberTarget extends Model
{
    protected $fillable = ['poll_id', 'memberable_id', 'memberable_type'];

    public function poll(): BelongsTo
    {
        return $this->belongsTo(Poll::class);
    }

    public function memberable(): MorphTo
    {
        return $this->morphTo();
    }
}
