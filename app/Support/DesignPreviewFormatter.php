<?php

namespace App\Support;

class DesignPreviewFormatter
{
    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    public static function formatItemParams(array $params): array
    {
        if (empty($params['designPreview']) || ! is_array($params['designPreview'])) {
            return $params;
        }

        $preview = $params['designPreview'];
        $frontPath = $preview['frontPath']
            ?? $preview['builderPath']
            ?? $preview['path']
            ?? null;
        $backPath = $preview['backPath']
            ?? $preview['backBuilderPath']
            ?? $frontPath;

        $params['designPreview'] = [
            'dualSided' => (bool) ($preview['dualSided'] ?? false),
            'mockupType' => (string) ($preview['mockupType'] ?? 'flat'),
            'frontUrl' => self::publicStorageUrl($frontPath),
            'backUrl' => self::publicStorageUrl($backPath),
        ];

        return $params;
    }

    public static function publicStorageUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, 'data:')) {
            return $path;
        }

        if (str_starts_with($path, '/storage/')) {
            return $path;
        }

        return '/storage/'.ltrim(str_replace('\\', '/', $path), '/');
    }
}
