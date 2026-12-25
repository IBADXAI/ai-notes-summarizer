import { useEffect, useRef, useState } from 'react'
import { Mic, Volume2 } from 'lucide-react'
import { api, request, errorMessage } from './api'
import './voice.css'

const stopEvent = 'nukta-stop-speech'
function interrupt() {
  window.dispatchEvent(new Event(stopEvent))
}

export function ReadAloud({ text, label = 'Read aloud' }: { text: string; label?: string }) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle')
  const [muted, setMuted] = useState(false)
  const [error, setError] = useState('')
  const current = useRef<{ controller: AbortController; audio?: HTMLAudioElement } | undefined>(
    undefined,
  )
  function stop() {
    const player = current.current
    player?.controller.abort()
    if (player?.audio) {
      player.audio.pause()
      URL.revokeObjectURL(player.audio.src)
    }
    current.current = undefined
    setStatus('idle')
    setMuted(false)
  }
  useEffect(() => {
    window.addEventListener(stopEvent, stop)
    return () => {
      window.removeEventListener(stopEvent, stop)
      stop()
    }
  }, [text])
  async function play() {
    interrupt()
    setError('')
    setStatus('loading')
    const controller = new AbortController()
    current.current = { controller }
    try {
      const result = await request('/voice/speak', {
        method: 'POST',
        body: JSON.stringify({ text: text.slice(0, 3000) }),
        signal: controller.signal,
      })
      const wav = await result.blob()
      if (controller.signal.aborted) return
      const audio = new Audio(URL.createObjectURL(wav))
      current.current = { controller, audio }
      audio.onended = stop
      audio.onerror = () => {
        if (!controller.signal.aborted) {
          setError('Local playback failed.')
          stop()
        }
      }
      await audio.play()
      if (!controller.signal.aborted) setStatus('playing')
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(errorMessage(err))
        stop()
      }
    }
  }
  return (
    <div className="voice-tools">
      {status === 'idle' ? (
        <button type="button" className="workspace-action" onClick={play}>
          <Volume2 size={16} />
          {label}
          {text.length > 3000 ? ' · First 3,000 characters' : ''}
        </button>
      ) : (
        <>
          {status === 'loading' ? (
            <span role="status">Preparing speech…</span>
          ) : (
            <>
              <button
                type="button"
                className="workspace-action"
                onClick={() => {
                  const audio = current.current?.audio
                  if (!audio) return
                  if (status === 'playing') {
                    audio.pause()
                    setStatus('paused')
                  } else
                    void audio
                      .play()
                      .then(() => setStatus('playing'))
                      .catch(stop)
                }}
              >
                {status === 'playing' ? 'Pause speech' : 'Resume speech'}
              </button>
              <button
                type="button"
                className="workspace-action"
                onClick={() => {
                  if (current.current?.audio) current.current.audio.muted = !muted
                  setMuted(!muted)
                }}
              >
                {muted ? 'Unmute speech' : 'Mute speech'}
              </button>
            </>
          )}
          <button type="button" className="workspace-action" onClick={stop}>
            Stop speech
          </button>
        </>
      )}
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </div>
  )
}

type Capture = {
  context: AudioContext
  source?: MediaStream
  node?: AudioWorkletNode
  chunks: Float32Array[]
  held: boolean
}
function wave(capture: Capture) {
  const rate = capture.context.sampleRate
  const count = Math.min(
    rate * 45,
    capture.chunks.reduce((n, c) => n + c.length, 0),
  )
  const bytes = new ArrayBuffer(44 + 2 * count)
  const data = new DataView(bytes)
  function ascii(offset: number, text: string) {
    for (const char of text) data.setUint8(offset++, char.charCodeAt(0))
  }
  ascii(0, 'RIFF')
  data.setUint32(4, 36 + count * 2, true)
  ascii(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 1, true)
  data.setUint32(24, rate, true)
  data.setUint32(28, rate * 2, true)
  data.setUint16(32, 2, true)
  data.setUint16(34, 16, true)
  ascii(36, 'data')
  data.setUint32(40, count * 2, true)
  let offset = 44
  for (const chunk of capture.chunks)
    for (const v of chunk) {
      if (offset >= bytes.byteLength) break
      data.setInt16(offset, Math.min(32767, Math.max(-32768, Math.round(v * 32768))), true)
      offset += 2
    }
  return new Blob([bytes], { type: 'audio/wav' })
}
function release(capture: Capture) {
  capture.source?.getTracks().forEach((t) => t.stop())
  capture.node?.disconnect()
  capture.node?.port.close()
  void capture.context.close()
}

