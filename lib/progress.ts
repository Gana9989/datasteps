export type Progress = { step: number; visited: number[]; complete: boolean }
export const emptyProgress: Progress = {
  step: 0,
  visited: [0],
  complete: false,
}
const key = (id: string) => 'datasteps:v1:' + id
export function loadProgress(id: string, total: number): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(key(id)) || 'null')
    const valid = (i: number) => Number.isInteger(i) && i >= 0 && i <= total
    if (valid(p?.step) && Array.isArray(p.visited))
      return {
        step: p.step,
        visited: p.visited.filter(valid),
        complete: p.complete === true,
      }
  } catch {}
  return emptyProgress
}
export function saveProgress(id: string, p: Progress) {
  try {
    localStorage.setItem(key(id), JSON.stringify(p))
  } catch {}
}
