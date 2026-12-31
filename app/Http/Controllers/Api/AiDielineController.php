<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * Turns a natural-language prompt ("a tall box for a wine bottle ~90x90x330")
 * into validated BoxParams using the Claude API. Claude only chooses the style
 * and dimensions; the deterministic engine (resources/js/lib/dieline) draws the
 * actual geometry, so the model can never return a broken dieline.
 */
class AiDielineController extends Controller
{
    /** Every style the dieline engine supports (keep in sync with BoxStyle in design.ts). */
    private const STYLES = [
        'mailer', 'reverse-tuck', 'straight-tuck', 'burger', 'tray', 'sleeve',
        'rsc', 'full-overlap', 'half-slotted', 'five-panel-folder',
        'seal-end', 'gable', 'auto-bottom', 'four-corner-tray',
        'rigid-lid-base', 'rigid-magnetic', 'rigid-drawer', 'rigid-shoulder', 'rigid-book', 'rigid-double-door', 'rigid-magnetic-gift', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-jewelry-gift', 'rigid-flip-magnetic', 'rigid-lined-lid', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-luxury-360151', 'rigid-square-drawer', 'rigid-book-handle', 'rigid-lotion-flip-top', 'rigid-tube',
        'lid-base', 'self-lock-tray', 'hinged-lid-tray', 'drawer', 'carry-handle', 'flip-top',
        'display', 'pillow', 'shopping-bag', 'polygon', 'popcorn', 'cord-gable', 'cake-gable', 'cake-handle', 'tuck-end-handle', 'six-grid', 'lock-end', 'flip-top-fixed', 'ampoule-lock-top', 'gift-sleeve-128024', 'gusseted-polygon-tube', 'rotating-gift', 'hanging-flip-top-window', 'slide-square-gift', 'flip-top-folio', 'fefco-0471', 'cake-bag', 'tuck-top-display', 'hanging-display', 'hook-window', 'fish-hang', 'insert-divider', 'insert-covered', 'insert-tuck', 'insert-support', 'cube', 'flip-top-gift', 'square-mailer', 'flip-top-insert', 'macaron', 'gift-sleeve', 'sleeve-tuck-front', 'book-sleeve', 'gusset-auto-lock', 'auto-lock-lid', 'finger-lid-base', 'one-piece-folder', 'gift-drawer-insert', 'tuck-back-open', 'snap-back-open', 'four-fold-lid-base', 'sweet-lid-base', 'platform-lid-base', 'ribbon-tray', 'heart-lock', 'front-open', 'tear-open', 'square-box', 'triangle-twist', 'folding-display', 'hex-lid-base', 'roll-lid-base', 'lock-lid-base', 'flip-top-easy', 'envelope', 'folder', 'insert', 'tree-holiday', 'tuck-round-lock', 'flip-top-renovate', 'tuck-lid-110090', 'flower-lid-base', 'polygonal-lid-181220', 'fefco-0421', 'fefco-0429', 'flip-top-rectangle-150083', 'four-sided-corner-flip-top', 'divider-folds', 'divider-monolithic', 'square-lid-base', 'double-ears-lid-base', 'tuck-snap-lock', 'drawer-gift-36021001',
    ];

    private const DIM_MIN = 20;
    private const DIM_MAX = 1200;

    /**
     * Boxes whose largest length, width and depth (mm) are Pacdora's own form limits, not the shared one.
     * Keep in sync with PACDORA_DIMENSION_MAX in resources/js/lib/dieline/index.ts.
     */
    private const PACDORA_DIM_MAX = [
        'cake-handle' => [2000, 2000, 2000],
        'flip-top-folio' => [2000, 2000, 2000],
        'fefco-0471' => [2000, 2000, 2000],
        'slide-square-gift' => [2000, 2000, ['room' => true]],
        'rigid-flip-top-luxury' => [['boards' => 2], 2000, 1000],
        'rigid-box-with-lid' => [2000, 2000, 2000],
        'rigid-luxury-360090' => [2000, 2000, 2000],
        'gift-sleeve-128024' => [2000, 2000, 2000],
        'flip-top-fixed' => [2000, 2000, 500],
        'ampoule-lock-top' => [2000, 2000, 2000],
        'gusseted-polygon-tube' => [2000, 2000, 2000],
        'rotating-gift' => [['room' => true], ['room' => true], ['room' => true]],
        'rigid-square-drawer' => [2000, 2000, 2000],
        'rigid-book-handle' => [2000, 2000, 2000],
        'rigid-lotion-flip-top' => [2000, ['boards' => 2], 2000],
        'six-grid' => [2000, 2000, 2000],
        'lock-end' => [5000, 5000, 5000],
        'rigid-luxury-360151' => [['boards' => 2], ['boards' => 3], ['boards' => 3]],
        'tuck-end-handle' => [['room' => true], ['room' => true], ['room' => true]],
        'hanging-flip-top-window' => [2000, 2000, 2000],
    ];

