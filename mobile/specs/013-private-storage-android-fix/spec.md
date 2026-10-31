# 013 — Fix Android crash reading encrypted private notes

## Problem

On Android, opening a saved private note throws:

```
[fromCombined] Cannot convert '<base64 string>' to a Kotlin type.
Value is a string, expected an Object
```

Users see the UI banner: *"Saved notes could not be opened. Stored data has not been changed. Restart to retry."*

Root cause: `mobile/src/features/writing/private-storage.ts:17` calls
`AESSealedData.fromCombined(raw)` where `raw` is a base64 string loaded
from `AsyncStorage`. The expo-crypto Android binding
(`AesCryptoModule.kt`) expects `ByteArray`, not a JS string, so the
JSI bridge throws before decryption runs.

Stored data is not corrupted — only the read path fails.

## Goal

Decode the stored base64 payload to `Uint8Array` before handing it to
`AESSealedData.fromCombined`, so the Android native binding accepts it
and existing notes become readable again without re-encryption.

## Non-goals

- No change to the storage format on disk (still base64 string in
  `AsyncStorage`).
- No key rotation or re-encryption of existing notes.
- No change to the write path format (`combined('base64')`).
- No change to the legacy plaintext fallback (`legacyPrivateText`).

## Approach

1. Add a small `base64ToBytes(b64: string): Uint8Array` helper (inline,
   no new dep) using `global.atob` which React Native provides.
2. In `readPrivate`, replace `AESSealedData.fromCombined(raw)` with
   `AESSealedData.fromCombined(base64ToBytes(raw))`.
3. Keep everything else identical: legacy-fallback check still runs
   first, key loading unchanged, write path unchanged.

## Acceptance

- Reading a note previously saved by `writePrivate` succeeds on
  Android (no `Cannot convert` crash).
- iOS behavior unchanged — passing `Uint8Array` is already accepted by
  the type (`BinaryInput = string | Uint8Array | ArrayBuffer`).
- Legacy plaintext notes still open via the existing fallback.
- No change to any file other than `private-storage.ts`.
