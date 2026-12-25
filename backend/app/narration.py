"""Bounded offline Windows synthesis and FFmpeg encoding. Never open a user URL."""

import json
import os
import re
import subprocess
import wave
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from time import monotonic

from fastapi import HTTPException

SAMPLE_RATE = 22050
MAX_SECONDS = 3600
FLAGS = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def run(args, folder, cancel, payload=None, timeout=120):
    if cancel.is_set():
        raise HTTPException(409, "Rendering cancelled.")
    try:
        with subprocess.Popen(args, cwd=folder, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, creationflags=FLAGS) as process:
            try:
                end = monotonic() + timeout
                while True:
                    try:
                        out, _ = process.communicate(input=payload, timeout=0.5)
                        break
                    except subprocess.TimeoutExpired:
                        payload = None
                        if cancel.is_set():
                            raise HTTPException(409, "Rendering cancelled.")
                        if monotonic() >= end:
                            raise HTTPException(503, "The local renderer timed out. Shorten the script.")
            finally:
                if process.poll() is None:
                    process.kill()
                    process.communicate()
            if process.returncode:
                raise HTTPException(503, "The installed voice or encoder failed. Check local audio support.")
            return out
    except OSError:
        raise HTTPException(503, "The local speech engine or encoder is missing.") from None


def speech(job, folder, cancel):
    if os.name != "nt":
        raise HTTPException(503, "This speech adapter requires Windows desktop voices.")
    shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    return run([str(shell), "-NoProfile", "-NonInteractive", "-File",
                str(Path(__file__).with_name("speech.ps1"))], folder, cancel,
               json.dumps(job, ensure_ascii=False).encode("utf8"), timeout=300)


@lru_cache(maxsize=1)
def installed():
    with TemporaryDirectory(prefix="nukta-voices-") as folder:
        return json.loads(speech({"mode":"list"}, folder, Event()))


@lru_cache(maxsize=1)
def encoder():
    try:
        import imageio_ffmpeg
        # Restrict discovery to the installed wheel. Never search a document folder or fetch binaries.
        binaries = Path(imageio_ffmpeg.__file__).parent / "binaries"
        binary = next(binaries.glob("ffmpeg*.exe"))
        result = run([str(binary), "-hide_banner", "-encoders"], binaries, Event(), timeout=15)
        if b"libmp3lame" in result:
            return str(binary)
    except (ImportError, StopIteration):
        pass
    raise HTTPException(503, "Install the optional Windows audio requirements with MP3 support.")


def encode(folder, source, cancel, offset=0, length=None):
    args = [encoder(), "-nostdin", "-hide_banner", "-v", "error", "-threads", "1",
            "-protocol_whitelist", "file,pipe"]
    stem = "complete" if length is None else "chapter"
    extra = [] if length is None else ["-ss", str(offset), "-t", str(length)]
    name = stem + ".mp3"
    run([*args, *extra, "-i", source, "-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ar", "24000",
         "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", "-y", name], folder, cancel)
    # Decode every resulting MP3. Sample count measures audible duration, excluding codec padding.
    pcm = run([*args, "-i", name, "-ac", "1", "-ar", "1000", "-f", "s16le", "pipe:1"], folder, cancel)
    if not pcm:
        raise HTTPException(503, "The encoder produced no decodable audio.")
    samples = memoryview(pcm).cast("h")
    width = max(1, (len(samples) + 199) // 200)
    peaks = [round(max(map(abs, samples[i:i + width])) / 32768, 4)
             for i in range(0, len(samples), width)]
    if not any(peaks):
        raise HTTPException(503, "The local voice returned silence.")
    return (folder / name).read_bytes(), len(samples) / 1000, peaks


def pronunciation(text, replacements):
    if not replacements:
        return text
    terms = sorted(replacements, key=len, reverse=True)
    pattern = r"(?<!\w)(" + "|".join(map(re.escape, terms)) + r")(?!\w)"
    return re.sub(pattern, lambda match: replacements[match[0]], text)


def render(segments, rate, pause_ms, replacements, cancel):
    encoder()
    names = {voice["name"] for voice in installed()}
    if any(s["voice"] not in names for s in segments):
        raise HTTPException(422, "Choose an installed desktop voice.")
    spoken = [{"text":pronunciation(s["text"], replacements), "voice":s["voice"]} for s in segments]
    if sum(len(s["text"]) for s in spoken) > 65_000 or sum(len(s["text"].split()) for s in spoken) > 10000:
        raise HTTPException(413, "Shorten the spoken script to 10,000 words and 65,000 characters.")
    with TemporaryDirectory(prefix="nukta-audio-") as temp:
        folder = Path(temp)
        speech(dict(mode="render", segments=spoken, rate=rate), folder, cancel)
        chapters, timeline = [], []
        pause = bytes(2 * (SAMPLE_RATE * pause_ms // 1000))
        with wave.open(str(folder / "combined.wav"), "wb") as output:
            output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", ""))
            for index, segment in enumerate(segments):
                start = output.tell() / SAMPLE_RATE
                if not chapters or chapters[-1]["title"] != segment["chapter"]:
                    chapters.append(dict(title=segment["chapter"], start=start))
                with wave.open(str(folder / f"{index}.wav"), "rb") as audio:
                    if audio.getparams()[:3] != (1, 2, SAMPLE_RATE) or not audio.getnframes():
                        raise HTTPException(503, "A local voice returned an unsupported stream.")
                    output.writeframes(audio.readframes(audio.getnframes()))
                output.writeframes(pause)
                end = output.tell() / SAMPLE_RATE
                if end > MAX_SECONDS:
                    raise HTTPException(413, "Recording exceeds one hour. Reduce the script or increase the rate.")
                timeline.append({**segment, "start":round(start, 4), "end":round(end, 4)})
        full, seconds, peaks = encode(folder, "combined.wav", cancel)
        tracks = [full]
        if abs(seconds - end) > 0.1:
            raise HTTPException(503, "Audio length differs from the transcript. Rendering stopped.")
        for index, chapter in enumerate(chapters):
            start = chapter["start"]
            stop = chapters[index+1]["start"] if index+1 < len(chapters) else end
            if len(chapters) == 1:
                chapter.update(track=0, duration=seconds, size=len(full))
                break
            part, length, _ = encode(folder, "combined.wav", cancel, start, stop-start)
            if abs(length - (stop-start)) > 0.1:
                raise HTTPException(503, "Chapter verification failed.")
            chapter.update(track=len(tracks), duration=length, size=len(part))
            tracks.append(part)
        return dict(duration=seconds, size=len(full), peaks=peaks, timeline=timeline,
                    chapters=chapters), tracks
