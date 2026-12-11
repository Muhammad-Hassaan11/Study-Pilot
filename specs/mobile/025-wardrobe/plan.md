# Wardrobe — Implementation Plan

Read with [spec.md](spec.md), [requirements.md](requirements.md) and [design.md](design.md). Paths are relative to `mobile/` unless they start with `backend/`.

## 1. v1 build decisions (deviations from srs.md, still true)
| SRS | Built | Why | Later |
|---|---|---|---|
| §5: Supabase tables and a `wardrobe` bucket | **Local-first:** encrypted JSON plus photos in the app's document folder, per account | Works offline; no migration or deploy | A sync phase |
| §7: PNG model templates | A layered **SVG model** with design transfer (the item photo clipped into the garment shape, with fold shading) | No assets yet | Replaced by the 3D viewer in v2; kept as the fallback |
| §6: a `mobile-wardrobe` function | The `wardrobe-tag` and `wardrobe-recommend` actions in `mobile-ai-planner` | One deploy | — |

## 2. v1 architecture (built)
```
modules/cutout/                    ML Kit Subject Segmentation (Android)
src/features/wardrobe/
  model.ts colors.ts scoring.ts insights.ts   (pure, tested)
  store.tsx photo.ts avatar.tsx ui.tsx entry.tsx
app/wardrobe*.tsx                  home, items, add, review, item, avatar, outfit, outfits, stylist, colors, insights
backend/.../_shared/wardrobe.ts    tag and recommendation schemas and cleaners
```

## 3. v2 architecture (3D)
```
assets/3d/                         source .blend files (not shipped), CREDITS.md
web/viewer3d/                      a small three.js app, bundled to a single viewer.html (esbuild)
  main.ts        scene, lights, camera, OrbitControls, views, screenshot
  garments.ts    load GLBs, garment config, shape keys, apply and remove
  composite.ts   canvas texture compositing (design.md §5), cross-fade shader
  bridge.ts      postMessage protocol with React Native
src/features/wardrobe/
  garment-config.ts (pure) garment types → mesh node, slot, UV regions, sample rules
  uv.ts             (pure) region maths: fit, cover, mirror, sample crop, tiling
  savings.ts        (pure) Didn't-buy entries, Money saved totals
  assets3d.ts       download, verify (sha256) and cache the GLBs; size and progress
  Viewer3D.tsx      WebView host; sends state, receives ready/error/screenshot; 2D fallback
app/wardrobe-3d.tsx                the 3D Wardrobe screen (design.md §3.2)
```

**Bridge (RN → viewer):**
- `load {gender, body, heightCm, skin, hair, scene}`;
- `wear {slot, item: {front, back?, color, category}}`, with images as base64 or `file://` read through the WebView;
- `remove {slot}`, `view {front|side|back}`, `screenshot`.

**Bridge (viewer → RN):** `ready {ms}`, `error {reason}`, `shot {png base64}`, `fps {n}`.

**Asset hosting:** the GLBs are served from a public storage path (the owner uploads them) and downloaded once into the document folder. Until they are hosted, they are bundled in debug builds only.

## 3b. Revision 2.1: pre-rendered (W13), replacing the live mesh in §3
- `assets/3d/`: the .blend sources, the render script `render_passes.py`, and CREDITS.md.
- `web/viewer3d/main.ts`: a WebGL1 quad renderer for the beauty, uv, shade and mask passes, the garment textures, and turntable stepping.
- `web/viewer3d/composite.ts`: unchanged (front, back and sleeves into a 1024² texture per garment).
- `src/features/wardrobe/models3d.ts`: the 4 model manifests, and download and cache per model (sha256).
- The bridge is the same, except `load {model: male-a | male-b | female-a | female-b, scene}`.

## 4. Money saved
`WardrobeStore.savings: {id, what, price, date, look?}[]`. Totals come from `savings.ts`. The UI is described in design.md §3.5.

## 5. Phases
| Phase | Work | Gate |
|---|---|---|
| **A** (done) | v1 Wardrobe and 2D design transfer | tsc, lint, tests ✅; device check pending |
| **B** | Blender: male A + white shirt + black trousers; the render script for the 4 passes at 24 angles. A **spike** viewer applies one photo through the UV pass | Look reviewed by the owner against the concept image; device first frame ≤ 1.5 s; screenshot in `evidence/` |
| **C** | Female mannequin, body shape keys, hair, skin, scenes; every garment type; garment config and UV compositing (front, back, sleeves); shorts | Unit tests for config and UV; device screenshots from every angle (modesty check) |
| **D** | The 3D Wardrobe screen, Outfit details in 3D, saved looks, screenshot, 2D fallback, asset download and cache | Browser test with WebGL; device test with airplane mode |
| **E** | Back photo flow, rack view, outfit swap, Money saved | Unit tests (savings), device check |
| **F** | APK; the owner hosts the assets and deploys | All gates |

## 6. Risks
| Risk | Mitigation |
|---|---|
| Low-end phones are slow in WebGL | Phase B spike first; 15–20k-triangle mannequin; a 2D fallback triggered by measured fps |
| Textures look stretched on sleeves | Fabric-sample tiling instead of stretching the photo (design.md §5) |
| Garments clip through the body on some shape keys | Garment shape keys are made from the body keys; checked at all 4 shapes |
| The asset download fails | Retry with resume; the 2D fallback stays usable |
| Modesty | A base layer in the body mesh; screenshot review from 8 angles per mannequin in Phase C |
