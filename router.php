<?php

declare(strict_types=1);

$publicPath = __DIR__ . '/public';
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$filePath = realpath($publicPath . $requestPath);

if ($filePath && str_starts_with($filePath, realpath($publicPath)) && is_file($filePath)) {
    return false;
}

require $publicPath . '/index.php';
