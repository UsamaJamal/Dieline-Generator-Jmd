<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $this->replaceDimensions([80, 60, 155], [80, 75, 60]);
    }

    public function down(): void
    {
        $this->replaceDimensions([80, 75, 60], [80, 60, 155]);
    }

    private function replaceDimensions(array $from, array $to): void
    {
        DB::transaction(function () use ($from, $to): void {
            $products = DB::table('products')->where('slug', 'buttonhole-face-cream-box');
            $raw = (clone $products)->lockForUpdate()->value('default_params');

            if (! is_string($raw)) {
                return;
            }

            $params = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
            if (($params['style'] ?? null) !== 'reverse-tuck' || ($params['unit'] ?? null) !== 'mm'
                || ($params['options']['buttonholeFaceCream'] ?? null) !== true
                || array_map(fn (string $key): float => (float) ($params[$key] ?? 0), ['length', 'width', 'depth'])
                    !== array_map('floatval', $from)) {
                return;
            }

            [$params['length'], $params['width'], $params['depth']] = $to;
            $products->update([
                'default_params' => json_encode($params, JSON_THROW_ON_ERROR),
            ]);
        });
    }
};
