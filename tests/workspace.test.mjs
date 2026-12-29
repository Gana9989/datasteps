import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { panelSize, adjustedSize, allowReplay } = loadModule('lib/workspace.ts')
test('Split panels stay within bounds for either orientation', () => {
  const width = (key) => adjustedSize(key, 400, 340, 625, false)
  const height = (key) => adjustedSize(key, 250, 148, 480, true)
  assert.equal(width('ArrowLeft'), 420)
  assert.equal(width('ArrowRight'), 380)
  assert.equal(width('ArrowDown'), undefined)
  assert.equal(height('ArrowDown'), 270)
  assert.equal(height('ArrowUp'), 230)
  assert.equal(height('Home'), 148)
  assert.equal(width('End'), 625)
  assert.equal(width('Enter'), null)
  assert.equal(height('Tab'), undefined)
  assert.equal(panelSize(1000, 340, 460), 460)
  assert.equal(panelSize(-42, 340, 460), 340)
  assert.equal(panelSize(371.8, 340, 460), 372)
})
test('Automatic replays respect both manual playback and system motion preference', () => {
  assert.equal(allowReplay(false, false), true)
  assert.equal(allowReplay(false, true), false)
  assert.equal(allowReplay(true, false), false)
  assert.equal(allowReplay(true, true), false)
})
test('Settings isolate local progress, follow other tabs and tolerate corrupt or denied storage', () => {
  const saved = new Map([['datasteps:progress', 'original']])
  const active = new Set()
  let changed, unsubscribe
  const prefs = loadModule(
    'lib/workspace.ts',
    {
      document: {
        documentElement: {
          classList: {
            toggle: (name, on) => (on ? active.add(name) : active.delete(name)),
          },
        },
      },
      localStorage: {
        getItem: (k) => saved.get(k),
        setItem: (k, v) => {
          if (!saved.has(k)) throw Error('access denied')
          saved.set(k, v)
        },
      },
      window: {
        addEventListener: (_, cb) => {
          changed = cb
        },
        removeEventListener: () => {
          changed = null
        },
      },
    },
    {
      react: {
        useSyncExternalStore: (sub, read) => {
          unsubscribe ??= sub(() => {})
          return read()
        },
      },
    },
  )
  const key = prefs.prefKey
  saved.set(key, 'bad')
  assert.equal(prefs.usePreferences().large, false)
  prefs.applySettings({ ...prefs.defaultPrefs, large: true })
  assert.ok(active.has('ds-large'))
  assert.equal(JSON.parse(saved.get(key)).large, true)
  saved.set(key, JSON.stringify({ manual: true, large: 'yes', contrast: true }))
  changed({ key })
  assert.equal(prefs.usePreferences().large, false)
  assert.equal(prefs.usePreferences().manual, true)
  assert.ok(active.has('ds-contrast'))
  saved.delete(key)
  prefs.applySettings({ ...prefs.defaultPrefs, plain: true })
  assert.equal(prefs.usePreferences().plain, true)
  assert.deepEqual([...saved], [['datasteps:progress', 'original']])
  unsubscribe()
  assert.equal(changed, null)
})

function harness() {
  const workers = [],
    sent = [],
    results = [],
    timers = new Map()
  let cleanup
  class Worker {
    constructor(url) {
      this.url = url
      workers.push(this)
    }
    postMessage(data) {
      sent.push(data.code)
    }
    terminate() {
      this.stopped = true
    }
    emit(type, response) {
      this.onmessage({ data: { type, response } })
    }
  }
  const { usePython: mountWorkerHook } = loadModule(
    'lib/usePython.ts',
    {
      Worker,
      setTimeout: (cb, delay) => {
        timers.set(delay, cb)
        return delay
      },
      clearTimeout: (id) => timers.delete(id),
    },
    {
      react: {
        useEffect: (fn) => {
          cleanup = fn()
        },
        useState: (x) => [x, () => {}],
        useCallback: (f) => f,
        useRef: (current) => ({ current }),
      },
    },
  )
  const python = mountWorkerHook()
  return {
    python,
    workers,
    sent,
    results,
    timers,
    cleanup,
    run: (code) => python.run(code, {}, (r) => results.push(r)),
  }
}
test('Python starts on first run only, sends once and reuses the worker', () => {
  const { python, workers, sent, results, run, cleanup } = harness()
  assert.equal(python.status, 'idle')
  assert.equal(workers.length, 0)
  run('print(1)')
  run('duplicate')
  assert.equal(workers.length, 1)
  assert.equal(workers[0].url, '/workers/python.js')
  assert.deepEqual(sent, [])
  workers[0].emit('ready')
  assert.deepEqual(sent, ['print(1)'])
  workers[0].emit('result', { log: '1' })
  assert.equal(results[0].log, '1')
  run('print(2)')
  assert.deepEqual(sent, ['print(1)', 'print(2)'])
  assert.equal(workers.length, 1)
  cleanup()
  assert.equal(workers[0].stopped, true)
})
test('Stopping during Python startup discards stale jobs and callbacks', () => {
  const { python, workers, sent, results, run, timers } = harness()
  run('old')
  python.cancel()
  assert.equal(workers[0].stopped, true)
  assert.equal(timers.size, 0)
  run('new')
  workers[0].emit('ready')
  workers[0].emit('result', { log: 'old' })
  workers[1].emit('ready')
  assert.deepEqual(sent, ['new'])
  assert.equal(results.length, 0)
})
test('Runtime and package timeouts free the worker and allow a clean retry', () => {
  const { workers, results, run, timers } = harness()
  run('loop')
  workers[0].emit('ready')
  workers[0].emit('packages')
  assert.ok(!timers.has(20000))
  workers[0].emit('executing')
  assert.ok(!timers.has(120000))
  timers.get(20000)()
  assert.match(results[0].error, /20 seconds/)
  assert.equal(workers[0].stopped, true)
  assert.equal(workers.length, 1)
  run('download')
  workers[1].emit('ready')
  workers[1].emit('packages')
  timers.get(120000)()
  assert.equal(workers[1].stopped, true)
  assert.match(results[1].error, /connection/)
  run('retry')
  workers[2].emit('ready')
  workers[2].emit('result', { log: 'done' })
  assert.equal(results[2].log, 'done')
})
