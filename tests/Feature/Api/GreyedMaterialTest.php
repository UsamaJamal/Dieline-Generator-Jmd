<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The editor greys out stocks Pacdora does not offer for a box; the API
 * must refuse them too, or a greyed stock could be saved/shared by
 * posting the design JSON directly (App\Support\BoxMaterialStock,
 * mirroring validateParams/boxStock in the editor).
 */
class GreyedMaterialTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $params, string $material): array
    {
        return [
            'name' => 'Greyed check',
            'data' => [
                'source' => ['kind' => 'parametric', 'params' => $params],
                'outside' => [],
                'inside' => [],
                'faceColors' => [],
                'material' => $material,
            ],
        ];
    }

    /** The six Pacdora boxes with a material menu, at their defaults. */
    private function boxes(): array
    {
        return [
            'fefco-0217' => ['style' => 'fefco-0217', 'length' => 302, 'width' => 152, 'depth' => 182, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'measuredPaperPreset' => true, 'options' => ['bottom' => 'snap-lock']],
            'fefco-0300' => ['style' => 'fefco-0300', 'length' => 302, 'width' => 204, 'depth' => 61, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'measuredPaperPreset' => true],
            'sweet' => ['style' => 'mailer', 'length' => 315, 'width' => 202, 'depth' => 80, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'options' => ['sweetBox' => true]],
            'cosmetics' => ['style' => 'reverse-tuck', 'length' => 50, 'width' => 50, 'depth' => 45, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding', 'options' => ['cosmeticsJar' => true]],
            'drawer' => ['style' => 'drawer', 'length' => 341.6, 'width' => 241.6, 'depth' => 61, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding', 'drawer128020' => true],
            'fefco-0427' => ['style' => 'mailer', 'length' => 315, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'options' => ['fefco0427' => true]],
        ];
    }

    public function test_a_greyed_stock_cannot_be_saved_for_its_box(): void
    {
        $greyed = [
            ['fefco-0217', 'corrugated-bb', 6],
            ['fefco-0217', 'kraft-120g', 0.14],
            ['fefco-0300', 'corrugated-bcb', 10],
            ['sweet', 'corrugated-bb', 6],
            ['cosmetics', 'corrugated-b', 3],
            ['drawer', 'corrugated-c', 4],
            // 150011 census 2026-12-28: paperboard selects (white
            // 350 g at 0.5 mm is enabled, below); only 120 g kraft
            // and the double-wall grades are greyed, click-proved
            // for kraft 120 g and BB/BC. Custom kraft/art were not
            // opened on 150011 and stay greyed until read.
            ['fefco-0427', 'kraft-120g', 0.14],
            ['fefco-0427', 'corrugated-bb', 6],
            ['fefco-0427', 'corrugated-bc', 6],
            ['fefco-0427', 'kraft-custom', 0.5],
            ['fefco-0427', 'art-custom', 0.3],
            // A locked grade at the wrong caliper is refused too.
            ['fefco-0427', 'white-350g', 0.4],
            ['fefco-0427', 'white-custom', 0.9],
            ['fefco-0427', 'white-custom', 0.1],
            // 128020 kraft 120 g is greyed. Custom white allows
            // 0.2–0.8 mm, white 120 g is absent and white 350 g is fixed
            // at 0.5 mm (not 0.4-0.5).
            ['drawer', 'kraft-120g', 0.14],
            ['drawer', 'white-custom', 0.9],
            ['drawer', 'white-120g', 0.2],
            ['drawer', 'white-350g', 0.4],
        ];
        foreach ($greyed as [$box, $slug, $thickness]) {
            $params = [...$this->boxes()[$box], 'thickness' => $thickness];
            $this->postJson('/api/designs', $this->payload($params, $slug))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
        }
    }

    public function test_fefco_0217_accepts_b_through_a_flutes(): void
    {
        foreach (['b' => 3, 'c' => 4, 'be' => 4, 'a' => 5] as $flute => $t) {
            $params = [...$this->boxes()['fefco-0217'], 'thickness' => $t];
            $this->postJson('/api/designs', $this->payload($params, 'corrugated-'.$flute))->assertCreated();
        }
    }

    public function test_enabled_stocks_and_colours_still_save(): void
    {
        foreach ($this->boxes() as $params) {
            $this->postJson('/api/designs', $this->payload($params, 'white'))->assertCreated();
        }
        // White 210 g is enabled on 128020 (live 2026-12-28).
        $white210 = [...$this->boxes()['drawer'], 'thickness' => 0.27];
        $this->postJson('/api/designs', $this->payload($white210, 'white-210g'))->assertCreated();
        $drawer = [...$this->boxes()['drawer'], 'thickness' => 3];
        $this->postJson('/api/designs', $this->payload($drawer, 'corrugated-b'))->assertCreated();
        $bc = [...$this->boxes()['fefco-0300'], 'thickness' => 7];
        $this->postJson('/api/designs', $this->payload($bc, 'corrugated-bc'))->assertCreated();
        // 150011 paperboard at its locked calipers (census
        // 2026-12-28) and custom white at both range ends saves.
        foreach ([['white-210g', 0.27], ['white-250g', 0.35], ['white-300g', 0.42],
            ['white-350g', 0.5], ['white-400g', 0.55], ['kraft-190g', 0.26],
            ['kraft-250g', 0.33], ['kraft-350g', 0.46], ['art-200g', 0.2],
            ['art-350g', 0.32], ['white-custom', 0.2], ['white-custom', 0.8]] as [$slug, $thickness]) {
            $paper = [...$this->boxes()['fefco-0427'], 'thickness' => $thickness];
            $this->postJson('/api/designs', $this->payload($paper, $slug))->assertCreated();
        }
    }

    public function test_string_dimensions_cannot_be_saved_for_closed_list_boxes(): void
    {
        // Laravel's numeric rule accepts "50" / "0.5" strings, but
        // JS validateParams (Number.isFinite) refuses them, so the
        // API must not save a closed-list design (10001038, 150011,
        // 128020) the editor cannot draw.
        foreach (['cosmetics' => 'white-350g', 'fefco-0427' => 'corrugated-e', 'drawer' => 'white-350g'] as $box => $slug) {
            foreach (['length', 'width', 'depth', 'thickness'] as $key) {
                $params = [...$this->boxes()[$box], $key => (string) $this->boxes()[$box][$key]];
                $this->postJson('/api/designs', $this->payload($params, $slug))
                    ->assertUnprocessable()
                    ->assertJsonValidationErrors('data.material');
            }
            $this->postJson('/api/designs', $this->payload($this->boxes()[$box], $slug))
                ->assertCreated();
        }
    }

    public function test_out_of_range_dimensions_cannot_be_saved_for_closed_list_boxes(): void
    {
        // JS validateParams refuses a length/width/depth outside the
        // editor's 20-1200 mm dimension limits (index.ts LIMITS) and
        // generateDieline throws, but the API rules only require
        // gt:0. Pacdora's own limits for these boxes are not checked
        // yet; this only stops saving a closed-list design (10001038,
        // 150011, 128020) the editor cannot draw.
        foreach (['cosmetics' => 'white-350g', 'fefco-0427' => 'corrugated-e', 'drawer' => 'white-350g'] as $box => $slug) {
            foreach ([['length' => 19], ['length' => 1201], ['width' => 10000], ['depth' => 5]] as $override) {
                $params = [...$this->boxes()[$box], ...$override];
                $this->postJson('/api/designs', $this->payload($params, $slug))
                    ->assertUnprocessable()
                    ->assertJsonValidationErrors('data.material');
            }
            foreach ([['length' => 20], ['length' => 1200]] as $override) {
                $params = [...$this->boxes()[$box], ...$override];
                $this->postJson('/api/designs', $this->payload($params, $slug))->assertCreated();
            }
        }
    }

    public function test_a_board_no_enabled_stock_allows_cannot_be_saved(): void
    {
        // Drawer C-flute thickness with a colour material: the enabled
        // envelope (up to B-flute, 3 mm) still refuses it.
        $drawer = [...$this->boxes()['drawer'], 'thickness' => 4];
        $this->postJson('/api/designs', $this->payload($drawer, 'white'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('data.material');

        // Below the floor too: 128020 greys 120 g kraft (0.14 mm) out,
        // so its thinnest enabled stock is art 200 g / custom paper at
        // 0.2 mm and a colour board thinner than that cannot be saved;
        // exactly 0.2 mm still can.
        $thin = [...$this->boxes()['drawer'], 'thickness' => 0.14];
        $this->postJson('/api/designs', $this->payload($thin, 'white'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('data.material');
        $floor = [...$this->boxes()['drawer'], 'thickness' => 0.2];
        $this->postJson('/api/designs', $this->payload($floor, 'white'))->assertCreated();
        $this->postJson('/api/designs', $this->payload($floor, 'art-200g'))->assertCreated();

        // 150011's envelope floor is likewise 0.2 mm (120 g kraft
        // greyed, art 200 g / custom white thinnest enabled), not
        // N-flute's 0.8 mm: a colour board at 0.14 mm is refused,
        // exactly 0.2 mm saves.
        $thin0427 = [...$this->boxes()['fefco-0427'], 'thickness' => 0.14];
        $this->postJson('/api/designs', $this->payload($thin0427, 'white'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('data.material');
        $floor0427 = [...$this->boxes()['fefco-0427'], 'thickness' => 0.2];
        $this->postJson('/api/designs', $this->payload($floor0427, 'white'))->assertCreated();

        // A named stock outside its own range.
        $sweet = [...$this->boxes()['sweet'], 'thickness' => 1.5];
        $this->postJson('/api/designs', $this->payload($sweet, 'white-custom'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('data.material');
    }

    public function test_a_colour_cannot_smuggle_a_greyed_or_unlisted_stock(): void
    {
        // 150011 and 128020 have closed lists like 10001038: a greyed
        // stock in measuredEditorStock behind a colour material, a
        // board slug outside the stock pattern, and a measured fixed
        // grade at the wrong caliper are all refused (census
        // 2026-12-28: 128020 kraft 120 g / custom white greyed,
        // 150011 kraft 120 g / custom kraft/art greyed).
        $smuggled = [
            ['drawer', 'kraft-120g', 0.5], ['drawer', 'corrugated-be', 0.5],
            ['drawer', 'corrugated-c', 0.5], ['drawer', 'greyboard-2', 2],
            ['fefco-0427', 'kraft-120g', 0.5], ['fefco-0427', 'kraft-custom', 0.5],
            ['fefco-0427', 'art-custom', 0.5], ['fefco-0427', 'greyboard-2', 2],
        ];
        foreach ($smuggled as [$box, $slug, $thickness]) {
            $params = [...$this->boxes()[$box], 'thickness' => $thickness, 'measuredEditorStock' => $slug];
            $this->postJson('/api/designs', $this->payload($params, 'white'))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
        }
        foreach (['drawer', 'fefco-0427'] as $box) {
            $params = [...$this->boxes()[$box], 'thickness' => 2];
            $this->postJson('/api/designs', $this->payload($params, 'greyboard-2'))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
            // An enabled measured stock at its caliper still saves
            // behind a colour; at the wrong caliper it does not.
            $ok = [...$this->boxes()[$box], 'thickness' => 0.5, 'measuredEditorStock' => 'white-350g'];
            $this->postJson('/api/designs', $this->payload($ok, 'white'))->assertCreated();
            $wrong = [...$this->boxes()[$box], 'thickness' => 0.27, 'measuredEditorStock' => 'white-350g'];
            $this->postJson('/api/designs', $this->payload($wrong, 'white'))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
        }
    }

    public function test_a_measured_stock_disagreeing_with_the_drawer_material_cannot_be_saved(): void
    {
        // 128020 bleed keys off measuredEditorStock (paper 3 mm,
        // corrugated 5 mm), so an enabled-but-different measured
        // stock behind an enabled material drew the wrong design
        // area while the guard passed: white-210g at 0.27 mm
        // carrying corrugated-b, and the 0.8 mm overlap where
        // kraft-custom and corrugated-custom ranges both fit.
        foreach ([['white-210g', 'corrugated-b', 0.27],
            ['kraft-custom', 'corrugated-custom', 0.8],
            ['corrugated-b', 'white-210g', 3],
            // A colour measured slug behind a stock material
            // disagrees too: corrugated-custom at 0.8 mm carrying
            // 'white' drew the 3 mm paper bleed, not 5 mm.
            ['corrugated-custom', 'white', 0.8],
            ['corrugated-custom', '#aabbcc', 0.8]] as [$material, $measured, $thickness]) {
            $params = [...$this->boxes()['drawer'], 'thickness' => $thickness, 'measuredEditorStock' => $measured];
            $this->postJson('/api/designs', $this->payload($params, $material))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
        }
        // The agreeing pair and the colour-behind-measured path save.
        $agree = [...$this->boxes()['drawer'], 'thickness' => 0.27, 'measuredEditorStock' => 'white-210g'];
        $this->postJson('/api/designs', $this->payload($agree, 'white-210g'))->assertCreated();
        $this->postJson('/api/designs', $this->payload($agree, 'white'))->assertCreated();
    }

    public function test_flip_top_magnetic_chipboard_range_is_enforced(): void
    {
        $flip = [
            'style' => 'rigid-magnetic', 'length' => 180, 'width' => 100, 'depth' => 40.15,
            'thickness' => 4.5, 'unit' => 'mm', 'construction' => 'rigid', 'rigidCoreProfile' => 361011,
            'rigid' => ['boardThickness' => 4.5, 'turnIn' => 30, 'magnet' => true],
        ];
        $this->postJson('/api/designs', $this->payload($flip, 'greyboard-2mm'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('data.material');

        $flip['thickness'] = 2;
        $flip['rigid']['boardThickness'] = 2;
        $this->postJson('/api/designs', $this->payload($flip, 'greyboard-2mm'))->assertCreated();
    }

    public function test_a_greyed_stock_cannot_be_shared_either(): void
    {
        $share = fn (array $design) => $this->postJson('/api/share', [
            'customer_name' => 'Ayesha',
            'customer_email' => 'ayesha@example.com',
            'customer_phone' => '+92 300 0000000',
            'design' => $design,
        ]);
        $design = $this->payload([...$this->boxes()['drawer'], 'thickness' => 4], 'corrugated-c')['data'];
        $share($design)->assertUnprocessable()->assertJsonValidationErrors('design.material');
        // 128020 greyed and out-of-range paper stocks are refused on share too.
        foreach ([['kraft-120g', 0.14], ['white-custom', 0.9]] as [$slug, $thickness]) {
            $greyed = $this->payload([...$this->boxes()['drawer'], 'thickness' => $thickness], $slug)['data'];
            $share($greyed)->assertUnprocessable()->assertJsonValidationErrors('design.material');
        }
        // Omitting params must not bypass the check: a parametric share
        // without params is refused before the material guard runs.
        $noParams = $design;
        unset($noParams['source']['params']);
        $share($noParams)->assertUnprocessable()->assertJsonValidationErrors('design.source.params');
    }

    public function test_a_greyed_stock_without_thickness_cannot_be_saved_under_a_non_parametric_kind(): void
    {
        // The caller rules only require thickness for parametric
        // designs, so a non-parametric kind carrying 128020 params
        // without a thickness must still refuse its greyed stocks
        // (the greyed verdict does not depend on thickness).
        foreach (['kraft-120g', 'corrugated-be', 'corrugated-c'] as $slug) {
            $params = $this->boxes()['drawer'];
            unset($params['thickness']);
            $payload = $this->payload($params, $slug);
            $payload['data']['source']['kind'] = 'uploaded-dieline';
            $this->postJson('/api/designs', $payload)
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
        }
    }

    public function test_an_unlisted_or_smuggled_stock_without_thickness_cannot_be_saved_for_the_drawer(): void
    {
        // The closed-list verdicts are thickness-independent too:
        // without a thickness, a non-parametric kind carrying 128020
        // params must still refuse an unlisted board slug, a greyed
        // or non-string measuredEditorStock behind a colour, and a
        // measured stock disagreeing with the material.
        $cases = [
            ['greyboard-2', []],
            ['#corrugated-b', []],
            ['white', ['measuredEditorStock' => 'kraft-120g']],
            ['white', ['measuredEditorStock' => ['corrugated-b']]],
            ['white-210g', ['measuredEditorStock' => 'corrugated-b']],
        ];
        foreach ($cases as [$material, $extra]) {
            $params = [...$this->boxes()['drawer'], ...$extra];
            unset($params['thickness']);
            $payload = $this->payload($params, $material);
            $payload['data']['source']['kind'] = 'uploaded-dieline';
            $this->postJson('/api/designs', $payload)
                ->assertUnprocessable()
                ->assertJsonValidationErrors('data.material');
        }
    }
}
