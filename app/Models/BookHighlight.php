<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BookHighlight extends Model
{
    protected $fillable = [
        'book_id',
        'page',
        'location',
        'start_offset',
        'end_offset',
        'selected_text',
        'color',
    ];

    protected function casts(): array
    {
        return [
            'page' => 'integer',
            'start_offset' => 'integer',
            'end_offset' => 'integer',
        ];
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }
}
