# Phase 3 — Voice input and spoken replies

Status: specified, not implemented. Requirement prefix: AIP3. Depends on the shared execution and conversation contracts in Phases 1–2. Voice is another input mode for the same assistant, not a separate planner or a separate source of saved records.

## User journey

1. The student taps the microphone beside the composer. The first use explains that recording is sent for transcription and that finishing a clear instruction sends it to the planner, then requests OS/browser microphone permission.
2. The app displays an unmistakable recording state, elapsed time, Stop and send, and Discard. Recording never starts merely because the route opens.
3. The student says: “Add Physics every Monday from ten to eleven in the morning, room two oh four.” Stop and send finalizes one recording. The visible final transcript becomes one conversation turn and is submitted automatically without a routine form or approval step.
4. The assistant either asks for essential clarification or saves through the same trusted transaction as typed chat. “Ten to eleven” without AM/PM context is clarified; the model does not invent the missing detail.
5. The transcript and canonical receipt remain readable. When spoken replies are enabled, the assistant reads its question or a concise, factual save receipt. The student can answer with another recording or by typing.

## Capture and submission requirements

| ID | Requirement |
|---|---|
| AIP3-01 | Use explicit push-to-talk controls: tap to start, tap Stop and send to finish. No background microphone, always-listening mode, wake word, or automatic microphone restart after an assistant reply. |
| AIP3-02 | Provide microphone permission states for undetermined, allowed, denied, restricted, unavailable, and device-in-use. A denial leaves typed chat usable and explains how to enable microphone access. Never repeatedly trigger a dismissed permission prompt. |
| AIP3-03 | Keep an accessible recording indicator and timer visible. Adopt a 60-second limit and 10 MB upload ceiling per utterance. Reaching the duration cap stops capture and asks whether to send the captured recording or discard/re-record; do not execute an instruction that may have been cut off. Oversized uploads are rejected before transcription. |
| AIP3-04 | Discard deletes the unsent recording and creates no planner turn. Backgrounding, screen locking, route departure, microphone interruption, or an incoming call stops capture and does not auto-submit the interrupted audio. On return, explain the interruption and offer re-record or type. |
| AIP3-05 | During recording/transcription, disable competing sends and overlapping recordings. Do not silently append speech to a nonempty typed draft: ask whether to send the draft first or replace it before starting capture. Keep the draft until the choice is resolved. |
| AIP3-06 | Upload over authenticated transport through the backend; no provider secret in the app. Validate actual media type/container, byte count, decoded duration, and account ownership. Restrict to formats supported by the chosen capture/transcription adapters. No arbitrary remote audio URL fetching. |
| AIP3-07 | Show Transcribing before Planning. Partial/interim transcripts are display-only and must never trigger domain actions. Only one final transcript per recording may enter the planner. Empty/no-speech output, refusal, or failed transcription produces no planner request. |
| AIP3-08 | Carry a stable voice-request ID through upload, transcription, final turn, and operation receipt. Retry transcription/planning by that ID, checking existing status first. Switching input modes, a delayed response, double tap, or network reconnect cannot save the same utterance twice. |
| AIP3-09 | Show the final transcript verbatim as recognized, with a voice-source label. Do not silently rewrite the displayed transcript to match a later interpretation. Normalized dates/times appear separately in the pending summary or receipt. |
| AIP3-10 | Permit correction in chat or voice. Before commit, a correction supersedes the pending plan revision. During uncertain save status, reconcile before applying a correction. After commit, correction is a new scoped update or eligible Undo, never an invisible edit of the old receipt. |

## Speech interpretation and ambiguity

**AIP3-11:** The initial release supports English typed and spoken instructions, including course names spoken within English sentences. This is a release commitment to be tested, not a claim that other languages cannot work. Unsupported-language detection returns an honest request to use a supported language or type the instruction; do not present untested multilingual support as complete. A later language expansion needs its own locale-specific date/number evaluations.

**AIP3-12:** Treat course names, dates, weekdays, numbers, room codes, negation, duration, and change scope as critical slots. Where the provider exposes uncertainty/alternatives or the transcript conflicts with canonical context, ask a targeted question: “Did you mean room 204 or 240?” Unknown confidence metadata is not proof of accuracy. Do not invent a universal confidence threshold across providers. Record the chosen adapter's supported signals and test their handling.

