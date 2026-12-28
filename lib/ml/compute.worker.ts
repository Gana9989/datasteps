import { runModel, type Request } from './compute'
import dataset from '@/content/projects/data/student-performance.json'
import { students } from './types'
const rows = students(dataset.rows)
self.onmessage = ({
  data,
}: MessageEvent<{
  topic: Request['topic']
  data: Request['params']
  serial: number
}>) => {
  const { serial } = data
  try {
    self.postMessage({
      serial,
      value: runModel({ topic: data.topic, params: data.data, rows }),
    })
  } catch (e) {
    self.postMessage({
      serial,
      error: e instanceof Error ? e.message : 'Could not train this model.',
    })
  }
}
