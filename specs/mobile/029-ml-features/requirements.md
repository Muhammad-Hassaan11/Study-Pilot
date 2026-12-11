# 029 Machine learning features: training, adding and deploying

This spec adds machine learning to Kaivo in small phases. Each phase ships on its own.

Only one custom model is trained: the Hisaab category model. Everything else uses ready-made models (Google ML Kit, Android Activity Recognition, the Groq model already in use) or simple statistics on the student's own data.

## Where things run

| Layer | Runs on | Used for | Deploy |
|---|---|---|---|
| On-device | The phone, inside the APK | Hisaab category, offline text scan, activity detection, estimates, timing | Ships with the app build |
| Server | Supabase Edge Functions calling Groq | Photo import fallback, AI Planner (existing) | `supabase functions deploy`, run by the user |
| Training | Developer laptop or Google Colab | Training the Hisaab model | Output file committed to the repo |

There is no GPU server. Supabase stays the only backend.

## Rules for all ML features

- **REQ-ML-001** Every ML feature is a **suggestion**. The student sees it and can change it, and nothing is saved without the student's action. A wrong prediction never edits data on its own.
- **REQ-ML-002** **Privacy:**
  - Personal data (Hisaab entries, journal text, activity data, usage times) is processed on the device.
  - None of it is sent to a server or used for training without explicit opt-in.
  - Journal text is never sent to any server for ML.
- **REQ-ML-003** **Fallback:** if a model fails to load or the device is unsupported, the feature behaves exactly as before. There are no crashes and no blocking errors.
- **REQ-ML-004** **Off switch:** Settings → "Smart suggestions" has one toggle per feature. All are on by default, except mood insights, which is off until the student turns it on.
- **REQ-ML-005** **Size budget:** all bundled models together add at most 15 MB to the arm64 APK.
- **REQ-ML-006** **Speed:** an on-device prediction takes at most 50 ms on a Pixel 7. It never runs on the render path.
- **REQ-ML-007** Prediction logic sits behind a pure TypeScript interface, so tests run in Node without native modules:

  ```ts
  predict(input) => { label, confidence }
  ```

## Phase 1: Hisaab auto-category (no training yet)

- **REQ-HC-001** While the student types an expense title, Kaivo suggests a category chip ("Food?"). Tapping it applies the category.
- **REQ-HC-002** Method: nearest match against the student's own past expenses (normalised title tokens, plus a weighted match on amount range). This needs no model file.
- **REQ-HC-003** A starter keyword list per category covers new accounts. It includes English and Roman Urdu words, for example `biryani, chai, khana → Food` and `rickshaw, careem, petrol → Transport`.
- **REQ-HC-004** A suggestion is shown only when confidence is at least 0.6. Below that, no chip is shown.
- **REQ-HC-005** Each accepted or corrected suggestion is stored locally, which improves the next match.
- Location: `mobile/src/features/hisaab/suggest.ts`, plus tests.

## Phase 2: train the Hisaab category model

Only when Phase 1 accuracy on new accounts is below 80%.

### Data

- **REQ-TR-001** The training data comes from:
  1. a synthetic dataset generated from the keyword list and templates
  2. public expense or transaction text datasets whose licence allows reuse (record each licence)
  3. user data only from students who opt in, and only as anonymised `title → category` pairs. Amounts, dates and account ids are never included.
- **REQ-TR-002** The dataset lives in `ml/hisaab-category/data/`. It uses train / validation / test splits of 80 / 10 / 10, with the split fixed by a seed.
- **REQ-TR-003** Labels are exactly the Hisaab category ids used in the app.

### Training

- **REQ-TR-010** A Python project lives in `ml/hisaab-category/`:

  | File | Purpose |
  |---|---|
  | `prepare.py` | Builds the dataset |
  | `train.py` | Trains the model |
  | `evaluate.py` | Scores the model on the test split |
  | `export.py` | Converts the model to TFLite |
  | `requirements.txt` | Pinned dependency versions |
  | `README.md` | How to run it |

- **REQ-TR-011** The model is a small text classifier: character n-gram embeddings and a dense layer, built with TensorFlow/Keras. It is exported to **TFLite with int8 quantisation**, and the target size is at most 2 MB.
- **REQ-TR-012** Training runs on a laptop CPU or free Colab in under 30 minutes, with no paid GPU.
- **REQ-TR-013** `evaluate.py` writes `metrics.json` with accuracy, per-class F1 and a confusion matrix. **Acceptance bar:** accuracy of at least 85% on the test split and at least 80% on a Roman Urdu subset.
- **REQ-TR-014** Each export has a version (`hisaab-category-v<N>.tflite`) and a `labels.json` beside it. The version is recorded in `ml/hisaab-category/CHANGELOG.md` together with its metrics.

