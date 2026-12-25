# Offline voice dialogue

Ask Nukta and practice viva offer voice entry and local read-aloud. Text entry remains available throughout. The Windows adapter requires a local English System.Speech recognizer with dictation support. It does not call a browser transcription service or require an online account. Read-aloud uses an installed desktop voice. No FFmpeg, Whisper weights or audio library record is needed for this feature.

## Recording choices

- Select the notebook material or start a viva. Start recording requests microphone permission. Speak after the indicator appears. Hold to talk also works with Space or Enter. Release to finish. On a new browser profile, use Start recording for the first permission prompt.
- Recording stops at 45 seconds. In hands-free mode the Web Audio worklet also stops after 1.8 seconds of quiet following detected sound. Its level threshold is a simple energy heuristic. Background noise can prevent automatic stopping. The manual stop and cancel controls remain available.
- Cancellation during capture stops tracks and drops the buffered samples. Hiding the page during capture discards the take. A stopped take goes to the local API as a bounded mono PCM stream. Recognition is transient. Check the text, edit it and choose Use transcript to place it in the response field. Submit the question or answer separately.
- Download recording explicitly saves a WAV through the browser. Delete recording releases the in-memory recording and draft transcript. It cannot remove files already downloaded. The application does not create an audio library item or server-side file for dictation. Questions and viva answers that are submitted follow their respective history policies.
- Listen to an answer or viva question, then pause, resume, mute or stop the local speech. The answer reader speaks the quoted passages. Listen to reference reads the supporting viva excerpt. Long read-aloud requests are limited to 3,000 characters.

## Evidence and limits

The speech API requires authentication, enforces PCM limits before recognition and shares the heavy-task slot with synthesis and model generation. The PowerShell adapter receives bytes via standard input and binds the recognizer only to an in-memory stream. A missing recognizer, permission denial or silence keeps typing available.

The automated microphone substitute passes synthetic offline speech through a Web Audio stream. The real Windows dictation test checks a known English phrase, including the end of a finite stream. The test gives no estimate of accuracy for live users, accents or other languages. Physical microphone quality, background noise and different Windows installations remain unverified. See backend/tests/test_voice.py and frontend/e2e/voice.spec.ts.
