import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { api, type User } from './api'
import AuthPage from './AuthPage'
import './styles.css'

const Dashboard = lazy(() =>
  import.meta.env.VITE_NUKTA_FULL_WORKSPACE === '1'
    ? import('./Dashboard')
    : import('./AcademicDashboard'),
)

function App() {
  const [user, setUser] = useState<User | null>()
  const [unavailable, setUnavailable] = useState(false)
  const clearUser = useCallback(() => setUser(null), [])

  useEffect(() => {
    const controller = new AbortController()

    async function checkSession() {
      try {
        setUser(await api<User | null>('/auth/session', { signal: controller.signal }))
        setUnavailable(false)
      } catch {
        if (!controller.signal.aborted) setUnavailable(true)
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
          Unable to reach the local API. Open START_NUKTA.bat or check the server terminal.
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
        element={user ? home : <AuthPage key="login" mode="login" onSuccess={setUser} />}
      />
      <Route
        path="/signup"
        element={user ? home : <AuthPage key="signup" mode="signup" onSuccess={setUser} />}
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
