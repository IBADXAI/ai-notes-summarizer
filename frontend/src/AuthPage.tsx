import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
} from 'lucide-react'
import { api, ApiError, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import { SaveCode, type CodeResult } from './Recovery'

import StudyScene from './StudyScene'

function Bookplate() {
  return (
    <div className="bookplate" aria-hidden="true">
      <svg
        viewBox="0 0 100 67"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <g className="sun">
          <path d="M33 39a17 17 0 0 1 34 0q-8 0-17 8-9-8-17-8Z" fill="currentColor" />
          {Array.from({ length: 15 }, (_, i) => (
            <path
              key={i}
              d={i % 2 ? 'M50 17V10' : 'M50 17V4'}
              transform={'rotate(' + (i - 7) * 11 + ' 50 39)'}
            />
          ))}
        </g>
        <path
          d="M50 60Q37 49 10 49V35Q34 34 50 47Q66 34 90 35V49Q63 49 50 60Z"
          fill="var(--color-surface)"
        />
        <path d="M50 47V60M5 41V54Q32 53 47 62H53Q68 53 95 54V41M15 42Q34 42 45 51M55 51Q66 42 85 42" />
      </svg>
    </div>
  )
}

type AuthProps = {
  mode: 'login' | 'signup' | 'reset'
  workspace: string
  onSuccess: (user: User, code?: string) => void
}

export default function AuthPage({ mode, workspace, onSuccess }: AuthProps) {
  const signup = mode === 'signup'
  const reset = mode === 'reset'
  const login = mode === 'login'
  const action = signup ? 'Create account' : reset ? 'Reset password' : 'Log in'
  const navigate = useNavigate()
  const [replacement, setReplacement] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = action + ' | NUKTA Academic'
  }, [action])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password'))
    const name = String(fields.get('name') ?? '').trim()
    if (signup && !name) return setError('Enter your name.')
    if (!login && Array.from(password).length < 8)
      return setError('Use at least 8 characters for your password.')
    if (reset && password !== fields.get('confirm')) return setError('The passwords don’t match.')
    if (new TextEncoder().encode(password).length > 72)
      return setError('Use a shorter password (up to 72 UTF-8 bytes).')

    setError('')
    setPending(true)
    try {
      const email = String(fields.get('email')).trim()
      if (reset) {
        const result = await api<CodeResult>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, code: fields.get('code'), password }),
        })
        setReplacement(result.recovery_code)
        return
      }
      const user = await api<User & Partial<CodeResult>>(
        signup ? '/auth/register' : '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            ...(signup ? { name } : { remember_me: fields.has('remember') }),
          }),
        },
      )
      const session = await api<User | null>('/auth/session')
      if (!session || session.id !== user.id) {
        setError(
          'Account verified, but the session was lost. Allow cookies and use the address printed by START_NUKTA.bat.',
        )
        return
      }
      onSuccess(session, user.recovery_code)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? 'Incorrect email or password for this workspace. Check the project folder and workspace code in the launcher.'
          : errorMessage(err),
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="auth-layout">
      <header className="auth-header">
        <Brand />
        <ThemeToggle />
      </header>

      <StudyScene />
      <section className={'auth-form auth-' + mode} aria-labelledby="auth-heading">
        <Bookplate />
        <h1 id="auth-heading" className="page-title">
          {replacement
            ? 'Password changed'
            : signup
              ? 'Create your account'
              : reset
                ? 'Reset password'
                : 'Welcome back'}
          <span>.</span>
        </h1>
        <p className="auth-intro">
          {replacement
            ? 'All sessions for this account have ended. Save your new code before signing in.'
            : signup
              ? 'Create a private space for your studies.'
              : reset
                ? 'Use your saved code or a 15-minute code from your local administrator.'
                : 'Log in to your Nukta workspace.'}
          {workspace && <small className="block mt-1">Local workspace · {workspace}</small>}
        </p>

        {replacement ? (
          <SaveCode
            code={replacement}
            done={() => navigate('/login', { replace: true })}
            label="Continue to login"
          />
        ) : (
          <>
            <form className="credentials" onSubmit={submit} onChange={() => setError('')}>
              {signup && (
                <div>
                  <label htmlFor="name">Full name</label>
                  <div className="field">
                    <UserRound aria-hidden="true" />
                    <input
                      id="name"
                      name="name"
                      placeholder="Your full name"
                      autoComplete="name"
                      required
                      maxLength={80}
                    />
                  </div>
                </div>
              )}
              <div>
                <label htmlFor="email">Email address</label>
                <div className="field">
                  <Mail aria-hidden="true" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>
              {reset && (
                <div>
                  <label htmlFor="code">Recovery code</label>
                  <div className="field">
                    <KeyRound aria-hidden="true" />
                    <input
                      id="code"
                      name="code"
                      type="password"
                      autoComplete="off"
                      required
                      maxLength={64}
                      placeholder="Enter your one-use code"
                    />
                  </div>
                </div>
              )}
              <div>
                <div className="auth-label">
                  <label htmlFor="password">{reset ? 'New password' : 'Password'}</label>
                  {login && (
                    <Link className="text-link" to="/forgot-password">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="field">
                  <LockKeyhole aria-hidden="true" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={login ? 'current-password' : 'new-password'}
                    placeholder={login ? 'Enter your password' : 'At least 8 characters'}
                    minLength={login ? 1 : 8}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="grid h-full w-12 shrink-0 place-items-center rounded text-muted hover:text-ink"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>
              {reset && (
                <div>
                  <label htmlFor="confirm">Confirm new password</label>
                  <div className="field">
                    <LockKeyhole aria-hidden="true" />
                    <input
                      id="confirm"
                      name="confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="Repeat your new password"
                    />
                  </div>
                </div>
              )}
              {login && (
                <label className="flex w-fit cursor-pointer items-center gap-2.5">
                  <span className="relative flex">
                    <input
                      name="remember"
                      type="checkbox"
                      className="peer size-[17px] cursor-pointer appearance-none rounded-[3px] border border-check checked:border-primary checked:bg-primary"
                    />
                    <Check
                      size={13}
                      strokeWidth={3}
                      className="pointer-events-none absolute top-0.5 left-0.5 hidden text-white peer-checked:block"
                    />
                  </span>
                  <span className="text-sm font-normal text-secondary">
                    Remember me for 30 days
                  </span>
                </label>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="primary-button" disabled={pending} type="submit">
                {action}
                {pending ? (
                  <LoaderCircle className="animate-spin" size={19} />
                ) : (
                  <ArrowRight size={19} />
                )}
              </button>
            </form>

            {reset && (
              <details className="reset-help">
                <summary>No recovery code?</summary>
                <p>
                  If you can log in, choose Recovery code on your dashboard. If you’re locked out,
                  ask the Windows administrator to verify your identity and follow the local
                  recovery guide in docs/RECOVERY.md. Email alone cannot unlock your account.
                </p>
              </details>
            )}
            <p className="auth-switch">
              {signup ? 'Already have an account? ' : login ? 'Don’t have an account? ' : ''}
              <Link className="text-link" to={login ? '/signup' : '/login'}>
                {login ? 'Sign up' : reset ? 'Back to login' : 'Log in'}
              </Link>
            </p>
          </>
        )}
      </section>
    </main>
  )
}
