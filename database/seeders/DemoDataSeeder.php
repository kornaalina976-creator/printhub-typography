<?php

namespace Database\Seeders;

use App\Models\Calculation;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $roles = collect([
            ['name' => 'Клиент', 'slug' => 'client'],
            ['name' => 'Менеджер', 'slug' => 'manager'],
            ['name' => 'Печатник', 'slug' => 'printer'],
            ['name' => 'Администратор', 'slug' => 'admin'],
        ])->mapWithKeys(function (array $role) {
            $model = Role::query()->updateOrCreate(['slug' => $role['slug']], $role);

            return [$role['slug'] => $model];
        });

        Product::query()->update(['is_active' => false]);

        $galleryByType = [
            'visiting-card' => [
                '/images/products/visiting-card-1.png',
                '/images/products/visiting-card-2.png',
            ],
            'visiting-card-soft-touch' => [
                '/images/products/visiting-card-soft-1.png',
                '/images/products/visiting-card-soft-2.png',
            ],
            'visiting-card-thick' => [
                '/images/products/visiting-card-thick-1.png',
                '/images/products/visiting-card-thick-2.png',
            ],
            'flyer' => [
                '/images/products/flyer-1.png',
                '/images/products/flyer-2.png',
            ],
            'flyer-a5' => [
                '/images/products/flyer-a5-1.png',
                '/images/products/flyer-a5-2.png',
            ],
            'flyer-euro' => [
                '/images/products/flyer-euro-1.png',
                '/images/products/flyer-euro-2.png',
            ],
            'calendar' => [
                '/images/products/calendar-1.png',
                '/images/products/calendar-2.png',
            ],
            'calendar-desk' => [
                '/images/products/calendar-desk-1.png',
                '/images/products/calendar-desk-2.png',
            ],
            'calendar-pocket' => [
                '/images/products/calendar-pocket-1.png',
                '/images/products/calendar-pocket-2.png',
            ],
            'badge' => [
                '/images/products/badge-1.png',
                '/images/products/badge-2.png',
            ],
            'badge-magnet' => [
                '/images/products/badge-magnet-1.png',
                '/images/products/badge-magnet-2.png',
            ],
            'badge-laminated' => [
                '/images/products/badge-laminated-1.png',
                '/images/products/badge-laminated-2.png',
            ],
        ];

        $products = collect([
            [
                'name' => 'Визитки классические',
                'slug' => 'vizitki',
                'type' => 'visiting-card',
                'category' => 'visiting-cards',
                'description' => 'Стандартные визитки 90x50мм',
                'base_price' => 500,
                'popular' => true,
                'image' => 'id-card',
                'image_url' => 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'visiting-card'],
                'sort_order' => 10,
                'is_active' => true,
            ],
            [
                'name' => 'Визитки Soft Touch',
                'slug' => 'vizitki-soft-touch',
                'type' => 'visiting-card-soft-touch',
                'category' => 'visiting-cards',
                'description' => 'Матовые визитки с ламинацией Soft Touch',
                'base_price' => 900,
                'popular' => true,
                'image' => 'id-card-clip',
                'image_url' => 'https://images.unsplash.com/photo-1556740749-887f6717d7e4?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'visiting-card'],
                'sort_order' => 20,
                'is_active' => true,
            ],
            [
                'name' => 'Визитки на плотном картоне',
                'slug' => 'vizitki-na-plotnom-kartone',
                'type' => 'visiting-card-thick',
                'category' => 'visiting-cards',
                'description' => 'Плотный картон 350 г/м2, деловой формат',
                'base_price' => 1100,
                'popular' => true,
                'image' => 'address-card',
                'image_url' => 'https://images.unsplash.com/photo-1586281380117-5a60ae2050cc?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'visiting-card'],
                'sort_order' => 30,
                'is_active' => true,
            ],
            [
                'name' => 'Листовки А4',
                'slug' => 'listovki-a4',
                'type' => 'flyer',
                'category' => 'flyers',
                'description' => 'Листовки формата А4 для акций и меню',
                'base_price' => 1200,
                'popular' => true,
                'image' => 'file-alt',
                'image_url' => 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'flyer'],
                'sort_order' => 40,
                'is_active' => true,
            ],
            [
                'name' => 'Листовки А5',
                'slug' => 'listovki-a5',
                'type' => 'flyer-a5',
                'category' => 'flyers',
                'description' => 'Компактные рекламные листовки формата А5',
                'base_price' => 800,
                'popular' => true,
                'image' => 'newspaper',
                'image_url' => 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'flyer'],
                'sort_order' => 50,
                'is_active' => true,
            ],
            [
                'name' => 'Еврофлаеры 210x100',
                'slug' => 'euroflaery-210x100',
                'type' => 'flyer-euro',
                'category' => 'flyers',
                'description' => 'Узкий формат для раздачи и стойки ресепшн',
                'base_price' => 950,
                'popular' => false,
                'image' => 'file-lines',
                'image_url' => 'https://images.unsplash.com/photo-1515169067868-5387ec356754?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'flyer'],
                'sort_order' => 60,
                'is_active' => true,
            ],
            [
                'name' => 'Календарь квартальный',
                'slug' => 'kalendar-kvartalnyi',
                'type' => 'calendar',
                'category' => 'calendars',
                'description' => 'Квартальный календарь ТРИО для офиса',
                'base_price' => 2100,
                'popular' => true,
                'image' => 'calendar',
                'image_url' => 'https://images.unsplash.com/photo-1506784365847-bbad939e9335?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'calendar'],
                'sort_order' => 70,
                'is_active' => true,
            ],
            [
                'name' => 'Календарь настольный домик',
                'slug' => 'kalendar-nastolnyi-domik',
                'type' => 'calendar-desk',
                'category' => 'calendars',
                'description' => 'Настольный календарь для рабочих мест',
                'base_price' => 1600,
                'popular' => true,
                'image' => 'table-cells',
                'image_url' => 'https://images.unsplash.com/photo-1611078489935-0cb964de46d6?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'calendar'],
                'sort_order' => 80,
                'is_active' => true,
            ],
            [
                'name' => 'Календарь карманный',
                'slug' => 'kalendar-karmannyi',
                'type' => 'calendar-pocket',
                'category' => 'calendars',
                'description' => 'Карманный календарь с фирменным дизайном',
                'base_price' => 700,
                'popular' => false,
                'image' => 'calendar-days',
                'image_url' => 'https://images.unsplash.com/photo-1484480974693-6ca0a78fb36b?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'calendar'],
                'sort_order' => 90,
                'is_active' => true,
            ],
            [
                'name' => 'Бейдж пластиковый',
                'slug' => 'beidzh-plastikovyi',
                'type' => 'badge',
                'category' => 'badges',
                'description' => 'Пластиковый бейдж с лентой или клипсой',
                'base_price' => 400,
                'popular' => true,
                'image' => 'id-badge',
                'image_url' => 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'badge'],
                'sort_order' => 100,
                'is_active' => true,
            ],
            [
                'name' => 'Бейдж на магните',
                'slug' => 'beidzh-na-magnite',
                'type' => 'badge-magnet',
                'category' => 'badges',
                'description' => 'Бейдж для сотрудников с магнитным креплением',
                'base_price' => 650,
                'popular' => true,
                'image' => 'id-card',
                'image_url' => 'https://images.unsplash.com/photo-1554774853-b415df9eeb92?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'badge'],
                'sort_order' => 110,
                'is_active' => true,
            ],
            [
                'name' => 'Бейдж ламинированный',
                'slug' => 'beidzh-laminirovannyi',
                'type' => 'badge-laminated',
                'category' => 'badges',
                'description' => 'Экономичный ламинированный бейдж для мероприятий',
                'base_price' => 500,
                'popular' => false,
                'image' => 'address-book',
                'image_url' => 'https://images.unsplash.com/photo-1474631245212-32dc3c8310c6?w=400&h=300&fit=crop',
                'metadata' => ['calculatorType' => 'badge'],
                'sort_order' => 120,
                'is_active' => true,
            ],
        ])
            ->map(function (array $product) use ($galleryByType): array {
                $gallery = $galleryByType[$product['type']] ?? [];
                $metadata = $product['metadata'] ?? [];
                $metadata['gallery'] = $gallery;

                $product['metadata'] = $metadata;
                $product['image_url'] = count($gallery) > 0 ? $gallery[0] : null;

                return $product;
            })
            ->mapWithKeys(function (array $product) {
            $model = Product::query()->updateOrCreate(['type' => $product['type']], $product);

            return [$product['type'] => $model];
        });

        $client = User::query()->updateOrCreate(
            ['email' => 'demo@example.com'],
            [
                'role_id' => $roles['client']->id,
                'name' => 'Иван Иванов',
                'phone' => '+79991234567',
                'address' => 'Сергиев Посад, проспект Красной Армии, 1',
                'password' => 'demo1234',
                'is_active' => true,
            ]
        );

        $manager = User::query()->updateOrCreate(
            ['email' => 'manager@printhub.ru'],
            [
                'role_id' => $roles['manager']->id,
                'name' => 'Менеджер',
                'phone' => '+74951112233',
                'password' => 'manager123',
                'is_active' => true,
            ]
        );

        $admin = User::query()->updateOrCreate(
            ['email' => 'admin@printhub.ru'],
            [
                'role_id' => $roles['admin']->id,
                'name' => 'Администратор',
                'phone' => '+74950000000',
                'password' => 'admin123',
                'is_active' => true,
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'printer@printhub.ru'],
            [
                'role_id' => $roles['printer']->id,
                'name' => 'Печатник цеха',
                'phone' => '+74953334455',
                'password' => 'printer123',
                'is_active' => true,
            ]
        );

        Calculation::query()->updateOrCreate(
            ['user_id' => $client->id, 'name' => 'Визитки для менеджера'],
            [
                'product_id' => $products['visiting-card']->id,
                'product_type' => 'visiting-card',
                'paper_type' => 'coated',
                'paper_weight' => '300',
                'color_type' => '4+4',
                'circulation' => 500,
                'price' => 4200,
                'params' => [
                    'paperType' => 'coated',
                    'paperWeight' => '300',
                    'colorType' => '4+4',
                    'circulation' => 500,
                ],
                'images' => [],
            ]
        );

        $order = Order::query()->updateOrCreate(
            ['user_id' => $client->id, 'comment' => 'Позвонить перед выдачей'],
            [
                'status' => 'processing',
                'subtotal' => 4200,
                'delivery_price' => 0,
                'total' => 4200,
                'delivery' => [
                    'city' => 'Сергиев Посад',
                    'street' => 'Проспект Красной Армии, 1',
                    'postcode' => '141300',
                    'comment' => '',
                    'method' => 'pickup',
                ],
                'payment' => [
                    'method' => 'cash',
                ],
                'contact' => [
                    'name' => $client->name,
                    'phone' => $client->phone,
                    'email' => $client->email,
                ],
            ]
        );

        OrderItem::query()->updateOrCreate(
            ['order_id' => $order->id, 'name' => 'Визитки'],
            [
                'product_id' => $products['visiting-card']->id,
                'type' => 'visiting-card',
                'price' => 4200,
                'quantity' => 1,
                'params' => [
                    'paperType' => 'coated',
                    'paperWeight' => '300',
                    'colorType' => '4+4',
                    'circulation' => 500,
                ],
                'images' => [],
            ]
        );

        OrderStatusHistory::query()->updateOrCreate(
            ['order_id' => $order->id, 'new_status' => 'new'],
            [
                'changed_by' => $client->id,
                'old_status' => null,
                'comment' => 'Заказ создан клиентом.',
            ]
        );

        OrderStatusHistory::query()->updateOrCreate(
            ['order_id' => $order->id, 'new_status' => 'processing'],
            [
                'changed_by' => $manager->id,
                'old_status' => 'new',
                'comment' => 'Макет проверен, заказ запущен в работу.',
            ]
        );

        User::query()->whereKey($admin->id)->update(['role_id' => $roles['admin']->id]);
    }
}
