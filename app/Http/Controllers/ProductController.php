<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\JsonResponse;

class ProductController extends Controller
{
    public function index(): JsonResponse
    {
        $products = Product::query()
            ->where('is_active', true)
            ->orderByDesc('popular')
            ->orderBy('sort_order')
            ->get()
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'type' => $product->type,
                'category' => $product->category,
                'description' => $product->description,
                'price' => (float) $product->base_price,
                'popular' => $product->popular,
                'image' => $product->image,
                'imageUrl' => $product->image_url,
                'calculatorType' => data_get($product->metadata, 'calculatorType'),
                'metadata' => $product->metadata ?? new \stdClass(),
            ]);

        return response()->json([
            'products' => $products,
        ]);
    }
}
