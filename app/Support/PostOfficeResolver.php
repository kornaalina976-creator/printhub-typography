<?php

namespace App\Support;

class PostOfficeResolver
{
    /** @var list<array{name: string, lat: float, lon: float, zip: string}>|null */
    private static ?array $cities = null;

    /**
     * @return array{offices: list<array<string, mixed>>, cityCenter: array{lat: float, lon: float}|null}
     */
    public static function resolve(string $city): array
    {
        $center = self::findCityCenter($city);
        if ($center === null) {
            return ['offices' => [], 'cityCenter' => null];
        }

        return [
            'offices' => self::buildOffices($city, $center),
            'cityCenter' => ['lat' => $center['lat'], 'lon' => $center['lon']],
        ];
    }

    /**
     * @return array{lat: float, lon: float, zip: string}|null
     */
    public static function findCityCenter(string $city): ?array
    {
        $needle = self::normalize($city);
        if ($needle === '') {
            return null;
        }

        foreach (self::cities() as $entry) {
            if ($entry['name'] === $needle) {
                return $entry;
            }
        }

        foreach (self::cities() as $entry) {
            if (str_contains($entry['name'], $needle) || str_contains($needle, $entry['name'])) {
                return $entry;
            }
        }

        return null;
    }

    /**
     * @param  array{lat: float, lon: float, zip: string}  $center
     * @return list<array<string, mixed>>
     */
    private static function buildOffices(string $city, array $center): array
    {
        $offsets = [
            [0.0, 0.0, 0],
            [0.012, 0.009, 1],
            [-0.01, 0.007, 2],
            [0.008, -0.011, 3],
            [-0.007, -0.008, 4],
            [0.015, -0.004, 5],
        ];

        $baseZip = (int) preg_replace('/\D/', '', $center['zip']) ?: 101000;
        $offices = [];

        foreach ($offsets as $index => [$dLat, $dLon, $zipShift]) {
            $postcode = str_pad((string) ($baseZip + $zipShift), 6, '0', STR_PAD_LEFT);
            $lat = round($center['lat'] + $dLat, 6);
            $lon = round($center['lon'] + $dLon, 6);
            $street = self::streetLabel($index);

            $offices[] = [
                'id' => 'local_'.$index.'_'.md5($city.$postcode),
                'name' => 'Отделение Почты России №'.$postcode,
                'label' => 'Отделение Почты России №'.$postcode.', '.$street.', '.$city.', '.$postcode,
                'city' => $city,
                'street' => $street,
                'postcode' => $postcode,
                'lat' => $lat,
                'lon' => $lon,
            ];
        }

        return $offices;
    }

    private static function streetLabel(int $index): string
    {
        return match ($index) {
            0 => 'ул. Центральная, 1',
            1 => 'ул. Советская, 15',
            2 => 'пр. Мира, 42',
            3 => 'ул. Ленина, 8',
            4 => 'ул. Кирова, 27',
            default => 'ул. Почтовая, 3',
        };
    }

    private static function normalize(string $value): string
    {
        $value = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $value) ?? ''));

        return str_replace(['ё', '-', '—'], ['е', ' ', ' '], $value);
    }

    /**
     * @return list<array{name: string, lat: float, lon: float, zip: string}>
     */
    private static function cities(): array
    {
        if (self::$cities !== null) {
            return self::$cities;
        }

        self::$cities = require __DIR__.'/../Data/russian_city_centers.php';

        return self::$cities;
    }
}
