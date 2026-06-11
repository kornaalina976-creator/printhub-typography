#!/bin/sh
set -e

PORT="${PORT:-8000}"

mkdir -p storage/framework/{cache,sessions,views} storage/logs bootstrap/cache database
touch database/database.sqlite
chmod -R 777 storage bootstrap/cache database

# Render generateValue may omit the "base64:" prefix Laravel requires.
export APP_KEY="$(php -r '
$key = getenv("APP_KEY") ?: "";
if (str_starts_with($key, "base64:")) {
    $raw = base64_decode(substr($key, 7), true);
    if ($raw !== false && in_array(strlen($raw), [16, 32], true)) {
        echo $key;
        exit;
    }
}
echo "base64:" . base64_encode(random_bytes(32));
')"

# Render host property is hostname only — Laravel needs a full URL.
case "${APP_URL:-}" in
  http://*|https://*) ;;
  *)
    if [ -n "${APP_URL:-}" ]; then
      export APP_URL="https://${APP_URL}"
    fi
    ;;
esac

php artisan config:clear
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link --force 2>/dev/null || php artisan storage:link || true

exec php artisan serve --host=0.0.0.0 --port="$PORT"
