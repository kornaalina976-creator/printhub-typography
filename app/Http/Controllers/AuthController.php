<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use App\Rules\PersonName;
use App\Support\InputNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $request->merge([
            'name' => InputNormalizer::normalizeName($request->input('name')),
            'email' => InputNormalizer::normalizeEmail($request->input('email')),
            'phone' => InputNormalizer::normalizePhone($request->input('phone')),
        ]);

        $validated = $request->validate(
            [
                'name' => ['required', 'string', 'max:255', 'regex:/^[\p{L}][\p{L}\s-]*$/u', new PersonName()],
                'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
                'phone' => ['required', 'string', 'regex:/^\+7\d{10}$/', 'max:30', 'unique:users,phone'],
                'password' => ['required', 'string', 'min:6', 'max:255'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $clientRole = Role::query()->where('slug', 'client')->first();

        $user = User::query()->create([
            'role_id' => $clientRole?->id,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'],
            'is_active' => true,
        ]);

        Auth::login($user);
        $request->session()->regenerate();

        return response()->json([
            'message' => 'Регистрация выполнена успешно.',
            'user' => $this->formatUser($user->fresh('role')),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate(
            [
                'email' => ['required', 'string', 'email'],
                'password' => ['required', 'string'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $email = InputNormalizer::normalizeEmail($validated['email']) ?? '';
        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->first();

        if (! $user || ! Auth::attempt(['email' => $user->email, 'password' => $validated['password']])) {
            return response()->json([
                'message' => 'Неверный email или пароль.',
            ], 422);
        }

        $request->session()->regenerate();

        return response()->json([
            'message' => 'Вход выполнен успешно.',
            'user' => $this->formatUser($user->fresh('role')),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Вы вышли из системы.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'user' => null,
            ], 401);
        }

        return response()->json([
            'user' => $this->formatUser($user->load('role')),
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
            'createdAt' => $user->created_at?->toIso8601String(),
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
            'password' => 'пароль',
        ];
    }
}
