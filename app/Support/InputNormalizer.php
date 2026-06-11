<?php

namespace App\Support;

final class InputNormalizer
{
    public static function normalizeName(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = preg_replace('/\s+/u', ' ', trim($value));
        if ($value === '') {
            return null;
        }

        $parts = preg_split('/([\s-]+)/u', $value, -1, PREG_SPLIT_DELIM_CAPTURE);
        if ($parts === false) {
            return $value;
        }

        $normalized = array_map(static function (string $part): string {
            if ($part === '' || preg_match('/^[\s-]+$/u', $part) === 1) {
                return $part;
            }

            $first = mb_substr($part, 0, 1);
            $rest = mb_substr($part, 1);

            return mb_strtoupper($first) . mb_strtolower($rest);
        }, $parts);

        return implode('', $normalized);
    }

    public static function isValidPersonName(?string $value): bool
    {
        if ($value === null) {
            return false;
        }

        $value = trim($value);
        if ($value === '' || preg_match('/^[\p{L}][\p{L}\s-]*$/u', $value) !== 1) {
            return false;
        }

        $words = preg_split('/\s+/u', $value, -1, PREG_SPLIT_NO_EMPTY);

        return is_array($words) && count($words) >= 2;
    }

    public static function normalizeEmail(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim($value);

        return $value === '' ? null : mb_strtolower($value);
    }

    public static function normalizePhone(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $digits = preg_replace('/\D+/', '', $value);
        if ($digits === null || $digits === '') {
            return null;
        }

        if (strlen($digits) === 10) {
            $digits = '7' . $digits;
        } elseif (strlen($digits) === 11 && str_starts_with($digits, '8')) {
            $digits = '7' . substr($digits, 1);
        }

        if (strlen($digits) !== 11 || ! str_starts_with($digits, '7')) {
            return trim($value);
        }

        return '+' . $digits;
    }
}
