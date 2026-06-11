<?php

namespace App\Rules;

use App\Support\InputNormalizer;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class PersonName implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! InputNormalizer::isValidPersonName(is_string($value) ? $value : null)) {
            $fail('Укажите фамилию и имя.');
        }
    }
}
