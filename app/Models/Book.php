<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Book extends Model
{
    protected $fillable = [
        'category_id',
        'genre_id',
        'title',
        'author',
        'isbn',
        'publisher',
        'published_year',
        'language',
        'format',
        'genre_text',
        'status',
        'completed_at',
        'description',
        'cover_path',
    ];

    protected function casts(): array
    {
        return [
            'published_year' => 'integer',
            'completed_at' => 'datetime',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function genre(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'genre_id');
    }

    public function files(): HasMany
    {
        return $this->hasMany(BookFile::class);
    }

    public function collections(): BelongsToMany
    {
        return $this->belongsToMany(Collection::class, 'collection_books')
            ->withPivot('position')
            ->withTimestamps();
    }

    public function progress(): HasOne
    {
        return $this->hasOne(ReadingProgress::class);
    }

    public function readingSessions(): HasMany
    {
        return $this->hasMany(ReadingSession::class);
    }

    public function bookmarks(): HasMany
    {
        return $this->hasMany(Bookmark::class);
    }

    public function highlights(): HasMany
    {
        return $this->hasMany(BookHighlight::class);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(Note::class);
    }
}
