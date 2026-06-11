<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('design_status')->nullable()->after('status');
            $table->string('design_file_path')->nullable()->after('design_status');
            $table->text('design_rejection_comment')->nullable()->after('design_file_path');
            $table->string('client_design_file_path')->nullable()->after('design_rejection_comment');
            $table->timestamp('design_submitted_at')->nullable()->after('client_design_file_path');
            $table->timestamp('design_reviewed_at')->nullable()->after('design_submitted_at');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'design_status',
                'design_file_path',
                'design_rejection_comment',
                'client_design_file_path',
                'design_submitted_at',
                'design_reviewed_at',
            ]);
        });
    }
};
