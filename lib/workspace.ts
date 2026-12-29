import { useSyncExternalStore } from 'react'

export const prefKey = 'datasteps:workspace:v1'
export const resetEvent = 'datasteps:reset-panels'
export const defaultPrefs = {
  large: false,
  contrast: false,
  manual: false,
  plain: false,
}
export type Preferences = typeof defaultPrefs
let prefs = defaultPrefs
let loaded = false
const listeners = new Set<() => void>()
function read() {
  try {
    const value = JSON.parse(localStorage.getItem(prefKey) ?? '{}')
    return {
      large: value.large === true,
      contrast: value.contrast === true,
      manual: value.manual === true,
      plain: value.plain === true,
    }
  } catch {
    return defaultPrefs
  }
}
export function applySettings(next: Preferences, save = true) {
  prefs = next
  const root = document.documentElement
  root.classList.toggle('ds-large', next.large)
  root.classList.toggle('ds-contrast', next.contrast)
  if (save)
    try {
      localStorage.setItem(prefKey, JSON.stringify(next))
    } catch {}
  for (const notify of listeners) notify()
}
function storage(e: StorageEvent) {
  if (e.key === prefKey || e.key === null) applySettings(read(), false)
}
function subscribe(fn: () => void) {
  listeners.add(fn)
  if (!loaded) {
    loaded = true
    applySettings(read(), false)
  }
  if (listeners.size === 1) window.addEventListener('storage', storage)
  return () => {
    listeners.delete(fn)
    if (!listeners.size) window.removeEventListener('storage', storage)
  }
}
export function usePreferences() {
  return useSyncExternalStore(
    subscribe,
    () => prefs,
    () => defaultPrefs,
  )
}

export function allowReplay(manual: boolean, reduced: boolean | null) {
  return !manual && !reduced
}

export function jump(area: 'visual' | 'guide' | 'code') {
  const main = document.querySelector('main')
  if (!main) return
  const target =
    area === 'visual'
      ? main.querySelector<HTMLElement>(':scope > :first-child')
      : area === 'guide'
        ? main.querySelector<HTMLElement>('.right')
        : main.querySelector<HTMLElement>('.editor')
  if (!target) return
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.scrollIntoView({
    block: area === 'code' ? 'center' : 'start',
    behavior: 'instant',
  })
}

export function panelSize(value: number, min: number, max: number) {
  return Math.max(min, Math.min(Math.max(min, max), Math.round(value)))
}
export function adjustedSize(
  key: string,
  now: number,
  low: number,
  high: number,
  row: boolean,
) {
  if (key === 'Enter') return null
  if (key === 'Home') return low
  if (key === 'End') return high
  if (key === (row ? 'ArrowUp' : 'ArrowRight'))
    return panelSize(now - 20, low, high)
  if (key === (row ? 'ArrowDown' : 'ArrowLeft'))
    return panelSize(now + 20, low, high)
  return undefined
}
