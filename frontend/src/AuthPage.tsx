import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
} from 'lucide-react'
import { api, ApiError, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'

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
  mode: 'login' | 'signup'
  workspace: string
  onSuccess: (user: User) => void
}

export default function AuthPage({ mode, workspace, onSuccess }: AuthProps) {
  const signup = mode === 'signup'
  const action = signup ? 'Create account' : 'Log in'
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
    if (signup && Array.from(password).length < 8)
      return setError('Use at least 8 characters for your password.')
    if (new TextEncoder().encode(password).length > 72)
      return setError('Use a shorter password (up to 72 UTF-8 bytes).')

    setError('')
    setPending(true)
    try {
      const user = await api<User>(signup ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: String(fields.get('email')).trim(),
          password,
          ...(signup ? { name } : { remember_me: fields.has('remember') }),
        }),
      })
      const session = await api<User | null>('/auth/session')
      if (!session || session.id !== user.id) {
        setError('Account verified, but the session was lost. Allow cookies and use the address printed by START_NUKTA.bat.')
        return
      }
      onSuccess(session)
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401
        ? 'Incorrect email or password for this workspace. Check the project folder and workspace code in the launcher.'
        : errorMessage(err))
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
      <section className="auth-form" aria-labelledby="auth-heading">
        <Bookplate />
        <h1 id="auth-heading" className="page-title">
          {signup ? 'Create your account' : 'Welcome back'}
          <span>.</span>
        </h1>
        <p className="auth-intro">
          {signup ? 'Sign up for a personal study workspace.' : 'Log in to your Nukta workspace.'}
          {workspace && <small className="block mt-1">Local workspace · {workspace}</small>}
        </p>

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
          <div>
            <label htmlFor="password">Password</label>
            <div className="field">
              <LockKeyhole aria-hidden="true" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
                minLength={signup ? 8 : 1}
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
          {!signup && (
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
              <span className="text-sm font-normal text-secondary">Remember me for 30 days</span>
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

        <p className="auth-switch">
          {signup ? 'Already have an account? ' : 'Don’t have an account? '}
          <Link className="text-link" to={signup ? '/login' : '/signup'}>
            {signup ? 'Log in' : 'Sign up'}
          </Link>
        </p>
      </section>
    </main>
  )
}
