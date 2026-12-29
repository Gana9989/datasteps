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
export function openProgress(id: string, total: number): Progress {
  const saved = loadProgress(id, total)
  const review = Number(new URLSearchParams(location.search).get('review'))
  if (
    location.hash.slice(1) !== id.split(':').pop() ||
    !Number.isInteger(review) ||
    review < 1 ||
    review > total
  )
    return saved
  return { ...saved, step: review }
}
export function saveProgress(id: string, p: Progress) {
  try {
    const previous = loadProgress(id, Number.MAX_SAFE_INTEGER)
    localStorage.setItem(
      key(id),
      JSON.stringify({
        ...p,
        at: Date.now(),
        complete: p.complete || previous.complete,
        visited: [...new Set([...previous.visited, ...p.visited])],
      }),
    )
  } catch {}
}
