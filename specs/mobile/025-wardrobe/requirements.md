# Wardrobe 3D — Requirements

**Version:** 2.1 · **Date:** 2026-11-26 · **Status:** Draft for owner approval
**Extends:** [srs.md](srs.md) (v1: wardrobe, 2D model, stylist, insights). Read with [spec.md](spec.md) and [design.md](design.md).

This document adds the **3D model** and the features chosen after the research on 2026-11-18 to 2026-11-26. If it conflicts with srs.md, this document wins.

## 1. Goals
1. The student sees their outfit on a **realistic 3D mannequin** that they can turn around.
2. The mannequin's clothes keep their 3D shape. **Only the design changes**: the student's own photo becomes the fabric texture. Nothing is "dressed" by AI.
3. It runs on the phone for free and works offline after the first download.
4. Money figures are honest: "Money saved" counts only purchases the student chose not to make.

## 2. Out of scope
- AI virtual try-on, or putting clothes on a photo of the student.
- Weather.
- Scanning the student's body or face.
- Cloth physics.
- Text or logo editors, and AI-made prints.
- Copying code or 3D models from other repositories. None of the repositories studied (3D-Clothing-Configurator, 3D_Clothes_Project, Smart-Virtual-Wardrobe) has a usable licence for this, so only their techniques are reused.

## 3. Functional requirements

Priority: **M** = must, **S** = should, **L** = later.

### 3.1 Mannequin (R-M)
| ID | Requirement | P |
|---|---|---|
| R-M1 | Two base mannequins, **male** and **female**, with a realistic build and a neutral face. They are made in Blender by the project, not downloaded | M |
| R-M2 | **Modesty:** every mannequin is modelled with a neutral base layer (fitted briefs, plus a fitted top for the female mannequin) that is always on. No private parts are modelled or ever visible, whatever clothes are removed | M |
| R-M3 | Body variants: **slim, regular, athletic, broad**, made with morph targets (shape keys) on the same mesh | M |
| R-M4 | **Height** 140–210 cm, made by scaling the mannequin, with a "178 cm" pill shown in the UI | M |
| R-M5 | **Skin tone:** 6 swatches, as a material colour on the skin | M |
| R-M6 | **Hair:** 4 styles per gender, as separate meshes | S |
| R-M7 | **Scene:** Studio, Campus, Office, Street, Wedding hall, Gym, Park, plus "match the occasion" (from srs FR-M7) | M |

### 3.2 Garments and design transfer (R-G)
| ID | Requirement | P |
|---|---|---|
| R-G1 | 3D garment meshes fitted to every body variant: shirt (full sleeve), T-shirt, polo, kurta, jacket, hoodie, trousers, jeans, **shorts**, shalwar, sneakers, formal shoes, sandals, and a watch | M (S for kurta, shalwar, sandals) |
| R-G2 | **Defaults:** a white shirt and black trousers on both mannequins whenever no top or bottom is applied | M |
| R-G3 | **Design transfer:** applying an owned item changes **only the texture** of the matching mesh. The item's processed photo (background removed) is painted onto the garment's UV regions, and the mesh, folds and lighting stay | M |
| R-G4 | **UV regions** for each garment: front, back, left sleeve, right sleeve, collar (tops); front, back, left leg, right leg (bottoms). The front photo fills the front; the **back photo** fills the back if it exists, otherwise the front photo mirrored; sleeves and legs use a fabric sample cropped from the photo | M |
| R-G5 | **Fabric sample:** a square crop from the centre of the garment (avoiding the card margin) is tiled on sleeves and legs, so checks, stripes and denim continue around the body | M |
| R-G6 | **Shorts:** the bottom mesh becomes the shorts mesh (knee length), and the mannequin's skin-coloured legs show below. The base layer keeps everything modest (R-M2) | M |
| R-G7 | Removing an item restores that slot's default (white shirt, black trousers) or empties it (shoes, outerwear, watch) | M |
| R-G8 | Colour-only fallback: if an item's photo cannot be used (missing or unreadable), the garment takes the item's primary colour | M |
| R-G9 | A new garment type is added through one **garment config** (mesh name, slot, UV regions, sample crop, default colour), with no code change elsewhere | M |

### 3.3 Viewer (R-V)
| ID | Requirement | P |
|---|---|---|
| R-V1 | Drag to rotate 360°, pinch to zoom, double-tap to reset | M |
| R-V2 | **Front · Side · Back** buttons that animate the camera | M |
| R-V3 | A slow idle sway, stopped when the system "reduce motion" setting is on | S |
| R-V4 | Fullscreen view | S |
| R-V5 | **Screenshot:** saves or shares a PNG of the current view | M |
| R-V6 | When an item changes, its texture cross-fades over 300 ms; the colour change is eased | M |
| R-V7 | If WebGL is unavailable, assets fail to download, or the phone is too slow (first frame takes over 4 s), the **2D model** (v1) is shown, with the note "Showing 2D model on this phone" | M |
| R-V8 | Settings has a "3D model" switch (on by default when supported) | M |

### 3.4 Wardrobe experience (R-X)
| ID | Requirement | P |
|---|---|---|
| R-X1 | The **3D Wardrobe screen** (design.md §3.2): the mannequin, a category rail (top, bottom, shoes, outerwear), side or bottom panels for Shirts, Pants, Colours and Saved looks, and **Save look** and **Screenshot** | M |
| R-X2 | **Saved looks:** saving stores the outfit (items, model and scene) and a small thumbnail | M |
| R-X3 | **Rack view** in My Wardrobe: items hang on a rail and swing gently (2–4°, elastic settle) when the rack moves. Tapping an item takes it off the rack and opens it | S |
| R-X4 | **Front/Back flip** on item details when a back photo exists | M |
| R-X5 | **Back photo:** after the front photo is approved, show "Add back photo (optional)". It goes through the same background-removal pipeline | M |
| R-X6 | **Outfit swap animation:** swiping between outfit ideas keeps the mannequin still and cross-fades the garments | M |

