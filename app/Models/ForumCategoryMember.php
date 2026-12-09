<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class ForumCategoryMember extends Model
{
    protected $fillable = ['forum_category_id', 'memberable_id', 'memberable_type'];

    public function forumCategory(): BelongsTo
    {
        return $this->belongsTo(ForumCategory::class);
    }

    public function memberable(): MorphTo
    {
        return $this->morphTo();
    }
}
