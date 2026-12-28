import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { request, type User } from './api'
import AuthPage from './AuthPage'
import './styles.css'

const Dashboard = lazy(() => import('./AcademicDashboard'))

function App() {
  const [user, setUser] = useState<User | null>()
  const [unavailable, setUnavailable] = useState(false)
  const [workspace, setWorkspace] = useState('')
  const revision = useRef(0)
  const changeUser = useCallback((next: User | null) => {
    // A focus check started before login/logout must not undo the newer result.
    revision.current++
    setUnavailable(false)
    setUser(next)
  }, [])
  const clearUser = useCallback(() => changeUser(null), [changeUser])

  useEffect(() => {
    const controller = new AbortController()

    async function checkSession() {
      const check = ++revision.current
      try {
        const response = await request('/auth/session', { signal: controller.signal })
        const next: User | null = await response.json()
        if (controller.signal.aborted || revision.current !== check) return
        setWorkspace(response.headers.get('X-Nukta-Workspace') ?? '')
        setUser(next)
        setUnavailable(false)
      } catch {
        if (!controller.signal.aborted && revision.current === check) setUnavailable(true)
      }
    }

    void checkSession()
    window.addEventListener('focus', checkSession)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') void checkSession()
    }, 60_000)
    return () => {
      clearInterval(interval)
      controller.abort()
      window.removeEventListener('focus', checkSession)
    }
  }, [])

  if (unavailable) {
    return (
      <main className="grid min-h-dvh place-content-center gap-5 p-6 text-center">
        <p role="alert">
          Cannot connect to NUKTA. Run START_NUKTA.bat, keep its window open and use the address it
          prints.
        </p>
        <button className="primary-button" onClick={() => location.reload()}>
          Try again
        </button>
      </main>
    )
  }
  if (user === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <LoaderCircle
          role="status"
          aria-label="Checking session"
          className="animate-spin text-accent"
        />
      </main>
    )
  }

  const home = <Navigate to={user ? '/dashboard' : '/login'} replace />
  return (
    <Routes>
      <Route
        path="/login"
        element={user ? home : <AuthPage key="login" mode="login" workspace={workspace} onSuccess={changeUser} />}
      />
      <Route
        path="/signup"
        element={user ? home : <AuthPage key="signup" mode="signup" workspace={workspace} onSuccess={changeUser} />}
      />
      <Route
        path="/dashboard"
        element={user ? <Dashboard key={user.id} user={user} onLogout={clearUser} /> : home}
      />
      <Route path="*" element={home} />
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Suspense
      fallback={
        <main className="waiting" role="status">
          Opening Nukta…
        </main>
      }
    >
      <App />
    </Suspense>
  </BrowserRouter>,
)
