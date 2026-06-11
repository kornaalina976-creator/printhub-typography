# PrintHub Backend

Laravel backend for the coursework project "Разработка серверной части информационной системы для типографии".

## What is included

- Laravel 12 backend with session-based authentication
- Catalog API for printing products
- User profile API
- Saved calculations API
- Orders API with status history
- Manager/admin endpoints for statistics, users, and all orders
- Seeded demo data for a quick presentation run
- Frontend pages copied to `public/` so the site can be opened through Laravel

## Local run

1. Open the site folder (`типография`):

```bash
cd типография
```

2. Create the MySQL database:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS printhub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

3. Check the connection settings in `.env`:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=printhub
DB_USERNAME=root
DB_PASSWORD=
```

4. Run migrations and seed demo data:

```bash
php artisan migrate:fresh --seed
```

5. Start the app:

```bash
composer run dev
```

This project does not require Vite for the current demo build, because the frontend pages are served directly from `public/`.
So `composer run dev` simply starts the Laravel server.

After startup, open the address shown by Laravel and use the pages from `public/`, for example `/index.html`.

If you prefer, you can run the same thing directly:

```bash
php artisan serve
```

## Demo accounts

- Client: `demo@example.com` / `demo1234`
- Manager: `manager@printhub.ru` / `manager123`

## Database note

The target database for the coursework is MySQL, and the application is configured for MySQL by default.
Automated tests still use SQLite from `phpunit.xml` so they can run in an isolated local environment without requiring a running MySQL server.

## Verification

Automated feature tests:

```bash
php artisan test
```
