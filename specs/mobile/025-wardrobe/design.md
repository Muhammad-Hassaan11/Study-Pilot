# Wardrobe 3D — Design

**Date:** 2026-11-26 · Read with [requirements.md](requirements.md) and [spec.md](spec.md).
**Visual references:**
- the approved mockup of 2026-11-17 (dark teal and white, rounded cards);
- the "3D Mannequin + Texture" concept image shared on 2026-11-26 (the 3D wardrobe layout);
- the Hale rack and outfit-swap motion.

## 1. Principles
- **The clothes are the hero.** The mannequin is neutral, calm and well lit. The UI frames it; it never covers it.
- **Real design, honest look.** Textures come from the student's photo. If something is approximate (for example sleeves using a fabric sample), the result is still tidy, never stretched or noisy.
- **Fast and quiet motion.** 150–300 ms for UI, elastic settles only for hangers, and no motion when "reduce motion" is on.
- **Always works.** There is a 2D fallback whenever 3D cannot run.

## 2. Visual language
| Token | Value |
|---|---|
| Viewer background | `#1A1F24` (studio) or the chosen scene |
| Panel surface | `#22282E` dark / `#FFFFFF` light |
| Accent | `#2FBF71` green (as in the concept image), with the teal `#11806A` kept for buttons that match the rest of Wardrobe |
| Text | `#F2F4F5` on dark, `#14181C` on light, `#8A949C` muted |
| Radius | Cards 16, chips 999, swatches 50% |
| Lighting (3D) | One key light at 45° from top-left, a soft fill, a rim light from behind, ACES tone mapping, and a contact shadow under the feet |
| Type | The app's font: section titles at 16 semibold, labels at 13 |

## 3. Screens

### 3.1 Item details: Front/Back
- The photo card gains a **Front · Back** toggle when a back photo exists. Switching flips the card on Y over 350 ms, with backface hidden.
- Without a back photo, the toggle is replaced by an "Add back photo" link.

### 3.2 3D Wardrobe (main screen)
**Portrait phone (default):**
```
┌───────────────────────────────┐
│ ←  3D Wardrobe        ⤢   📷  │  header: back, fullscreen, screenshot
│ ┌───┐                         │
│ │👕│   [ 3D mannequin ]        │  left rail: Top · Bottom · Shoes · Outer
│ │👖│                         │  (active = green tile)
│ │👟│                         │
│ │🧥│                         │
│ └───┘   ⟲  Front Side Back  ⤢ │  floating control pill
├───────────────────────────────┤
│ Shirts                 See all│  bottom sheet, draggable (peek 38%)
│ [img][img][img][img] →        │  horizontal thumbnails of owned items
│ Colours  ● ● ● ● ●            │  only when the active item is a default
│ Saved looks            See all│
│ [mini][mini][mini] →          │
│ [ ♡ Save look ]  [ 📷 Screenshot ] │
└───────────────────────────────┘
```
**Landscape or tablet:** the mannequin on the left (≈ 65%) and the panel on the right, like the concept image.

**Behaviour:**
- The rail chooses which list shows in the sheet (Shirts, Pants, Shoes or Outerwear).
- Tapping an owned item applies it. The tile gets a green border, and the garment texture cross-fades.
- Tapping the active item again removes it, and the default returns.
- **Colours** applies a plain colour to the default garment, as a quick "what if". It is shown only when no owned item fills that slot.
- **Save look** stores the outfit and a thumbnail and shows the toast "Look saved".
- **Screenshot** shares a PNG of the view; "Save to gallery" asks for permission first.

### 3.3 Outfit details (v1 screen)
The 2D model is replaced by the 3D viewer (compact, fixed camera, no rail). Swiping left or right moves to the next outfit idea; the mannequin stays still and the garments cross-fade (R-X6).

### 3.4 My Wardrobe: Rack view
- A toggle at the top: **Grid | Rack**.
- **Rack:** a thin rail draws in (`scaleX` 0 → 1 over 500 ms). Items hang on hangers, about 120 px apart, and drop in with a 60 ms stagger.
- Scrolling swings each hanger by its velocity (max ±4°, pivot at the hook, `withSpring` damping 8).
- Tapping an item lifts it (scale 1.08, y −8) and opens item details.

### 3.5 Money saved
- **Insights card:** "Money saved · PKR 18,450", with "From 6 things you didn't buy" below, and **+ Didn't buy**.
- **Didn't buy sheet:** what (text), price (PKR), date (today by default), and optionally "Wore instead" (pick a saved look).
- **Empty state:** "Log something you didn't buy to start counting."

### 3.6 Model settings
The v1 model editor is extended:
- gender, body, height, skin, hair, scene;
- "3D model" on or off;
- "Download 3D (12 MB)" with progress, and "Remove 3D files".

