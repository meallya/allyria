<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->string('genre_text')->nullable();
        });

        Schema::table('reading_progress', function (Blueprint $table) {
            $table->text('location')->nullable();
        });

        Schema::table('bookmarks', function (Blueprint $table) {
            $table->text('location')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('bookmarks', function (Blueprint $table) {
            $table->dropColumn('location');
        });

        Schema::table('reading_progress', function (Blueprint $table) {
            $table->dropColumn('location');
        });

        Schema::table('books', function (Blueprint $table) {
            $table->dropColumn('genre_text');
        });
    }
};
