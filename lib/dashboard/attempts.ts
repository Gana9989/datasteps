import { localDay } from '../study'
export const logKey = 'datasteps:attempts:v1'
export const goalKey = 'datasteps:goal:v1'
export const backupKey = 'datasteps:before-merge:v1'
export type Attempt = {
  id: string
  key: string
  task: number
  ok: boolean
  at: number
  day: number
}
export function logAttempt(
  key: string,
  ok: boolean,
  practice: boolean,
  task = 0,
) {
  if (practice) return
  try {
    const attempts: Attempt[] = JSON.parse(localStorage.getItem(logKey) ?? '[]')
    attempts.push({
      id: crypto.randomUUID(),
      key,
      task,
      ok,
      at: Date.now(),
      day: localDay(),
    })
    localStorage.setItem(logKey, JSON.stringify(attempts.slice(-5000)))
  } catch {
    try {
      sessionStorage.setItem('datasteps:save-error', '1')
    } catch {}
  }
}
