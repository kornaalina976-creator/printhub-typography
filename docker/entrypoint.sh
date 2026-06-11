#!/bin/sh
set -e

PORT="${PORT:-8000}"

mkdir -p storage/framework/{cache,sessions,views} storage/logs bootstrap/cache database
touch database/database.sqlite
chmod -R 775 storage bootstrap/cache database

php artisan config:clear
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link --force 2>/dev/null || php artisan storage:link || true

exec php artisan serve --host=0.0.0.0 --port="$PORT"
