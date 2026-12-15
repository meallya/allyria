<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('book_highlights', function (Blueprint $table) {
            $table->id();
            $table->foreignId('book_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('page')->nullable();
            $table->string('location', 2048);
            $table->unsignedInteger('start_offset')->nullable();
            $table->unsignedInteger('end_offset')->nullable();
            $table->text('selected_text');
            $table->string('color', 16);
            $table->timestamps();
            $table->index(['book_id', 'page']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('book_highlights');
    }
};
