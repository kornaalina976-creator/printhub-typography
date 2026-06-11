<?php

namespace App\Support;

final class StaffRoles
{
    public const CLIENT = 'client';

    public const MANAGER = 'manager';

    public const ADMIN = 'admin';

    public const PRINTER = 'printer';

    /** Менеджер и администратор — полный доступ к заказам и статистике */
    public const MANAGER_PANEL = [self::MANAGER, self::ADMIN];

    /** Менеджер и печатник — вкладка заказов в панели */
    public const ORDERS_PANEL = [self::MANAGER, self::PRINTER];

    /** Все роли сотрудников (не клиент) */
    public const ALL_STAFF = [self::MANAGER, self::ADMIN, self::PRINTER];

    public static function isProductionStaff(?string $slug): bool
    {
        return self::isPrinter($slug) || $slug === self::ADMIN;
    }

    /** Заказы в производстве: «В работе» и «Готов» */
    public const PRINTER_VISIBLE_STATUSES = ['processing', 'ready'];

    public static function isManager(?string $slug): bool
    {
        return in_array($slug, self::MANAGER_PANEL, true);
    }

    public static function isPrinter(?string $slug): bool
    {
        return $slug === self::PRINTER;
    }

    public static function canAccessOrdersPanel(?string $slug): bool
    {
        return in_array($slug, self::ORDERS_PANEL, true);
    }

    public static function printerMaySetStatus(string $current, string $next): bool
    {
        if ($current === $next) {
            return true;
        }

        if ($current === 'processing' && $next === 'ready') {
            return true;
        }

        return $current === 'ready' && $next === 'processing';
    }
}