    /**
     * A style's largest length, width and height on a board (mm). An array entry is an inside of 2000 plus so many
     * boards, or plus the room a folding box takes (1.2 boards: to 0.1 mm in paperboard, to the millimetre in
     * flute), as `dimensionLimits` in resources/js/lib/dieline/index.ts.
     *
     * @return array{0: float, 1: float, 2: float}
     */
    private static function dimensionMax(string $style, float $board): array
    {
        $own = self::PACDORA_DIM_MAX[$style] ?? [self::DIM_MAX, self::DIM_MAX, self::DIM_MAX];
        $room = $board >= 0.8 ? round(1.2 * $board) : round(12 * $board) / 10;

        return array_map(
            fn ($max) => is_array($max)
                ? round(2000 + (isset($max['room']) ? $room : $max['boards'] * $board), 2)
                : (float) $max,
            $own,
        );
    }

    public function __invoke(Request $request): JsonResponse
    {
        // Accept either a single prompt or a chat history [{role, text}, ...],
        // plus the current design context so edits can target real panels.
        $data = $request->validate([
            'prompt' => ['sometimes', 'string', 'min:1', 'max:600'],
            'messages' => ['sometimes', 'array', 'min:1', 'max:20'],
            'messages.*.role' => ['required_with:messages', 'in:user,assistant'],
            'messages.*.text' => ['required_with:messages', 'string', 'min:1', 'max:600'],
            'context' => ['sometimes', 'array'],
            'context.style' => ['sometimes', 'nullable', 'string', 'max:40'],
            'context.length' => ['sometimes', 'nullable', 'numeric'],
            'context.width' => ['sometimes', 'nullable', 'numeric'],
            'context.depth' => ['sometimes', 'nullable', 'numeric'],
            'context.thickness' => ['sometimes', 'nullable', 'numeric'],
            'context.panels' => ['sometimes', 'array', 'max:60'],
            'context.panels.*' => ['string', 'max:40'],
        ]);

        $context = $data['context'] ?? [];
        $panelNames = array_values(array_unique(array_filter($context['panels'] ?? [])));

        $history = $data['messages'] ?? (isset($data['prompt']) ? [['role' => 'user', 'text' => $data['prompt']]] : []);
        if (empty($history) || ($history[count($history) - 1]['role'] ?? null) !== 'user') {
            return response()->json(['message' => 'Send a message describing or changing the box.'], 422);
        }

        $key = config('services.anthropic.key');
        if (! $key) {
            return response()->json(['message' => 'The AI service is not configured. Set ANTHROPIC_API_KEY.'], 503);
        }

        $setBox = [
            'name' => 'set_box',
            'description' => 'Set the whole box style and dimensions. Call this ONLY when the style or a dimension changes.',
            'strict' => true,
            'input_schema' => [
                'type' => 'object',
                'additionalProperties' => false,
                'properties' => [
                    'title' => ['type' => 'string', 'description' => 'Short friendly name for this design, e.g. "Wine bottle box".'],
                    'style' => ['type' => 'string', 'enum' => self::STYLES],
                    'construction' => ['type' => 'string', 'enum' => ['folding', 'rigid', 'corrugated']],
                    'length' => ['type' => 'number', 'description' => 'Inside length in mm (20-1200).'],
                    'width' => ['type' => 'number', 'description' => 'Inside width in mm (20-1200).'],
                    'depth' => ['type' => 'number', 'description' => 'Inside depth/height in mm (20-1200).'],
                    'thickness' => ['type' => 'number', 'description' => 'Board thickness in mm (0.3 folding carton, ~3 corrugated, ~2 rigid).'],
                ],
                'required' => ['title', 'style', 'construction', 'length', 'width', 'depth', 'thickness'],
            ],
        ];

        $setPanelColor = [
            'name' => 'set_panel_color',
            'description' => 'Colour one panel/face of the current dieline. Call once per panel the customer names. Identify the panel by its LETTER (A, B, C …) or its name from the current panel list.',
            'strict' => true,
            'input_schema' => [
                'type' => 'object',
                'additionalProperties' => false,
                'properties' => [
                    'panel' => ['type' => 'string', 'description' => 'Panel letter (e.g. "B") or name (e.g. "Front") exactly as listed.'],
                    'color' => ['type' => 'string', 'description' => 'CSS hex colour like #000000, or "none" to clear the colour.'],
                ],
                'required' => ['panel', 'color'],
            ],
        ];

        $contextLine = '';
        if ($panelNames) {
            $cfg = trim(sprintf(
                'Current box: style=%s, %smm x %smm x %smm.',
                $context['style'] ?? 'unknown',
                $context['length'] ?? '?',
                $context['width'] ?? '?',
                $context['depth'] ?? '?',
            ));
            $contextLine = "\n- {$cfg} Panels you can colour: ".implode(', ', $panelNames).'.';
        }

        $system = <<<'PROMPT'
        You are a packaging assistant for a parametric dieline generator, chatting with a customer. ALWAYS write a one or two sentence friendly reply as normal text (for example "Here's a tall reverse-tuck box at 90x90x330mm - want it in kraft?"), in addition to any tool call. Never reply with only a tool call. Rules:
        - Whenever the box is first described OR the customer asks to change it (taller, rigid, bigger, different style, etc.), call the set_box tool with the COMPLETE current configuration (not just the change). Carry over everything from earlier in the chat that the latest message does not change.
        - All dimensions are millimetres, each between 20 and 1200 (a few box styles take up to about 2000; the server cuts a value to the style's own limit). Convert inches or cm to mm. If a dimension is missing, choose a sensible value for the product.
        - Style guide: tuck/seal-end/gable/auto-bottom/burger/tray/sleeve = thin folding carton (thickness ~0.4). Also folding carton: lid-base (two-piece lid and base), self-lock-tray, hinged-lid-tray (pizza box in E-flute ~1.5; cake/bakery box ~0.5), drawer (tray in a sleeve), carry-handle (E-flute ~1.5), four-corner-tray (E-flute ~1.5), flip-top, display (counter display, E-flute ~1.5), pillow (~0.35), polygon (hexagon box), popcorn (open-topped popcorn / snack tub, wider at the top; length x width = the foot, ~0.5), cord-gable (small gift / favour box with a pitched roof tied shut by a cord or ribbon; depth = wall height up to the roof, ~0.5), cake-gable (cake / gift carrier with a window in its front, a pitched roof and a handle on top; depth = wall height up to the roof, length about twice the width, ~0.5), cake-handle (square cake / pastry carrier with a glued body, a crash-lock bottom and two arched handles that rise through slots in the top flaps; depth = wall height, length about the width, ~0.5), hanging-flip-top-window (flat hanging carton: tuck end tube with a window in the front, a hang tab with a euro hole standing above the top and a cover that wraps round one side and shuts over the front; length = front width, width = the narrow side, depth = height, ~0.5), tuck-end-handle (tall carton with a gable top closed by a tuck flap over the ridge, hand slots through the top, a glued body and a 1-2-3 lock bottom; depth = wall height up to the roof crease, length about twice the width and never less than the width, ~0.5), slide-square-gift (square gift box in two pieces on one sheet: a cross-shaped tray with double walls, and a scalloped piece standing in it whose round petals close flat over the top; length = width, depth from the length to twice the length, paperboard only, ~0.5), flip-top-folio (one-sheet folio mailer for books, prints and other flat goods: a base with doubled side walls and two lids that fold over from the two ends and meet over the middle, each with a tuck flap; length x width = the base, depth = wall height, low and wide, E-flute ~1.5), fefco-0471 (one-sheet flip top mailer, FEFCO 0471: a tray with doubled, locking side walls and a lid hinged on the back wall, its front flap outside the front wall and its two rounded ears tucked in at the sides; length x width = the base, depth = wall height and never more than the width, E-flute ~1.5), flip-top-fixed (one-sheet flip top mailer whose two side walls fold on into a raised liner that holds the goods in the middle; length across the front, depth = wall height and at most a quarter of the length, E-flute ~1.5), gusseted-polygon-tube (regular prism with three to nine walls, five as standard, its lid folded from the walls themselves in pleats round the middle, glued floor; length = width = from a wall to the middle of the floor, one wall of the five-sided box is about 1.45 times that, depth = wall height, ~0.5), six-grid (one-sheet bottle carrier with six cells and a handle in the middle held by two hooks; length x width = the floor, depth = wall height, E-flute ~1.5), lock-end (shipping / gift box in two pieces: a base whose doubled side walls lock into its floor with tabs and a full-depth lid over it, no glue; depth = height and never more than the shorter side, B-flute ~3), ampoule-lock-top (small tuck carton with a lock top and an insert for ampoules or vials, ~0.5), rotating-gift (a gift box of two square cells whose top opens to both sides, a shallow tray standing in the opening, ~0.5), gift-sleeve-128024 (a gift tray in a sleeve that slides over it from the side, low and wide, ~0.5), cake-bag (tent-shaped paper carrier for a slice of cake or pastry, its front and back lean together into a handle; depth = height up to the handle, length at least about the width, ~0.5), tuck-top-display (gift / counter box whose front swings down to show what is inside, with a hinged lid that shuts over the outside; ~0.5), cube (cube-shaped gift / toy box with a glued bottom and a hinged lid whose tongue locks in a slot behind a thumb cut; length, width and depth about the same, ~0.5), flip-top-gift (gift box with a hinged lid, double side walls and a front flap that tucks in; like a mailer but for presents, E-flute ~1.5), square-mailer (the same box as a small square mailer for posting products or gifts, E-flute ~1.5), flip-top-insert (the same box with a built-in insert that holds the product in a rectangular opening; low and wide, E-flute ~1.5), tuck-round-lock (flat tuck carton with an arched flap, mortise slot and round lock, ~0.5), gift-sleeve (a gift tray with hollow double walls in a sleeve that slides over it, ~0.5), sleeve-tuck-front (two-piece tray with a hinged lid and front tuck flap plus a separate sleeve band, ~0.5), macaron (a tall slim tuck carton with a long window in its front, for macarons and biscuits, ~0.5), hex-lid-base (hexagon gift box with a separate lid, double walls; length = one side of the hexagon, width = the same, depth = height, ~0.5), flip-top-renovate (gift flip-lid box with oval holes and a separate sleeve band, ~0.5), flower-lid-base (gift box with a scalloped flower-petal lid over a double-wall base tray, paperboard only ~0.5), four-sided-corner-flip-top (two identical flip-top trays with corner gussets on all four corners, back-hinged lid, side wings and a locking front tuck strip, ~0.5), polygonal-lid-181220 (pentagonal tube with a separate shallow lid cap; length = polygon apothem, width = the same, depth = height, ~0.5), flip-top-easy (glueless gift / retail box whose top opens in two halves from the middle, held by hooks; ~0.5), lock-lid-base (deep box with a shallow separate lid, single walls that lock with tabs, no glue; gifts, storage; E-flute ~1.5), roll-lid-base (board game / gift box with a separate lid, rolled double walls, E-flute ~1.5), insert (E-flute ~1.5), folder (presentation folder, ~0.35), shopping-bag (paper bag, ~0.2), envelope (~0.15). rsc/full-overlap/half-slotted/five-panel-folder/mailer = corrugated shipper (thickness ~3). rigid-* = rigid gift box (thickness ~2). rigid-double-door = gift box whose top opens in the middle as two doors (~1.5). rigid-magnetic-gift = large gift box with a hinged lid whose front flap shuts with magnets (~2). rigid-square-drawer = low gift box whose tray slides out of a sleeve, any length and width (~2). rigid-book-handle = book-style gift box: a tray in a hinged cover that shuts on its front with magnets, a carrying handle cut through the flap, an inner lid over the goods (~2). rigid-lotion-flip-top = flip top gift box for body lotion and cosmetics: a tray in a one-piece cover that goes round its back and over its top and shuts on its front with hidden magnets, width at most one and a half times the length (~2). rigid-tube = round paper tube / cylinder box (length = inside diameter, width = the same, depth = height, thickness ~1.5).
        - Style guide: tuck/seal-end/gable/auto-bottom/burger/tray/sleeve = thin folding carton (thickness ~0.4). Also folding carton: lid-base (two-piece lid and base), self-lock-tray, hinged-lid-tray (pizza box in E-flute ~1.5; cake/bakery box ~0.5), drawer (tray in a sleeve), carry-handle (E-flute ~1.5), four-corner-tray (E-flute ~1.5), flip-top, display (counter display, E-flute ~1.5), pillow (~0.35), polygon (hexagon box), popcorn (open-topped popcorn / snack tub, wider at the top; length x width = the foot, ~0.5), cord-gable (small gift / favour box with a pitched roof tied shut by a cord or ribbon; depth = wall height up to the roof, ~0.5), cake-gable (cake / gift carrier with a window in its front, a pitched roof and a handle on top; depth = wall height up to the roof, length about twice the width, ~0.5), cake-bag (tent-shaped paper carrier for a slice of cake or pastry, its front and back lean together into a handle; depth = height up to the handle, length at least about the width, ~0.5), tuck-top-display (gift / counter box whose front swings down to show what is inside, with a hinged lid that shuts over the outside; ~0.5), cube (cube-shaped gift / toy box with a glued bottom and a hinged lid whose tongue locks in a slot behind a thumb cut; length, width and depth about the same, ~0.5), flip-top-gift (gift box with a hinged lid, double side walls and a front flap that tucks in; like a mailer but for presents, E-flute ~1.5), square-mailer (the same box as a small square mailer for posting products or gifts, E-flute ~1.5), flip-top-insert (the same box with a built-in insert that holds the product in a rectangular opening; low and wide, E-flute ~1.5), tuck-round-lock (flat tuck carton with an arched flap, mortise slot and round lock, ~0.5), gift-sleeve (a gift tray with hollow double walls in a sleeve that slides over it, ~0.5), sleeve-tuck-front (two-piece tray with a hinged lid and front tuck flap plus a separate sleeve band, ~0.5), macaron (a tall slim tuck carton with a long window in its front, for macarons and biscuits, ~0.5), hex-lid-base (hexagon gift box with a separate lid, double walls; length = one side of the hexagon, width = the same, depth = height, ~0.5), flip-top-renovate (gift flip-lid box with oval holes and a separate sleeve band, ~0.5), flower-lid-base (gift box with a scalloped flower-petal lid over a double-wall base tray, paperboard only ~0.5), double-ears-lid-base (shallow gift box, double-wall lid and base trays with two corner ears per corner, ~0.5), flip-top-easy (glueless gift / retail box whose top opens in two halves from the middle, held by hooks; ~0.5), lock-lid-base (deep box with a shallow separate lid, single walls that lock with tabs, no glue; gifts, storage; E-flute ~1.5), roll-lid-base (board game / gift box with a separate lid, rolled double walls, E-flute ~1.5), insert (E-flute ~1.5), folder (presentation folder, ~0.35), shopping-bag (paper bag, ~0.2), envelope (~0.15). rsc/full-overlap/half-slotted/five-panel-folder/mailer = corrugated shipper (thickness ~3). rigid-* = rigid gift box (thickness ~2). rigid-double-door = gift box whose top opens in the middle as two doors (~1.5). rigid-magnetic-gift = large gift box with a hinged lid whose front flap shuts with magnets (~2). rigid-tube = round paper tube / cylinder box (length = inside diameter, width = the same, depth = height, thickness ~1.5).
        - construction must match: folding, corrugated, or rigid.
        - To change the colour of a specific panel/face (e.g. "make the front black", "lid gold"), call set_panel_color with the exact panel name and a hex colour. Call it once per panel. Do NOT call set_box just for a colour change.
        - You may call several tools in one reply (e.g. recolour a panel AND resize the box).
        - For a general question that does not change anything, just answer in one sentence and call no tool.
        PROMPT;

        $system .= $contextLine;

        try {
            $response = Http::withHeaders([
                'x-api-key' => $key,
                'anthropic-version' => config('services.anthropic.version', '2026-10-21'),
                'content-type' => 'application/json',
            ])->timeout(60)->post('https://api.anthropic.com/v1/messages', [
                'model' => config('services.anthropic.model', 'claude-opus-5-5'),
                'max_tokens' => 1024,
                'output_config' => ['effort' => 'low'],
                'system' => $system,
                'tools' => [$setBox, $setPanelColor],
                'messages' => array_map(
                    fn ($m) => ['role' => $m['role'], 'content' => $m['text']],
                    $history,
                ),
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'Could not reach the AI service.'], 502);
        }

        if (! $response->successful()) {
            $detail = $response->json('error.message') ?? 'Unknown error';

            return response()->json(['message' => "AI request failed: {$detail}"], 502);
        }

        $body = $response->json();

        if (($body['stop_reason'] ?? null) === 'refusal') {
            return response()->json(['message' => 'The AI declined this request. Try describing a box.'], 422);
        }

        $reply = '';
        $input = null;
        $colors = [];
        foreach ($body['content'] ?? [] as $block) {
            $type = $block['type'] ?? null;
            if ($type === 'text') {
                $reply .= $block['text'] ?? '';
            } elseif ($type === 'tool_use' && ($block['name'] ?? null) === 'set_box') {
                $input = $block['input'] ?? null;
            } elseif ($type === 'tool_use' && ($block['name'] ?? null) === 'set_panel_color') {
                $c = $block['input'] ?? [];
                if (! empty($c['panel'])) {
                    $colors[] = ['panel' => (string) $c['panel'], 'color' => $this->normalizeColor($c['color'] ?? '')];
                }
            }
        }

        $params = is_array($input) ? $this->normalize($input) : null;
        $reply = trim($reply);
        if ($reply === '') {
            $reply = ($params || $colors) ? 'Done — updated your dieline.' : 'Tell me what box you need.';
        }

        return response()->json(['reply' => $reply, 'params' => $params, 'colors' => $colors]);
    }

    /** Normalize a colour to a hex string, or 'none' to clear it. */
    private function normalizeColor(string $color): string
    {
        $c = strtolower(trim($color));
        if ($c === '' || $c === 'none' || $c === 'clear' || $c === 'default') {
            return 'none';
        }
        if (preg_match('/^#?[0-9a-f]{6}$/', $c)) {
            return '#'.ltrim($c, '#');
        }
        if (preg_match('/^#?[0-9a-f]{3}$/', $c)) {
            $h = ltrim($c, '#');

            return '#'.$h[0].$h[0].$h[1].$h[1].$h[2].$h[2];
        }

        // Common colour names -> hex fallback.
        $names = [
            'black' => '#000000', 'white' => '#ffffff', 'red' => '#e4002b', 'green' => '#1aa260',
            'blue' => '#1565c0', 'yellow' => '#f4c20d', 'orange' => '#f57c00', 'purple' => '#7c3aed',
            'pink' => '#ec4899', 'brown' => '#8b5e34', 'gray' => '#6b7280', 'grey' => '#6b7280',
            'gold' => '#d4af37', 'silver' => '#c0c0c0', 'kraft' => '#c29b6f', 'navy' => '#1e3a8a',
            'teal' => '#0d9488', 'cream' => '#f5f0e1',
        ];

        return $names[$c] ?? '#000000';
    }

    /** Clamp and sanity-check the model output so the engine always gets valid params. */
    private function normalize(array $in): array
    {
        $style = in_array($in['style'] ?? null, self::STYLES, true) ? $in['style'] : 'mailer';

        // Derive construction from the style so it can never mismatch.
        $construction = match (true) {
            str_starts_with($style, 'rigid-') => 'rigid',
            in_array($style, ['rsc', 'full-overlap', 'half-slotted', 'five-panel-folder', 'mailer'], true) => 'corrugated',
            default => 'folding',
        };

        $defaultThickness = match ($construction) {
            'corrugated' => 3.0,
            'rigid' => 2.0,
            default => 0.4,
        };
        $thickness = is_numeric($in['thickness'] ?? null)
            ? max(0.1, min(10, (float) $in['thickness']))
            : $defaultThickness;

        $limits = self::dimensionMax($style, $thickness);
        $clamp = fn ($v, $fallback, int $side) => is_numeric($v)
            ? max(self::DIM_MIN, min($limits[$side], (float) $v))
            : $fallback;

        $params = [
            'style' => $style,
            'length' => $clamp($in['length'] ?? null, 200, 0),
            'width' => $clamp($in['width'] ?? null, 140, 1),
            'depth' => $clamp($in['depth'] ?? null, 80, 2),
            'thickness' => $thickness,
            'unit' => 'mm',
            'construction' => $construction,
        ];

        if ($construction === 'rigid') {
            $params['rigid'] = ['boardThickness' => $thickness, 'turnIn' => 18];
        }

        return $params;
    }
}
