import { calculate } from './math'
import type { Request } from './types'

self.onmessage = ({ data }: MessageEvent<Request & { serial: number }>) => {
  try {
    self.postMessage({ serial: data.serial, value: calculate(data) })
  } catch (e) {
    self.postMessage({
      serial: data.serial,
      error:
        e instanceof Error ? e.message : 'Could not calculate this dataset.',
    })
  }
}