## 4. 3D assets

### 4.1 Mannequin
- One base topology per gender, about 15–20k triangles, in an A-pose relaxed to a natural standing pose (arms 15° from the body).
- **Shape keys:** slim, athletic and broad; regular is the base.
- **Base layer** (modesty) is part of the body mesh and textured neutral grey. Skin uses a material colour driven by the chosen tone.
- **Hair:** separate meshes, 4 per gender.
- The face is neutral and simplified, with no identifiable likeness.

### 4.2 Garments
- Garments are modelled over the regular body. They follow the shape keys through matching shape keys, so they fit every body variant.
- **UV layout per garment** (normalised 0–1, the same for every garment of a type):

| Garment | Regions (u1, v1, u2, v2) |
|---|---|
| Top | front (0.00, 0.00, 0.50, 0.70) · back (0.50, 0.00, 1.00, 0.70) · sleeve L (0.00, 0.70, 0.50, 0.95) · sleeve R (0.50, 0.70, 1.00, 0.95) · collar (0.00, 0.95, 1.00, 1.00) |
| Bottom | front (0.00, 0.00, 0.50, 0.55) · back (0.50, 0.00, 1.00, 0.55) · leg L (0.00, 0.55, 0.50, 1.00) · leg R (0.50, 0.55, 1.00, 1.00) |
| Shoes | one region (whole), colour plus photo sample |

- Each garment has a baked **ambient-occlusion and fold map**, multiplied over the student's texture so the folds and seams stay visible (the "realistic" look).
- Buttons, zips and seams are separate small meshes in neutral colours, so they look right with any design.

### 4.3 Export
GLB with Draco (geometry) and KTX2 or WebP (textures). The files are `mannequin_male.glb`, `mannequin_female.glb` and `garments.glb` (all garments, named nodes), plus `CREDITS.md`.

## 5. Texture compositing (design transfer)
For each applied item, on a 1024² canvas inside the viewer:
1. Load the processed photo (the cut-out on a neutral card). Find the garment's bounding box from the non-card pixels.
2. **Front region:** fit the garment's box into the region (cover, centred), and crop the top 12% for tops (the collar area).
3. **Back region:** the back photo the same way, or the front photo mirrored when there is none.
4. **Sleeves and legs:** a fabric sample (the central 35% square of the garment), tiled at 2× and rotated to follow the sleeve's UV direction.
5. **Collar:** the sample at 1×.
6. Multiply the baked fold/AO map at 85%, then apply as `map` on a `MeshStandardMaterial` (roughness 0.85, metalness 0).
7. Cross-fade from the old texture over 300 ms (shader mix uniform), then dispose of the old one.

## 6. Motion
| Event | Motion |
|---|---|
| Item applied | Texture cross-fade 300 ms; the camera stays still |
| Front, Side, Back | Camera orbit 600 ms, ease-in-out |
| Idle | ±3° sway over 6 s (off with reduce motion) |
| Rack hanger | Velocity-driven swing, elastic settle (≈ 1.2 s) |
| Outfit swipe | Garments cross-fade 350 ms; panel text cross-fades |
| Card flip | rotateY 180° over 350 ms |

## 7. Revision 2.1: pre-rendered pipeline (replaces §4.1 and the live parts of §5)

**Blender (once, by the project):**
1. Make the base from MakeHuman (CC0): 4 models, with skin shaders (subsurface), hair cards and a neutral expression. Add the modest base layer.
2. Garments: model or cloth-simulate them once in Blender, pinned to the pose; a UV layout as in §4.2; neutral white fabric.
3. Camera: 85 mm, at chest height, on an orbit rig of 24 steps; a studio light rig (key, fill, rim and floor shadow) on a dark backdrop `#1A1F24`.
4. Render with Cycles (denoised, 1080×1620):
   - **beauty**: the full image with the garments white;
   - **uv**: an emission shader outputting the UV as RG and the garment id as B, with no anti-aliasing, so it is crisp;
   - **shade**: the garment diffuse light × AO, normalised to 0–1 (0.5 = neutral);
   - **mask**: from the uv pass (B > 0).
5. Export per model: `model_<id>/beauty_<deg>.webp`, `uv_<deg>.png`, `shade_<deg>.webp`, and `manifest.json` (angles, garment ids, height in cm, credits).

**Viewer shader (per pixel):** if the garment id is 0, use the beauty pass. Otherwise sample the student's composited design (or the default colour) at the UV from the uv pass, multiply by shade × 2 (clamped), and blend it over the beauty pass, with the mask edges softened by 1 px.

**Turntable:** keep the current, previous and next angles decoded; a drag of 18 px = 1 step; a 120 ms cross-blend between steps.

**Look and feel:** the same as the concept image. A full-height model on dark charcoal with a soft floor shadow, and the side panel (§3.2).
