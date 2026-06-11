<?php

namespace App\Http\Controllers;

use App\Models\Calculation;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CalculationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $calculations = $request->user()
            ->calculations()
            ->latest()
            ->get()
            ->map(fn (Calculation $calculation) => $this->formatCalculation($calculation));

        return response()->json([
            'calculations' => $calculations,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate(
            [
                'name' => ['required', 'string', 'max:255'],
                'productType' => ['required', 'string', 'max:255'],
                'paperType' => ['nullable', 'string', 'max:255'],
                'paperWeight' => ['nullable', 'string', 'max:255'],
                'colorType' => ['nullable', 'string', 'max:255'],
                'circulation' => ['required', 'integer', 'min:1'],
                'price' => ['required', 'numeric', 'min:0'],
                'images' => ['nullable', 'array'],
                'params' => ['nullable', 'array'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $sourceProductType = $validated['params']['constructorDesign']['productType'] ?? $validated['productType'];

        $product = Product::query()
            ->where('type', $sourceProductType)
            ->orWhere('type', $validated['productType'])
            ->first();

        $calculation = Calculation::query()->create([
            'user_id' => $request->user()->id,
            'product_id' => $product?->id ?? ($validated['params']['constructorDesign']['productId'] ?? null),
            'name' => $validated['name'],
            'product_type' => $sourceProductType,
            'paper_type' => $validated['paperType'] ?? null,
            'paper_weight' => $validated['paperWeight'] ?? null,
            'color_type' => $validated['colorType'] ?? null,
            'circulation' => $validated['circulation'],
            'price' => $validated['price'],
            'params' => array_merge(
                [
                    'paperType' => $validated['paperType'] ?? null,
                    'paperWeight' => $validated['paperWeight'] ?? null,
                    'colorType' => $validated['colorType'] ?? null,
                    'circulation' => $validated['circulation'],
                ],
                $validated['params'] ?? []
            ),
            'images' => $validated['images'] ?? [],
        ]);

        return response()->json([
            'message' => 'Расчет сохранен.',
            'calculation' => $this->formatCalculation($calculation),
        ], 201);
    }

    public function update(Request $request, Calculation $calculation): JsonResponse
    {
        abort_if($calculation->user_id !== $request->user()->id, 403);

        $validated = $request->validate(
            [
                'name' => ['required', 'string', 'max:255'],
                'productType' => ['required', 'string', 'max:255'],
                'paperType' => ['nullable', 'string', 'max:255'],
                'paperWeight' => ['nullable', 'string', 'max:255'],
                'colorType' => ['nullable', 'string', 'max:255'],
                'circulation' => ['required', 'integer', 'min:1'],
                'price' => ['required', 'numeric', 'min:0'],
                'images' => ['nullable', 'array'],
                'params' => ['nullable', 'array'],
            ],
            $this->validationMessages(),
            $this->validationAttributes()
        );

        $sourceProductType = $validated['params']['constructorDesign']['productType'] ?? $validated['productType'];

        $product = Product::query()
            ->where('type', $sourceProductType)
            ->orWhere('type', $validated['productType'])
            ->first();

        $calculation->update([
            'product_id' => $product?->id ?? ($validated['params']['constructorDesign']['productId'] ?? $calculation->product_id),
            'name' => $validated['name'],
            'product_type' => $sourceProductType,
            'paper_type' => $validated['paperType'] ?? null,
            'paper_weight' => $validated['paperWeight'] ?? null,
            'color_type' => $validated['colorType'] ?? null,
            'circulation' => $validated['circulation'],
            'price' => $validated['price'],
            'params' => array_merge(
                [
                    'paperType' => $validated['paperType'] ?? null,
                    'paperWeight' => $validated['paperWeight'] ?? null,
                    'colorType' => $validated['colorType'] ?? null,
                    'circulation' => $validated['circulation'],
                ],
                $validated['params'] ?? []
            ),
            'images' => $validated['images'] ?? [],
        ]);

        return response()->json([
            'message' => 'Расчет обновлен.',
            'calculation' => $this->formatCalculation($calculation->fresh()),
        ]);
    }

    public function destroy(Request $request, Calculation $calculation): JsonResponse
    {
        abort_if($calculation->user_id !== $request->user()->id, 403);

        $calculation->delete();

        return response()->json([
            'message' => 'Расчет удален.',
        ]);
    }

    private function formatCalculation(Calculation $calculation): array
    {
        return [
            'id' => $calculation->id,
            'name' => $calculation->name,
            'productType' => $calculation->product_type,
            'paperType' => $calculation->paper_type,
            'paperWeight' => $calculation->paper_weight,
            'colorType' => $calculation->color_type,
            'circulation' => $calculation->circulation,
            'price' => (float) $calculation->price,
            'images' => $calculation->images ?? [],
            'params' => $calculation->params ?? [],
            'hasTemplate' => ! empty($calculation->params['constructorDesign']['storagePath']),
            'date' => optional($calculation->created_at)->format('d.m.Y H:i'),
            'createdAt' => $calculation->created_at?->toIso8601String(),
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
            'max' => 'Поле :attribute не должно превышать :max символов.',
            'min' => 'Поле :attribute должно быть не меньше :min.',
        ];
    }

    private function validationAttributes(): array
    {
        return [
            'name' => 'название',
            'productType' => 'тип продукта',
            'paperType' => 'тип бумаги',
            'paperWeight' => 'плотность бумаги',
            'colorType' => 'тип цветности',
            'circulation' => 'тираж',
            'price' => 'цена',
            'images' => 'изображения',
        ];
    }
}
