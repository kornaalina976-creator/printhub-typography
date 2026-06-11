<?php

namespace App\Support;

class DesignWorkflow
{
    public const MAX_DESIGN_ATTEMPTS = 3;

    public const PREPAYMENT_PERCENT = 0.30;

    public const EXTRA_REVISION_PERCENT = 0.15;

    public static function maxAttempts(bool $extraUnlocked): int
    {
        return self::MAX_DESIGN_ATTEMPTS + ($extraUnlocked ? 1 : 0);
    }

    public static function prepaymentAmount(float $orderTotal): float
    {
        return round($orderTotal, 2);
    }

    public static function extraRevisionAmount(float $orderTotal): float
    {
        return round($orderTotal * self::EXTRA_REVISION_PERCENT, 2);
    }
}
