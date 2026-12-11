# StudyPilot — Wardrobe (product spec)

**Created:** 2026-11-17 · **Updated:** 2026-11-26 (3D mannequin with design transfer, rack, Money saved)
**Status:**
- v1 (2D) is built and installed on the device; device checks are pending.
- v2 (3D) is specified in [requirements.md](requirements.md) and [design.md](design.md); it is not built.

## 1. What it is
A private digital wardrobe inside StudyPilot, opened from the "Open wardrobe" card on Overview.
- Students photograph their clothes, and the background is removed on the phone.
- AI suggests tags, and the student confirms them.
- The student sees outfits on a mannequin wearing **their clothes' real designs**, gets outfit ideas from clothes they own, and tracks what they wear and what they saved.

## 2. Versions
| Version | Contents | State |
|---|---|---|
| **v1** | Add (camera or gallery, ML Kit cut-out, review), AI tags (Groq vision), grid with search and filters, 2D SVG model with scene, design transfer onto the 2D shirt, trousers and jacket, outfit details, AI stylist with a rule fallback, colour check, insights with cost per wear | Built 2026-11-17 (design transfer 2026-11-26) |
| **v2** | 3D mannequin (male and female, body variants, height, skin, hair) with 3D garments whose **texture** comes from the student's photos (front, back, sleeves); viewer with rotate, views, screenshot and saved looks; shorts with skin legs and a modest base layer; back photo; rack view; outfit swap; **Money saved** ("Didn't buy") | Specified 2026-11-26 |
| Later | Cloud sync of the wardrobe, compare outfits, iOS polish | — |

## 3. Key decisions
| # | Decision | Date |
|---|---|---|
| W1 | Wardrobe lives inside StudyPilot; entry from Overview | 2026-11-17 |
| W2 | Background removal on the phone (ML Kit), with a crop fallback | 2026-11-17 |
| W3 | ~~No 3D~~ **Revised:** a 3D mannequin with texture-only design transfer, and a 2D fallback | 2026-11-26 |
| W4 | No weather | 2026-11-17 |
| W5 | Default white shirt and black trousers on male and female | 2026-11-17 |
| W6 | Scores are computed by rules; AI only chooses and explains | 2026-11-17 |
| W7 | ~~No money saved~~ **Revised:** Money saved comes only from the student's "Didn't buy" entries; cost per wear comes from prices they enter | 2026-11-26 |
| W9 | **No AI try-on and no dressing.** Only the garment's texture changes | 2026-11-26 |
| W10 | No code or 3D models are copied from the researched repositories (no licence); techniques only. The assets are made in Blender | 2026-11-26 |
| W11 | Mannequins always have a modest base layer; shorts show skin legs only | 2026-11-26 |
| W12 | Groq is used only for tags and the stylist (it cannot edit images) | 2026-11-26 |
| W13 | **Photoreal pre-rendered mannequin:** 4 ready models (2 male, 2 female) rendered in Blender Cycles with UV and shading passes; the phone applies the student's design through the UV pass; a 24-angle turntable. Replaces the live three.js mannequin | 2026-11-26 |

## 4. Research summary (2026-11-18 to 2026-11-26)
| Source | Taken | Not taken |
|---|---|---|
| Hale video (GSAP site) | Rack, hanger swing, front/back flip, outfit cross-fade | AI-generated photos of a person in each outfit (cost, privacy) |
| 3D-Clothing-Configurator | A photo painted onto a 3D garment as a texture or decal; eased colour changes | Code and `shirt.glb` (no licence); logo and text editors |
| 3D_Clothes_Project | A per-garment **UV region config** (front, back, sleeves); adding garment types by config | Code and models (no licence); fal.ai print generation |
| Smart-Virtual-Wardrobe | — | Try-on on a photo of the user through public demos (reliability, privacy, licences) |
| Colab outfit model (Random Forest + MediaPipe) | — | Category-only predictions and webcam body scanning |

## 5. Success criteria
- A checked shirt photographed front and back appears on the 3D mannequin with its checks, and its back from behind, in under 1 s.
- Everything except AI tagging and the AI stylist works in airplane mode.
- Money saved never shows a number the student did not enter.
