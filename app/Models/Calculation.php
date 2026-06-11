<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Calculation extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'product_id',
        'name',
        'product_type',
        'paper_type',
        'paper_weight',
        'color_type',
        'circulation',
        'price',
        'params',
        'images',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'circulation' => 'integer',
            'params' => 'array',
            'images' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
