<?php

namespace App\Models;

use App\Models\Traits\SyncsPolymorphicRelationships;
use App\Services\ForumCategoryAudience;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

class ForumCategory extends Model
{
    public const COLOURS = [
        'slate', 'stone', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald',
        'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'fuchsia', 'pink', 'rose',
    ];

    public const DEFAULT_COLOUR = 'blue';

    /** @use HasFactory<\Database\Factories\ForumCategoryFactory> */
    use BelongsToTenant, HasFactory, SoftDeletes, SyncsPolymorphicRelationships;

    protected $guarded = [];

    protected $attributes = [
        'is_choir_wide' => true,
        'colour' => self::DEFAULT_COLOUR,
    ];

    protected $casts = [
        'is_choir_wide' => 'boolean',
    ];

    public function ensembles(): BelongsToMany
    {
        return $this->belongsToMany(Ensemble::class, 'ensemble_forum_category');
    }

    public function topics(): HasMany
    {
        return $this->hasMany(ForumTopic::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(ForumCategoryMember::class);
    }

    public function member_users(): MorphToMany
    {
        return $this->morphedByMany(User::class, 'memberable', 'forum_category_members', 'forum_category_id');
    }

    public function member_roles(): MorphToMany
    {
        return $this->morphedByMany(Role::class, 'memberable', 'forum_category_members', 'forum_category_id');
    }

    public function member_voice_parts(): MorphToMany
    {
        return $this->morphedByMany(VoicePart::class, 'memberable', 'forum_category_members', 'forum_category_id');
    }

    public function moderators(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'forum_category_moderators', 'forum_category_id', 'user_id')
            ->using(ForumCategoryModerator::class)
            ->withTimestamps();
    }

    /**
     * @param array{
     *     member_singer_ids: array<int, int|string>,
     *     member_role_ids: array<int, int|string>,
     *     member_voice_part_ids: array<int, int|string>,
     *     moderator_ids: array<int, int|string>
     * } $targets
     */
    public function syncAudience(array $targets): void
    {
        $this->syncPolymorphicMany(ForumCategoryMember::class, 'members', 'memberable', 'forum_category_id', [
            User::class => $targets['member_singer_ids'],
            Role::class => $targets['member_role_ids'],
            VoicePart::class => $targets['member_voice_part_ids'],
        ]);

        $this->moderators()->sync($targets['moderator_ids']);
    }

    /**
     * @param array{title: string, description: string|null, colour: string} $attributes
     * @param array<int, int|string> $ensembleIds
     * @param array{
     *     member_singer_ids: array<int, int|string>,
     *     member_role_ids: array<int, int|string>,
     *     member_voice_part_ids: array<int, int|string>,
     *     moderator_ids: array<int, int|string>
     * } $audienceTargets
     */
    public function configure(array $attributes, array $ensembleIds, array $audienceTargets): void
    {
        $this->fill([
            ...$attributes,
            'is_choir_wide' => $ensembleIds === [],
        ])->save();

        $this->ensembles()->sync($ensembleIds);
        $this->syncAudience($audienceTargets);
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return app(ForumCategoryAudience::class)->visibleCategoriesTo($query, $user);
    }
}
