<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedTinyInteger('design_submit_count')->default(0)->after('design_reviewed_at');
            $table->json('design_versions')->nullable()->after('design_submit_count');
            $table->decimal('prepayment_amount', 10, 2)->nullable()->after('design_versions');
            $table->string('prepayment_status')->nullable()->after('prepayment_amount');
            $table->boolean('design_extra_revision_unlocked')->default(false)->after('prepayment_status');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'design_submit_count',
                'design_versions',
                'prepayment_amount',
                'prepayment_status',
                'design_extra_revision_unlocked',
            ]);
        });
    }
};
