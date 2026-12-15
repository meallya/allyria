<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->string('kind')->default('category')->index();
        });

        Schema::table('books', function (Blueprint $table) {
            $table->foreignId('genre_id')->nullable()->after('category_id')->constrained('categories')->nullOnDelete();
            $table->string('status')->default('want_to_read')->after('format');
            $table->timestamp('completed_at')->nullable()->after('status');
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->dropIndex(['status', 'created_at']);
            $table->dropForeign(['genre_id']);
            $table->dropColumn(['genre_id', 'status', 'completed_at']);
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropIndex(['kind']);
            $table->dropColumn('kind');
        });
    }
};
