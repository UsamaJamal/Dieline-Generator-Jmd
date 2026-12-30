# 40 boxes ki jaanch (Pacdora API, 30 Dec 2026)

- 1563 sizes Pacdora ki API se parhe aur hamari drawing se milaye. Match = har cut aur crease line 0.06 mm ke andar.
- 248 sizes match hain. Koi box har size par match nahi, is liye **40 mein se 0 mukammal PASS**.
- Default size par 19 boxes theek hain, 21 mein farq hai. In 19 mein 156004 ka hisaab theek hai, lekin app naye design par ghalat save ki hui sheet dikhati hai, is liye screen par 18 theek hain.
- 19 sizes hamara editor banata hi nahi, jabke Pacdora banata hai.
- 15 boxes mein Pacdora size khud badal deta hai aur hamara form nahi badalta.

| ID | Box | Default (farq mm) | Doosre sizes | Doosri thickness | Kul match | Editor ne roka | Size nahi badla | Note |
|---|---|---|---|---|---|---|---|---|
| 310330 | [Custom Dimensions Inserts/Dividers Monolithic](http://localhost:8080/editor/custom-dimensions-inserts-dividers-monolithic) | PASS | 13/24 | 14/16 | 31/47 |  | 6 |  |
| 150040 | [FEFCO 0421 Tray with Hinged Lid](http://localhost:8080/editor/fefco-0421-tray-hinged-lid) | PASS | 14/24 | 11/19 | 30/50 |  | 2 |  |
| 311030 | [Custom Dimensions Inserts/Dividers Folds](http://localhost:8080/editor/custom-dimensions-inserts-dividers-folds) | PASS | 15/24 | 7/19 | 27/50 |  |  |  |
| 36601008 | [Hand Cream Box with Lid](http://localhost:8080/editor/hand-cream-box-with-lid) | PASS | 14/24 | 0/6 | 15/35 |  |  |  |
| 36601009 | [Box with Lid (Body Lotion)](http://localhost:8080/editor/box-with-lid-body-lotion) | PASS | 13/23 | 0/6 | 14/34 |  |  |  |
| 181600 | [Tree-shaped Holiday Box](http://localhost:8080/editor/tree-shaped-holiday-box) | PASS | 5/23 | 7/7 | 13/33 |  | 4 |  |
| 36018003 | [Jewelry Luxury Gift Box](http://localhost:8080/editor/jewelry-luxury-gift-box-36018003) | PASS | 11/23 | 1/6 | 13/34 |  |  |  |
| 111100 | [Rhombus Lid and Base Box](http://localhost:8080/editor/rhombus-lid-and-base-box-111100) | PASS | 3/19 | 8/9 | 12/33 |  |  |  |
| 156004 | [Tuck End Box Snap Lock](http://localhost:8080/editor/tuck-end-box-snap-lock) | PASS | 1/24 | 15/18 | 18/51 |  | 9 | Naya design save ki hui sheet dikhata hai, jis mein default par 8 mm ka farq hai |
| 156200 | [Flip Top Box with Handle](http://localhost:8080/editor/flip-top-box-with-handle-156200) | PASS | 11/24 | 3/19 | 16/50 |  | 2 |  |
| 150083 | [Flip Top Rectangle Packaging Box](http://localhost:8080/editor/flip-top-rectangle-150083) | PASS | 11/24 | 0/9 | 12/38 |  |  |  |
| 161013 | [Boxes with Lid (Double Ears)](http://localhost:8080/editor/boxes-with-lid-double-ears) | PASS | 7/24 | 1/7 | 9/34 |  | 3 |  |
| 188260 | [Square Box with Lid](http://localhost:8080/editor/square-box-with-lid) | PASS | 5/24 | 4/9 | 10/38 |  | 2 |  |
| 151040 | [Magnet Flip Top Box](http://localhost:8080/editor/magnet-flip-top-box-151040) | PASS | 9/21 | 0/14 | 10/45 | 3 | 37 |  |
| 181220 | [Variable Quantity Polygonal Box with Lid](http://localhost:8080/editor/variable-quantity-polygonal-box-with-lid) | PASS | 3/19 | 2/9 | 7/33 |  |  |  |
| 36010101 | [Square Magnetic Gift Box](http://localhost:8080/editor/square-magnetic-gift-box-36010101) | PASS | 3/24 | 1/6 | 5/35 |  |  |  |
| 36021001 | [Drawer Gift Box](http://localhost:8080/editor/drawer-gift-box-36021001) | PASS | 3/22 | 0/6 | 4/35 | 2 |  |  |
| 36018007 | [Deep Square Perfume Box](http://localhost:8080/editor/deep-square-perfume-box) | PASS | 0/23 | 0/6 | 1/34 |  |  |  |
| 360210 | [Long Sleeve Gift Drawer Box](http://localhost:8080/editor/long-sleeve-drawer-gift-box) | PASS | 0/21 | 0/6 | 1/35 | 3 |  |  |
| 36018006 | [Square Jewelry Box](http://localhost:8080/editor/square-jewelry-box) | FAIL 2.55 | 0/17 | 0/6 | 0/28 |  |  | 1 mm board par khulta hai, Pacdora 1.5 par |
| 156410 | [Custom Dimensions Flip Top Boxes Interlocking Buckles Dieline](http://localhost:8080/editor/flip-top-interlocking-buckles) | FAIL 0.47 | 0/24 | 0/16 | 0/47 |  | 7 | Naya design save ki hui sheet dikhata hai, us mein default ka farq 5.5 mm hai |
| 150120 | [Sleeve Box (Tuck Front)](http://localhost:8080/editor/sleeve-box-tuck-front) | FAIL 1.42 | 0/24 | 0/19 | 0/52 |  | 2 | Koi bhi size badalne par doosra box ban jata hai (app mein bhi dekha) |
| 36208001 | [Luxury Jewelry Gift Box](http://localhost:8080/editor/luxury-jewelry-gift-box-36208001) | FAIL 1.83 | 0/24 | 0/6 | 0/35 |  |  |  |
| 110080 | [Tuck-End Round Lock Box](http://localhost:8080/editor/tuck-round-lock) | FAIL 57.81 | 0/19 | 0/16 | 0/44 |  |  | Default size par hi flap ki shakal alag hai |
| 157080 | [Packaging Renovate Box](http://localhost:8080/editor/packaging-renovate-box) | FAIL 3.37 | 0/24 | 0/16 | 0/49 |  | 1 |  |
| 110090 | [Tuck-end Box with Lid](http://localhost:8080/editor/tuck-lid-110090) | FAIL 0.28 | 0/24 | 0/18 | 0/51 |  |  |  |
| 163020 | [Flower-type Box with Lid](http://localhost:8080/editor/boxes-with-lid-flower-types) | FAIL 0.21 | 0/24 | 0/5 | 0/32 |  | 17 |  |
| 36011001 | [Open Gift Box](http://localhost:8080/editor/open-gift-box) | FAIL 15.71 | 0/24 | 0/6 | 0/35 |  |  |  |
| 112100 | [Barbie favor box](http://localhost:8080/editor/barbie-favor-box) | FAIL 0.71 | 0/24 | 0/9 | 0/38 |  |  | Naya design save ki hui sheet dikhata hai, us mein default ka farq 2.1 mm hai |
| 36201105 | [Sleeve Drawer Perfume Box](http://localhost:8080/editor/sleeve-drawer-perfume-box) | FAIL 1.17 | 0/20 | 0/6 | 0/34 | 3 |  |  |
| 106010 | [Back Open Box Auto Lock Bottom](http://localhost:8080/editor/back-open-auto-lock) | FAIL 0.12 | 0/24 | 0/16 | 0/49 |  | 6 |  |
| 112060 | [Christmas Fruit Gift Box 112060](http://localhost:8080/editor/christmas-heart-112060) | FAIL 0.28 | 0/24 | 0/16 | 0/49 |  | 2 |  |
| 151240 | [Four-sided Corner Flip Top Box](http://localhost:8080/editor/four-sided-corner-flip-top-box) | FAIL 1.50 | 0/24 | 0/7 | 0/34 |  |  |  |
| 36101109 | [Flip Top Magnetic Perfume Box](http://localhost:8080/editor/flip-top-magnetic-perfume-box) | FAIL 5.56 | 0/20 | 0/6 | 0/35 | 4 |  |  |
| 36012001 | [Square Magnetic Gift Box](http://localhost:8080/editor/square-magnetic-gift-box-36012001) | FAIL 3.50 | 0/24 | 0/6 | 0/35 |  |  |  |
| 36201104 | [Drawer Gift Box](http://localhost:8080/editor/drawer-gift-box-36201104) | FAIL 0.50 | 0/22 | 0/6 | 0/35 | 2 |  |  |
| 128091 | [Gift Tray Drawer Box](http://localhost:8080/editor/gift-tray-drawer-box-128091) | FAIL 75.75 | 0/24 | 0/5 | 0/32 |  | 2 | Pacdora ki sheet mein ek faltu nishan hai, default ka asli farq cut mein 2.2 mm aur crease mein 18.9 mm hai |
| 360120 | [Shoulder Neck Box](http://localhost:8080/editor/shoulder-neck-box-360120) | FAIL 51.42 | 0/24 | 0/6 | 0/35 |  |  | Default par bhi wrap ki creases aur kone alag hain |
| 36101101 | [Flip Top Square Magnetic Box](http://localhost:8080/editor/flip-top-square-magnetic-box) | FAIL 0.15 | 0/24 | 0/6 | 0/35 |  |  |  |
| 36010102 | [Open Square Magnetic Gift Box](http://localhost:8080/editor/open-square-magnetic-gift-box-36010102) | FAIL 20.00 | 0/22 | 0/6 | 0/35 | 2 |  |  |

## Jo is jaanch se sabit nahi hua

- Flutes ka grey hona: checker ka tareeqa har flute ki sab se kam thickness nahi dekhta, is liye nateeja shamil nahi kiya.
- Flap Details ki fields aur un ki min/max, bleed aur 3D check nahi hue.
- Rigid ki max thickness: API aur Pacdora page ki values alag hain.
