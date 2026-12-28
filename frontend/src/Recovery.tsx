import { useState, type FormEvent } from 'react'
import { Check, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react'
import { api, errorMessage } from './api'
import Modal from './Modal'

export type CodeResult = { recovery_code: string }

export function SaveCode({ code, done, label }: { code: string; done: () => void; label: string }) {
  return (
    <div className="code-sheet">
      <p>Save this one-use code in a password manager or write it down and store it privately.</p>
      <code aria-label="Your recovery code" tabIndex={0}>
        {code}
      </code>
      <p className="code-hint">
        It works with your email in this workspace. You won’t see it again after closing this
        screen.
      </p>
      <button type="button" className="primary-button" onClick={done}>
        <Check /> {label}
      </button>
    </div>
  )
}

export default function Recovery({
  initialCode,
  close,
}: {
  initialCode?: string
  close: () => void
}) {
  const [code, setCode] = useState(initialCode)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const password = new FormData(event.currentTarget).get('password')
    setPending(true)
    setError('')
    try {
      const result = await api<CodeResult>('/auth/recovery-code', {
        method: 'POST',
        body: JSON.stringify({ password }),
      })
      setCode(result.recovery_code)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }
  return (
    <Modal
      title={code ? 'Save your recovery code' : 'Offline recovery'}
      size="small"
      close={close}
      locked={pending || Boolean(code)}
    >
      {code ? (
        <SaveCode code={code} done={close} label="I’ve saved my code" />
      ) : (
        <form className="code-sheet" onSubmit={generate}>
          <ShieldCheck size={30} />
          <p>
            Generate a private code you can use if you forget your password. This replaces any
            previous code.
          </p>
          <label htmlFor="current-password">Current password</label>
          <div className="field">
            <LockKeyhole />
            <input
              id="current-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              data-start-focus
            />
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary-button" disabled={pending}>
            <KeyRound /> {pending ? 'Verifying…' : 'Generate recovery code'}
          </button>
        </form>
      )}
    </Modal>
  )
}
