import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

export function Mark() {
  return (
    <svg viewBox="0 0 48 48" className="mark" fill="currentColor" aria-hidden="true">
      <path d="M2 13l20 9v22L2 35zm44 0L26 23v21l20-9zM9 6l12 6v6L9 12z" />
      <circle cx="32" cy="10" r="6.5" />
    </svg>
  )
}

export function Brand() {
  return (
    <div
      className="brand"
      role="img"
      aria-label="NUKTA Academic v1.0, Intelligent AI Study Assistant"
    >
      <Mark />
      <strong>Nukta</strong>
      <span>Academic v1.0</span>
    </div>
  )
}

export function ThemeToggle() {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'

  function toggle() {
    document.documentElement.classList.toggle('dark', !dark)
    localStorage.setItem('theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }

  return (
    <button
      type="button"
      className="icon-button theme"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