### Adding the model to the app

- **REQ-TR-020** The model is copied to `mobile/assets/ml/` and loaded with `react-native-fast-tflite`.
  - Confirm the library works with Expo SDK 57 and the new architecture before adding it.
  - Then run `npx expo prebuild -p android`.
- **REQ-TR-021** Tokenisation in the app matches `prepare.py` exactly. A shared test fixture of 50 titles must give the same token ids in Python and TypeScript.
- **REQ-TR-022** Prediction order:
  1. the student's own history (Phase 1) when its confidence is at least 0.8
  2. otherwise the TFLite model
  3. otherwise no suggestion
- **REQ-TR-023** **Rollback:** a new model version only replaces the old one if it beats it on `metrics.json`. The previous file stays in git.

## Phase 3: offline photo scan

- **REQ-OCR-001** Timetable and datesheet import first run Google ML Kit text recognition on the device. The ready-made model needs no training.
- **REQ-OCR-002** The recognised text is parsed locally into the existing exam and timetable schema (`parseExams` and the timetable parser).
- **REQ-OCR-003** If on-device parsing finds fewer than 2 valid rows, or the student taps "Scan with AI", the photo goes to the existing `timetable-import` Edge Function, which stays unchanged.
- **REQ-OCR-004** Offline with no result: show "Couldn't read this photo offline. Connect to the internet to scan with AI."

## Phase 4: activity auto-detect

- **REQ-ACT-001** Activities uses Android's Activity Recognition (Google Play services; no training) to suggest "Looks like you walked 2.1 km. Save it?".
- **REQ-ACT-002** It needs the `ACTIVITY_RECOGNITION` permission, requested only when the student turns the feature on.
- **REQ-ACT-003** Nothing is saved without the student tapping Save.

## Phase 5: personal estimates (statistics, not trained models)

- **REQ-EST-001** **Deadline effort estimate:** the median time between creation and completion of past deadlines of the same kind and course. It is shown as "Usually takes you about 3 days" once at least 3 past samples exist.
- **REQ-EST-002** **Smart reminder time:** the hour at which the student most often opens reminders, over the last 30 days. Kaivo offers it as a suggested reminder time and never changes the student's existing settings.
- **REQ-EST-003** Both use pure functions in `mobile/src/features/insights/`, with unit tests.

## Phase 6: mood insights from the journal (opt-in)

- **REQ-MOOD-001** Off by default. When turned on, mood is computed **on the device only**, using a bundled lexicon or a small TFLite sentiment model (at most 5 MB).
- **REQ-MOOD-002** It shows a weekly trend only, never a score on a single entry. It shows no medical wording and no diagnosis.
- **REQ-MOOD-003** Turning it off deletes all computed mood data.

## Deploy

- **REQ-DEP-001** On-device models ship in the APK. A model update means a new app build.
- **REQ-DEP-002** Server parts use the existing Supabase project and Edge Functions:
  - The user runs `supabase functions deploy`.
  - Keys stay in Supabase secrets only.
- **REQ-DEP-003** Supabase is enough for all phases. A GPU host (Hugging Face, Replicate, Modal) is out of scope. It would only be needed for a large server-side custom model, which no phase requires.

## Acceptance

| ID | Scenario | Expected |
|---|---|---|
| AC-01 | Type "chai with friends" in Hisaab | "Food?" chip appears; tapping it sets the category; nothing is saved without the student's action |
| AC-02 | Model file missing or corrupted | Hisaab works as before, with no suggestions and no crash |
| AC-03 | Datesheet photo, airplane mode | On-device scan fills the review list, or shows the offline message |
| AC-04 | Smart suggestions turned off | No ML runs at all (verified by the perf log) |
| AC-05 | Phase 2 model | `metrics.json` meets REQ-TR-013 and the APK grows by at most 2 MB |
| AC-06 | Journal mood off | No journal text is read by any ML code |
| AC-07 | Gates | `npx tsc --noEmit` is clean, lint shows only the 2 known errors, `npm test` passes, and there are new tests for every predictor and statistic |

## Order of work

1. Phase 1: Hisaab suggest (no model)
2. Phase 5: estimates
3. Phase 3: offline scan
4. Phase 4: activity detect
5. Phase 2: trained model, only if needed
6. Phase 6: mood, opt-in
