<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;

class ClientDesignAttacher
{
    /**
     * Копирует макет из конструктора в папку заказа.
     *
     * @return string путь относительно диска public
     */
    public static function attachFromBuilderPath(int $userId, int $orderId, string $builderPath): string
    {
        $normalized = str_replace('\\', '/', trim($builderPath, '/'));

        if (! str_starts_with($normalized, "designs/builder/{$userId}/")) {
            throw new InvalidArgumentException('Недопустимый путь к макету.');
        }

        if (! Storage::disk('public')->exists($normalized)) {
            throw new InvalidArgumentException('Файл макета не найден.');
        }

        $filename = basename($normalized);
        $destination = "designs/orders/{$orderId}/client/{$filename}";

        Storage::disk('public')->copy($normalized, $destination);

        return $destination;
    }

    /**
     * Копирует сохранённый макет из конструктора в превью позиции заказа.
     *
     * @param  array{dualSided?: bool, mockupType?: string, backPath?: string}  $meta
     * @return array{dualSided: bool, mockupType: string, frontPath: string, backPath: string}
     */
    public static function copyBuilderToItemPreview(
        int $userId,
        int $orderId,
        int $itemId,
        string $builderPath,
        array $meta = []
    ): array {
        $normalized = str_replace('\\', '/', trim($builderPath, '/'));

        if (! str_starts_with($normalized, "designs/builder/{$userId}/")) {
            throw new InvalidArgumentException('Недопустимый путь к макету.');
        }

        if (! Storage::disk('public')->exists($normalized)) {
            throw new InvalidArgumentException('Файл макета не найден.');
        }

        $ext = pathinfo($normalized, PATHINFO_EXTENSION) ?: 'png';
        $frontDest = "designs/orders/{$orderId}/items/{$itemId}/front.{$ext}";
        Storage::disk('public')->copy($normalized, $frontDest);

        $stored = [
            'dualSided' => (bool) ($meta['dualSided'] ?? false),
            'mockupType' => (string) ($meta['mockupType'] ?? 'flat'),
            'frontPath' => $frontDest,
            'backPath' => $frontDest,
        ];

        if (! empty($meta['backPath']) && Storage::disk('public')->exists($meta['backPath'])) {
            $stored['backPath'] = $meta['backPath'];
        }

        return $stored;
    }

    /**
     * Сохраняет превью макета (лицевая/оборот) для позиции заказа.
     *
     * @return string путь относительно диска public
     */
    public static function savePreviewFromDataUrl(int $orderId, int $itemId, string $dataUrl, string $side): string
    {
        if (! preg_match('/^data:image\/(png|jpe?g|webp);base64,(.+)$/i', $dataUrl, $matches)) {
            throw new InvalidArgumentException('Некорректные данные изображения.');
        }

        $binary = base64_decode($matches[2], true);
        if ($binary === false) {
            throw new InvalidArgumentException('Не удалось декодировать изображение.');
        }

        $ext = match (strtolower($matches[1])) {
            'jpg', 'jpeg' => 'jpg',
            'webp' => 'webp',
            default => 'png',
        };

        $safeSide = in_array($side, ['front', 'back'], true) ? $side : 'front';
        $path = "designs/orders/{$orderId}/items/{$itemId}/{$safeSide}.{$ext}";

        Storage::disk('public')->put($path, $binary);

        return $path;
    }

    /**
     * @param  array{frontDataUrl?: string, backDataUrl?: string, dualSided?: bool, mockupType?: string}  $preview
     * @return array{dualSided: bool, mockupType: string, frontPath?: string, backPath?: string}
     */
    public static function buildStoredDesignPreview(int $orderId, int $itemId, array $preview): array
    {
        $stored = [
            'dualSided' => (bool) ($preview['dualSided'] ?? false),
            'mockupType' => (string) ($preview['mockupType'] ?? 'flat'),
        ];

        $frontDataUrl = $preview['frontDataUrl'] ?? null;
        $backDataUrl = $preview['backDataUrl'] ?? null;

        if ($frontDataUrl) {
            $stored['frontPath'] = self::savePreviewFromDataUrl($orderId, $itemId, $frontDataUrl, 'front');
        }

        if ($backDataUrl && $backDataUrl !== $frontDataUrl) {
            $stored['backPath'] = self::savePreviewFromDataUrl($orderId, $itemId, $backDataUrl, 'back');
        } elseif (! empty($stored['frontPath'])) {
            $stored['backPath'] = $stored['frontPath'];
        }

        return $stored;
    }
}
