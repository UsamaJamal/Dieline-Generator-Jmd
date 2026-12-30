<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        // Pacdora 36601001 defaults to a 2 mm board; the DXF pieces are at 2.1 mm.
        $this->setDefaultThickness(2);
    }

    public function down(): void
    {
        // Undo only the value up() set: a thickness changed since then is kept.
        $this->setDefaultThickness(2.1, onlyFrom: 2);
    }

    /**
     * Set the skincare product's default board thickness, preserving every
     * other default param exactly as stored. The slug alone identifies the
     * product: an edited size, turn-in, clearance, extra option or a
     * thickness stored as a string must not make this a no-op (the old
     * exact-match guard silently left the 2.1 mm default in place then).
     */
    private function setDefaultThickness(float|int $to, float|int|null $onlyFrom = null): void
    {
        $products = DB::table('products')
            ->where('slug', 'skincare-box-with-lid')
            ->get(['id', 'default_params']);

        foreach ($products as $product) {
            $params = is_array($product->default_params)
                ? $product->default_params
                : json_decode((string) $product->default_params, true);
            if (! is_array($params)) {
                // Nothing readable to preserve; never invent a preset here.
                continue;
            }

            $rigid = is_array($params['rigid'] ?? null) ? $params['rigid'] : [];
            $changed = false;
            if ($onlyFrom !== null) {
                if (isset($params['thickness']) && is_numeric($params['thickness']) && (float) $params['thickness'] == $onlyFrom) {
                    $params['thickness'] = $to;
                    $changed = true;
                }
                if (isset($rigid['boardThickness']) && is_numeric($rigid['boardThickness']) && (float) $rigid['boardThickness'] == $onlyFrom) {
                    $rigid['boardThickness'] = $to;
                    $changed = true;
                }
            } else {
                $changed = ($params['thickness'] ?? null) !== $to || ($rigid['boardThickness'] ?? null) !== $to;
                $params['thickness'] = $to;
                $rigid['boardThickness'] = $to;
            }
            if (! $changed) {
                continue;
            }
            $params['rigid'] = $rigid;

            $encoded = json_encode($params, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            DB::table('products')
                ->where('id', $product->id)
                ->where('default_params', $product->default_params)
                ->update(['default_params' => $encoded, 'updated_at' => now()]);
        }
    }
};
