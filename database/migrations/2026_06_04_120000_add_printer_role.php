<?php

use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Role::query()->updateOrCreate(
            ['slug' => 'printer'],
            ['name' => 'Печатник']
        );
    }

    public function down(): void
    {
        Role::query()->where('slug', 'printer')->delete();
    }
};
