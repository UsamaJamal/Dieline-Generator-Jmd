<?php

namespace App\Http\Requests\Api;

use App\Rules\Turnstile;
use App\Support\BoxMaterialStock;
use Illuminate\Foundation\Http\FormRequest;

class StoreShareRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'customer_name' => ['required', 'string', 'max:120'],
            'customer_email' => ['required', 'email', 'max:190'],
            'customer_phone' => ['required', 'string', 'max:40'],
            // Cloudflare Turnstile token (only checked when the site has Turnstile keys).
            'turnstile_token' => [new Turnstile($this->ip())],
            'design' => ['required', 'array'],
            'design.source' => ['required', 'array'],
            'design.source.kind' => ['required', 'in:parametric,uploaded-dieline,uploaded-model,photo-mockup'],
            // Mirror SaveDesignRequest: a parametric share must carry its
            // params, or omitting them would skip the greyed-stock check
            // in after() (e.g. Drawer 128020 corrugated-c / kraft-120g).
            'design.source.params' => ['required_if:design.source.kind,parametric', 'array'],
            'design.source.params.style' => ['required_if:design.source.kind,parametric', 'string', 'max:40'],
            'design.source.params.length' => ['required_if:design.source.kind,parametric', 'numeric', 'gt:0'],
            'design.source.params.width' => ['required_if:design.source.kind,parametric', 'numeric', 'gt:0'],
            'design.source.params.depth' => ['required_if:design.source.kind,parametric', 'numeric', 'gt:0'],
            'design.source.params.thickness' => ['required_if:design.source.kind,parametric', 'numeric', 'gt:0'],
            'design.source.params.unit' => ['required_if:design.source.kind,parametric', 'in:mm,in'],
            'design.outside' => ['present', 'array'],
            'design.inside' => ['present', 'array'],
            'design.material' => ['required', 'string', 'max:40'],
        ];
    }

    public function after(): array
    {
        return [
            function ($validator) {
                if (strlen((string) json_encode($this->input('design'))) > SaveDesignRequest::MAX_JSON_BYTES) {
                    $validator->errors()->add('design', 'The design is too large.');
                }
                // Same greyed-stock refusal as saving a design.
                $params = $this->input('design.source.params');
                if (is_array($params)) {
                    $material = $this->input('design.material');
                    $error = BoxMaterialStock::error($params, is_string($material) ? $material : null);
                    if ($error !== null) {
                        $validator->errors()->add('design.material', $error);
                    }
                }
            },
        ];
    }
}
