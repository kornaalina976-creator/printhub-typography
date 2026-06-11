<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Rules\PersonName;
use App\Support\InputNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->formatUser($request->user()->load('role')),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->merge([
            'name' => InputNormalizer::normalizeName($request->input('name')),
            'email' => InputNormalizer::normalizeEmail($request->input('email')),
            'phone' => InputNormalizer::normalizePhone($request->input('phone')),
        ]);

        $validated = $request->validate(
            [
                'name' => ['required', 'string', 'max:255', 'regex:/^[\p{L}][\p{L}\s-]*$/u', new PersonName()],
                'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
                'phone' => ['required', 'string', 'regex:/^\+7\d{10}$/', 'max:30', Rule::unique('users', 'phone')->ignore($user->id)],
                'address' => ['nullable', 'string', 'max:500'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $user->update([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'address' => $validated['address'] ?? null,
        ]);

        return response()->json([
            'message' => 'Профиль обновлен.',
            'user' => $this->formatUser($user->fresh('role')),
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate(
            [
                'currentPassword' => ['required', 'string'],
                'newPassword' => ['required', 'string', 'min:8', 'max:255'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        if (! Hash::check($validated['currentPassword'], $user->password)) {
            return response()->json([
                'message' => 'Неверный текущий пароль.',
            ], 422);
        }

        $user->update([
            'password' => $validated['newPassword'],
        ]);

        return response()->json([
            'message' => 'Пароль успешно изменен.',
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();

        DB::transaction(function () use ($user): void {
            $user->calculations()->delete();
            $user->orders()->each(function ($order): void {
                $order->history()->delete();
                $order->items()->delete();
            });
            $user->orders()->delete();
            $user->delete();
        });

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Аккаунт успешно удален.',
        ]);
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'address' => $user->address,
            'role' => $user->role?->slug ?? 'client',
            'isActive' => $user->is_active,
        ];
    }

    private function validationMessages(): array
    {
        return [
            'email.unique' => 'Такой email уже зарегистрирован.',
            'phone.unique' => 'Такой телефон уже зарегистрирован.',
            'required' => 'Поле :attribute обязательно для заполнения.',
            'string' => 'Поле :attribute должно быть строкой.',
            'email' => 'Поле :attribute должно быть корректным email-адресом.',
            'max' => 'Поле :attribute не должно превышать :max символов.',
            'min' => 'Поле :attribute должно содержать минимум :min символов.',
            'regex' => 'Поле :attribute заполнено в неверном формате.',
            'unique' => 'Такой :attribute уже зарегистрирован.',
        ];
    }

    private function validationAttributes(): array
    {
        return [
            'name' => 'фамилия и имя',
            'email' => 'email',
            'phone' => 'телефон',
            'address' => 'адрес',
            'currentPassword' => 'текущий пароль',
            'newPassword' => 'новый пароль',
        ];
    }
}
