<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\Pivot;

class CollectionBook extends Pivot
{
    protected $table = 'collection_books';

    public $incrementing = false;

    protected $fillable = ['collection_id', 'book_id', 'position'];
}
