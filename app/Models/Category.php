<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'slug', 'kind', 'description'];

    public function books(): HasMany
    {
        return $this->hasMany(Book::class);
    }

    public function genreBooks(): HasMany
    {
        return $this->hasMany(Book::class, 'genre_id');
    }
}