### 3.5 Money saved (R-$)
| ID | Requirement | P |
|---|---|---|
| R-$1 | A **"Didn't buy"** action on Home and Insights: the student enters what they were going to buy and its price, and optionally the outfit that replaced it | M |
| R-$2 | **Money saved** = the sum of the "Didn't buy" prices for the chosen period (this month or all time). It shows the count, e.g. "From 6 things you didn't buy" | M |
| R-$3 | The **cost per wear** card stays (from srs FR-I6) | M |
| R-$4 | With no entries, the card says "Log something you didn't buy to start counting." It never shows an estimate | M |
| R-$5 | Entries can be edited and deleted, are stored on the device, and are counted once | M |

## 4. Non-functional requirements
| ID | Requirement |
|---|---|
| N-1 | **Asset size:** each mannequin is ≤ 6 MB (GLB, Draco/meshopt compressed, KTX2 or WebP textures at 1024 px) and the shared garments are ≤ 6 MB. The total download is ≤ 15 MB, fetched on first open of 3D, cached, with progress shown. Nothing is added to the APK |
| N-2 | **Performance:** the first frame appears in ≤ 2.5 s after the assets are cached on a mid-range phone; rotation runs at ≥ 45 fps; a texture swap takes ≤ 300 ms |
| N-3 | **Memory:** at most 4 garment textures of 1024² are live, and unused textures are disposed |
| N-4 | **Privacy:** photos never leave the phone for 3D. The viewer receives local file data only and has no network access except the asset CDN |
| N-5 | **Offline:** after the first asset download, everything in 3D works offline |
| N-6 | **Accessibility:** every control has a label; the 2D fallback is always reachable; the colour swatches have names |
| N-7 | **Licensing:** the code is written by the project; the 3D assets are created in Blender by the project or use CC0 sources only, recorded in `assets/3d/CREDITS.md` |
| N-8 | **Quality:** pure logic (garment config, UV region maths, money saved) has no React imports and is unit-tested |

## 5. Acceptance criteria
1. Male regular mannequin: the default white shirt and black trousers show; rotate 360° and the back is visible.
2. Apply a checked shirt (front and back photos): the checks appear on the front, the back photo on the back, and the check pattern on the sleeves. The mesh, collar and folds are unchanged.
3. Apply shorts: the knee-length shorts show the shorts' design, and skin-coloured legs show below. Nothing private is visible from any angle.
4. Remove the top: the white shirt returns.
5. Front, Side and Back buttons animate the camera. Screenshot saves a PNG.
6. Airplane mode after the first download: 3D works completely.
7. On a phone without WebGL, or with assets blocked, the 2D model shows with the note.
8. With no "Didn't buy" entries, no money figure is shown; after 2 entries of Rs 3,000 and Rs 1,500, it shows "PKR 4,500 · from 2 things you didn't buy".
9. Gates: tsc, lint (known errors only), unit tests, and the device checks with screenshots in `evidence/`.

## 6. Revision 2.1 (2026-11-26): pre-rendered photoreal mannequin

The owner requires the mannequin to look **like the concept image** (a photoreal person). A live three.js model cannot reach that on phones, so this revision **replaces R-M3 to R-M6, R-V1 to R-V4 and R-G1 (the live mesh parts)**. Everything else stays: texture only, defaults, shorts and modesty, saved looks, Money saved.

| ID | Requirement | P |
|---|---|---|
| R2-1 | **4 ready models:** male A (regular, light-medium skin), male B (athletic, brown skin), female A (regular, light-medium), female B (curvy, brown). They are photoreal, built in Blender from a CC0 MakeHuman base with realistic skin, hair and a neutral face, and rendered in Cycles with studio lighting matching the concept image. All have the modest base layer | M |
| R2-2 | **Garments per model:** shirt, T-shirt or polo, jacket, trousers, jeans, shorts, sneakers and formal shoes, fitted and rendered. Default: white shirt and black trousers | M |
| R2-3 | **Passes:** for every model × garment set × angle, render (a) a **beauty** pass with the garment in neutral white, (b) a **UV pass** (16-bit, RG = garment UV, B = garment id), and (c) a **shading** pass (garment diffuse light, AO and folds). The skin, hair and background are in the beauty pass | M |
| R2-4 | **Design on the phone:** a shader samples the student's composited garment texture (front, back, sleeves; design.md §5) through the UV pass and multiplies it by the shading pass. The result sits over the beauty pass inside the garment mask. Removing the item shows the default | M |
| R2-5 | **Turntable:** 24 angles (every 15°). Dragging steps through the angles with a short cross-blend, so it feels like turning. Front (0°), Side (90°) and Back (180°) jump straight to their angles | M |
| R2-6 | **Height:** the image is scaled, with the "178 cm" pill. Body, skin and hair come from choosing one of the 4 models | M |
| R2-7 | **Size:** per model ≤ 10 MB for all 24 angles × 3 passes (WebP for beauty and shade; packed lossless for uv). Only the chosen model downloads | M |
| R2-8 | Runs in a WebView with WebGL1 (a simple fragment shader). If WebGL is missing, the 2D model shows (R-V7) | M |

**Acceptance (replaces §5 items 1–3):**
1. Male A in front view looks like the concept image (a realistic face, skin and hair, studio light). The default white shirt and black trousers show.
2. Apply a checked shirt: the checks follow the folds and shadows from the shading pass. Turning to 180° shows the back design.
3. Shorts show skin legs below. In all 24 angles nothing private is visible.
