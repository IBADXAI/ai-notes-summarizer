"""Bounded offline Windows synthesis and FFmpeg encoding. Never open a user URL."""

import json
import os
import subprocess
import wave
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from time import monotonic

from fastapi import HTTPException

SAMPLE_RATE = 22050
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


def encode(folder, source, cancel):
    args = [encoder(), "-nostdin", "-hide_banner", "-v", "error", "-threads", "1",
            "-protocol_whitelist", "file,pipe"]
    name = "summary.mp3"
    run([*args, "-i", source, "-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ar", "24000",
         "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", "-y", name], folder, cancel)
    # Decode every resulting MP3. Sample count measures audible duration, excluding codec padding.
    pcm = run([*args, "-i", name, "-ac", "1", "-ar", "1000", "-f", "s16le", "pipe:1"], folder, cancel)
    if not pcm:
        raise HTTPException(503, "The encoder produced no decodable audio.")
    samples = memoryview(pcm).cast("h")
    if not any(samples):
        raise HTTPException(503, "The local voice returned silence.")
    return (folder / name).read_bytes(), len(samples) / 1000


def render(text, voice, cancel):
    """Synthesize one saved summary and verify the decoded duration before sending it."""
    with TemporaryDirectory(prefix="nukta-audio-") as temp:
        folder = Path(temp)
        speech(dict(mode="render", text=text, voice=voice), folder, cancel)
        try:
            with wave.open(str(folder / "summary.wav"), "rb") as audio:
                if audio.getparams()[:3] != (1, 2, SAMPLE_RATE) or not audio.getnframes():
                    raise HTTPException(503, "The local voice returned an unsupported stream.")
                expected = audio.getnframes() / SAMPLE_RATE
        except (OSError, wave.Error, EOFError):
            raise HTTPException(503, "The local voice could not produce a readable recording.") from None
        mp3, seconds = encode(folder, "summary.wav", cancel)
        if abs(seconds - expected) > 0.1:
            raise HTTPException(503, "Audio duration verification failed.")
        return mp3
