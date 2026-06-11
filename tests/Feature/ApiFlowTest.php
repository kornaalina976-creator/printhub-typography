<?php

use App\Models\Order;

beforeEach(function () {
    $this->artisan('migrate:fresh', ['--seed' => true]);
});

test('products endpoint returns seeded catalog', function () {
    $response = $this->getJson('/api/products');

    $response
        ->assertOk()
        ->assertJsonPath('products.0.type', 'visiting-card');
});

test('demo user can log in and load profile', function () {
    $login = $this->postJson('/api/auth/login', [
        'email' => 'demo@example.com',
        'password' => 'demo1234',
    ]);

    $login->assertOk()->assertJsonPath('user.email', 'demo@example.com');

    $profile = $this->getJson('/api/profile');

    $profile->assertOk()->assertJsonPath('user.name', 'Иван Иванов');
});

test('authenticated user can save calculation and create order', function () {
    $this->postJson('/api/auth/login', [
        'email' => 'demo@example.com',
        'password' => 'demo1234',
    ])->assertOk();

    $this->postJson('/api/calculations', [
        'name' => 'Плакаты',
        'productType' => 'poster',
        'paperType' => 'coated',
        'paperWeight' => '170',
        'colorType' => '4+0',
        'circulation' => 200,
        'price' => 3200,
        'images' => [],
    ])->assertCreated()->assertJsonPath('calculation.productType', 'poster');

    $this->postJson('/api/orders', [
        'items' => [
            [
                'productId' => 'poster',
                'name' => 'Плакаты А3',
                'type' => 'poster',
                'price' => 3200,
                'quantity' => 1,
                'params' => [
                    'paperType' => 'coated',
                    'paperWeight' => '170',
                    'colorType' => '4+0',
                    'circulation' => 200,
                ],
                'images' => [],
            ],
        ],
        'subtotal' => 3200,
        'deliveryPrice' => 300,
        'total' => 3500,
        'delivery' => [
            'city' => 'Сергиев Посад',
            'street' => 'Проспект Красной Армии, 10',
            'postcode' => '141300',
            'comment' => '',
            'method' => 'courier',
        ],
        'payment' => [
            'method' => 'cash',
        ],
        'contact' => [
            'name' => 'Иван Иванов',
            'phone' => '+79991234567',
            'email' => 'demo@example.com',
        ],
        'comment' => 'Тестовый заказ',
    ])->assertCreated()->assertJsonPath('order.status', 'new');

    expect(Order::query()->count())->toBeGreaterThan(1);
});

test('manager can load admin statistics and orders', function () {
    $this->postJson('/api/auth/login', [
        'email' => 'manager@printhub.ru',
        'password' => 'manager123',
    ])->assertOk();

    $this->getJson('/api/admin/statistics')
        ->assertOk()
        ->assertJsonStructure([
            'statistics' => [
                'totalOrders',
                'totalRevenue',
                'averageOrder',
                'totalUsers',
            ],
        ]);

    $this->getJson('/api/admin/orders')
        ->assertOk()
        ->assertJsonStructure([
            'orders' => [
                [
                    'id',
                    'status',
                    'items',
                    'user',
                ],
            ],
        ]);
});

test('registration rejects incomplete name', function () {
    $this->postJson('/api/auth/register', [
        'name' => 'Иванов',
        'email' => 'incomplete.name@test.com',
        'phone' => '+79991112233',
        'password' => 'password1',
    ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['name']);
});

test('registration profile and order normalize full name and phone', function () {
    $register = $this->postJson('/api/auth/register', [
        'name' => 'иВАН   иВАНОВ-пЕТРОВ',
        'email' => 'USER.TEST@EXAMPLE.COM',
        'phone' => '8 (912) 123-45-67',
        'password' => 'strongpass1',
    ]);

    $register
        ->assertCreated()
        ->assertJsonPath('user.name', 'Иван Иванов-Петров')
        ->assertJsonPath('user.email', 'user.test@example.com')
        ->assertJsonPath('user.phone', '+79121234567');

    $this->patchJson('/api/profile', [
        'name' => 'пЕТР   сИДОРОВ',
        'email' => 'Updated.Email@Example.com',
        'phone' => '8 999 555 44 33',
        'address' => 'Москва',
    ])
        ->assertOk()
        ->assertJsonPath('user.name', 'Петр Сидоров')
        ->assertJsonPath('user.email', 'updated.email@example.com')
        ->assertJsonPath('user.phone', '+79995554433');

    $this->postJson('/api/orders', [
        'items' => [
            [
                'productId' => 'poster',
                'name' => 'Плакаты А3',
                'type' => 'poster',
                'price' => 3200,
                'quantity' => 1,
                'params' => [
                    'paperType' => 'coated',
                    'paperWeight' => '170',
                    'colorType' => '4+0',
                    'circulation' => 200,
                ],
                'images' => [],
            ],
        ],
        'subtotal' => 3200,
        'deliveryPrice' => 300,
        'total' => 3500,
        'delivery' => [
            'city' => 'Москва',
            'street' => 'Ленина, 1',
            'postcode' => '101000',
            'comment' => '',
            'method' => 'courier',
        ],
        'payment' => [
            'method' => 'cash',
        ],
        'contact' => [
            'name' => 'иВАН   сИДОРОВ',
            'phone' => '8 (999) 222-11-00',
            'email' => 'Order.Email@Example.com',
        ],
        'comment' => 'Тестовый заказ',
    ])
        ->assertCreated()
        ->assertJsonPath('order.contact.name', 'Иван Сидоров')
        ->assertJsonPath('order.contact.phone', '+79992221100')
        ->assertJsonPath('order.contact.email', 'order.email@example.com');
});
