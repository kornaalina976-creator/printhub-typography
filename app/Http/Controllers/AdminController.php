<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\User;
use App\Support\DesignPreviewFormatter;
use App\Support\StaffRoles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{

    public function statistics(Request $request): JsonResponse
    {
        $this->ensureManager($request);

        $orders = Order::query()->get();
        $totalOrders = $orders->count();
        $totalRevenue = (float) $orders->sum('total');
        $averageOrder = $totalOrders > 0 ? $totalRevenue / $totalOrders : 0;
        $totalUsers = User::query()
            ->whereHas('role', fn ($query) => $query->whereNotIn('slug', StaffRoles::ALL_STAFF))
            ->count();

        return response()->json([
            'statistics' => [
                'totalOrders' => $totalOrders,
                'totalRevenue' => $totalRevenue,
                'averageOrder' => round($averageOrder, 2),
                'totalUsers' => $totalUsers,
                'newOrdersCount' => $orders->where('status', 'new')->count(),
                'processingOrdersCount' => $orders->where('status', 'processing')->count(),
                'readyOrdersCount' => $orders->where('status', 'ready')->count(),
                'completedOrdersCount' => $orders->where('status', 'completed')->count(),
            ],
        ]);
    }

    public function orders(Request $request): JsonResponse
    {
        $this->ensureOrdersPanelAccess($request);

        $query = Order::query()
            ->with(['items', 'history.author', 'user']);

        if (StaffRoles::isPrinter($request->user()->role?->slug)) {
            $query->whereIn('status', StaffRoles::PRINTER_VISIBLE_STATUSES);
        }

        $orders = $query
            ->latest()
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'status' => $order->status,
                'date' => $order->created_at?->toIso8601String(),
                'total' => (float) $order->total,
                'delivery' => $order->delivery ?? new \stdClass(),
                'payment' => $order->payment ?? new \stdClass(),
                'contact' => $order->contact ?? new \stdClass(),
                'comment' => $order->comment,
                'prepaymentStatus' => $order->prepayment_status,
                'prepaymentAmount' => $order->prepayment_amount !== null ? (float) $order->prepayment_amount : null,
                'clientDesignFileUrl' => DesignPreviewFormatter::publicStorageUrl($order->client_design_file_path),
                'designFileUrl' => DesignPreviewFormatter::publicStorageUrl($order->design_file_path),
                'user' => [
                    'id' => $order->user?->id,
                    'name' => $order->user?->name,
                    'email' => $order->user?->email,
                    'phone' => $order->user?->phone,
                ],
                'items' => $order->items->map(fn ($item) => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'type' => $item->type,
                    'price' => (float) $item->price,
                    'quantity' => $item->quantity,
                    'params' => $this->formatItemParams($item->params ?? []),
                    'images' => $item->images ?? [],
                ])->values()->all(),
            ]);

        return response()->json([
            'orders' => $orders,
        ]);
    }

    private function formatItemParams(array $params): array
    {
        return DesignPreviewFormatter::formatItemParams($params);
    }

    public function users(Request $request): JsonResponse
    {
        $this->ensureManager($request);

        $users = User::query()
            ->with('role')
            ->latest()
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role?->slug ?? 'client',
                'isActive' => $user->is_active,
                'createdAt' => $user->created_at?->toIso8601String(),
            ]);

        return response()->json([
            'users' => $users,
        ]);
    }

    public function calculations(Request $request): JsonResponse
    {
        $this->ensureManager($request);

        $calculations = \App\Models\Calculation::query()
            ->with('user')
            ->latest()
            ->get()
            ->map(fn (\App\Models\Calculation $calculation) => [
                'id' => $calculation->id,
                'name' => $calculation->name,
                'productType' => $calculation->product_type,
                'paperType' => $calculation->paper_type,
                'paperWeight' => $calculation->paper_weight,
                'colorType' => $calculation->color_type,
                'circulation' => $calculation->circulation,
                'price' => (float) $calculation->price,
                'date' => $calculation->created_at?->format('d.m.Y H:i'),
                'user' => [
                    'id' => $calculation->user?->id,
                    'name' => $calculation->user?->name,
                    'email' => $calculation->user?->email,
                ],
            ]);

        return response()->json([
            'calculations' => $calculations,
        ]);
    }

    public function destroyUser(Request $request, User $user): JsonResponse
    {
        $this->ensureManager($request);

        if (StaffRoles::canAccessOrdersPanel($user->role?->slug)) {
            return response()->json([
                'message' => 'Нельзя удалить сотрудника типографии.',
            ], 422);
        }

        \Illuminate\Support\Facades\DB::transaction(function () use ($user): void {
            $user->calculations()->delete();
            $user->orders()->each(function ($order): void {
                $order->history()->delete();
                $order->items()->delete();
            });
            $user->orders()->delete();
            $user->delete();
        });

        return response()->json([
            'message' => 'Пользователь удален.',
        ]);
    }

    private function ensureManager(Request $request): void
    {
        abort_unless(StaffRoles::isManager($request->user()->role?->slug), 403);
    }

    private function ensureOrdersPanelAccess(Request $request): void
    {
        $slug = $request->user()->role?->slug;

        abort_unless(
            StaffRoles::canAccessOrdersPanel($slug) || StaffRoles::isManager($slug),
            403
        );
    }
}
