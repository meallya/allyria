<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReadingGoal extends Model
{
    protected $fillable = ['title', 'target_books', 'target_pages', 'starts_at', 'ends_at'];

    protected function casts(): array
    {
        return [
            'target_books' => 'integer',
            'target_pages' => 'integer',
            'starts_at' => 'date',
            'ends_at' => 'date',
        ];
    }
}
