<?php

namespace App\Models;

use App\Services\ForumBodyRenderer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

class ForumTopic extends Model
{
    /** @use HasFactory<\Database\Factories\ForumTopicFactory> */
    use BelongsToTenant, HasFactory, SoftDeletes;

    protected $fillable = [
        'forum_category_id',
        'membership_id',
        'title',
        'body',
        'is_locked',
        'is_pinned',
    ];

    protected $appends = ['body_html'];

    protected function casts(): array
    {
        return [
            'is_locked' => 'boolean',
            'is_pinned' => 'boolean',
        ];
    }

    public function scopeSearch(Builder $query, string $search): Builder
    {
        return $query->when($search !== '', fn(Builder $query): Builder => $query->where(
            fn(Builder $searchQuery): Builder => $searchQuery
                ->where('title', 'like', "%{$search}%")
                ->orWhere('body', 'like', "%{$search}%")
        ));
    }

    public function scopeOrderedForListing(
        Builder $query,
        string $sort,
        string $sortDir,
        bool $groupByCategory = false
    ): Builder {
        $topicTable = $query->getModel()->getTable();
        $qualifiedTopicTable = $query->getModel()->getConnection()->getTablePrefix() . $topicTable;
        $sortDir = strtolower($sortDir) === 'asc' ? 'asc' : 'desc';

        return $query
            ->when($groupByCategory, fn(Builder $query): Builder => $query
                ->select($topicTable . '.*')
                ->join('forum_categories as forum_topic_category', 'forum_topic_category.id', '=', 'forum_category_id')
                ->orderBy('forum_topic_category.title'))
            ->withCount('replies')
            ->withMax('replies', 'created_at')
            ->orderByRaw("$qualifiedTopicTable.is_pinned desc")
            ->when(
                $sort === 'activity',
                fn(Builder $query): Builder => $query->orderByRaw(
                    "COALESCE(replies_max_created_at, $qualifiedTopicTable.created_at) $sortDir"
                ),
                fn(Builder $query): Builder => $query->orderByRaw(
                    "$qualifiedTopicTable.created_at $sortDir"
                )
            );
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ForumCategory::class, 'forum_category_id');
    }

    public function authorMembership(): BelongsTo
    {
        return $this->belongsTo(Membership::class, 'membership_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(ForumReply::class);
    }

    public function latestReply(): HasOne
    {
        return $this->hasOne(ForumReply::class)->latestOfMany('created_at');
    }

    public function reactions(): MorphMany
    {
        return $this->morphMany(ForumReaction::class, 'reactionable');
    }

    public function attachable(): MorphTo
    {
        return $this->morphTo();
    }

    public function followers(): HasMany
    {
        return $this->hasMany(ForumTopicFollow::class);
    }

    public function reads(): HasMany
    {
        return $this->hasMany(ForumTopicRead::class);
    }

    public function markReadBy(Membership $membership): void
    {
        $this->reads()->updateOrCreate(
            ['membership_id' => $membership->id],
            [
                'last_read_reply_id' => $this->latestReply?->id,
                'read_at' => now(),
            ]
        );
    }

    public function getBodyHtmlAttribute(): string
    {
        return ForumBodyRenderer::render($this->body);
    }
}
