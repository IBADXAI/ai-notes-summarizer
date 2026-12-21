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
import { api, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'

function Illustration() {
  return (
    <div className="art" aria-hidden="true">
      <svg className="orbit" viewBox="0 0 630 390" fill="none">
        <ellipse
          cx="315"
          cy="196"
          rx="298"
          ry="105"
          transform="rotate(-19 315 196)"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeDasharray="6 9"
          strokeLinecap="round"
        />
        <path
          d="M86 68v24m-12-12h24m454 215v17m-8.5-8.5h17"
          stroke="currentColor"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <circle cx="532" cy="54" r="5" fill="currentColor" />
        <circle cx="94" cy="341" r="4" fill="currentColor" />
      </svg>
      <img src="/notebook.png" alt="" width="1536" height="1024" fetchPriority="high" />
    </div>
  )
}

type AuthProps = {
  mode: 'login' | 'signup'
  onSuccess: (user: User) => void
}

export default function AuthPage({ mode, onSuccess }: AuthProps) {
  const signup = mode === 'signup'
  const action = signup ? 'Create account' : 'Log in'
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = action + ' | AI Notes Summarizer'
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
      onSuccess(user)
    } catch (err) {
      setError(errorMessage(err))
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

      <aside className="hero">
        <Illustration />
        <div className="hero-copy">
          <h2>
            Your notes,{' '}
            <span className="relative inline-block text-accent">
              simplified.
              <svg aria-hidden="true" className="underline-art" viewBox="0 0 204 16" fill="none">
                <path d="M3 13C44 3 131 -1 201 8C150 5 66 9 3 13Z" fill="currentColor" />
              </svg>
            </span>
          </h2>
          <p>Keep your summaries in one place and revisit the key points whenever you need them.</p>
        </div>
      </aside>

      <section className="auth-form" aria-labelledby="auth-heading">
        <h1 id="auth-heading" className="page-title">
          {signup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="mt-2.5 text-[0.975rem] text-muted">
          {signup
            ? 'Sign up to start your personal workspace.'
            : 'Log in to access your workspace.'}
        </p>

        <form
          className="mt-8 flex flex-col gap-[1.35rem]"
          onSubmit={submit}
          onChange={() => setError('')}
        >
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
                className="grid h-full w-12 shrink-0 place-items-center rounded-xl text-muted hover:text-ink"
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
                  className="peer size-[17px] cursor-pointer appearance-none rounded-[5px] border border-check checked:border-primary checked:bg-primary"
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
          <button className="primary-button mt-1.5" disabled={pending} type="submit">
            {action}
            {pending ? (
              <LoaderCircle className="animate-spin" size={19} />
            ) : (
              <ArrowRight size={19} />
            )}
          </button>
        </form>

        <p className="mt-7 text-center text-[0.925rem] text-muted">
          {signup ? 'Already have an account? ' : 'Don’t have an account? '}
          <Link
            className="font-semibold text-accent hover:underline"
            to={signup ? '/login' : '/signup'}
          >
            {signup ? 'Log in' : 'Sign up'}
          </Link>
        </p>
      </section>
    </main>
  )
}
