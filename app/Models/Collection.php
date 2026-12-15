<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Collection extends Model
{
    protected $fillable = ['name', 'description', 'cover_path'];

    public function books(): BelongsToMany
    {
        return $this->belongsToMany(Book::class, 'collection_books')
            ->withPivot('position')
            ->withTimestamps();
    }
}
