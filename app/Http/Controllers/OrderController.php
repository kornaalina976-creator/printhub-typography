<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use App\Rules\PersonName;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Support\ClientDesignAttacher;
use App\Support\DesignPreviewFormatter;
use App\Support\InputNormalizer;
use App\Support\StaffRoles;
use InvalidArgumentException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    private const ALLOWED_STATUSES = ['new', 'processing', 'ready', 'completed', 'cancelled'];

    public function index(Request $request): JsonResponse
    {
        $orders = $request->user()
            ->orders()
            ->with(['items', 'history'])
            ->latest()
            ->get()
            ->map(fn (Order $order) => $this->formatOrder($order));

        return response()->json([
            'orders' => $orders,
        ]);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        abort_unless($this->canAccessOrder($request, $order), 403);

        return response()->json([
            'order' => $this->formatOrder($order->load(['items', 'history.author', 'user'])),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $delivery = $request->input('delivery', []);
        $contact = $request->input('contact', []);

        $request->merge([
            'contact' => [
                ...$contact,
                'name' => InputNormalizer::normalizeName($contact['name'] ?? null),
                'phone' => InputNormalizer::normalizePhone($contact['phone'] ?? null),
                'email' => InputNormalizer::normalizeEmail($contact['email'] ?? null),
            ],
            'delivery' => is_array($delivery) ? $delivery : [],
        ]);

        $validated = $request->validate(
            [
                'items' => ['required', 'array', 'min:1'],
                'items.*.productId' => ['nullable'],
                'items.*.name' => ['required', 'string', 'max:255'],
                'items.*.type' => ['required', 'string', 'max:255'],
                'items.*.price' => ['required', 'numeric', 'min:0'],
                'items.*.quantity' => ['nullable', 'integer', 'min:1'],
                'items.*.params' => ['nullable', 'array'],
                'items.*.images' => ['nullable', 'array'],
                'items.*.designPreview' => ['nullable', 'array'],
                'items.*.designPreview.builderPath' => ['nullable', 'string', 'max:500'],
                'items.*.designPreview.frontDataUrl' => ['nullable', 'string'],
                'items.*.designPreview.backDataUrl' => ['nullable', 'string'],
                'items.*.designPreview.dualSided' => ['nullable', 'boolean'],
                'items.*.designPreview.mockupType' => ['nullable', 'string', 'max:64'],
                'subtotal' => ['required', 'numeric', 'min:0'],
                'deliveryPrice' => ['required', 'numeric', 'min:0'],
                'total' => ['required', 'numeric', 'min:0'],
                'delivery' => ['nullable', 'array'],
                'delivery.city' => ['nullable', 'string', 'max:255'],
                'delivery.street' => ['nullable', 'string', 'max:255'],
                'delivery.postcode' => ['nullable', 'string', 'regex:/^\d{6}$/'],
                'delivery.method' => ['nullable', 'string', 'in:pickup,russian_post,courier'],
                'delivery.comment' => ['nullable', 'string', 'max:300'],
                'payment' => ['nullable', 'array'],
                'payment.method' => ['nullable', 'string', 'in:sbp,card,online,cash,invoice'],
                'payment.mode' => ['nullable', 'string', 'in:prepayment_30,full'],
                'contact' => ['required', 'array'],
                'contact.name' => ['required', 'string', 'max:255', 'regex:/^[\p{L}][\p{L}\s-]*$/u', new PersonName()],
                'contact.phone' => ['required', 'string', 'regex:/^\+7\d{10}$/', 'max:30'],
                'contact.email' => ['required', 'string', 'email', 'max:255'],
                'comment' => ['nullable', 'string', 'max:300'],
                'clientDesignPath' => ['nullable', 'string', 'max:500'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $order = DB::transaction(function () use ($request, $validated) {
            $order = Order::query()->create([
                'user_id' => $request->user()->id,
                'status' => 'new',
                'subtotal' => $validated['subtotal'],
                'delivery_price' => $validated['deliveryPrice'],
                'total' => $validated['total'],
                'delivery' => $validated['delivery'] ?? [],
                'payment' => $validated['payment'] ?? [],
                'contact' => $validated['contact'] ?? [],
                'comment' => $validated['comment'] ?? null,
            ]);

            foreach ($validated['items'] as $item) {
                $product = Product::query()
                    ->where('type', $item['productId'] ?? $item['type'])
                    ->orWhere('slug', $item['productId'] ?? $item['type'])
                    ->first();

                $params = $item['params'] ?? [];

                $orderItem = OrderItem::query()->create([
                    'order_id' => $order->id,
                    'product_id' => $product?->id,
                    'name' => $item['name'],
                    'type' => $item['type'],
                    'price' => $item['price'],
                    'quantity' => $item['quantity'] ?? 1,
                    'params' => $params,
                    'images' => $item['images'] ?? [],
                ]);

                if (! empty($item['designPreview']['builderPath'])) {
                    try {
                        $storedPreview = ClientDesignAttacher::copyBuilderToItemPreview(
                            $request->user()->id,
                            $order->id,
                            $orderItem->id,
                            $item['designPreview']['builderPath'],
                            $item['designPreview']
                        );

                        if (! empty($item['designPreview']['backDataUrl'])
                            && $item['designPreview']['backDataUrl'] !== ($item['designPreview']['frontDataUrl'] ?? '')) {
                            try {
                                $storedPreview['backPath'] = ClientDesignAttacher::savePreviewFromDataUrl(
                                    $order->id,
                                    $orderItem->id,
                                    $item['designPreview']['backDataUrl'],
                                    'back'
                                );
                                $storedPreview['dualSided'] = true;
                            } catch (InvalidArgumentException) {
                                // Оборот не сохранён — используем лицевую сторону
                            }
                        }

                        $params['designPreview'] = $storedPreview;
                        $orderItem->update(['params' => $params]);
                    } catch (InvalidArgumentException) {
                        $builderPath = $item['designPreview']['builderPath'] ?? null;
                        if ($builderPath) {
                            $params['designPreview'] = [
                                'builderPath' => $builderPath,
                                'dualSided' => (bool) ($item['designPreview']['dualSided'] ?? false),
                                'mockupType' => (string) ($item['designPreview']['mockupType'] ?? 'flat'),
                            ];
                            $orderItem->update(['params' => $params]);
                        }
                    }
                } elseif (! empty($item['designPreview']['frontDataUrl'])) {
                    try {
                        $storedPreview = ClientDesignAttacher::buildStoredDesignPreview(
                            $order->id,
                            $orderItem->id,
                            $item['designPreview']
                        );
                        $params['designPreview'] = $storedPreview;
                        $orderItem->update(['params' => $params]);
                    } catch (InvalidArgumentException) {
                        // Превью не сохранено — позиция заказа всё равно создана
                    }
                }
            }

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'changed_by' => $request->user()->id,
                'old_status' => null,
                'new_status' => 'new',
                'comment' => 'Заказ создан клиентом.',
            ]);

            if (! empty($validated['clientDesignPath'])) {
                try {
                    $clientPath = ClientDesignAttacher::attachFromBuilderPath(
                        $request->user()->id,
                        $order->id,
                        $validated['clientDesignPath']
                    );

                    $order->update([
                        'client_design_file_path' => $clientPath,
                        'design_status' => 'client_submitted',
                    ]);

                    foreach ($order->items as $orderItem) {
                        try {
                            $itemParams = $orderItem->params ?? [];
                            $itemParams['designPreview'] = ClientDesignAttacher::copyBuilderToItemPreview(
                                $request->user()->id,
                                $order->id,
                                $orderItem->id,
                                $validated['clientDesignPath'],
                                is_array($itemParams['designPreview'] ?? null) ? $itemParams['designPreview'] : []
                            );
                            $orderItem->update(['params' => $itemParams]);
                        } catch (InvalidArgumentException) {
                            // Превью для позиции не обновлено
                        }
                    }

                    OrderStatusHistory::query()->create([
                        'order_id' => $order->id,
                        'changed_by' => $request->user()->id,
                        'old_status' => 'new',
                        'new_status' => 'new',
                        'comment' => 'Клиент прикрепил макет из конструктора — ожидает работы дизайнера.',
                    ]);
                } catch (InvalidArgumentException) {
                    // Макет не прикреплён — заказ всё равно создан
                }
            }

            $deliveryMethod = $validated['delivery']['method'] ?? 'pickup';
            $paymentMode = $validated['payment']['mode'] ?? null;
            if ($paymentMode === 'full' || in_array($deliveryMethod, ['pickup', 'russian_post'], true)) {
                $order->update([
                    'prepayment_amount' => (float) $order->total,
                    'prepayment_status' => 'pending',
                ]);
            }

            return $order->load(['items', 'history']);
        });

        $order->refresh();

        $message = 'Заказ успешно создан.';
        if ($order->design_status === 'client_submitted') {
            $message .= ' Макет из конструктора прикреплён — дизайнер увидит его после перевода заказа в работу.';
        }

        return response()->json([
            'message' => $message,
            'order' => $this->formatOrder($order),
        ], 201);
    }

    public function confirmPayment(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 403);
        abort_unless($order->prepayment_status === 'pending', 422);

        $order->update(['prepayment_status' => 'paid']);

        OrderStatusHistory::query()->create([
            'order_id' => $order->id,
            'changed_by' => $request->user()->id,
            'old_status' => $order->status,
            'new_status' => $order->status,
            'comment' => 'Клиент подтвердил оплату заказа по СБП.',
        ]);

        return response()->json([
            'message' => 'Оплата подтверждена. Спасибо!',
            'order' => $this->formatOrder($order->fresh('items')),
        ]);
    }

    public function updateStatus(Request $request, Order $order): JsonResponse
    {
        $validated = $request->validate(
            [
                'status' => ['required', 'string'],
                'comment' => ['nullable', 'string'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        abort_unless(in_array($validated['status'], self::ALLOWED_STATUSES, true), 422);
        abort_unless($this->canChangeStatus($request, $order, $validated['status']), 403);

        $oldStatus = $order->status;
        $order->update([
            'status' => $validated['status'],
        ]);

        OrderStatusHistory::query()->create([
            'order_id' => $order->id,
            'changed_by' => $request->user()->id,
            'old_status' => $oldStatus,
            'new_status' => $validated['status'],
            'comment' => $validated['comment'] ?? null,
        ]);

        $message = 'Статус заказа обновлен.';

        return response()->json([
            'message' => $message,
            'order' => $this->formatOrder($order->fresh(['items', 'history.author', 'user'])),
        ]);
    }

    private function canAccessOrder(Request $request, Order $order): bool
    {
        if ($order->user_id === $request->user()->id) {
            return true;
        }

        $roleSlug = $request->user()->role?->slug;

        if (StaffRoles::isManager($roleSlug)) {
            return true;
        }

        if (StaffRoles::isPrinter($roleSlug)) {
            return in_array($order->status, StaffRoles::PRINTER_VISIBLE_STATUSES, true);
        }

        return false;
    }

    private function canChangeStatus(Request $request, Order $order, string $newStatus): bool
    {
        $roleSlug = $request->user()->role?->slug;

        if (StaffRoles::isManager($roleSlug)) {
            return true;
        }

        if (StaffRoles::isPrinter($roleSlug)) {
            if (! in_array($order->status, StaffRoles::PRINTER_VISIBLE_STATUSES, true)) {
                return false;
            }

            return StaffRoles::printerMaySetStatus($order->status, $newStatus);
        }

        if ($order->user_id !== $request->user()->id) {
            return false;
        }

        if ($newStatus === 'cancelled' && $order->status === 'new') {
            return true;
        }

        return $newStatus === 'completed' && $order->status === 'ready';
    }

    private function formatOrder(Order $order): array
    {
        return [
            'id' => $order->id,
            'userId' => $order->user_id,
            'status' => $order->status,
            'designStatus' => $order->design_status,
            'designFileUrl' => DesignPreviewFormatter::publicStorageUrl($order->design_file_path),
            'clientDesignFileUrl' => DesignPreviewFormatter::publicStorageUrl($order->client_design_file_path),
            'designRejectionComment' => $order->design_rejection_comment,
            'designSubmittedAt' => $order->design_submitted_at?->toIso8601String(),
            'subtotal' => (float) $order->subtotal,
            'deliveryPrice' => (float) $order->delivery_price,
            'total' => (float) $order->total,
            'prepaymentAmount' => $order->prepayment_amount !== null ? (float) $order->prepayment_amount : null,
            'prepaymentStatus' => $order->prepayment_status,
            'date' => optional($order->created_at)->toIso8601String(),
            'delivery' => $order->delivery ?? new \stdClass(),
            'payment' => $order->payment ?? new \stdClass(),
            'contact' => $order->contact ?? new \stdClass(),
            'comment' => $order->comment,
            'items' => $order->items->map(fn (OrderItem $item) => [
                'id' => $item->id,
                'productId' => $item->product_id,
                'name' => $item->name,
                'type' => $item->type,
                'price' => (float) $item->price,
                'quantity' => $item->quantity,
                'params' => $this->formatItemParams($item->params ?? []),
                'images' => $item->images ?? [],
            ])->values()->all(),
            'history' => $order->history->map(fn (OrderStatusHistory $entry) => [
                'id' => $entry->id,
                'from' => $entry->old_status,
                'to' => $entry->new_status,
                'comment' => $entry->comment,
                'changedBy' => $entry->author?->name,
                'createdAt' => $entry->created_at?->toIso8601String(),
            ])->values()->all(),
            'user' => $order->relationLoaded('user') && $order->user
                ? [
                    'id' => $order->user->id,
                    'name' => $order->user->name,
                    'email' => $order->user->email,
                    'phone' => $order->user->phone,
                ]
                : null,
        ];
    }

    private function validationMessages(): array
    {
        return [
            'required' => 'Поле :attribute обязательно для заполнения.',
            'string' => 'Поле :attribute должно быть строкой.',
            'array' => 'Поле :attribute должно быть массивом.',
            'numeric' => 'Поле :attribute должно быть числом.',
            'integer' => 'Поле :attribute должно быть целым числом.',
            'email' => 'Поле :attribute должно быть корректным email-адресом.',
            'max' => 'Поле :attribute не должно превышать :max символов.',
            'min' => 'Поле :attribute должно быть не меньше :min.',
            'regex' => 'Поле :attribute заполнено в неверном формате.',
            'in' => 'Поле :attribute содержит недопустимое значение.',
        ];
    }

    private function formatItemParams(array $params): array
    {
        return DesignPreviewFormatter::formatItemParams($params);
    }

    private function validationAttributes(): array
    {
        return [
            'items' => 'товары',
            'subtotal' => 'сумма товаров',
            'deliveryPrice' => 'стоимость доставки',
            'total' => 'итоговая сумма',
            'delivery' => 'доставка',
            'delivery.city' => 'город доставки',
            'delivery.street' => 'улица доставки',
            'delivery.postcode' => 'индекс',
            'delivery.method' => 'способ доставки',
            'payment' => 'оплата',
            'payment.method' => 'способ оплаты',
            'contact' => 'контактные данные',
            'contact.name' => 'фамилия и имя получателя',
            'contact.phone' => 'телефон получателя',
            'contact.email' => 'email получателя',
            'comment' => 'комментарий',
            'status' => 'статус',
        ];
    }
}
