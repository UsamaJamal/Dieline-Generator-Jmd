/**
 * Pacdora 150120 "Sleeve Box with Tuck Front" knife tree (knife API `faces`/`folds`/`animation`,
 * 350g white 300 × 200 × 60): face name → saved panel id, parent face, fold angle (degrees) and
 * animation step. One connected tree rooted at the tray base H; the sleeve (TF…TH) hangs off H.
 */
export const SLEEVE_TREE: Record<string, { id: string; name: string; parent?: string; angle: number; step: number }> = {
    H: { id: 'sleeve-h', name: 'Tray base', angle: 0, step: 0 },
    FB: { id: 'sleeve-fb', name: 'Tray front', parent: 'H', angle: 90, step: 0 },
    HB: { id: 'sleeve-hb', name: 'Tray back', parent: 'H', angle: 90, step: 0 },
    L: { id: 'sleeve-l', name: 'Tray left wall', parent: 'H', angle: 90, step: 2 },
    R: { id: 'sleeve-r', name: 'Tray right wall', parent: 'H', angle: 90, step: 2 },
    TF: { id: 'sleeve-tf', name: 'Sleeve bottom', parent: 'H', angle: 0, step: 0 },
    F: { id: 'sleeve-f', name: 'Tray lid', parent: 'FB', angle: 90, step: 5 },
    FBL: { id: 'sleeve-fbl', name: 'Front flap left', parent: 'FB', angle: 90, step: 1 },
    FBR: { id: 'sleeve-fbr', name: 'Front flap right', parent: 'FB', angle: 90, step: 1 },
    HBL: { id: 'sleeve-hbl', name: 'Back flap left', parent: 'HB', angle: 90, step: 1 },
    HBR: { id: 'sleeve-hbr', name: 'Back flap right', parent: 'HB', angle: 90, step: 1 },
    HL: { id: 'sleeve-hl', name: 'Left inner wall', parent: 'L', angle: 179.8, step: 3 },
    HR: { id: 'sleeve-hr', name: 'Right inner wall', parent: 'R', angle: 179.8, step: 3 },
    TFB: { id: 'sleeve-tfb', name: 'Sleeve tuck flap', parent: 'TF', angle: 90.2, step: 2 },
    TFT: { id: 'sleeve-tft', name: 'Sleeve tuck', parent: 'TF', angle: 90, step: 2 },
    FL: { id: 'sleeve-fl', name: 'Lid flap left', parent: 'F', angle: 90.2, step: 4 },
    FR: { id: 'sleeve-fr', name: 'Lid flap right', parent: 'F', angle: 90.2, step: 4 },
    FT: { id: 'sleeve-ft', name: 'Lid front', parent: 'F', angle: 89.8, step: 5 },
    TH: { id: 'sleeve-th', name: 'Sleeve top', parent: 'TFT', angle: 90, step: 2 },
    FTL: { id: 'sleeve-ftl', name: 'Lid front flap left', parent: 'FT', angle: 90.2, step: 4 },
    FTR: { id: 'sleeve-ftr', name: 'Lid front flap right', parent: 'FT', angle: 90.2, step: 4 },
    THT: { id: 'sleeve-tht', name: 'Sleeve glue', parent: 'TH', angle: 89.8, step: 2 },
};
export const SLEEVE_TREE_SIZE = Object.keys(SLEEVE_TREE).length;
