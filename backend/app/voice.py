"""Transient local dictation and interruptible read-aloud. No audio persistence."""

import asyncio
import os
import wave
from io import BytesIO
from pathlib import Path
from threading import Event

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import Field
from starlette.concurrency import run_in_threadpool

from .auth import CurrentUser
from .narration import run, speech
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/voice", tags=["Offline voice"])
LIMIT = 48_000 * 2 * 45 + 1024


class Utterance(Input):
    text: str = Field(min_length=1, max_length=3000)


def clean_wav(data):
    try:
        with wave.open(BytesIO(data), "rb") as stream:
            rate, frames = stream.getframerate(), stream.getnframes()
            if (stream.getsampwidth() != 2 or stream.getnchannels() != 1
                    or rate not in (16000, 22050, 24000, 44100, 48000)
                    or not rate // 5 <= frames <= rate * 45):
                raise ValueError
            pcm = stream.readframes(frames)
            if len(pcm) != frames * 2:
                raise ValueError
    except (EOFError, ValueError, wave.Error):
        raise HTTPException(422, "Record 0.2 to 45 seconds of mono PCM speech.") from None
    buffer = BytesIO()
    with wave.open(buffer, "wb") as output:
        output.setparams((1, 2, rate, 0, "NONE", ""))
        output.writeframes(pcm)
    return buffer.getvalue()


def recognize(data, cancel):
    if os.name != "nt":
        raise HTTPException(503, "Offline English recognition needs Windows desktop speech.")
    shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    script = Path(__file__).with_name("recognize.ps1")
    try:
        text = run([str(shell), "-NoProfile", "-NonInteractive", "-File", str(script)],
                   script.parent, cancel, data, timeout=55).decode("utf8").strip()
    except HTTPException as error:
        if error.status_code == 409:
            raise
        raise HTTPException(503, "Local English recognition unavailable. Type your response instead.") from None
    if not text:
        raise HTTPException(422, "No words recognized. Record again or type your response.")
    return {"text":text}


def synthesize(text, cancel):
    return speech({"mode":"reply", "text":text}, Path(__file__).parent, cancel)


async def local(request, function, data):
    if not heavy_slot.acquire(blocking=False):
        raise HTTPException(409, "Another local task is active. Please retry shortly.")
    cancel = Event()
    task = asyncio.create_task(run_in_threadpool(function, data, cancel))
    try:
        while not task.done():
            if await request.is_disconnected():
                cancel.set()
            await asyncio.wait([task], timeout=.25)
        return await task
    finally:
        cancel.set()
        if task.done():
            heavy_slot.release()
        else:
            task.add_done_callback(lambda done: heavy_slot.release())


@router.post("/listen")
async def listen(request: Request, _user: CurrentUser):
    if request.headers.get("content-type", "").split(";")[0] != "audio/wav":
        raise HTTPException(415, "Use a short WAV recording.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > LIMIT:
            raise HTTPException(413, "Record up to 45 seconds at a time.")
        data.extend(chunk)
    return await local(request, recognize, clean_wav(data))


@router.post("/speak")
async def speak(data: Utterance, request: Request, _user: CurrentUser):
    if not data.text.strip():
        raise HTTPException(422, "Choose text to read aloud.")
    sound = await local(request, synthesize, data.text)
    return Response(sound, media_type="audio/wav")
