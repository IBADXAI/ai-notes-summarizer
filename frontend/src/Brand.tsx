import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

export function Brand() {
  return (
    <div className="flex items-center gap-2.5 font-display text-[clamp(1rem,1.6vw,1.375rem)] font-extrabold tracking-[-0.032em]">
      <img src="/mark.svg" className="size-9 rounded-xl shadow-brand sm:size-10" alt="" />
      AI Notes Summarizer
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
    <button type="button" className="icon-button" onClick={toggle} aria-label={label} title={label}>
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  )
}