**AIP3-13:** Apply deterministic ambiguity checks even when the transcript is fluent: “fourteen/fourty,” “two oh four,” “B two zero four,” “Tuesday/Thursday,” “don't move,” and AM/PM omissions have explicit evaluation cases. Uncertain critical values do not auto-save. A fully recognized, unambiguous instruction uses the normal automatic-save path without a mandatory transcript approval screen.

**AIP3-14:** User self-corrections within an utterance, such as “ten—sorry, eleven AM,” should resolve to the final explicit correction. If the intended final value is unclear, ask. Background speech and assistant playback are never intentionally interpreted as separate instructions. The capture UI must warn if it cannot isolate intelligible speech rather than pretending to identify speakers reliably.

## Spoken replies

**AIP3-15:** Provide an explicit Spoken replies toggle, initially off, persisted per device/account. Turning it on reads subsequent assistant clarification questions and short result summaries. The first voice use may offer this toggle, but it is not a prerequisite for recording. All spoken content also exists as accessible visible text.

**AIP3-16:** Synthesize only validated assistant questions or server-grounded receipts. Never read generated “saved” copy before the canonical commit. A save summary includes the key course/item, date/time, and room where relevant; a large batch gets a count and instruction to review the visible receipt. Detailed personal content is not spoken automatically when the app is backgrounded or the device is locked.

**AIP3-17:** Offer Stop playback and Replay. Starting a new recording stops playback first; recording and speech playback must not feed into each other. Handle headphones/Bluetooth route changes and interruptions without automatically switching private speech to a speaker. Playback errors leave the text reply and saved data intact; never retry a mutation to retry speech output.

## Privacy, platform limits, and verification

**AIP3-18:** The supplied design includes replayable voice messages, so submitted audio is retained privately with its conversation for up to 30 days, or until the user clears the conversation/deletes the account, whichever occurs first. This explicitly replaces the earlier transient-only recording policy. Explain recording retention before first microphone use. Delete local capture files after successful upload, discard, or terminal failure, with startup cleanup for crash leftovers; unsubmitted/failed server temporary uploads expire within one hour. Retained message audio uses private owner-scoped storage and short-lived authorized playback, never public URLs. Do not put audio in analytics, crash reports, or ordinary logs. Disclose external provider retention separately.

**AIP3-19:** Choose capture and playback libraries only after consulting the installed Expo SDK 57 documentation. Document any native config/plugin changes and development-build requirements. Do not assume Expo Go represents production microphone, interruption, or audio-routing behavior. On Expo web, test HTTPS/localhost secure contexts and permission/capability detection; unsupported browsers keep typed chat fully available.

**AIP3-20:** Voice must pass real-device iOS/Android capture, permission-denial, interruption, background, audio-route, and cleanup tests, plus browser support tests. Recorded fixture tests cover quiet speech, accents, moderate noise, silence, cut-off utterances, ambiguous numbers, and spoken corrections. No real-provider recording or paid evaluation is performed merely by writing this specification.

A release may expose typed chat to an internal test group earlier, but it cannot claim the requested chat-and-voice feature is complete until voice acceptance passes.

## Reference voice-message presentation

**AIP3-21:** Match the mint voice bubble in the reference with a dark teal Play/Pause control, measured waveform, actual recording duration (for example `0:12`), “Voice message” label, readable final transcript, and actual timestamp. While playing, expose elapsed time and accessible playback state. If waveform extraction is unavailable, show a simple progress indicator rather than random decorative bars. While transcription is pending, show that state in the transcript area; no final transcript means no planner execution.

**AIP3-22:** Voice-message playback and assistant spoken replies are independent. Playing the student's recording never submits it again or enables the microphone. Only one audio source plays at a time; starting another message, an assistant replay, or a recording stops the current playback. Tab navigation/backgrounding stops playback, and returning does not autoplay. Playback failure or expired media leaves the transcript and saved receipt usable, with a clear “Audio unavailable” state.

**AIP3-23:** The composer microphone uses the reference's amber accent and an accessible “Record instruction” label. Recording replaces its idle treatment with a visible timer and Stop and send/Discard controls; the separate text Send control cannot submit simultaneously. The bottom navigation's sparkle AI button only navigates and is never a second microphone control. Retest recording interruption when switching any bottom tab.
