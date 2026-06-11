<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'status',
        'design_status',
        'design_file_path',
        'design_rejection_comment',
        'client_design_file_path',
        'design_submitted_at',
        'design_reviewed_at',
        'design_submit_count',
        'design_versions',
        'prepayment_amount',
        'prepayment_status',
        'design_extra_revision_unlocked',
        'subtotal',
        'delivery_price',
        'total',
        'delivery',
        'payment',
        'contact',
        'comment',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'delivery_price' => 'decimal:2',
            'total' => 'decimal:2',
            'delivery' => 'array',
            'payment' => 'array',
            'contact' => 'array',
            'design_submitted_at' => 'datetime',
            'design_reviewed_at' => 'datetime',
            'design_versions' => 'array',
            'prepayment_amount' => 'decimal:2',
            'design_extra_revision_unlocked' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function history(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class);
    }
}
