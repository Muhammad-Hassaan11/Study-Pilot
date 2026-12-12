**Removed from the app on 2026-12-12 at the owner's request. Git history keeps the code.**

# Wardrobe — Implementation Checklist

**Status (2026-11-26):**
- v1 is built and on the device; its device checks and the owner's deploy are pending.
- The 2D design transfer is coded but not yet built into an APK.
- v2 (3D) is specified, not started.

**Gates:** `npx tsc --noEmit` · `npx expo lint` (the 2 known errors only) · `npm test` · the backend tests · device screenshots in `evidence/` for 3D.

## Phase A — v1
- [x] T1.1–T1.4 Pure logic and tests *(`tests/wardrobe.test.ts` 6/6; mobile 259/259)*
- [x] T1.5 Backend actions and tests *(`wardrobe-tag` (vision, JSON mode) and `wardrobe-recommend`; backend 68/68. Not deployed.)*
- [ ] T2.1 Cutout module *(compiles and is autolinked; the device check, a shirt on a bed cut out, is pending)*
- [x] T2.2–T2.4 Store, add, review, item, grid, Overview entry
- [x] T3.1–T3.2 Avatar with scene, outfit, colours, stylist (with a rule fallback)
- [x] T3.3 2D design transfer *(2026-11-26: the item photo clipped into the shirt, trousers and jacket with fold shading; tsc and lint clean; not in an APK yet)*
- [x] T4.1 Home and insights
- [ ] T4.2 Browser test; device check of v1

## Phase B — 3D spike
- [x] T5.1 Male A (MPFB/MakeHuman CC0): young Asian male skin, hair, white shirt + black trousers (casualsuit01 split by UV), black shoes, a steel watch made in Blender, studio cyclorama. *(2026-11-26; `assets/3d/male-a.blend`; renders in `evidence/male-a-v2-*.png`)*
- [x] T5.1b `render_passes.py` (plate, gshade with garment normal + AO + cotton weave bump, packed 16-bit UV) and `pack_model.py` (format 2: plate.jpg, shade.png, 12-bit uv.png ≈ 0.3 MB per angle).
- [x] T5.2–T5.3 Viewer (`web/viewer3d/viewer.html`, WebGL1, 5 texture units) and hosts (`Viewer3D.tsx` WebView with data-URL frames, `Viewer3D.web.tsx` iframe). *(Browser: `ready` in 139–381 ms; evidence `viewer-front-v9.png`, `viewer-f2-crop.png`)*
- [ ] T5.4 Device gate. **Accept:** ≥ 45 fps, first frame ≤ 2.5 s, screenshot saved.

## Phase C — Assets and design transfer
- [ ] T6.1–T6.2 Female mannequin, shape keys, hair, garments. **Accept:** no clipping at all 4 shapes.
- [ ] T6.3 Garment config and UV maths. **Accept:** unit tests for fit, cover, mirror, sample and tile.
- [ ] T6.4 Compositing. **Accept:** a checked shirt shows its checks on the front, back and sleeves; the cross-fade takes ≤ 300 ms.
- [ ] T6.5 Shorts and modesty. **Accept:** 8-angle screenshots per mannequin, nothing private visible.

## Phase D — Screens
- [~] T7.1–T7.4 *(2026-11-26: `app/wardrobe-3d.tsx` (shirts/pants, colour try-on, save look with screenshot thumbnail, screenshot share, Front/Side/Back), Outfit details in 3D, 2D fallback on error/timeout. Assets are bundled in the APK for now (`scripts/gen-wardrobe3d.py`), not downloaded — hosting is a later step.)*

## Phase E — Extras
- [x] T8.1 Back photo (optional, same cut-out pipeline) and Front/Back flip on item details; the viewer uses it for the back region.
- [x] T8.2 Rack view (Grid | Rack) with rail draw-in, staggered drop, velocity swing ±4°, spring settle; reduce motion disables it.
- [x] T8.3 Money saved (`savings.ts` + test; card on Home and Insights; Didn't-buy form with optional look; entries list with delete).

## Phase F — Release
- [ ] T9.1–T9.2 Browser and device tests; APK; the owner's hosting and deploy.

## Notes and deviations log
- 2026-11-26 — **Owner decision:** only Male A for now; Male 2, Female and Female 2 show "Coming soon". T-shirt, polo, kurta, shorts and shalwar are drawn on the shirt or trousers shape until their own renders exist (noted in the UI).
- 2026-11-26 — Quality pass after owner feedback ("pixels bad", "clothes look fake"): antialiased plate/gshade compositing (no jagged edges or halos), 1080×1620 renders, garment normal/AO + Poly Haven cotton weave in the shade pass, Standard view transform for the shade pass with a per-angle `shadeRef` (folds were crushed by AgX), sleeve UV re-projected and fabric tiles sized from the photo's real scale, shoe tops masked (they poked through the trousers).
- 2026-11-26 — Incident: draining an old render queue left pass materials applied and the file was saved; restored from `male-a.blend1`. `render_angles` now restores materials and colour settings in a `finally` block.
- 2026-11-26 — **Revision 2.1 (W13):** the owner wants the mannequin to look exactly like the concept image, so the approach is now pre-rendered photoreal models (Blender Cycles) with UV and shading passes. The phone applies the student's design per pixel, with a 24-angle turntable and 4 ready models. Phase B gate: the owner approves the look of the male A test render.
- 2026-11-17 — v1 is local-first, uses an SVG model, and puts its AI actions in `mobile-ai-planner` (plan §1).
- 2026-11-26 — The owner chose a **3D mannequin with texture-only design transfer** (W3 and W9 revised), **Money saved** from "Didn't buy" (W7 revised), and modest shorts (W11). Repositories studied: techniques only, no code or models (W10). Groq cannot edit images, so it is used only for tags and the stylist (W12).
