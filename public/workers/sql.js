/* global importScripts, initSqlJs */
const base = '/runtime/sql/'
importScripts(base + 'sql-wasm-browser.js')
const engine = Promise.all([
  initSqlJs({ locateFile: (name) => base + name }),
  import('./sql-engine.mjs'),
])
self.onmessage = async ({ data }) => {
  try {
    const [SQL, { evaluate }] = await engine
    self.postMessage({ executing: true })
    const response = evaluate(SQL, data.dataset, data.code, data.challenge)
    self.postMessage(response)
  } catch (error) {
    const message = String(error.message || error)
    if (/memory|abort|failed to fetch|wasm/i.test(message)) {
      self.postMessage({
        fatal: true,
        error:
          'The SQL engine stopped. Check your connection or simplify the query, then try again.',
      })
    } else {
      self.postMessage({ error: message.slice(0, 300) })
    }
  }
}
