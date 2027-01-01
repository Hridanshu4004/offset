import { useEffect, useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import mark from './offset.svg'

export function Brand() {
  return (
    <span className="brand">
      <img src={mark} width="38" height="38" alt="" />
      Offset
    </span>
  )
}

const system = matchMedia('(prefers-color-scheme: dark)')
const root = document.documentElement

export function ThemeToggle() {
  const [choice, setChoice] = useState(root.style.colorScheme)
  const [night, setNight] = useState(system.matches)
  const dark = choice ? choice === 'dark' : night
  const next = dark ? 'light' : 'dark'
  const label = `Switch to ${next} mode`

  useEffect(() => {
    const sync = () => setNight(system.matches)
    system.addEventListener('change', sync)
    return () => system.removeEventListener('change', sync)
  }, [])
  useLayoutEffect(() => {
    root.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  function toggle() {
    const apply = () => {
      root.style.colorScheme = next
      setChoice(next)
    }
    if (document.startViewTransition && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      document.startViewTransition(() => flushSync(apply))
    } else {
      apply()
    }
    try {
      localStorage.setItem('offset.theme', next)
    } catch {
      // The choice still applies to this tab when storage is disabled.
    }
  }

  return (
    <button type="button" className="theme" onClick={toggle} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path className="moon" d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />
        <g className="sun">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
        </g>
      </svg>
    </button>
  )
}
