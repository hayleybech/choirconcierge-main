<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

class ForumCategoryModerator extends Pivot
{
    protected $table = 'forum_category_moderators';

    protected $fillable = ['forum_category_id', 'user_id'];

    public $incrementing = true;

    public function forumCategory(): BelongsTo
    {
        return $this->belongsTo(ForumCategory::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
