<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TemplateBuilderController extends Controller
{
    public function save(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'template' => ['required', 'file', 'mimes:png,jpg,jpeg,webp', 'max:10240'],
        ], [
            'template.required' => 'Выберите файл макета.',
            'template.mimes' => 'Формат: PNG, JPG, WEBP.',
            'template.max' => 'Файл не должен превышать 10 МБ.',
        ]);

        $product = Product::query()->findOrFail($validated['product_id']);

        $path = $request->file('template')->store(
            'designs/builder/'.$request->user()->id,
            'public'
        );

        return response()->json([
            'message' => 'Макет сохранён. При оформлении заказа он автоматически уйдёт дизайнеру.',
            'design' => [
                'path' => $path,
                'storagePath' => $path,
                'url' => '/storage/'.$path,
                'productId' => $product->id,
                'productName' => $product->name,
                'productType' => $product->type,
                'category' => $product->category,
                'savedAt' => now()->toIso8601String(),
            ],
        ], 201);
    }
}
