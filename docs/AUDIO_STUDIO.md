# Audio Studio

Use a Windows desktop installation with System.Speech voices. Optional audio dependencies are pinned separately so the summarizer remains usable without an encoder. In the backend directory run the following command once to install the FFmpeg wheel in the existing environment.

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements-audio.txt
```

The tested Windows wheel for imageio-ffmpeg 0.8.2 is approximately 39 MB and includes an FFmpeg build with libmp3lame. The app checks the wheel locally. It does not fetch weights, install voice packs, send text to speech services or search remote URLs. Review the [license register](DEPENDENCY_LICENSES.md) before distributing a build.

## Create and play

1. Add prose or slides to a notebook. Check OCR text before generating speech. Choose Audio Studio and select files. Whole-file narration creates one chapter per file. Chapter mode additionally uses Markdown headings and slide or page references.
2. Choose a script type and an optional time target. Quick, detailed and lecture modes rank extracts and retain approximately 25%, 65% and 85% of eligible sentences respectively. Lecture mode introduces definitions. Viva mode asks about a source term and quotes a reference answer. Weak topic mode looks for the latest errors or an available estimate below 60% within those sources. Podcast mode uses a host question and an extractive response. Two distinct installed voices are required. Language choices depend on installed voices. Technical terms, acronyms and Roman Urdu pronunciations can be adjusted manually. No Urdu pronunciation quality claim has been established.
3. Review the script and open its references. Choose chapters, edit wording, set the rate and pause, and enter optional case-sensitive pronunciation substitutions. A user edit is marked in the saved transcript. Substitutions affect speech only. Targets assume 145 words per minute. The displayed estimate adjusts for rate and pause, and the saved duration comes from decoding the MP3.
4. Explicitly authorize local retention and select Generate and save MP3. The speech helper receives plain text over standard input. It writes numbered PCM WAV segments to an isolated temporary folder. The API measures spans from actual sample counts including pauses. FFmpeg applies loudness normalization and encodes mono MP3 at 24 kHz, 64 kbps. Each track is decoded and compared with its intended duration. The waveform uses peaks sampled from the decoded recording.
5. Use the native media controls, transcript lines, chapter buttons, ten-second skips and playback speeds. The player can continue while changing dashboard tabs. Background playback also depends on browser and OS policies. Playback position saves on pause, seek and periodic progress. Recordings reopen in My Library and Audio Studio. Rename, delete, download the full MP3 or a chapter, or export a timed transcript as TXT, DOCX or PDF.

## Scope, failure and erasure

The local API bounds a draft to 12 files, 250,000 source characters, 3,000 candidate sentences, 500 spoken segments and 12 chapters. Full narration supports 8,700 words. The final script is limited to 65,000 spoken characters, 10,000 words, 100,000 transcript characters and one hour. Split larger sources. A short file can finish well before its target. The app never pads missing content.

A single heavy task occupies the renderer. A cancellation request can stop a pending render and prevent committing the recording. The temporary directory is removed on normal completion and handled errors. A forced process or machine shutdown can leave temporary files. Scripts, timings, playback metadata and MP3 tracks are stored under the notebook owner in SQLite revision 9. A recording and its chapters commit together. Source moves, deletion or replacement invalidate dependent recordings. Previously downloaded files and separately retained backups are independent.

Use backend/tests/test_audio.py and frontend/e2e/audio.spec.ts. The integration tests require a compatible Windows installation with the optional FFmpeg wheel and two English voices. The byte-range fixture uses short synthetic bytes for API isolation. Separate integration tests render and decode actual speech.