export function Dictate({
  apply,
  max,
  disabled,
}: {
  apply: (text: string) => void
  max: number
  disabled: boolean
}) {
  const active = useRef<Capture | null>(null)
  const controller = useRef<AbortController | null>(null)
  const [stage, setStage] = useState<'ready' | 'permission' | 'recording' | 'recognizing'>('ready')
  const [seconds, setSeconds] = useState(0)
  const [hearing, setHearing] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [transcript, setTranscript] = useState('')
  const [clip, setClip] = useState('')
  const currentUrl = useRef('')
  const timer = useRef<number | undefined>(undefined)
  function clearClip() {
    if (currentUrl.current) URL.revokeObjectURL(currentUrl.current)
    currentUrl.current = ''
    setClip('')
  }
  function cancel() {
    window.clearTimeout(timer.current)
    controller.current?.abort()
    if (active.current) release(active.current)
    active.current = null
    clearClip()
    setTranscript('')
    setStage('ready')
    setError('')
  }
  useEffect(() => {
    if (disabled && (active.current || stage === 'recognizing')) cancel()
  }, [disabled, stage])
  useEffect(() => {
    const hide = () => {
      if (document.hidden && active.current) {
        cancel()
        setNotice('Recording discarded when the page was hidden.')
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      cancel()
    }
  }, [])
  async function finish() {
    const capture = active.current
    if (!capture) return
    if (!capture.node) {
      cancel()
      return
    }
    active.current = null
    window.clearTimeout(timer.current)
    release(capture)
    const audio = wave(capture)
    if (!audio.size || audio.size < 44 + 0.4 * capture.context.sampleRate) {
      setError('Record for at least a second, then try again.')
      setStage('ready')
      return
    }
    currentUrl.current = URL.createObjectURL(audio)
    setClip(currentUrl.current)
    setStage('recognizing')
    const task = new AbortController()
    controller.current = task
    try {
      const result = await api<{ text: string }>('/voice/listen', {
        method: 'POST',
        body: audio,
        signal: task.signal,
      })
      if (!task.signal.aborted) setTranscript(result.text)
    } catch (err) {
      if (!task.signal.aborted) setError(errorMessage(err))
    } finally {
      if (!task.signal.aborted) setStage('ready')
    }
  }
  async function begin(held: boolean) {
    if (disabled || active.current || stage !== 'ready' || clip) return
    setError('')
    setNotice('')
    setSeconds(0)
    setHearing(false)
    interrupt()
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      setError('Microphone capture is unavailable. Use the text field.')
      return
    }
    setStage('permission')
    let capture: Capture | undefined
    try {
      capture = { context: new AudioContext({ sampleRate: 16000 }), chunks: [], held }
      active.current = capture
      const audio = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true },
        video: false,
      })
      if (active.current !== capture) {
        audio.getTracks().forEach((t) => t.stop())
        return
      }
      capture.source = audio
      audio.getAudioTracks().forEach((track) =>
        track.addEventListener('ended', () => {
          if (active.current?.source === audio) {
            cancel()
            setError('Microphone disconnected. The recording was discarded.')
          }
        }),
      )
      await capture.context.audioWorklet.addModule('/voice-worklet.js')
      if (active.current !== capture) return
      await capture.context.resume()
      if (active.current !== capture) return
      const node = new AudioWorkletNode(capture.context, 'nukta-mono')
      capture.node = node
      let samples = 0
      let lastSound = 0
      const current = capture
      node.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (active.current !== current) return
        const chunk = event.data
        current.chunks.push(chunk)
        samples += chunk.length
        const elapsed = samples / current.context.sampleRate
        const sound = Math.sqrt(chunk.reduce((s, v) => s + v * v, 0) / chunk.length) > 0.012
        if (sound) lastSound = elapsed
        setHearing(sound)
        setSeconds(Math.floor(elapsed))
        if (elapsed >= 45 || (!held && lastSound > 0 && elapsed - lastSound > 1.8)) void finish()
      }
      capture.context.createMediaStreamSource(audio).connect(node)
      node.connect(capture.context.destination)
      timer.current = window.setTimeout(() => {
        if (active.current === current) void finish()
      }, 45000)
      setStage('recording')
    } catch (err) {
      if (capture && active.current !== capture) return
      cancel()
      setError(
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Type your response instead.'
          : 'Microphone unavailable. You can still type.',
      )
    }
  }
  function releaseHold() {
    if (active.current?.held) void finish()
  }
  return (
    <div className="dictation">
      <div className="voice-tools">
        {stage === 'ready' && !clip && (
          <button
            type="button"
            className="workspace-action"
            disabled={disabled}
            onClick={() => begin(false)}
          >
            <Mic size={15} />
            Start recording
          </button>
        )}
        {((stage === 'ready' && !clip) || active.current?.held) && (
          <button
            type="button"
            className="workspace-action press-talk"
            disabled={disabled}
            onPointerDown={(e) => {
              if (e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId)
                void begin(true)
              }
            }}
            onPointerUp={releaseHold}
            onLostPointerCapture={releaseHold}
            onPointerCancel={cancel}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault()
                if (!e.repeat) void begin(true)
              }
            }}
            onKeyUp={releaseHold}
            onBlur={releaseHold}
          >
            Hold to talk
          </button>
        )}
        {stage === 'permission' && <span role="status">Waiting for microphone permission…</span>}
        {stage === 'recording' && (
          <>
            <strong className="live-mic" role="timer">
              ● Recording · {seconds}s · {hearing ? 'Sound detected' : 'Listening'}
            </strong>
            <button type="button" className="workspace-action" onClick={() => finish()}>
              Stop and transcribe
            </button>
          </>
        )}
        {stage === 'recognizing' && <span role="status">Transcribing locally…</span>}
        {stage !== 'ready' && (
          <button
            type="button"
            className="workspace-action"
            onClick={() => {
              cancel()
              setNotice('Recording discarded.')
            }}
          >
            Cancel recording
          </button>
        )}
      </div>
      {stage === 'ready' && !clip && (
        <small>
          English · 45 seconds maximum. Start recording stops after a pause. Audio stays in memory
          until discarded or downloaded.
        </small>
      )}
      {clip && stage === 'ready' && (
        <>
          {!error && (
            <>
              <textarea
                aria-label="Editable transcript"
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
              />
              {transcript.length > max && (
                <p role="alert">Shorten this transcript to {max} characters.</p>
              )}
              <button
                type="button"
                className="secondary-button"
                disabled={disabled || !transcript.trim() || transcript.length > max}
                onClick={() => {
                  apply(transcript.trim())
                  cancel()
                  setNotice('Text inserted. The recording was discarded.')
                }}
              >
                Use transcript
              </button>
            </>
          )}
          <div className="voice-tools">
            <a className="text-link" download="nukta-recording.wav" href={clip}>
              Download recording
            </a>
            <button
              type="button"
              className="workspace-action"
              onClick={() => {
                cancel()
                setNotice('Recording discarded.')
              }}
            >
              Delete recording
            </button>
          </div>
        </>
      )}
      {notice && <small role="status">{notice}</small>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  )
}
