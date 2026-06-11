<?php

namespace App\Http\Controllers;

use App\Support\PostOfficeResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class DeliveryController extends Controller
{
    private const USER_AGENT = 'PrintHub/1.0 (typography demo; contact@printhub.ru)';

    /** @var list<string> */
    private const OVERPASS_ENDPOINTS = [
        'https://overpass.openstreetmap.ru/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter',
    ];

    public function postOffices(Request $request): JsonResponse
    {
        $city = mb_convert_case(trim((string) $request->query('city', '')), MB_CASE_TITLE, 'UTF-8');
        $query = trim((string) $request->query('q', ''));

        if (mb_strlen($city) < 2) {
            return response()->json([
                'offices' => [],
                'message' => 'Укажите город для поиска отделений.',
            ]);
        }

        $resolved = PostOfficeResolver::resolve($city);
        $offices = $this->filterOffices($resolved['offices'], $query);

        return response()->json([
            'offices' => array_slice($offices, 0, 30),
            'cityCenter' => $resolved['cityCenter'],
        ]);
    }

    public function geocode(Request $request): JsonResponse
    {
        $city = trim((string) $request->query('city', ''));
        $street = trim((string) $request->query('street', ''));
        $postcode = trim((string) $request->query('postcode', ''));

        $parts = array_filter([$postcode, $city, $street]);
        if ($parts === []) {
            return response()->json([
                'result' => null,
                'message' => 'Укажите адрес для поиска на карте.',
            ]);
        }

        $searchText = implode(', ', $parts);
        $cacheKey = 'delivery.geocode.'.md5(mb_strtolower($searchText));

        $places = Cache::remember($cacheKey, now()->addHour(), function () use ($searchText) {
            return $this->searchNominatim($searchText, 5, false);
        });

        $place = $places[0] ?? null;

        return response()->json([
            'result' => $place ? $this->formatNominatimPlace($place, $city) : null,
        ]);
    }

    public function reverseGeocode(Request $request): JsonResponse
    {
        $lat = $request->query('lat');
        $lon = $request->query('lon');

        if (! is_numeric($lat) || ! is_numeric($lon)) {
            return response()->json([
                'result' => null,
                'message' => 'Укажите координаты для определения индекса.',
            ]);
        }

        $lat = (float) $lat;
        $lon = (float) $lon;
        $cacheKey = 'delivery.reverse.'.md5($lat.','.$lon);

        $place = Cache::remember($cacheKey, now()->addHour(), function () use ($lat, $lon) {
            return $this->reverseNominatim($lat, $lon);
        });

        return response()->json([
            'result' => $place ? $this->formatNominatimPlace($place, '') : null,
        ]);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function reverseNominatim(float $lat, float $lon): ?array
    {
        try {
            $response = Http::withHeaders([
                'Accept' => 'application/json',
                'User-Agent' => self::USER_AGENT,
            ])->timeout(12)->get('https://nominatim.openstreetmap.org/reverse', [
                'lat' => $lat,
                'lon' => $lon,
                'format' => 'json',
                'addressdetails' => 1,
            ]);

            if (! $response->successful()) {
                return null;
            }

            $place = $response->json();
            if (! is_array($place)) {
                return null;
            }

            return $place;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function fetchPostOfficesForCity(string $city): array
    {
        $cityPlace = $this->resolveCityPlace($city);

        if ($cityPlace !== null && isset($cityPlace['lat'], $cityPlace['lon'])) {
            $offices = $this->searchPostOfficesAround(
                (float) $cityPlace['lat'],
                (float) $cityPlace['lon'],
                $city,
                20000
            );

            if ($offices !== []) {
                return $this->dedupeOffices($this->filterRussianOfficesOnly($offices));
            }
        }

        $offices = $this->searchPostOfficesViaNominatim($city);

        return $this->dedupeOffices($this->filterRussianOfficesOnly($offices));
    }

    private function normalizeCityName(string $city): string
    {
        $city = trim(preg_replace('/\s+/u', ' ', $city) ?? '');

        if ($city === '') {
            return '';
        }

        return mb_convert_case($city, MB_CASE_TITLE, 'UTF-8');
    }

    /**
     * @param  list<array<string, mixed>>  $offices
     * @return list<array<string, mixed>>
     */
    private function filterRussianOfficesOnly(array $offices): array
    {
        return array_values(array_filter($offices, function (array $office): bool {
            $lat = (float) ($office['lat'] ?? 0);
            $lon = (float) ($office['lon'] ?? 0);

            if ($lat === 0.0 && $lon === 0.0) {
                return false;
            }

            return $lat >= 41.0 && $lat <= 82.0 && $lon >= 19.0 && $lon <= 180.0;
        }));
    }

    /**
     * @param  list<array<string, mixed>>  $offices
     * @return list<array<string, mixed>>
     */
    private function filterOfficesByRussianCity(array $offices, string $city): array
    {
        if ($offices === []) {
            return [];
        }

        $needle = $this->normalizeCityToken($city);
        if ($needle === '') {
            return $offices;
        }

        $matched = array_values(array_filter($offices, function (array $office) use ($needle): bool {
            $haystack = $this->normalizeCityToken(implode(' ', array_filter([
                $office['city'] ?? '',
                $office['name'] ?? '',
                $office['street'] ?? '',
                $office['label'] ?? '',
            ])));

            return str_contains($haystack, $needle);
        }));

        return $matched !== [] ? $matched : $offices;
    }

    private function normalizeCityToken(string $value): string
    {
        $value = mb_strtolower(trim($value));

        return str_replace('ё', 'е', $value);
    }

    /**
     * @param  list<array<string, mixed>>  $offices
     * @return list<array<string, mixed>>
     */
    private function dedupeOffices(array $offices): array
    {
        $unique = [];
        foreach ($offices as $office) {
            $key = ($office['postcode'] ?? '').'|'.round((float) ($office['lat'] ?? 0), 4).','.round((float) ($office['lon'] ?? 0), 4);
            if ($key === '|0,0') {
                $key = (string) ($office['id'] ?? uniqid('po_', true));
            }
            $unique[$key] = $office;
        }

        return array_values($unique);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function searchPostOfficesViaNominatim(string $city): array
    {
        $queries = [
            'отделение почты '.$city.', Россия',
            'Почта России '.$city,
        ];

        $offices = [];
        foreach ($queries as $searchText) {
            $places = $this->searchNominatim($searchText, 30, true);
            foreach ($places as $place) {
                if (! $this->isRussianPlace($place)) {
                    continue;
                }
                $formatted = $this->formatNominatimPlace($place, $city);
                if ($formatted['lat'] && $formatted['lon']) {
                    $offices[$formatted['id']] = $formatted;
                }
            }
            if (count($offices) >= 20) {
                break;
            }
        }

        return array_values($offices);
    }

    /**
     * @param  array<string, mixed>  $cityPlace
     * @return list<array<string, mixed>>
     */
    private function searchPostOfficesViaOverpass(array $cityPlace, string $fallbackCity): array
    {
        $areaId = $this->resolveOverpassAreaId($cityPlace);
        $offices = [];

        if ($areaId !== null) {
            $overpassQuery = sprintf(
                '[out:json][timeout:25];area(%d)->.searchArea;(node["amenity"="post_office"](area.searchArea);way["amenity"="post_office"](area.searchArea););out center 40;',
                $areaId
            );
            $elements = $this->queryOverpass($overpassQuery);
            if ($elements !== []) {
                $offices = array_map(
                    fn (array $element) => $this->formatOverpassOffice($element, $fallbackCity),
                    $elements
                );
            }
        }

        if ($offices === [] && isset($cityPlace['lat'], $cityPlace['lon'])) {
            $offices = $this->searchPostOfficesAround(
                (float) $cityPlace['lat'],
                (float) $cityPlace['lon'],
                $fallbackCity
            );
        }

        usort($offices, function (array $left, array $right): int {
            $leftKey = ($left['postcode'] ?? '').'|'.($left['name'] ?? '');
            $rightKey = ($right['postcode'] ?? '').'|'.($right['name'] ?? '');

            return strcmp($leftKey, $rightKey);
        });

        return $offices;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function searchPostOfficesAround(float $lat, float $lon, string $fallbackCity, int $radiusMeters = 25000): array
    {
        $overpassQuery = sprintf(
            '[out:json][timeout:12];(node["amenity"="post_office"](around:%d,%F,%F);way["amenity"="post_office"](around:%d,%F,%F););out center 30;',
            $radiusMeters,
            $lat,
            $lon,
            $radiusMeters,
            $lat,
            $lon
        );

        $elements = $this->queryOverpass($overpassQuery);
        if ($elements === []) {
            return [];
        }

        return array_map(
            fn (array $element) => $this->formatOverpassOffice($element, $fallbackCity),
            $elements
        );
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function queryOverpass(string $query): array
    {
        foreach (self::OVERPASS_ENDPOINTS as $endpoint) {
            try {
                $response = Http::withHeaders([
                    'User-Agent' => self::USER_AGENT,
                ])->connectTimeout(3)->timeout(8)->asForm()->post($endpoint, [
                    'data' => $query,
                ]);

                if (! $response->successful()) {
                    continue;
                }

                $payload = $response->json();
                if (! is_array($payload) || ! is_array($payload['elements'] ?? null)) {
                    continue;
                }

                return $payload['elements'];
            } catch (\Throwable) {
                continue;
            }
        }

        return [];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function resolveCityPlace(string $city): ?array
    {
        $cacheKey = 'delivery.city.'.md5(mb_strtolower($city));

        $cached = Cache::get($cacheKey);
        if (is_array($cached)) {
            return $cached ?: null;
        }

        $place = $this->lookupRussianCityPlace($city);
        Cache::put($cacheKey, $place ?? [], now()->addDay());

        return $place;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function lookupRussianCityPlace(string $city): ?array
    {
        $normalized = $this->normalizeCityName($city);
        $items = $this->searchNominatim($normalized.', Россия', 8, false);
        $place = $this->pickBestRussianCityPlace($items, $normalized);

        if ($place !== null) {
            return $place;
        }

        if (mb_strtolower($normalized) !== mb_strtolower($city)) {
            $items = $this->searchNominatim(trim($city).', Россия', 8, false);

            return $this->pickBestRussianCityPlace($items, $city);
        }

        return $this->searchNominatimStructured($normalized);
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array<string, mixed>|null
     */
    private function pickBestRussianCityPlace(array $items, string $city): ?array
    {
        $needle = $this->normalizeCityToken($city);

        foreach ($items as $item) {
            if (! $this->isRussianPlace($item)) {
                continue;
            }

            $type = (string) ($item['type'] ?? '');
            $class = (string) ($item['class'] ?? '');

            if ($class === 'place' && in_array($type, ['city', 'town', 'village', 'hamlet', 'municipality', 'suburb', 'locality'], true)) {
                return $item;
            }
        }

        foreach ($items as $item) {
            if (! $this->isRussianPlace($item)) {
                continue;
            }

            if (($item['class'] ?? '') === 'boundary' && ($item['type'] ?? '') === 'administrative') {
                return $item;
            }
        }

        foreach ($items as $item) {
            if (! $this->isRussianPlace($item)) {
                continue;
            }

            $name = $this->normalizeCityToken((string) ($item['name'] ?? ''));
            if ($needle !== '' && ($name === $needle || str_contains($name, $needle))) {
                return $item;
            }
        }

        foreach ($items as $item) {
            if ($this->isRussianPlace($item)) {
                return $item;
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function searchNominatimStructured(string $city): ?array
    {
        try {
            $response = Http::withHeaders([
                'Accept' => 'application/json',
                'User-Agent' => self::USER_AGENT,
            ])->connectTimeout(5)->timeout(10)->get('https://nominatim.openstreetmap.org/search', [
                'city' => $city,
                'country' => 'Россия',
                'format' => 'json',
                'addressdetails' => 1,
                'limit' => 5,
            ]);

            if (! $response->successful()) {
                return null;
            }

            $items = $response->json();
            if (! is_array($items) || $items === []) {
                return null;
            }

            return $this->pickBestRussianCityPlace($items, $city);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function isRussianPlace(array $item): bool
    {
        $address = is_array($item['address'] ?? null) ? $item['address'] : [];
        $countryCode = mb_strtolower((string) ($address['country_code'] ?? ''));
        if ($countryCode === 'ru') {
            return true;
        }

        $display = mb_strtolower((string) ($item['display_name'] ?? ''));

        return str_contains($display, ', россия')
            || str_contains($display, ', russia');
    }

    /**
     * @param  array<string, mixed>  $place
     */
    private function resolveOverpassAreaId(array $place): ?int
    {
        $osmType = (string) ($place['osm_type'] ?? '');
        $osmId = (int) ($place['osm_id'] ?? 0);

        if ($osmId <= 0) {
            return null;
        }

        return match ($osmType) {
            'relation' => 3600000000 + $osmId,
            'way' => 2400000000 + $osmId,
            default => null,
        };
    }

    /**
     * @param  list<array<string, mixed>>  $offices
     * @return list<array<string, mixed>>
     */
    private function filterOffices(array $offices, string $query): array
    {
        if ($query === '') {
            return $offices;
        }

        if (preg_match('/^\d{6}$/', $query)) {
            return array_values(array_filter(
                $offices,
                fn (array $office): bool => (string) ($office['postcode'] ?? '') === $query
            ));
        }

        $needle = mb_strtolower($query);

        return array_values(array_filter($offices, function (array $office) use ($needle): bool {
            $haystack = mb_strtolower(implode(' ', array_filter([
                $office['name'] ?? '',
                $office['street'] ?? '',
                $office['postcode'] ?? '',
                $office['city'] ?? '',
                $office['label'] ?? '',
            ])));

            return str_contains($haystack, $needle);
        }));
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function searchNominatim(string $query, int $limit, bool $postOfficesOnly): array
    {
        try {
            $response = Http::withHeaders([
                'Accept' => 'application/json',
                'User-Agent' => self::USER_AGENT,
            ])->connectTimeout(5)->timeout(10)->get('https://nominatim.openstreetmap.org/search', [
                'q' => $query,
                'format' => 'json',
                'addressdetails' => 1,
                'limit' => $limit,
                'countrycodes' => 'ru',
            ]);

            if (! $response->successful()) {
                return [];
            }

            $items = $response->json();
            if (! is_array($items)) {
                return [];
            }

            if (! $postOfficesOnly) {
                return $items;
            }

            return array_values(array_filter($items, function (array $item): bool {
                if (! $this->isRussianPlace($item)) {
                    return false;
                }

                $type = (string) ($item['type'] ?? '');
                $class = (string) ($item['class'] ?? '');
                $name = mb_strtolower((string) ($item['name'] ?? ''));
                $display = mb_strtolower((string) ($item['display_name'] ?? ''));

                if ($class === 'amenity' && $type === 'post_office') {
                    return true;
                }

                if ($class === 'office' && $type === 'post') {
                    return true;
                }

                return str_contains($name, 'почт')
                    || str_contains($name, 'почта')
                    || str_contains($display, 'почт')
                    || str_contains($display, 'post office')
                    || str_contains($display, 'russian post');
            }));
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * @param  array<string, mixed>  $element
     * @return array<string, mixed>
     */
    private function formatOverpassOffice(array $element, string $fallbackCity): array
    {
        $tags = is_array($element['tags'] ?? null) ? $element['tags'] : [];
        $lat = $element['lat'] ?? ($element['center']['lat'] ?? null);
        $lon = $element['lon'] ?? ($element['center']['lon'] ?? null);

        $name = trim((string) ($tags['name'] ?? $tags['operator'] ?? 'Отделение Почты России'));
        $postcode = $this->extractPostcodeFromTags($tags, $name);

        $streetParts = array_values(array_filter([
            trim((string) ($tags['addr:street'] ?? $tags['addr:place'] ?? '')),
            trim((string) ($tags['addr:housenumber'] ?? '')),
        ], fn (string $part): bool => $part !== ''));

        $street = implode(', ', $streetParts);
        if ($street === '' && isset($tags['addr:full'])) {
            $street = trim((string) $tags['addr:full']);
        }

        $city = trim((string) ($tags['addr:city'] ?? $tags['addr:town'] ?? $tags['addr:place'] ?? $fallbackCity));
        if ($street === '' || preg_match('/^\d{6}$/u', $street) || $street === $name) {
            $street = $this->resolveOfficeStreet($street, $name, $city, $postcode);
        }

        $labelParts = array_values(array_filter([$name, $street, $city, $postcode]));
        $elementType = (string) ($element['type'] ?? 'node');
        $elementId = (string) ($element['id'] ?? uniqid('po_', true));

        return [
            'id' => $elementType.'_'.$elementId,
            'name' => $name,
            'label' => implode(', ', $labelParts),
            'city' => $city !== '' ? $city : $fallbackCity,
            'street' => $street,
            'postcode' => $postcode,
            'lat' => $lat !== null ? (float) $lat : null,
            'lon' => $lon !== null ? (float) $lon : null,
        ];
    }

    /**
     * @param  array<string, mixed>  $tags
     */
    private function extractPostcodeFromTags(array $tags, string $name): string
    {
        $postcode = trim((string) ($tags['addr:postcode'] ?? ''));
        if ($postcode !== '') {
            return $postcode;
        }

        $candidates = array_filter([
            $name,
            (string) ($tags['ref'] ?? ''),
            (string) ($tags['addr:full'] ?? ''),
            (string) ($tags['operator'] ?? ''),
        ], fn (string $value): bool => $value !== '');

        foreach ($candidates as $candidate) {
            if (preg_match('/№\s*(\d{6})/u', $candidate, $matches)) {
                return $matches[1];
            }
            if (preg_match('/\b(\d{6})\b/u', $candidate, $matches)) {
                return $matches[1];
            }
        }

        foreach ($tags as $value) {
            if (! is_string($value)) {
                continue;
            }
            if (preg_match('/\b(\d{6})\b/u', $value, $matches)) {
                return $matches[1];
            }
        }

        return '';
    }

    private function resolveOfficeStreet(string $street, string $name, string $city, string $postcode): string
    {
        if ($street !== '' && $street !== $name && ! preg_match('/^\d{6}$/u', $street)) {
            return $street;
        }

        $normalizedName = trim(str_replace([$city, $postcode], '', $name));
        $normalizedName = trim(preg_replace('/\s+/u', ' ', $normalizedName) ?? '');
        if ($normalizedName !== '' && ! preg_match('/^\d{6}$/u', $normalizedName) && ! str_contains(mb_strtolower($normalizedName), 'отделение')) {
            return $normalizedName;
        }

        return $name !== '' ? $name : $street;
    }

    /**
     * @param  array<string, mixed>  $place
     * @return array<string, mixed>
     */
    private function formatNominatimPlace(array $place, string $fallbackCity): array
    {
        $display = (string) ($place['display_name'] ?? '');
        $parts = array_values(array_filter(
            array_map('trim', explode(',', $display)),
            fn (string $part): bool => ! in_array($part, ['Россия', 'Russia'], true)
                && ! str_contains($part, 'федеральный округ')
        ));

        $address = is_array($place['address'] ?? null) ? $place['address'] : [];

        $postcode = (string) ($address['postcode'] ?? '');
        if ($postcode === '' && preg_match('/\b(\d{6})\b/', $display, $matches)) {
            $postcode = $matches[1];
        }

        $city = (string) ($address['city']
            ?? $address['town']
            ?? $address['village']
            ?? $address['municipality']
            ?? $fallbackCity);

        if ($city === '' && count($parts) >= 2) {
            foreach ($parts as $part) {
                if (preg_match('/^\d{6}$/', $part)) {
                    continue;
                }
                if (! str_contains(mb_strtolower($part), 'район')
                    && ! str_contains(mb_strtolower($part), 'почт')
                    && mb_strlen($part) <= 40) {
                    $city = $part;
                    break;
                }
            }
        }

        $street = (string) ($address['road'] ?? $address['pedestrian'] ?? $address['house_number'] ?? '');
        if ($street === '') {
            $name = trim((string) ($place['name'] ?? ''));
            foreach ($parts as $part) {
                if ($part === $name || $part === $city || preg_match('/^\d{6}$/', $part)) {
                    continue;
                }
                if (str_contains(mb_strtolower($part), 'район')) {
                    continue;
                }
                $street = $part;
                break;
            }
        }

        if ($street === '' && isset($parts[1])) {
            $street = $parts[1];
        }

        $houseNumber = (string) ($address['house_number'] ?? '');
        if ($houseNumber !== '' && ! str_contains($street, $houseNumber)) {
            $street = trim($street.' '.$houseNumber);
        }

        return [
            'id' => (string) ($place['osm_id'] ?? $place['place_id'] ?? uniqid('po_', true)),
            'name' => (string) ($place['name'] ?? 'Отделение Почты России'),
            'label' => $display,
            'city' => $city !== '' ? $city : $fallbackCity,
            'street' => $street,
            'postcode' => $postcode,
            'lat' => isset($place['lat']) ? (float) $place['lat'] : null,
            'lon' => isset($place['lon']) ? (float) $place['lon'] : null,
        ];
    }
}
