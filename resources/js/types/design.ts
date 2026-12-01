export type Pt = {
    x: number;
    y: number;
};

export type UvFace = {
    id: string;
    name: string;
    uvPolygon: Pt[];
};

export type BoxStyle =
    | 'mailer'
    | 'reverse-tuck'
    | 'straight-tuck'
    | 'burger'
    | 'tray'
    | 'sleeve'
    | 'rsc'
    | 'full-overlap'
    | 'half-slotted'
    | 'five-panel-folder'
    | 'seal-end'
    | 'gable'
    | 'auto-bottom'
    | 'four-corner-tray'
    | 'rigid-lid-base'
    | 'rigid-magnetic'
    | 'rigid-drawer'
    | 'rigid-shoulder'
    | 'rigid-book'
    | 'rsc'
    | 'lid-base'
    | 'self-lock-tray'
    | 'hinged-lid-tray'
    | 'drawer'
    | 'gable'
    | 'carry-handle'
    | 'flip-top'
    | 'display'
    | 'pillow'
    | 'shopping-bag'
    | 'polygon'
    | 'envelope'
    | 'folder'
    | 'insert';

/** How the bottom of a carton closes: tuck flap, 1-2-3 snap lock, or pre-glued auto (crash) lock. */
export type BottomStyle = 'tuck' | 'snap-lock' | 'auto-lock';

/**
 * Variations on a base style. Each style supports only some of these (STYLE_OPTIONS in
 * lib/dieline); the rest are ignored. Products in the admin save them in default_params.
 */
export type BoxOptions = {
    bottom?: BottomStyle;
    /** Window cutout in the style's main display panel. */
    window?: boolean;
    /** Two-ply hang tab with a euro slot above the back panel (tuck end cartons). */
    hangTab?: boolean;
    /** Polygon boxes: hexagon or octagon. */
    sides?: 6 | 8;
    /** Shipping boxes: regular slotted (RSC), half slotted (no top flaps) or full overlap. */
    flaps?: 'rsc' | 'hsc' | 'fol';
    /** Box inserts: a grid of product holes in the top. */
    holes?: { rows: number; cols: number; shape: 'round' | 'square' };
};

export type BoxParams = {
    style: BoxStyle;
    length: number;
    width: number;
    depth: number;
    thickness: number;
    unit: 'mm' | 'in';
    construction: 'folding' | 'rigid' | 'corrugated';
    rigid?: {
        boardThickness: number;
        turnIn: number;
        lidDepth?: number;
        lidClearance?: number;
        shoulderHeight?: number;
        magnet?: boolean;
        ribbonPull?: boolean;
    };
    options?: BoxOptions;
};

export type Panel = {
    id: string;
    name: string;
    polygon: Pt[];
    hinge?: { a: Pt; b: Pt };
    parentId?: string;
    foldAngle: number;
    side: 'outside' | 'inside';
    part?: 'lid' | 'base' | 'drawer' | 'sleeve' | 'tray' | 'liner';
    /** Cut-outs inside the panel (windows, handle holes, euro slots, insert holes). */
    holes?: Pt[][];
    /** Extra crease lines inside the panel that the 3D view does not fold (bag gussets, glue tabs). */
    creases?: { a: Pt; b: Pt }[];
    /** The real crease when it is curved (pillow box ends). The 3D view folds around the straight `hinge`. */
    hingePath?: Pt[];
    /** 'bend': the board bends here without a crease line (pillow box sides). Not cut either. */
    hingeKind?: 'crease' | 'bend';
    /** Edges shared with a neighbouring panel where the board is continuous (no cut, no crease). */
    bends?: { a: Pt; b: Pt }[];
};

export type DielineResult = {
    panels: Panel[];
    cutPath: string;
    creasePaths: string[];
    bleedPath: string;
    safePath: string;
    overallSize: { width: number; height: number };
    /** Rigid boxes: the printed parts in this result (panels carry `part`), e.g. ['lid', 'base', 'liner']. */
    parts?: string[];
    /** Rigid boxes: chipboard blanks to cut (mm), the cutting list for the factory. */
    chipboard?: ChipboardPiece[];
};

export type ChipboardPiece = {
    part: 'lid' | 'base' | 'drawer' | 'sleeve' | 'tray';
    name: string;
    width: number;
    height: number;
    quantity: number;
};

export type DielineLineTag = {
    id: string;
    path: string;
    tag: 'cut' | 'fold';
    label?: string;
};

export type BoxSource =
    | { kind: 'parametric'; params: BoxParams }
    | {
          kind: 'uploaded-dieline';
          fileId: string;
          panels: Panel[];
          foldMapped: boolean;
          lines?: DielineLineTag[];
          /** Size of the drawing in mm (after the unit conversion / the customer's scale). */
          widthMm?: number;
          heightMm?: number;
          /** Unit the file was drawn in (mm, cm, in, pt, px, or "assumed mm"). */
          unit?: string;
          /** Things the customer should check (unit guessed, no panels found, …). */
          warnings?: string[];
          /** The customer confirmed (or corrected) the real size. */
          scaleConfirmed?: boolean;
      }
    | { kind: 'uploaded-model'; glbUrl: string; uvLayout: UvFace[] }
    | { kind: 'photo-mockup'; photoUrl: string; quad: [Pt, Pt, Pt, Pt] };

export type CanvasObject = {
    id: string;
    type: 'image' | 'text' | 'shape' | 'icon' | 'qr' | 'barcode' | 'pattern' | 'group';
    side: 'outside' | 'inside';
    panelId?: string;
    props: Record<string, unknown>;
    locked?: boolean;
    effect?: 'none' | 'emboss' | 'deboss';
};

export type DesignPartKey = 'lid' | 'base' | 'drawer' | 'sleeve' | 'tray' | 'liner';

export type Design = {
    source: BoxSource;
    outside: CanvasObject[];
    inside: CanvasObject[];
    parts?: Partial<Record<DesignPartKey, { outside: CanvasObject[]; inside: CanvasObject[] }>>;
    faceColors: Record<string, string>;
    material: 'white' | 'kraft' | 'transparent' | 'wrap-paper' | 'linen' | 'leatherette' | string;
    finish?: {
        lamination?: 'matte' | 'gloss' | 'soft-touch';
        foil?: 'gold' | 'silver' | 'none';
        spotUv?: boolean;
    };
};
