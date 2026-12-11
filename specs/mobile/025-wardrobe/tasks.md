# Wardrobe — Tasks

`[P]` marks a task that can run in parallel with the other `[P]` tasks in the same phase. Acceptance checks are in [implementation.md](implementation.md).

## Phase A — v1 (done)
| ID | Task | Files |
|---|---|---|
| T1.1–T1.4 | Model, colours, scoring, insights + tests | `src/features/wardrobe/*.ts`, `tests/wardrobe.test.ts` |
| T1.5 | AI actions `wardrobe-tag` and `wardrobe-recommend` + tests | `backend/.../_shared/wardrobe.ts`, `backend/tests/wardrobe.test.mjs` |
| T2.1 | ML Kit cutout module | `modules/cutout/**` |
| T2.2–T2.4 | Store, photo pipeline, screens, Overview entry | `store.tsx`, `photo.ts`, `app/wardrobe*.tsx`, `entry.tsx` |
| T3.1–T3.2 | SVG model, outfit, colours, stylist | `avatar.tsx`, app screens |
| T3.3 | 2D design transfer (photo clipped into the shirt, trousers and jacket) | `avatar.tsx` |
| T4.1 | Home, insights | `app/wardrobe.tsx`, `app/wardrobe-insights.tsx` |

## Phase B — 3D spike
| ID | Task | Files |
|---|---|---|
| T5.1 | Blender: male A from a CC0 MakeHuman base, with skin, hair and the base layer; white shirt and black trousers with UV layouts; studio lights; a 24-step camera rig | `assets/3d/male-a.blend`, `assets/3d/CREDITS.md` |
| T5.1b | `render_passes.py`: beauty, uv, shade and mask at 24 angles + manifest | `assets/3d/render_passes.py` |
| T5.2 [P] | Viewer spike: WebGL quad shader (beauty, uv, shade), turntable drag, one design applied | `web/viewer3d/*`, `assets/viewer.html` |
| T5.3 [P] | WebView host and bridge (load, wear, ready, error) | `src/features/wardrobe/Viewer3D.tsx` |
| T5.4 | Device gate: fps, first frame, screenshot | `evidence/` |

## Phase C — Assets and design transfer
| ID | Task | Files |
|---|---|---|
| T6.1 | Models male B, female A and female B (photoreal, base layer); renders | `assets/3d/*.blend` |
| T6.2 | Garments: T-shirt, polo, jacket, hoodie, jeans, shorts, sneakers, formal shoes, watch (kurta, shalwar, sandals: S); shape keys; fold maps | `assets/3d/garments.blend` |
| T6.3 [P] | `garment-config.ts` and `uv.ts` (pure) + tests | `src/features/wardrobe/`, `tests/wardrobe-3d.test.ts` |
| T6.4 | Compositing in the viewer (front, back or mirrored, tiled sleeves and legs, collar, fold multiply, cross-fade) | `web/viewer3d/composite.ts` |
| T6.5 | Shorts with skin legs; modesty review from 8 angles | `evidence/` |

## Phase D — Screens
| ID | Task | Files |
|---|---|---|
| T7.1 | 3D Wardrobe screen (rail, sheet, colours, saved looks, save look, screenshot) | `app/wardrobe-3d.tsx` |
| T7.2 | Outfit details in 3D with outfit swipe | `app/wardrobe-outfit.tsx` |
| T7.3 | Asset download, sha256 check, cache, progress, remove; "3D model" setting | `assets3d.ts`, `app/wardrobe-avatar.tsx` |
| T7.4 | 2D fallback triggers (no WebGL, error, slow first frame) | `Viewer3D.tsx` |

## Phase E — Extras
| ID | Task | Files |
|---|---|---|
| T8.1 [P] | Back photo after approval; Front/Back flip on item details | `app/wardrobe-review.tsx`, `app/wardrobe-item.tsx`, `model.ts` |
| T8.2 [P] | Rack view with hanger swing (Reanimated) | `app/wardrobe-items.tsx`, `features/wardrobe/rack.tsx` |
| T8.3 [P] | Money saved: `savings.ts` + tests, the Didn't-buy sheet, the Insights card | `savings.ts`, `app/wardrobe-insights.tsx` |

## Phase F — Release
| ID | Task | Files |
|---|---|---|
| T9.1 | Browser test (WebGL) of the 3D wardrobe; airplane-mode device test | `tests/browser/wardrobe-3d.spec.cjs` |
| T9.2 | APK; the owner hosts the assets and deploys `mobile-ai-planner` | — |
